/**
 * Deploy DoziClaims through Dozi's attribution-tagged wallet client, so the deploy tx
 * carries the ERC-8021 tag like every other Dozi transaction.
 *
 *   OWNER_ADDRESS=0x... npx tsx scripts/deploy-claims.ts            (agent = AGENT_PRIVATE_KEY's address)
 *   RECLAIM_DELAY_DAYS defaults to 30. Writes deployments/<chainId>.json.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodeDeployData, getAddress, isAddress, type Hex } from "viem";
import { verifyTx } from "@celo/attribution-tags";
import { createDoziClients } from "../lib/dozi/clients";
import { ADDRESSES, explorerTx, loadConfig } from "../lib/dozi/config";
import { doziClaimsAbi } from "../lib/dozi/doziClaims";

async function main() {
  const config = loadConfig();
  const owner = process.env.OWNER_ADDRESS;
  if (!owner || !isAddress(owner)) throw new Error("set OWNER_ADDRESS");
  const days = BigInt(process.env.RECLAIM_DELAY_DAYS ?? "30");
  const token = config.CHAIN_ID === 42220 ? ADDRESSES.cngn : getAddress(process.env.CNGN_ADDRESS ?? "");

  const { publicClient, walletClient, account } = createDoziClients(config);
  const artifact = JSON.parse(readFileSync("contracts/out/DoziClaims.sol/DoziClaims.json", "utf8"));
  const bytecode = artifact.bytecode.object as Hex;

  const args = [token, getAddress(owner), account.address, days * 86_400n] as const;
  console.log(`deploying DoziClaims on ${config.CHAIN_ID}: token ${token}, owner ${args[1]}, agent ${args[2]}, reclaim ${days}d`);
  // withAttribution wraps sendTransaction/writeContract but not deployContract, so send the
  // creation tx through sendTransaction to get the ERC-8021 suffix on the deploy calldata.
  const data = encodeDeployData({ abi: doziClaimsAbi, bytecode, args });
  const hash = await walletClient.sendTransaction({ data, to: null });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed: ${hash}`);
  const address = receipt.contractAddress;

  // Public RPCs are load-balanced: a node may not have the new code yet, so retry reads briefly.
  const read = async (fn: "owner" | "agent" | "token" | "reclaimDelay") => {
    for (let i = 0; ; i++) {
      try {
        return await publicClient.readContract({ address, abi: doziClaimsAbi, functionName: fn });
      } catch (e) {
        if (i >= 10) throw e;
        await new Promise((r) => setTimeout(r, 1_500));
      }
    }
  };
  const onchain = { owner: await read("owner"), agent: await read("agent"), token: await read("token"), reclaimDelay: (await read("reclaimDelay")).toString() };
  if (onchain.owner !== args[1] || onchain.agent !== args[2] || onchain.token !== token) {
    throw new Error(`constructor args mismatch: ${JSON.stringify(onchain)}`);
  }

  const tag = await verifyTx({ client: publicClient, hash });
  const tagged = !!tag?.codes.includes(config.ATTRIBUTION_TAG);

  const record = {
    contract: "DoziClaims",
    chainId: config.CHAIN_ID,
    address,
    deployTx: hash,
    deployTxUrl: explorerTx(config, hash),
    block: receipt.blockNumber.toString(),
    ...onchain,
    attribution: { tag: config.ATTRIBUTION_TAG, codes: tag?.codes ?? [], ok: tagged },
  };
  mkdirSync("deployments", { recursive: true });
  writeFileSync(`deployments/${config.CHAIN_ID}.json`, JSON.stringify(record, null, 2) + "\n");
  console.log(JSON.stringify(record, null, 2));
  if (!tagged) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
