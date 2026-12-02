import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  price_usdt  TEXT NOT NULL,            -- decimal string, e.g. "1.20"
  cost_sheet  TEXT NOT NULL,            -- JSON: [{ payeeLabel, payeeAddress, ngnAmount }]
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id             TEXT PRIMARY KEY,
  product_id     TEXT NOT NULL REFERENCES products(id),
  customer_note  TEXT NOT NULL DEFAULT '',
  amount_atomic  TEXT NOT NULL,         -- exact USD₮ (atomic) the customer must send: price + unique dust
  status         TEXT NOT NULL CHECK (status IN ('open','paid','held','settled','rejected','failed')),
  pay_tx_hash    TEXT UNIQUE,
  payer          TEXT,
  order_id       TEXT UNIQUE,
  receipt        TEXT,                  -- JSON receipt once settled
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- An amount identifies exactly one open invoice.
CREATE UNIQUE INDEX IF NOT EXISTS invoices_open_amount ON invoices(amount_atomic) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id  TEXT REFERENCES invoices(id),
  kind        TEXT NOT NULL,            -- e.g. invoice.paid, guard.failed, order.held, order.settled
  reason      TEXT NOT NULL,
  data        TEXT,                     -- JSON
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS events_invoice ON events(invoice_id);

CREATE TABLE IF NOT EXISTS kv (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
`;

/** Open (and migrate) the Dozi store. Defaults to data/dozi.db; pass ":memory:" in tests. */
export function openDb(path = process.env.DOZI_DB ?? "data/dozi.db"): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  return db;
}

export type EventRow = { id: number; invoice_id: string | null; kind: string; reason: string; data: string | null; created_at: string };

/** Append to the audit log. Every decision Dozi makes goes through here. */
export function logEvent(db: Db, invoiceId: string | null, kind: string, reason: string, data?: unknown): void {
  db.prepare("INSERT INTO events (invoice_id, kind, reason, data) VALUES (?, ?, ?, ?)").run(
    invoiceId,
    kind,
    reason,
    data === undefined ? null : JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v)),
  );
}

export function eventsFor(db: Db, invoiceId: string): EventRow[] {
  return db.prepare("SELECT * FROM events WHERE invoice_id = ? ORDER BY id").all(invoiceId) as EventRow[];
}

export function kvGet(db: Db, key: string): string | undefined {
  return (db.prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined)?.value;
}

export function kvSet(db: Db, key: string, value: string): void {
  db.prepare("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}
