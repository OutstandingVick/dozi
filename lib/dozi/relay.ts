import type { Address, Hash, Hex } from "viem";
import type { Db } from "./store/db";

/**
 * Relay a maker's signed claim to DoziClaimsV2.claimWithSig. Everything that can be checked
 * without gas is checked first; the contract re-checks all of it on-chain anyway.
 */

export type OnchainClaim = { payee: Address; settled: boolean; amount: bigint };

export type RelayDeps = {
  db: Db;
  contract: Address;
  relayer: Address;
  now?: () => number;
  readClaim(claimId: bigint): Promise<OnchainClaim | undefined>;
  paused(): Promise<boolean>;
  /** EIP-712 check for the payee (EOA or ERC-1271). */
  verifySignature(args: { payee: Address; claimId: bigint; deadline: bigint; signature: Hex }): Promise<boolean>;
  /** Simulate claimWithSig from the relayer; throws with the revert reason. */
  simulate(args: { claimId: bigint; deadline: bigint; signature: Hex }): Promise<void>;
  send(args: { claimId: bigint; deadline: bigint; signature: Hex }): Promise<Hash>;
  waitFor(hash: Hash): Promise<"success" | "reverted">;
  tagCodes(hash: Hash): Promise<string[]>;
  attributionTag: string;
};

export class RelayError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "RelayError";
  }
}

export const RATE_LIMIT = { attempts: 3, windowMs: 10 * 60_000 };
export const MAX_DEADLINE_SECONDS = 24 * 3600;

async function record(db: Db, at: number, contract: Address, claimId: bigint, status: string, txHash?: Hash, error?: string) {
  // Stamped with the same clock the rate limit reads, so the window is consistent.
  await db.run("INSERT INTO relays (contract, claim_id, status, tx_hash, error, created_at) VALUES (?, ?, ?, ?, ?, ?)", [
    contract.toLowerCase(),
    claimId.toString(),
    status,
    txHash ?? null,
    error ?? null,
    new Date(at).toISOString(),
  ]);
}

export async function relayClaim(deps: RelayDeps, input: { claimId: bigint; deadline: bigint; signature: Hex }) {
  const { db, contract } = deps;
  const nowMs = deps.now?.() ?? Date.now();
  const now = Math.floor(nowMs / 1000);
  const id = input.claimId.toString();
  const key = contract.toLowerCase();

  // Rate limit per claim, and never relay a claim twice.
  const done = await db.get<{ tx_hash: string }>("SELECT tx_hash FROM relays WHERE contract = ? AND claim_id = ? AND status IN ('sent','confirmed') LIMIT 1", [key, id]);
  if (done) throw new RelayError(`claim already relayed in ${done.tx_hash}`, 409);
  const since = new Date(nowMs - RATE_LIMIT.windowMs).toISOString();
  const recent = await db.get<{ n: number }>("SELECT COUNT(*) n FROM relays WHERE contract = ? AND claim_id = ? AND created_at >= ?", [key, id, since]);
  if (Number(recent?.n ?? 0) >= RATE_LIMIT.attempts) throw new RelayError("too many attempts for this claim; try again in a few minutes", 429);

  const reject = async (message: string, status: number): Promise<never> => {
    await record(db, nowMs, contract, input.claimId, "rejected", undefined, message);
    throw new RelayError(message, status);
  };

  if (input.deadline <= BigInt(now)) await reject("signature expired; sign again", 400);
  if (input.deadline > BigInt(now + MAX_DEADLINE_SECONDS)) await reject("deadline too far in the future", 400);
  const claim = await deps.readClaim(input.claimId);
  if (!claim) await reject("no such claim", 404);
  if (claim!.settled) await reject("this payment has already been claimed", 409);
  if (await deps.paused()) await reject("claims are paused by the seller", 423);
  const ok = await deps.verifySignature({ payee: claim!.payee, claimId: input.claimId, deadline: input.deadline, signature: input.signature }).catch(() => false);
  if (!ok) await reject("signature is not from this claim's payee", 401);
  try {
    await deps.simulate(input);
  } catch (e) {
    await reject(`simulation failed: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`, 422);
  }

  const hash = await deps.send(input);
  await record(db, nowMs, contract, input.claimId, "sent", hash);
  const status = await deps.waitFor(hash);
  await db.run("UPDATE relays SET status = ? WHERE tx_hash = ?", [status === "success" ? "confirmed" : "reverted", hash]);
  const codes = await deps.tagCodes(hash).catch(() => [] as string[]);
  return { hash, status, payee: claim!.payee, amount: claim!.amount, tagged: codes.includes(deps.attributionTag), codes };
}
