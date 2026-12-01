import type { Address, Hash } from "viem";
import type { DoziPublicClient, TaggedWalletClient } from "../clients";
import { ADDRESSES } from "../config";
import { claimsFromReceipt, doziClaimsAbi, orderIdToBytes32, type ClaimRecord } from "../doziClaims";
import { ensureAllowance } from "../tokens";

export type PayeeShare = { address: Address; amount: bigint };

export type Payment = {
  orderId: string;
  orderIdHash: `0x${string}`;
  createHash: Hash;
  approvalHashes: Hash[];
  claims: ClaimRecord[];
  total: bigint;
};

export class PaymentError extends Error {
  constructor(message: string, readonly hash?: Hash) {
    super(message);
    this.name = "PaymentError";
  }
}

/**
 * pay — lock each payee's cNGN in DoziClaims for one order.
 * DoziClaims itself rejects unknown payees and repeated orders, so these hold even if the
 * off-chain guards are bypassed.
 *
 * `broadcastEvenIfReverting` skips the pre-flight simulation and sends with a fixed gas limit.
 * Use it only to prove on-chain that a duplicate order reverts.
 */
export async function pay(args: {
  publicClient: DoziPublicClient;
  walletClient: TaggedWalletClient;
  claimsAddress: Address;
  orderId: string;
  payees: PayeeShare[];
  broadcastEvenIfReverting?: boolean;
}): Promise<Payment> {
  const { publicClient, walletClient, claimsAddress, orderId, payees } = args;
  if (payees.length === 0) throw new PaymentError("no payees");
  const total = payees.reduce((sum, p) => sum + p.amount, 0n);
  const orderIdHash = orderIdToBytes32(orderId);
  const call = {
    address: claimsAddress,
    abi: doziClaimsAbi,
    functionName: "createClaims",
    args: [orderIdHash, payees.map((p) => p.address), payees.map((p) => p.amount)],
  } as const;

  const approvalHashes = await ensureAllowance(publicClient, walletClient, ADDRESSES.cngn, claimsAddress, total);

  let createHash: Hash;
  if (args.broadcastEvenIfReverting) {
    createHash = await walletClient.writeContract({ ...call, gas: 500_000n });
  } else {
    const { request } = await publicClient.simulateContract({ ...call, account: walletClient.account });
    createHash = await walletClient.writeContract(request);
  }

  const receipt = await publicClient.waitForTransactionReceipt({ hash: createHash });
  if (receipt.status !== "success") throw new PaymentError("createClaims reverted", createHash);

  return { orderId, orderIdHash, createHash, approvalHashes, claims: claimsFromReceipt(receipt, claimsAddress), total };
}
