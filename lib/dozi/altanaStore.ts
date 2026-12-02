import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getAddress, isAddress, isHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

/**
 * The granted Altana session as Dozi stores it: Altana's serialized session (no key material)
 * plus the grant/revoke record. The session private key lives only in ALTANA_SESSION_KEY.
 */
export type SessionRecord = {
  walletAddress: Address;
  publicKey: Hex;
  permissions: { calls?: readonly unknown[]; spend?: readonly { limit: string; period: string; token?: Address }[] };
  expiry: number;
  keyId: Hex;
  grantTx?: Hex;
  grantedAt: string;
  revokedAt?: string;
  revokeTx?: Hex;
};

export const sessionFile = (env: Record<string, string | undefined> = process.env) => env.ALTANA_SESSION_FILE ?? "data/altana-session.json";

export function readSessionRecord(env: Record<string, string | undefined> = process.env): SessionRecord | undefined {
  const f = sessionFile(env);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as SessionRecord) : undefined;
}

function write(rec: SessionRecord, env: Record<string, string | undefined>) {
  const f = sessionFile(env);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(rec, null, 2) + "\n");
}

/** The agent's session key, public half only (safe to show and send to the browser). */
export function sessionKeyInfo(env: Record<string, string | undefined> = process.env): { address: Address; publicKey: Hex } | undefined {
  const key = env.ALTANA_SESSION_KEY?.trim().split(/\s+/)[0];
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return undefined;
  const acct = privateKeyToAccount(key as Hex);
  return { address: acct.address, publicKey: acct.publicKey };
}

/**
 * Store a session granted in the browser. Refuses one whose public key isn't Dozi's own session
 * key: the agent could never sign for it.
 */
export function saveGrantedSession(input: unknown, env: Record<string, string | undefined> = process.env): SessionRecord {
  const mine = sessionKeyInfo(env);
  if (!mine) throw new Error("ALTANA_SESSION_KEY is not set; run scripts/altana-grant.ts first");
  const s = input as Partial<SessionRecord>;
  if (!s.walletAddress || !isAddress(s.walletAddress)) throw new Error("bad walletAddress");
  if (!s.publicKey || !isHex(s.publicKey) || s.publicKey.toLowerCase() !== mine.publicKey.toLowerCase()) throw new Error("session is not for Dozi's session key");
  if (!s.keyId || !isHex(s.keyId)) throw new Error("bad keyId");
  if (typeof s.expiry !== "number" || s.expiry * 1000 <= Date.now()) throw new Error("bad or past expiry");
  const rec: SessionRecord = {
    walletAddress: getAddress(s.walletAddress),
    publicKey: s.publicKey,
    permissions: s.permissions ?? {},
    expiry: s.expiry,
    keyId: s.keyId,
    grantTx: s.grantTx && isHex(s.grantTx) ? s.grantTx : undefined,
    grantedAt: new Date().toISOString(),
  };
  write(rec, env);
  return rec;
}

export function markRevoked(revokeTx: Hex | undefined, env: Record<string, string | undefined> = process.env): SessionRecord {
  const rec = readSessionRecord(env);
  if (!rec) throw new Error("no session to revoke");
  const next = { ...rec, revokedAt: new Date().toISOString(), revokeTx };
  write(next, env);
  return next;
}
