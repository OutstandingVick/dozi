/**
 * Demo proof: DoziClaims itself rejects a payee that is not on the owner's allowlist.
 *
 *   npx tsx scripts/prove-unlisted.ts --bypass-guards            send it (you run this)
 *   npx tsx scripts/prove-unlisted.ts                            dry run: checks only, sends nothing
 *
 * Sends one createClaims (through the tagged wallet client) for a fresh order to a fresh random
 * address for 1 atomic unit of cNGN, skipping every off-chain guard and the pre-flight simulation,
 * so the only thing that can stop it is the contract. DoziClaims checks the allowlist before it
 * pulls any tokens, so it reverts with NotPayee and nothing moves; no approval is sent.
 * Writes proofs/unlisted-payee.json with the tx hash, decoded error and verifyTx result.
 * --bypass-guards exists only in this script.
 */
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { decodeErrorResult, type Hash } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { verifyTx } from "@celo/attribution-tags";
import { createDoziClients } from "../lib/dozi/clients";
import { explorerTx, loadConfig } from "../lib/dozi/config";
import { doziClaimsAbi, orderIdToBytes32, readClaims } from "../lib/dozi/doziClaims";

async function main() {
  const config = loadConfig();
  if (config.AGENT_MODE !== "eoa") throw new Error("run this proof with AGENT_MODE=eoa");
  const claimsAddress = config.DOZI_CLAIMS_ADDRESS;
  if (!claimsAddress) throw new Error("set DOZI_CLAIMS_ADDRESS");
  const send = process.argv.includes("--bypass-guards");
  const { publicClient, walletClient, account } = createDoziClients(config);

  const stranger = privateKeyToAccount(generatePrivateKey()).address; // nobody's: key is discarded
  const orderId = `PROOF-UNLISTED-${Date.now()}`;
  const reader = readClaims(claimsAddress, publicClient);
  const listed = await reader.isPayee(stranger);

  console.log(`DoziClaims ${claimsAddress}\nagent ${account.address}\nunlisted payee ${stranger} (isPayee: ${listed})\norder ${orderId}`);
  if (listed) throw new Error("the random address is somehow allowlisted; run again");
  if (!send) {
    console.log("dry run: guards skipped only with --bypass-guards. Nothing was sent.");
    return;
  }

  // Fixed gas: no simulation, so the transaction is mined and the revert is on-chain.
  const reverted: Hash = await walletClient.writeContract({
    address: claimsAddress,
    abi: doziClaimsAbi,
    functionName: "createClaims",
    args: [orderIdToBytes32(orderId), [stranger], [1n]],
    gas: 200_000n,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: reverted });
  // Re-run the call at the revert block to read the custom error.
  let reason = "reverted";
  try {
    await publicClient.call({ to: claimsAddress, data: (await publicClient.getTransaction({ hash: reverted })).input, account: account.address, blockNumber: receipt.blockNumber });
  } catch (err) {
    let data: Hash | undefined;
    for (let e: unknown = err; e && !data; e = (e as { cause?: unknown }).cause) data = (e as { data?: Hash }).data;
    if (data) reason = decodeErrorResult({ abi: doziClaimsAbi, data }).errorName;
  }
  const tag = await verifyTx({ client: publicClient, hash: reverted });
  const proof = {
    claim: "DoziClaims rejects createClaims for an address that is not on the owner's allowlist",
    contract: claimsAddress,
    orderId,
    unlistedPayee: stranger,
    revertedTx: reverted,
    revertedTxUrl: explorerTx(config, reverted),
    status: receipt.status,
    error: reason,
    attribution: { tag: config.ATTRIBUTION_TAG, codes: tag?.codes ?? [], ok: !!tag?.codes.includes(config.ATTRIBUTION_TAG) },
  };
  mkdirSync("proofs", { recursive: true });
  writeFileSync("proofs/unlisted-payee.json", JSON.stringify(proof, null, 2) + "\n");
  console.log(JSON.stringify(proof, null, 2));
  if (receipt.status !== "reverted" || !proof.attribution.ok) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message.split("\n")[0] : e);
  process.exit(1);
});
