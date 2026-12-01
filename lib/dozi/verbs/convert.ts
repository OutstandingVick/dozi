import { formatUnits, type Hash } from "viem";
import type { DoziPublicClient, TaggedWalletClient } from "../clients";
import { ADDRESSES } from "../config";
import type { TextileClient } from "../textile";
import { balanceOf, ensureAllowance } from "../tokens";
import { assertNotExpired, type Quote } from "./quote";

export type Conversion = {
  swapHash: Hash;
  approvalHashes: Hash[];
  usdtIn: bigint;
  /** cNGN that actually arrived in the agent wallet, measured by balance delta. */
  cngnReceived: bigint;
  rate: string;
  rfqId: string;
};

export class ConversionError extends Error {
  constructor(message: string, readonly hash?: Hash) {
    super(message);
    this.name = "ConversionError";
  }
}

/**
 * convert — execute a firm Textile quote: approve exactly `takerPays` USD₮ to the reactor,
 * broadcast the swap transaction exactly as Textile returned it, and confirm the cNGN arrived.
 * Every transaction goes through the tagged wallet client.
 */
export async function convert(args: {
  publicClient: DoziPublicClient;
  walletClient: TaggedWalletClient;
  textile: TextileClient;
  quote: Quote;
}): Promise<Conversion> {
  const { publicClient, walletClient, textile, quote } = args;
  const firm = quote.firm;
  if (!firm) throw new ConversionError("convert needs a firm quote (quote() with an account), not a preview");
  const me = walletClient.account.address;

  if (firm.swap.to.toLowerCase() !== firm.reactor.toLowerCase() || firm.reactor.toLowerCase() !== ADDRESSES.textileReactor.toLowerCase()) {
    throw new ConversionError(`unexpected swap target ${firm.swap.to}; expected the Textile reactor ${ADDRESSES.textileReactor}`);
  }
  if (BigInt(firm.swap.value) !== 0n) throw new ConversionError("swap must not send native value");

  const usdtBalance = await balanceOf(publicClient, ADDRESSES.usdt, me);
  if (usdtBalance < quote.usdtIn) {
    throw new ConversionError(`need ${formatUnits(quote.usdtIn, 6)} USD₮, wallet has ${formatUnits(usdtBalance, 6)}`);
  }

  const approvalHashes = await ensureAllowance(publicClient, walletClient, ADDRESSES.usdt, firm.reactor, quote.usdtIn);
  assertNotExpired(quote);

  const cngnBefore = await balanceOf(publicClient, ADDRESSES.cngn, me);
  const swapHash = await walletClient.sendTransaction({ to: firm.swap.to, data: firm.swap.data, value: 0n });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: swapHash });
  if (receipt.status !== "success") throw new ConversionError("swap reverted", swapHash);

  // Reconciliation also happens on-chain, so a failed submit is not fatal.
  await textile.submit(firm.rfqId, swapHash, firm.claimToken).catch(() => undefined);

  const cngnReceived = (await balanceOf(publicClient, ADDRESSES.cngn, me)) - cngnBefore;
  if (cngnReceived < quote.cngnOut) {
    throw new ConversionError(`received ${cngnReceived} cNGN, quote promised ${quote.cngnOut}`, swapHash);
  }

  return { swapHash, approvalHashes, usdtIn: quote.usdtIn, cngnReceived, rate: quote.rate, rfqId: firm.rfqId };
}
