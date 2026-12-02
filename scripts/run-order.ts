/**
 * Run one order end to end: guards -> quote -> convert -> pay -> receipt.
 *
 *   npx tsx scripts/run-order.ts [orders/sample.json] --dry-run        guards + preview quote only, sends nothing
 *   npx tsx scripts/run-order.ts [orders/sample.json]                  convert + createClaims
 *       --claim            also claim the first payee's share with PAYEE_<ROLE>_PRIVATE_KEY (proves payee-only claim)
 *       --prove-duplicate  then re-send createClaims for the same order without simulation (must revert on-chain)
 *       --resume swap=0x..[,usdtApprove=0x..][,cngnApprove=0x..]
 *                          finish an order whose conversion already succeeded: skip quote/convert and rebuild
 *                          the conversion from the swap tx's on-chain transfers (no second swap)
 *
 * Writes receipts/<orderId>.json. Exits non-zero if any guard fails or any tx is missing the attribution tag.
 */
import "dotenv/config";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { erc20Abi, http, parseEventLogs, type Hash, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  checkCostSheet,
  checkFundsCover,
  checkNotDuplicate,
  checkPayeesAllowlisted,
  checkRate,
  convert,
  envReferenceRate,
  pay,
  quote,
  receipt,
  type Conversion,
  type ExtraTx,
  type GuardResult,
  type Quote,
} from "../lib/dozi";
import { effectiveRate } from "../lib/dozi/verbs/quote";
import type { DoziPublicClient } from "../lib/dozi/clients";
import {
  createDoziClients,
  createTaggedWalletClient,
} from "../lib/dozi/clients";
import { ADDRESSES, chainOf, explorerTx, loadConfig } from "../lib/dozi/config";
import { doziClaimsAbi, readClaims } from "../lib/dozi/doziClaims";
import { parseOrder, payeeShares } from "../lib/dozi/order";
import { createTextileClient } from "../lib/dozi/textile";
import { decimalsOf } from "../lib/dozi/tokens";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const orderPath = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--resume") ?? "orders/sample.json";

function resumeArgs(): Record<string, Hash> | undefined {
  const i = args.indexOf("--resume");
  if (i < 0) return undefined;
  const pairs = (args[i + 1] ?? "")
    .split(",")
    .map((kv) => kv.split("=") as [string, string]);
  const out = Object.fromEntries(
    pairs.filter(([k, v]) => k && /^0x[0-9a-fA-F]{64}$/.test(v ?? "")),
  ) as Record<string, Hash>;
  if (!out.swap) throw new Error("--resume needs swap=0x<64 hex>");
  return out;
}

/** Rebuild a Conversion from a mined Textile swap: USD₮ the agent sent, cNGN it received. */
async function conversionFromSwap(
  client: DoziPublicClient,
  agent: `0x${string}`,
  swap: Hash,
  usdtApprove: Hash | undefined,
  d: { usdt: number; cngn: number },
): Promise<Conversion> {
  const r = await client.getTransactionReceipt({ hash: swap });
  if (r.status !== "success") throw new Error(`swap ${swap} did not succeed`);
  if (r.from.toLowerCase() !== agent.toLowerCase())
    throw new Error(`swap ${swap} was not sent by the agent`);
  if (r.to?.toLowerCase() !== ADDRESSES.textileReactor.toLowerCase())
    throw new Error(`swap ${swap} is not a Textile reactor call`);
  const transfers = parseEventLogs({
    abi: erc20Abi,
    logs: r.logs,
    eventName: "Transfer",
  });
  const sum = (
    token: string,
    pick: (t: (typeof transfers)[number]) => boolean,
  ) =>
    transfers
      .filter((t) => t.address.toLowerCase() === token.toLowerCase() && pick(t))
      .reduce((a, t) => a + t.args.value, 0n);
  const usdtIn = sum(
    ADDRESSES.usdt,
    (t) => t.args.from.toLowerCase() === agent.toLowerCase(),
  );
  const cngnReceived = sum(
    ADDRESSES.cngn,
    (t) => t.args.to.toLowerCase() === agent.toLowerCase(),
  );
  return {
    swapHash: swap,
    approvalHashes: usdtApprove ? [usdtApprove] : [],
    usdtIn,
    cngnReceived,
    rate: effectiveRate(usdtIn, cngnReceived, d),
    rfqId: "resumed-from-chain",
  };
}

