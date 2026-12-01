// Spike: 1 USDT -> cNGN on Textile FX (Celo mainnet), ERC-8021-tagged, then verifyTx.
// Run: npx tsx scripts/spikes/textile-swap.mts            (quote only, no tx)
//      npx tsx scripts/spikes/textile-swap.mts --execute  (approve + swap, spends ~1 USDT)
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { createPublicClient, createWalletClient, erc20Abi, formatUnits, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx, withAttribution } from "@celo/attribution-tags";

const API = "https://api.textilecredit.com/v2";
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const CNGN = "0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f";
const SELL = process.env.SWAP_USDT_ATOMIC ?? "1000000"; // 1 USDT (6 decimals), Textile minimum
const EXECUTE = process.argv.includes("--execute");

const { AGENT_PRIVATE_KEY, ATTRIBUTION_TAG } = process.env;
if (!AGENT_PRIVATE_KEY || !ATTRIBUTION_TAG) throw new Error("Set AGENT_PRIVATE_KEY and ATTRIBUTION_TAG in .env");

const account = privateKeyToAccount(AGENT_PRIVATE_KEY as Hex);
const pub = createPublicClient({ chain: celo, transport: http() });
const wallet = createWalletClient({ account, chain: celo, transport: http() }).extend(withAttribution(ATTRIBUTION_TAG));

async function api(path: string, body?: unknown, claim?: string) {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...(claim ? { "X-Rfq-Claim": claim } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(75_000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path} ${res.status}: ${JSON.stringify(json)}`);
  return json.data;
}

const pair = { chainId: 42220, sellToken: USDT, buyToken: CNGN, sellAmount: SELL };
const preview = await api("/rfq/preview", pair);
console.log(`preview: ${formatUnits(BigInt(SELL), 6)} USDT -> ${formatUnits(BigInt(preview.buyAmount), 6)} cNGN (fee ${formatUnits(BigInt(preview.feeAmount), 6)} USDT)`);
if (!EXECUTE) { console.log("quote only. Re-run with --execute to swap."); process.exit(0); }

const bal = await pub.readContract({ address: USDT, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
if (bal < BigInt(SELL)) throw new Error(`Need ${formatUnits(BigInt(SELL), 6)} USDT in ${account.address}, have ${formatUnits(bal, 6)}`);

// Keyless taker proof (EIP-712 TakerControl)
const nonce = `0x${randomBytes(32).toString("hex")}` as Hex;
const issuedAt = Date.now();
const signature = await account.signTypedData({
  domain: { name: "Textile Taker Control", version: "1", chainId: 42220 },
  types: { TakerControl: [
    { name: "taker", type: "address" }, { name: "chainId", type: "uint256" },
    { name: "nonce", type: "bytes32" }, { name: "issuedAt", type: "uint256" },
  ] },
  primaryType: "TakerControl",
  message: { taker: account.address, chainId: 42220n, nonce, issuedAt: BigInt(issuedAt) },
});

const rfq = await api("/rfq/request", { ...pair, taker: account.address, takerProof: { nonce, issuedAt, signature } });
if (rfq.status !== "quoted") throw new Error(`no quote: ${rfq.reason}`);
const { quote, transactions, rfqId, claimToken } = rfq;
console.log(`firm quote ${rfqId}: -> ${formatUnits(BigInt(quote.buyAmount), 6)} cNGN, expires ${new Date(Number(quote.expiresAt) * (String(quote.expiresAt).length > 11 ? 1 : 1000)).toISOString()}`);

const spender = quote.reactor as Hex;
const need = BigInt(quote.takerPays);
const allowance = await pub.readContract({ address: USDT, abi: erc20Abi, functionName: "allowance", args: [account.address, spender] });
if (allowance < need) {
  if (allowance > 0n) {
    const h = await wallet.writeContract({ address: USDT, abi: erc20Abi, functionName: "approve", args: [spender, 0n] });
    await pub.waitForTransactionReceipt({ hash: h });
  }
  const h = await wallet.sendTransaction({ to: transactions.approval.to, data: transactions.approval.data });
  await pub.waitForTransactionReceipt({ hash: h });
  console.log(`approved: https://celoscan.io/tx/${h}`);
}

const hash = await wallet.sendTransaction({ to: transactions.swap.to, data: transactions.swap.data, value: 0n });
const receipt = await pub.waitForTransactionReceipt({ hash });
console.log(`swap ${receipt.status}: https://celoscan.io/tx/${hash}`);
await api(`/rfq/${rfqId}/submit`, { txHash: hash }, claimToken).catch((e) => console.warn("submit:", e.message));

const decoded = await verifyTx({ client: pub, hash });
console.log(`tag check: ${decoded?.codes.includes(ATTRIBUTION_TAG) ? "OK" : "MISSING"}`);
