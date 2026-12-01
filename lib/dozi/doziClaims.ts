import { getContract, keccak256, parseEventLogs, toHex, type Address, type Hash, type Hex, type TransactionReceipt } from "viem";
import { doziClaimsAbi } from "./abi/doziClaims";
import type { DoziPublicClient, TaggedWalletClient } from "./clients";

export { doziClaimsAbi };

/** Order ids are human strings off-chain and keccak256(utf8) on-chain. */
export function orderIdToBytes32(orderId: string): Hex {
  if (!orderId.trim()) throw new Error("orderId is empty");
  return keccak256(toHex(orderId));
}

export function doziClaims(address: Address, publicClient: DoziPublicClient, walletClient?: TaggedWalletClient) {
  return getContract({
    address,
    abi: doziClaimsAbi,
    client: walletClient ? { public: publicClient, wallet: walletClient } : publicClient,
  });
}

export type ClaimRecord = {
  claimId: bigint;
  orderId: Hex;
  payee: Address;
  amount: bigint;
};

/** Read the ClaimCreated events out of a createClaims receipt. */
export function claimsFromReceipt(receipt: TransactionReceipt, address: Address): ClaimRecord[] {
  return parseEventLogs({ abi: doziClaimsAbi, logs: receipt.logs, eventName: "ClaimCreated" })
    .filter((log) => log.address.toLowerCase() === address.toLowerCase())
    .map((log) => ({
      claimId: log.args.claimId,
      orderId: log.args.orderId,
      payee: log.args.payee,
      amount: log.args.amount,
    }));
}

export type ReadClaims = {
  isPayee(payee: Address): Promise<boolean>;
  orderPaid(orderId: Hex): Promise<boolean>;
};

/** Narrow read-only view, used by guards (easy to fake in tests). */
export function readClaims(address: Address, publicClient: DoziPublicClient): ReadClaims {
  const c = doziClaims(address, publicClient);
  return {
    isPayee: (payee) => c.read.isPayee([payee]),
    orderPaid: (orderId) => c.read.orderPaid([orderId]),
  };
}

export type { Hash };
