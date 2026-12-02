import { randomBytes } from "node:crypto";
import { getAddress, isAddress, verifyTypedData, type Address, type Hex } from "viem";
import { joinTypedData } from "../joinTypedData";
import type { Db } from "./db";

export type InviteStatus = "pending" | "ready" | "added" | "cancelled";

export type Invite = {
  id: string;
  label: string;
  role: string;
  status: InviteStatus;
  address: Address | null;
  addedTx: string | null;
  createdAt: string;
  joinedAt: string | null;
  addedAt: string | null;
  /** Optional WhatsApp number (international format, digits only) for automatic claim links. */
  phone: string | null;
};

type Row = { id: string; label: string; role: string; status: InviteStatus; address: string | null; added_tx: string | null; created_at: string; joined_at: string | null; added_at: string | null; phone: string | null };
const fromRow = (r: Row): Invite => ({
  id: r.id,
  label: r.label,
  role: r.role,
  status: r.status,
  address: r.address ? getAddress(r.address) : null,
  addedTx: r.added_tx,
  createdAt: r.created_at,
  joinedAt: r.joined_at,
  addedAt: r.added_at,
  phone: r.phone,
});

export class InviteError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "InviteError";
  }
}

/** Owner creates an invite for a named maker, e.g. ("Mama Tola", "tailor"). */
export async function createInvite(db: Db, label: string, role: string, phone?: string): Promise<Invite> {
  const l = label.trim().slice(0, 60);
  const r = role.trim().toLowerCase().slice(0, 30);
  if (!l || !r) throw new InviteError("label and role are required");
  const p = phone?.replace(/[^\d]/g, "") || null;
  if (p && (p.length < 8 || p.length > 15)) throw new InviteError("phone must be an international number, e.g. 2348012345678");
  const id = `join_${randomBytes(9).toString("base64url")}`;
  await db.run("INSERT INTO invites (id, label, role, status, phone) VALUES (?, ?, ?, 'pending', ?)", [id, l, r, p]);
  return (await getInvite(db, id))!;
}

export async function getInvite(db: Db, id: string): Promise<Invite | undefined> {
  const r = await db.get<Row>("SELECT * FROM invites WHERE id = ?", [id]);
  return r && fromRow(r);
}

export async function listInvites(db: Db): Promise<Invite[]> {
  return (await db.all<Row>("SELECT * FROM invites ORDER BY created_at DESC")).map(fromRow);
}

/**
 * The maker accepted the invite with their embedded wallet. The signature proves they control
 * `address`; without it anyone holding the link could attach a different address.
 */
export async function acceptInvite(db: Db, id: string, address: string, signature: Hex): Promise<Invite> {
  const inv = await getInvite(db, id);
  if (!inv) throw new InviteError("invite not found", 404);
  if (inv.status === "cancelled") throw new InviteError("this invite was cancelled", 410);
  if (!isAddress(address)) throw new InviteError("bad address");
  const addr = getAddress(address);
  if (inv.status !== "pending") {
    if (inv.address === addr) return inv; // same maker opening the link again
    throw new InviteError("this invite was already used by another wallet", 409);
  }
  const ok = await verifyTypedData({ address: addr, signature, ...joinTypedData(inv.id, inv.label) }).catch(() => false);
  if (!ok) throw new InviteError("signature does not match the address", 401);
  const res = await db.run("UPDATE invites SET status = 'ready', address = ?, joined_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ? AND status = 'pending'", [addr, id]);
  if (res.changes !== 1) throw new InviteError("invite changed; try again", 409);
  return (await getInvite(db, id))!;
}

/** The owner added the maker as a payee on-chain. */
export async function markInviteAdded(db: Db, id: string, txHash: string): Promise<Invite> {
  const res = await db.run("UPDATE invites SET status = 'added', added_tx = ?, added_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ? AND status = 'ready'", [txHash, id]);
  if (res.changes !== 1) throw new InviteError("invite is not ready", 409);
  return (await getInvite(db, id))!;
}

export async function cancelInvite(db: Db, id: string): Promise<void> {
  await db.run("UPDATE invites SET status = 'cancelled' WHERE id = ? AND status IN ('pending','ready')", [id]);
}

/** Labels for payee addresses (receipts show labels, never other personal data). */
export async function payeeLabels(db: Db): Promise<Map<string, { label: string; role: string; phone: string | null }>> {
  const rows = await db.all<Row>("SELECT * FROM invites WHERE address IS NOT NULL AND status IN ('ready','added') ORDER BY created_at");
  return new Map(rows.map((r) => [r.address!.toLowerCase(), { label: r.label, role: r.role, phone: r.phone }]));
}
