/**
 * Deploy DoziClaimsV2 (gasless claims) through Dozi's attribution-tagged wallet client.
 *
 *   OWNER_ADDRESS=0x8caa60c01b7c57b95b1ba44f0b370b5e80d6faed npx tsx scripts/deploy-claims-v2.ts          dry run (simulates, sends nothing)
 *   OWNER_ADDRESS=0x8caa60c01b7c57b95b1ba44f0b370b5e80d6faed npx tsx scripts/deploy-claims-v2.ts --send   deploy
 *
 * Agent = AGENT_PRIVATE_KEY's address (or AGENT_ADDRESS). RECLAIM_DELAY_DAYS defaults to 30.
 * Writes deployments/42220-v2.json. v1 (deployments/42220.json) is left untouched.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodeDeployData, formatEther, getAddress, isAddress, type Address, type Hex } from "viem";
import { verifyTx } from "@celo/attribution-tags";
import { createDoziClients } from "../lib/dozi/clients";
import { ADDRESSES, explorerTx, loadConfig } from "../lib/dozi/config";
import { doziClaimsV2Abi } from "../lib/dozi/abi/doziClaimsV2";

async function main() {
  const config = loadConfig();
  const owner = process.env.OWNER_ADDRESS;
  if (!owner || !isAddress(owner)) throw new Error("set OWNER_ADDRESS");
  const send = process.argv.includes("--send");
  const { publicClient, walletClient, account } = createDoziClients(config);
  const agent = getAddress((process.env.AGENT_ADDRESS as Address | undefined) ?? account.address);
  const days = BigInt(process.env.RECLAIM_DELAY_DAYS ?? "30");
  const args = [ADDRESSES.cngn, getAddress(owner), agent, days * 86_400n] as const;
  const bytecode = JSON.parse(readFileSync("contracts/out/DoziClaimsV2.sol/DoziClaimsV2.json", "utf8")).bytecode.object as Hex;
  // withAttribution wraps sendTransaction but not deployContract (Phase 1 finding): deploy via sendTransaction.
  const data = encodeDeployData({ abi: doziClaimsV2Abi, bytecode, args });

  const gas = await publicClient.estimateGas({ account: account.address, data });
  const price = await publicClient.getGasPrice();
  console.log(`DoziClaimsV2 on ${config.CHAIN_ID}\n  token  ${args[0]}\n  owner  ${args[1]}\n  agent  ${args[2]}\n  reclaim ${days} days`);
  console.log(`  deployer ${account.address} · est. gas ${gas} · ~${formatEther(gas * price)} CELO`);
  if (!send) {
    console.log("dry run: simulation succeeded. Re-run with --send to deploy.");
    return;
  }

  const hash = await walletClient.sendTransaction({ data, to: null });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed: ${hash}`);
  const address = getAddress(receipt.contractAddress);
  let readOwner: Address | undefined;
  for (let i = 0; i < 10 && !readOwner; i++) {
    readOwner = await publicClient.readContract({ address, abi: doziClaimsV2Abi, functionName: "owner" }).catch(() => undefined);
    if (!readOwner) await new Promise((r) => setTimeout(r, 1_500));
  }
  const tag = await verifyTx({ client: publicClient, hash });
  const record = {
    contract: "DoziClaimsV2",
    chainId: config.CHAIN_ID,
    address,
    deployTx: hash,
    deployTxUrl: explorerTx(config, hash),
    block: receipt.blockNumber.toString(),
    owner: args[1],
    agent: args[2],
    token: args[0],
    reclaimDelay: (days * 86_400n).toString(),
    eip712: { name: "DoziClaims", version: "2" },
    attribution: { tag: config.ATTRIBUTION_TAG, codes: tag?.codes ?? [], ok: !!tag?.codes.includes(config.ATTRIBUTION_TAG) },
  };
  if (readOwner !== args[1]) throw new Error(`owner read back as ${readOwner}`);
  mkdirSync("deployments", { recursive: true });
  writeFileSync(`deployments/${config.CHAIN_ID}-v2.json`, JSON.stringify(record, null, 2) + "\n");
  console.log(JSON.stringify(record, null, 2));
  console.log(`\nnext: set DOZI_CLAIMS_ADDRESS=${address} and DOZI_CLAIMS_VERSION=2 in .env, then add payees on /owner.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message.split("\n")[0] : e);
  process.exit(1);
});
