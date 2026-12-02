import { test } from "node:test";
import assert from "node:assert/strict";
import { eventsFor, kvGet, kvSet, logEvent, openDb } from "../lib/dozi/store/db";

test("store migrates and keeps an audit log and key-value cursor", () => {
  const db = openDb(":memory:");
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((t) => t.name);
  for (const t of ["products", "invoices", "events", "kv"]) assert.ok(tables.includes(t), t);
  assert.equal(kvGet(db, "cursor"), undefined);
  kvSet(db, "cursor", "1");
  kvSet(db, "cursor", "2");
  assert.equal(kvGet(db, "cursor"), "2");
  logEvent(db, null, "system.start", "booted", { big: 1n });
  assert.equal((db.prepare("SELECT data FROM events").get() as { data: string }).data, '{"big":"1"}');
  assert.deepEqual(eventsFor(db, "nope"), []);
});
