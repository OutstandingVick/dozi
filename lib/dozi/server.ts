import "server-only";
import { privateKeyToAccount } from "viem/accounts";
import type { Address } from "viem";
import { openDb, type Db } from "./store/db";
import { readSessionRecord } from "./altanaStore";

let db: Db | undefined;

/** Shared store handle for server components and route handlers (local only: SQLite file). */
export function serverDb(): Db {
  db ??= openDb();
  return db;
}

/** The agent wallet customers pay into. AGENT_ADDRESS wins; otherwise derived from AGENT_PRIVATE_KEY. */
export function agentAddress(): Address {
  const explicit = process.env.AGENT_ADDRESS;
  if (explicit) return explicit as Address;
  // Altana mode: customers pay the owner's passkey wallet, which the session acts for.
  if (process.env.AGENT_MODE === "altana") {
    const rec = readSessionRecord();
    if (rec && !rec.revokedAt) return rec.walletAddress;
  }
  const key = process.env.AGENT_PRIVATE_KEY?.trim().split(/\s+/)[0];
  if (!key) throw new Error("set AGENT_ADDRESS or AGENT_PRIVATE_KEY");
  return privateKeyToAccount(key as `0x${string}`).address;
}