function report(results: GuardResult[]) {
  for (const r of results)
    console.log(`  ${r.ok ? "✔" : "✖"} ${r.guard}: ${r.detail}`);
  return results.every((r) => r.ok);
}

async function main() {
  const config = loadConfig();
  const dryRun = flag("--dry-run");
  const { publicClient, walletClient, account } = createDoziClients(config);
  const textile = createTextileClient();
  const order = parseOrder(JSON.parse(readFileSync(orderPath, "utf8")));
  const decimals = {
    usdt: await decimalsOf(publicClient, ADDRESSES.usdt),
    cngn: await decimalsOf(publicClient, ADDRESSES.cngn),
  };
  const shares = payeeShares(order, decimals.cngn);
  const cngnOut = shares.reduce((s, p) => s + p.amount, 0n);
  const referenceRate = envReferenceRate(config.REFERENCE_NGN_PER_USDT);

  console.log(
    `Dozi · order ${order.orderId} · agent ${account.address} · chain ${config.CHAIN_ID}${dryRun ? " · DRY RUN" : ""}`,
  );

  // 1. Guards that need no quote.
  console.log("guards:");
  const pre: GuardResult[] = [checkCostSheet(order, decimals.cngn)];
  if (config.DOZI_CLAIMS_ADDRESS) {
    const reader = readClaims(config.DOZI_CLAIMS_ADDRESS, publicClient);
    pre.push(await checkNotDuplicate(reader, order.orderId));
    pre.push(
      await checkPayeesAllowlisted(
        reader,
        shares.map((s) => s.address),
      ),
    );
  } else {
    pre.push({
      guard: "duplicate-order",
      ok: dryRun,
      detail: "DOZI_CLAIMS_ADDRESS not set (skipped in dry run)",
    });
    pre.push({
      guard: "payee-allowlist",
      ok: dryRun,
      detail: "DOZI_CLAIMS_ADDRESS not set (skipped in dry run)",
    });
  }

  const resume = resumeArgs();
  if (resume) {
    const conversion = await conversionFromSwap(
      publicClient,
      account.address,
      resume.swap,
      resume.usdtApprove,
      decimals,
    );
    console.log(
      `resume: swap ${resume.swap} sent ${conversion.usdtIn} atomic USD₮, received ${conversion.cngnReceived} atomic cNGN (rate ${conversion.rate})`,
    );
    if (conversion.cngnReceived < cngnOut)
      throw new Error(
        `swap received ${conversion.cngnReceived} cNGN but the order needs ${cngnOut}`,
      );
    pre.push(
      checkFundsCover(order, conversion.usdtIn, decimals.usdt),
      await checkRate(
        conversion.rate,
        referenceRate,
        config.MAX_RATE_DEVIATION_BPS,
      ),
    );
    if (!report(pre)) {
      console.error("✖ guards failed: nothing was sent.");
      process.exit(1);
    }
    if (dryRun) {
      console.log("dry run complete: resume guards pass. Nothing was sent.");
      return;
    }
    return settle(conversion, resume.cngnApprove);
  }

  // 2. Quote (preview in dry run, firm otherwise) and the guards that depend on it.
  const q: Quote = await quote({
    textile,
    chainId: config.CHAIN_ID,
    cngnOut,
    decimals,
    account: dryRun ? undefined : account,
  });
  console.log(
    `quote: ${q.usdtIn} atomic USD₮ -> ${q.cngnOut} atomic cNGN · rate ${q.rate} cNGN/USD₮${q.expiresAt ? ` · expires ${new Date(q.expiresAt).toISOString()}` : " · preview"}`,
  );
  const post = [
    checkFundsCover(order, q.usdtIn, decimals.usdt),
    await checkRate(q.rate, referenceRate, config.MAX_RATE_DEVIATION_BPS),
  ];
  const ok = report([...pre, ...post]);

  if (!ok) {
    if (q.firm)
      await textile
        .cancel(q.firm.rfqId, q.firm.claimToken)
        .catch(() => undefined);
    console.error("✖ guards failed: nothing was sent.");
    process.exit(1);
  }
  if (dryRun) {
    console.log("dry run complete: all guards pass. Nothing was sent.");
    return;
  }
  // 3. Convert.
  const conversion = await convert({
    publicClient,
    walletClient,
    textile,
    quote: q,
  });
  console.log(`convert: ${explorerTx(config, conversion.swapHash)}`);
  return settle(conversion);

  async function settle(conversion: Conversion, priorCngnApprove?: Hash) {
    const claimsAddress = config.DOZI_CLAIMS_ADDRESS!;

    // 4. Pay.
    const payment = await pay({
      publicClient,
      walletClient,
      claimsAddress,
      orderId: order.orderId,
      payees: shares,
    });
    if (priorCngnApprove && payment.approvalHashes.length === 0)
      payment.approvalHashes.push(priorCngnApprove);
    console.log(
      `pay: ${explorerTx(config, payment.createHash)} · claims ${payment.claims.map((c) => `#${c.claimId}`).join(", ")}`,
    );

    const extra: ExtraTx[] = [];

    // 5. Optional: the first payee claims (signed by the payee, via a tagged client).
    if (flag("--claim")) {
      const first = payment.claims[0];
      const role = shares.find((s) => s.address === first.payee)!.role;
      const key = process.env[`PAYEE_${role.toUpperCase()}_PRIVATE_KEY`] as
        Hex | undefined;
      if (!key)
        throw new Error(
          `--claim needs PAYEE_${role.toUpperCase()}_PRIVATE_KEY in .env`,
        );
      const payeeAccount = privateKeyToAccount(key);
      if (payeeAccount.address !== first.payee)
        throw new Error(
          `PAYEE_${role.toUpperCase()}_PRIVATE_KEY is not ${first.payee}`,
        );
      const payeeWallet = createTaggedWalletClient({
        account: payeeAccount,
        chain: chainOf(config),
        transport: http(config.RPC_URL),
        attributionTag: config.ATTRIBUTION_TAG,
      });
      const hash: Hash = await payeeWallet.writeContract({
        address: claimsAddress,
        abi: doziClaimsAbi,
        functionName: "claim",
        args: [first.claimId],
      });
      const r = await publicClient.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw new Error(`claim reverted: ${hash}`);
      console.log(
        `claim #${first.claimId} by ${role}: ${explorerTx(config, hash)}`,
      );
      extra.push({ label: `claim #${first.claimId} by ${role}`, hash });
    }

    // 6. Optional: prove on-chain that the same order cannot be paid twice.
    if (flag("--prove-duplicate")) {
      try {
        await pay({
          publicClient,
          walletClient,
          claimsAddress,
          orderId: order.orderId,
          payees: shares,
          broadcastEvenIfReverting: true,
        });
        throw new Error("duplicate createClaims did NOT revert");
      } catch (err) {
        const hash = (err as { hash?: Hash }).hash;
        if (!hash) throw err;
        console.log(
          `duplicate createClaims reverted as expected: ${explorerTx(config, hash)}`,
        );
        extra.push({
          label: "duplicate createClaims (reverted)",
          hash,
          expectRevert: true,
        });
      }
    }

    // 7. Receipt.
    const r = await receipt({
      client: publicClient,
      chainId: config.CHAIN_ID,
      agent: account.address,
      claimsContract: claimsAddress,
      attributionTag: config.ATTRIBUTION_TAG,
      decimals,
      conversion,
      payment,
      extra,
    });
    mkdirSync("receipts", { recursive: true });
    const out = `receipts/${order.orderId}.json`;
    writeFileSync(out, JSON.stringify(r, null, 2) + "\n");

    console.log(`receipt: ${out}`);
    for (const t of r.transactions)
      console.log(
        `  ${t.tagCheck?.ok ? "✔" : "✖"} ${t.label}: ${t.hash} [${t.tagCheck?.codes.join(",")}]`,
      );
    if (!r.allTagged) {
      console.error(
        "✖ at least one transaction is missing the attribution tag",
      );
      process.exit(1);
    }
    console.log("✔ every transaction carries the attribution tag");
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
