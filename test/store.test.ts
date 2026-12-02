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

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MIGRATIONS, storeTarget } from "../lib/dozi/store/db";

test("migrations are recorded once and re-opening is a no-op", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "dozi-db-")), "t.db");
  const a = await openDb(file);
  await kvSet(a, "k", "v");
  a.close();
  const b = await openDb(`file:${file}`);
  const versions = (await b.all<{ version: number }>("SELECT version FROM schema_migrations ORDER BY version")).map((r) => Number(r.version));
  assert.deepEqual(versions, MIGRATIONS.map((m) => m.version));
  assert.equal(await kvGet(b, "k"), "v");
  b.close();
});

test("store target: hosted Turso when configured, local file otherwise", () => {
  assert.deepEqual(storeTarget({ TURSO_DATABASE_URL: "libsql://dozi.turso.io", TURSO_AUTH_TOKEN: "t" }), { url: "libsql://dozi.turso.io", authToken: "t", hosted: true });
  assert.deepEqual(storeTarget({}), { url: "data/dozi.db", hosted: false });
  assert.deepEqual(storeTarget({ DOZI_DB: "x.db" }), { url: "x.db", hosted: false });
});

test("a failing transaction rolls back everything it wrote", async () => {
  const db = await openDb(":memory:");
  await assert.rejects(
    db.tx(async (tx) => {
      await kvSet(tx, "a", "1");
      throw new Error("boom");
    }),
    /boom/,
  );
  assert.equal(await kvGet(db, "a"), undefined);
});

test("copyStore moves every table and is safe to re-run", async () => {
  const { copyStore } = await import("../lib/dozi/store/copy");
  const { createProduct } = await import("../lib/dozi/store/products");
  const { createInvoice } = await import("../lib/dozi/store/invoices");
  const src = await openDb(":memory:");
  await createProduct(src, { id: "p", name: "P", priceUsdt: "1", costSheet: [{ payeeLabel: "a", payeeAddress: "0x84aF458CD8F79503ececc815F157208503fc6436", ngnAmount: "1" }] });
  const inv = await createInvoice(src, "p", "hi");
  await logEvent(src, inv.id, "invoice.created", "x");
  await kvSet(src, "watcher.lastBlock", "42");

  const dst = await openDb(":memory:");
  const dry = await copyStore(src, dst, { dryRun: true });
  assert.equal(dry.invoices.inserted, 0);
  assert.equal((await dst.all("SELECT * FROM invoices")).length, 0);

  const first = await copyStore(src, dst);
  assert.deepEqual(Object.values(first).map((r) => r.inserted), [1, 1, 1, 1]);
  const again = await copyStore(src, dst);
  assert.deepEqual(Object.values(again).map((r) => r.inserted), [0, 0, 0, 0]);
  assert.equal((await dst.get<{ customer_note: string }>("SELECT customer_note FROM invoices"))!.customer_note, "hi");
  assert.equal(await kvGet(dst, "watcher.lastBlock"), "42");
});
