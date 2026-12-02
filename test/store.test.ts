import { test } from "node:test";
import assert from "node:assert/strict";
import { eventsFor, kvGet, kvSet, logEvent, openDb } from "../lib/dozi/store/db";

test("store migrates and keeps an audit log and key-value cursor", async () => {
  const db = await openDb(":memory:");
  const tables = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'")).map((t) => t.name);
  for (const t of ["products", "invoices", "events", "kv"]) assert.ok(tables.includes(t), t);
  assert.equal(await kvGet(db, "cursor"), undefined);
  await kvSet(db, "cursor", "1");
  await kvSet(db, "cursor", "2");
  assert.equal(await kvGet(db, "cursor"), "2");
  await logEvent(db, null, "system.start", "booted", { big: 1n });
  assert.equal((await db.get<{ data: string }>("SELECT data FROM events"))!.data, '{"big":"1"}');
  assert.deepEqual(await eventsFor(db, "nope"), []);
});
