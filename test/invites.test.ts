import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { joinTypedData } from "../lib/dozi/joinTypedData";
import { acceptInvite, cancelInvite, createInvite, InviteError, listInvites, markInviteAdded, payeeLabels } from "../lib/dozi/store/invites";
import { testDb } from "./helpers";

const maker = privateKeyToAccount(generatePrivateKey());
const other = privateKeyToAccount(generatePrivateKey());

test("invite: pending → ready (signed by the maker) → added", async () => {
  const db = await testDb();
  const inv = await createInvite(db, " Mama Tola ", "Tailor");
  assert.equal(inv.status, "pending");
  assert.equal(inv.label, "Mama Tola");
  assert.equal(inv.role, "tailor");
  assert.match(inv.id, /^join_[A-Za-z0-9_-]{12}$/);

  const sig = await maker.signTypedData(joinTypedData(inv.id, inv.label));
  const ready = await acceptInvite(db, inv.id, maker.address, sig);
  assert.equal(ready.status, "ready");
  assert.equal(ready.address, maker.address);
  // Opening the link again with the same wallet is fine.
  assert.equal((await acceptInvite(db, inv.id, maker.address, sig)).status, "ready");

  const added = await markInviteAdded(db, inv.id, "0xabc");
  assert.equal(added.status, "added");
  assert.deepEqual((await payeeLabels(db)).get(maker.address.toLowerCase()), { label: "Mama Tola", role: "tailor", phone: null });
});

test("invite can't be claimed with someone else's address or a reused link", async () => {
  const db = await testDb();
  const inv = await createInvite(db, "Rider", "rider");
  const wrong = await other.signTypedData(joinTypedData(inv.id, inv.label));
  await assert.rejects(acceptInvite(db, inv.id, maker.address, wrong), (e: unknown) => e instanceof InviteError && e.status === 401);
  // Signature for a different invite doesn't work either.
  const inv2 = await createInvite(db, "Rider", "rider");
  await assert.rejects(acceptInvite(db, inv.id, maker.address, await maker.signTypedData(joinTypedData(inv2.id, inv2.label))), /does not match/);

  await acceptInvite(db, inv.id, maker.address, await maker.signTypedData(joinTypedData(inv.id, inv.label)));
  await assert.rejects(acceptInvite(db, inv.id, other.address, await other.signTypedData(joinTypedData(inv.id, inv.label))), (e: unknown) => e instanceof InviteError && e.status === 409);
});

test("cancelled and unknown invites, and adding before ready", async () => {
  const db = await testDb();
  const inv = await createInvite(db, "Supplier", "supplier");
  await assert.rejects(markInviteAdded(db, inv.id, "0x1"), /not ready/);
  await cancelInvite(db, inv.id);
  await assert.rejects(acceptInvite(db, inv.id, maker.address, "0x" as never), (e: unknown) => e instanceof InviteError && e.status === 410);
  await assert.rejects(acceptInvite(db, "join_nope", maker.address, "0x" as never), (e: unknown) => e instanceof InviteError && e.status === 404);
  await assert.rejects(createInvite(db, " ", "x"), /required/);
  assert.equal((await listInvites(db)).length, 1);
});

test("invite phone is optional and normalised to digits", async () => {
  const db = await testDb();
  assert.equal((await createInvite(db, "A", "tailor", "+234 801 234 5678")).phone, "2348012345678");
  assert.equal((await createInvite(db, "B", "rider")).phone, null);
  await assert.rejects(createInvite(db, "C", "rider", "123"), /international/);
});
