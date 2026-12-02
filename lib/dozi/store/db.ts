import { createClient, type Client, type InArgs, type Transaction } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Dozi's store: a small async interface over libSQL. The same code runs against a local file
 * (tests, offline dev) and a hosted Turso database (the deployed app and the local watcher).
 */
export interface Db {
  run(sql: string, args?: InArgs): Promise<{ changes: number }>;
  get<T>(sql: string, args?: InArgs): Promise<T | undefined>;
  all<T>(sql: string, args?: InArgs): Promise<T[]>;
  /** Run `fn` atomically: everything it writes commits together or not at all. */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): void;
}

type Exec = Client | Transaction;

function wrap(exec: Exec, client: Client | undefined): Db {
  const rows = async <T>(sql: string, args?: InArgs) => (await exec.execute({ sql, args: args ?? [] })).rows as unknown as T[];
  return {
    run: async (sql, args) => ({ changes: (await exec.execute({ sql, args: args ?? [] })).rowsAffected }),
    get: async (sql, args) => (await rows<never>(sql, args))[0],
    all: rows,
    async tx(fn) {
      if (!client) return fn(this); // already inside a transaction
      const t = await client.transaction("write");
      try {
        const out = await fn(wrap(t, undefined));
        await t.commit();
        return out;
      } catch (e) {
        await t.rollback().catch(() => undefined);
        throw e;
      } finally {
        t.close();
      }
    },
    close: () => client?.close(),
  };
}

/**
 * Versioned migrations. Append new entries; never edit an applied one. Each runs once, in a
 * transaction, and is recorded in schema_migrations, so a hosted DB can be upgraded safely.
 */
export const MIGRATIONS: { version: number; name: string; statements: string[] }[] = [
  { version: 1, name: "phase 2 store: products, invoices, events, kv", statements: [] },
  {
    version: 2,
    name: "gasless claim relays",
    statements: [
      `CREATE TABLE IF NOT EXISTS relays (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        contract    TEXT NOT NULL,
        claim_id    TEXT NOT NULL,
        status      TEXT NOT NULL CHECK (status IN ('rejected','sent','confirmed','reverted')),
        tx_hash     TEXT,
        error       TEXT,
        created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      )`,
      `CREATE INDEX IF NOT EXISTS relays_claim ON relays(contract, claim_id, created_at)`,
    ],
  },
  {
    version: 3,
    name: "maker invites",
    statements: [
      `CREATE TABLE IF NOT EXISTS invites (
        id          TEXT PRIMARY KEY,
        label       TEXT NOT NULL,
        role        TEXT NOT NULL,
        status      TEXT NOT NULL CHECK (status IN ('pending','ready','added','cancelled')),
        address     TEXT,
        added_tx    TEXT,
        created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        joined_at   TEXT,
        added_at    TEXT
      )`,
    ],
  },
  { version: 4, name: "maker phone for WhatsApp claim links", statements: [`ALTER TABLE invites ADD COLUMN phone TEXT`] },
];

const SCHEMA_V1 = [
  `CREATE TABLE IF NOT EXISTS products (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    price_usdt  TEXT NOT NULL,
    cost_sheet  TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id             TEXT PRIMARY KEY,
    product_id     TEXT NOT NULL REFERENCES products(id),
    customer_note  TEXT NOT NULL DEFAULT '',
    amount_atomic  TEXT NOT NULL,
    status         TEXT NOT NULL CHECK (status IN ('open','paid','held','settled','rejected','failed')),
    pay_tx_hash    TEXT UNIQUE,
    payer          TEXT,
    order_id       TEXT UNIQUE,
    receipt        TEXT,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS invoices_open_amount ON invoices(amount_atomic) WHERE status = 'open'`,
  `CREATE TABLE IF NOT EXISTS events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id  TEXT REFERENCES invoices(id),
    kind        TEXT NOT NULL,
    reason      TEXT NOT NULL,
    data        TEXT,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`,
  `CREATE INDEX IF NOT EXISTS events_invoice ON events(invoice_id)`,
  `CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
];
MIGRATIONS[0].statements = SCHEMA_V1;

async function migrate(client: Client): Promise<number[]> {
  await client.execute(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
  );
  const done = new Set((await client.execute("SELECT version FROM schema_migrations")).rows.map((r) => Number(r.version)));
  const applied: number[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.version)) continue;
    await client.batch(
      [...m.statements.map((sql) => ({ sql, args: [] })), { sql: "INSERT INTO schema_migrations (version, name) VALUES (?, ?)", args: [m.version, m.name] }],
      "write",
    );
    applied.push(m.version);
  }
  return applied;
}

/**
 * Where the store lives. Hosted when TURSO_DATABASE_URL is set (the deployed app and the local
 * watcher share it); otherwise a local file (DOZI_DB, default data/dozi.db). Tests pass ":memory:".
 */
export function storeTarget(env: Record<string, string | undefined> = process.env): { url: string; authToken?: string; hosted: boolean } {
  if (env.TURSO_DATABASE_URL) return { url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN, hosted: true };
  return { url: env.DOZI_DB ?? "data/dozi.db", hosted: false };
}

/** Open (and migrate) a store. `path` is a file path, ":memory:", or a libsql:// / https:// URL. */
export async function openDb(path?: string, authToken?: string): Promise<Db> {
  if (path === undefined) ({ url: path, authToken } = storeTarget());
  const remote = /^(libsql|https?|wss?):\/\//.test(path);
  if (!remote && path !== ":memory:") mkdirSync(dirname(path.replace(/^file:/, "")), { recursive: true });
  const client = createClient({ url: remote || path === ":memory:" || path.startsWith("file:") ? path : `file:${path}`, authToken });
  if (!remote) await client.execute("PRAGMA foreign_keys = ON");
  await migrate(client);
  return wrap(client, client);
}

export type EventRow = { id: number; invoice_id: string | null; kind: string; reason: string; data: string | null; created_at: string };

const json = (data: unknown) => JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v));

/** Append to the audit log. Every decision Dozi makes goes through here. */
export async function logEvent(db: Db, invoiceId: string | null, kind: string, reason: string, data?: unknown): Promise<void> {
  await db.run("INSERT INTO events (invoice_id, kind, reason, data) VALUES (?, ?, ?, ?)", [invoiceId, kind, reason, data === undefined ? null : json(data)]);
}

export function eventsFor(db: Db, invoiceId: string): Promise<EventRow[]> {
  return db.all<EventRow>("SELECT * FROM events WHERE invoice_id = ? ORDER BY id", [invoiceId]);
}

export async function kvGet(db: Db, key: string): Promise<string | undefined> {
  return (await db.get<{ value: string }>("SELECT value FROM kv WHERE key = ?", [key]))?.value;
}

export async function kvSet(db: Db, key: string, value: string): Promise<void> {
  await db.run("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [key, value]);
}
