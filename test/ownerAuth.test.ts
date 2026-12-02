import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { ownerActionMessage } from "../lib/dozi/ownerAction";
import { OwnerAuthError, requireOwner } from "../lib/dozi/ownerAuth";

const owner = privateKeyToAccount(generatePrivateKey());
const intruder = privateKeyToAccount(generatePrivateKey());
const NOW = 1_900_000_000_000;

test("owner actions need the owner's fresh signature over the exact action and payload", async () => {
  const payload = { label: "Mama Tola", role: "tailor" };
  const sig = await owner.signMessage({ message: ownerActionMessage("createInvite", payload, NOW) });
  await requireOwner({ owner: owner.address, action: "createInvite", payload, issuedAt: NOW, signature: sig, now: NOW + 1000 });

  const is = (status: number) => (e: unknown) => e instanceof OwnerAuthError && e.status === status;
  await assert.rejects(requireOwner({ owner: owner.address, action: "createInvite", payload, issuedAt: NOW, signature: await intruder.signMessage({ message: ownerActionMessage("createInvite", payload, NOW) }), now: NOW }), is(403));
  await assert.rejects(requireOwner({ owner: owner.address, action: "createInvite", payload: { ...payload, label: "Someone else" }, issuedAt: NOW, signature: sig, now: NOW }), is(403));
  await assert.rejects(requireOwner({ owner: owner.address, action: "saveProduct", payload, issuedAt: NOW, signature: sig, now: NOW }), is(403));
  await assert.rejects(requireOwner({ owner: owner.address, action: "createInvite", payload, issuedAt: NOW, signature: sig, now: NOW + 6 * 60_000 }), is(401));
});
