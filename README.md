# Dozi

**Sell abroad. Pay local suppliers instantly.**

Dozi is an AI payout agent on Celo for Nigerian businesses that sell abroad. When a customer pays in dollars, Dozi converts on Textile FX and pays each supplier (tailor, fabric vendor, dispatch rider) in naira stablecoin, automatically.

Before any money moves, Dozi checks itself. It confirms the payment matches a real invoice, makes sure the order hasn't already been paid, compares the rate with the market, verifies every recipient is on the owner's list and scans order notes for injected payment instructions. Anything suspicious is held for the owner's approval. The supplier list and the double-payment block are enforced onchain, so even a tricked agent can't pay a stranger.

> **Dozi: when you sell abroad, everyone who made it gets paid in naira, automatically.**

Live app: **[dozipay.vercel.app](https://dozipay.vercel.app)** · Docs: **[dozipay.vercel.app/docs](https://dozipay.vercel.app/docs)** · Agent card: **[/agent](https://dozipay.vercel.app/agent)**

## The problem

A Lagos fashion brand sells an Ankara two-piece to a customer in London. The customer pays in dollars, but the tailor, the fabric vendor and the dispatch rider who made and moved it are paid in naira, often days later, after a manual conversion, a spreadsheet split and several bank transfers. Each manual step is slow, costs money on the FX spread, and is one more place for a wrong account number or a fake "please also pay X" message to slip through.

Dozi does the split, the conversion and the payouts itself, and refuses anything that doesn't match what the owner set up.

## How it works

1. **Customer pays.** The owner creates an invoice (`POST /api/invoices`, or **New order** at `/app`). The customer pays the exact USD₮ amount shown on `/pay/<id>`; the last few digits identify the order.
2. **Detect.** `scripts/watch.ts` polls USD₮ `Transfer` logs to the agent wallet (persisted cursor, idempotent) and matches the payment to its invoice by amount.
3. **Check.** The note check and the guards run (see [Safeguards](#safeguards)). Anything flagged is **held** for the owner.
4. **Convert.** Dozi asks Textile FX for an exact-output quote (just enough USD₮ for the naira the cost sheet needs), checks the rate and that the payment covers it, then swaps USD₮ → cNGN.
5. **Pay.** `DoziClaims.createClaims` locks each supplier's naira in a claim on the contract, which reverts for any address not on the owner's list or any order already paid.
6. **Claim.** The supplier opens their claim link, signs in with Google and signs an EIP-712 message; Dozi's relayer submits `claimWithSig` and pays the gas. The naira lands in the supplier's own wallet.
7. **Receipt.** Every order gets a receipt (`/r/<orderId>`): dollars in, rate, the market reference and its sources, each supplier's naira by label, and every transaction with its attribution-tag check.

```
customer ──pays exact USD₮──▶ agent wallet
                                  │  scripts/watch.ts polls Transfer logs (persisted cursor, idempotent)
                                  ▼
                       invoice matched by unique amount (price + 1–99 µUSD₮ dust)
                                  │
              ┌── note check: regex always + LLM (optional, can only ADD a hold)
              ├── guards: cost sheet · not already paid · payees allowlisted
              ▼
   flagged? ──yes──▶ HELD ─▶ owner sees reason on /owner (+ email if configured) ─▶ Approve (signed) │ Reject
      │no                                    approve re-runs every guard ◀──┘
      ▼
  quote (Textile, exact cNGN) ─▶ funds-cover + market-rate guards ─▶ convert ─▶ createClaims ─▶ receipt ─▶ SETTLED
                       (a failure after convert is resumed without a second swap)
```

## Safeguards

- **Invoice match.** A payment only settles an order if its exact amount matches an open invoice.
- **Duplicate check.** An order is paid at most once: the invoice state machine, a guard, and `orderPaid[orderId]` on `DoziClaims`, which reverts a repeated `createClaims` onchain.
- **Rate check.** Each firm Textile quote is compared with a live market reference: the median of a public FX API (open.er-api.com) and a Textile preview quote for the same size (60 s cache, 3 s timeout per source). If the quote is worse than the reference by more than `MAX_RATE_DEVIATION_BPS` (default 1.5%), Dozi re-quotes once, then holds. If no live source answers, it falls back to `REFERENCE_NGN_PER_USDT` and logs `reference: fallback`. Each receipt records the reference, its sources and the deviation.
- **Recipient check.** Payees come only from the product's cost sheet, never from the customer's note, and every one must be on the owner's onchain list. `createClaims` reverts `NotPayee` for anyone else, even if the agent were tricked.
- **Note check.** Order notes are scanned for payment instructions and injection attempts (regex always; an optional LLM can add a flag but never clear one).
- **Funds check.** The USD₮ a conversion needs can't exceed the USD₮ the customer paid.
- **Hold for approval.** A held order waits in the `/owner` queue with a plain-English reason until the owner signs **Approve** or **Reject**; approval re-runs every guard. The owner is notified by **email** when `RESEND_API_KEY` and `OWNER_EMAIL` are set, and the email and each held card carry a `wa.me` link to forward the details on WhatsApp by hand. Automatic WhatsApp messages are sent only if `WHATSAPP_TOKEN` is set (Meta Cloud API, optional, not enabled in the live deployment).
- **The AI never moves money.** The LLM extracts, flags and explains; it has no tools. It can add a hold but never remove one, and invalid output or a refusal counts as suspicious. Without `LLM_API_KEY`, the regex checks run alone.
- **Every transaction is tagged.** All wallet clients come from one factory that wraps them with `withAttribution`, and Dozi refuses to start without `ATTRIBUTION_TAG`.

| Guarantee | Enforced by |
|---|---|
| Payees come only from the product's cost sheet, never from the customer's note | `buildOrder` (agent) |
| A note with payment instructions or an injection attempt is held, unpaid | regex check (always) ∪ LLM flag (can add, never remove) |
| Approval can never pay an unlisted address | guards re-run after approval **and** `DoziClaims` reverts `NotPayee` onchain |
| An order is paid at most once | `DoziClaims.orderPaid` (onchain) + invoice state machine |
| A quote worse than the market is never accepted silently | live reference + one re-quote, then hold |
| Every Dozi tx carries `celo_0fa20309f0d2` | tagged wallet clients; `verifyTx` on every receipt |
| The owner can stop Dozi in one action | MetaMask `pause` / `setAgent` on DoziClaims (and passkey **Revoke** in Altana mode) |

Contract details and invariants: [contracts/README.md](contracts/README.md).

## Owner control

- **Four verbs only.** The agent library (`lib/dozi/index.ts`) exports **quote, convert, pay, receipt** and the guards. There is no "send": the only place cNGN can go is `DoziClaims`.
- **Onchain supplier list.** The owner (`0x8CaA…FAeD`, MetaMask) adds and removes payees on `DoziClaims`; the agent can't edit the list. On `/owner`, the owner invites a supplier, the supplier joins with Google, and one click adds them as a payee.
- **Pause and reclaim.** The owner can pause the contract (claims and new payouts wait) and reclaim a claim left unclaimed for 30 days. `setAgent` swaps or removes the agent.
- **Dashboards.** `/owner` (signed actions: held queue with Approve/Reject, products and cost sheets, invites, allowlist) and `/app` (read-only: overview, new order, orders, products, suppliers with allowlist status, live rate, deployment status).
- **Altana mandate (optional mode).** Dozi can also run from an owner-controlled Altana passkey wallet with a session policy: only USD₮/cNGN `approve`, the Textile reactor and `DoziClaims.createClaims`, within daily caps, until an expiry, with one-tap **Revoke**. This mode is built (`AGENT_MODE=altana`) but **no mandate has been granted onchain yet**; the live agent runs as a plain EOA.

<details>
<summary>Altana setup</summary>

Altana's admin key can't be a MetaMask wallet (MetaMask won't sign the EIP-7702 flow), so the **owner's passkey** is the admin.

1. `npx tsx scripts/altana-grant.ts` creates Dozi's session key in `.env` (`ALTANA_SESSION_KEY`, never printed) and prints the policy.
2. On `/owner`: **Create passkey wallet** → **Get exact fee quote** → **Confirm grant**. The browser authorizes Dozi's session key by its public key only.
3. Point `DoziClaims.setAgent` at the passkey wallet (button on `/owner`), set `AGENT_MODE=altana`, and Dozi pays out from that wallet.
4. **Revoke (passkey)** on `/owner` ends the session in one transaction. Dozi refuses to sign from then on.

Two limits: Altana policies can't restrict an `approve` spender or a transfer recipient, so the daily caps bound approvals and the `DoziClaims` allowlist bounds recipients. A first grant costs about 18.6 CELO in KeyStore fees.
</details>

## Dozi in your AI chat

Business owners already run their day in ChatGPT and Claude. With the Dozi MCP server, Ada can type "Bill Sarah in London $45 for the Ankara two-piece" and get a pay link, or ask "Which orders are waiting for me?" without opening another app.

Dozi's safety model is unchanged: **the MCP can request and inspect payments, but it can never move money.** Payouts still happen only after a customer pays, through Dozi's guards and the on-chain DoziClaims contract. Anything that needs the owner's signature (approving a held order, adding a supplier, revoking the mandate) comes back as a link to `/owner`.

| Tool | What it does |
| --- | --- |
| `create_invoice` | Bill a customer for a product (by id or name) and return the unique USD₮ amount and pay link |
| `list_products` | Products, prices and each supplier's naira share (labels only, no addresses) |
| `get_order` | One order's status, USD₮ in, rate, supplier shares, claim links and receipt |
| `list_orders` | Recent orders, newest first, optionally by status |
| `list_held_orders` | Held orders with the plain-English reason and an `/owner` link to decide |
| `explain_order` | The order's decision log in plain English: why it settled or was held |
| `get_safeguards` | Dozi's checks and the "can't pay a stranger" guarantee |

There is also a `daily_summary` prompt: today's sales, naira paid out and anything waiting.

### Claude Desktop (stdio)

Add this to `claude_desktop_config.json` (Settings → Developer → Edit Config), then restart Claude Desktop. It reads the same hosted store as the app, using the `TURSO_*` values in your `.env`.

```json
{
  "mcpServers": {
    "dozi": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/dozi/mcp/stdio.mts"]
    }
  }
}
```

### Remote clients (HTTP)

Set `DOZI_MCP_API_KEY` (16+ characters) in the deployment, then point a Streamable HTTP MCP client at:

```
URL:    https://dozipay.vercel.app/api/mcp
Header: Authorization: Bearer <DOZI_MCP_API_KEY>
```

The endpoint refuses every request when the key is unset, and also accepts `x-api-key: <key>`.

## Built on Celo

- **Textile FX** (RFQ v2): exact-output USD₮ → cNGN quotes, settled through the LimitOrderReactor. Firm quotes have a 1 USD₮ minimum; the fee is 2 bps, inside the price.
- **DoziClaims / DoziClaimsV2:** the payout contract with the onchain supplier list, the double-payment block, pause and reclaim. V2 adds `claimWithSig(claimId, deadline, sig)` for gasless claims: the payee signs EIP-712 `Claim(claimId, payee, deadline)`, a relayer submits, and funds always go to the payee (no replay, signatures expire, pause applies, ERC-1271 supported).
- **Gasless claims:** `POST /api/claims/[id]/relay` checks the deadline, the claim's state and the payee's signature, simulates, then submits from a **separate, tagged** relayer key. Suppliers sign in with Google (MetaMask Embedded Wallets / Web3Auth) and never send a transaction.
- **ERC-8004 identity:** Dozi is agent **#10200** on Celo's identity registry ([8004scan](https://8004scan.io/agents/celo/10200) · [card](https://dozipay.vercel.app/agent) · [registration tx](https://celoscan.io/tx/0x3eb679d20a3965506c2305c1aa8633537f464df189dc5b941729dc41d4409416)).
- **Attribution tag (ERC-8021):** every Dozi transaction carries `celo_0fa20309f0d2`, and every receipt checks it with `verifyTx`.

### Addresses (Celo mainnet, 42220)

| | |
|---|---|
| DoziClaimsV2 (active) | [`0x1EC65281e4cb22cE0590cCb219E85BFb6A5f1d40`](https://celoscan.io/address/0x1EC65281e4cb22cE0590cCb219E85BFb6A5f1d40) · [deploy tx](https://celoscan.io/tx/0x224a101318feaa57ffe6934dbe40314c62f63fa0f2f1937d3b93681e89343798) |
| DoziClaims v1 | [`0xd60fd5028fa77f6bbc78f0b644f898417655b969`](https://celoscan.io/address/0xd60fd5028fa77f6bbc78f0b644f898417655b969) · [deploy tx](https://celoscan.io/tx/0x0ecbdc826d665d6566dc6621f8a7db9c41eda44507cb04d61b4912ce5005535e) (Phase 1 proofs, still claimable with `?v=1`) |
| Owner (allowlist, pause, reclaim) | `0x8CaA60C01B7c57B95b1BA44f0b370b5e80D6FAeD` |
| Agent | `0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3` |
| Relayer | `0x472932466713FfeF19E84265F52F0032D4fE95f0` |
| ERC-8004 agent | **#10200** on `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` |
| Attribution tag (ERC-8021) | `celo_0fa20309f0d2` |
| USD₮ / cNGN | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` / `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` |
| Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` |

## Proof

### Real use: an outside supplier paid in naira

A real customer payment for an Ankara two-piece settled into DoziClaimsV2, and the dispatch rider, an outside recipient with no CELO, claimed ₦1,460 in cNGN gaslessly with Google sign-in. [Receipt](https://dozipay.vercel.app/r/inv_031a3f4b1ac8).

| Step | Tx | Tag |
|---|---|---|
| customer pays 1.02254 USD₮ | [`0x65bd4aee…`](https://celoscan.io/tx/0x65bd4aeed2ca31f62874d83e3b12bc3eb2806edd1401c06c32a72501f91da841) | customer's tx, not tagged |
| approve USD₮ → Textile reactor | [`0xa2c5eea0…`](https://celoscan.io/tx/0xa2c5eea01a9d9986398707839d2d3897dad3bd08721ab7c7dd76af1c04e87c6a) | ✔ |
| convert → 1,460 cNGN (rate 1450.17) | [`0x5ffd952c…`](https://celoscan.io/tx/0x5ffd952ca6f02112c3b513aa25b0ce33d6d154f83889e354b452a49e6e289545) | ✔ |
| approve cNGN → DoziClaimsV2 | [`0x36bcfe5e…`](https://celoscan.io/tx/0x36bcfe5e118f71f1f463bff405b6bb75da45120bc2e493922c9541dae0b98e4e) | ✔ |
| createClaims: dispatch rider ₦1,460 | [`0x7c2eaac6…`](https://celoscan.io/tx/0x7c2eaac664494ab23a9df5c4e5db6f62c84e3de81f9fd392f20e33d91219c77c) | ✔ |
| gasless claim, submitted by the relayer (`claimWithSig`) | [`0x6790047d…`](https://celoscan.io/tx/0x6790047d1db9623e16abc7a39d13596438e5aff64dcc230465a7a120f5b9112b) | ✔ |

This order settled before the live market reference landed, so its rate was checked against the `.env` reference (₦1,444.5; 40 bps away). Its conversion succeeded on a retry and `createClaims` completed on resume, without a second swap.

### Phase 1: money rails

The first mainnet order, `DOZI-P1-0001` ([receipt](receipts/DOZI-P1-0001.json)), on DoziClaims v1:

| Step | Tx | Tag |
|---|---|---|
| approve USD₮ → Textile reactor | [`0x0e576c5c…`](https://celoscan.io/tx/0x0e576c5caf20f2d870421aff96088c6b235bda3fa711ce65303671fb4cc32da8) | ✔ |
| convert 1.0417 USD₮ → 1,500 cNGN (rate 1439.95) | [`0x276f062c…`](https://celoscan.io/tx/0x276f062ca83188bd6e97051324046222087ca0f8ae2a300cb4b8077829de0c80) | ✔ |
| approve cNGN → DoziClaims | [`0xb3a382c0…`](https://celoscan.io/tx/0xb3a382c0a797bbe955152cfa68d8b387cecc3f385a3ad350a2a921ec535dfd7e) | ✔ |
| createClaims: tailor ₦1,200, rider ₦300 | [`0x03f0df12…`](https://celoscan.io/tx/0x03f0df12d8c2ccbec5dfd7729dbf9736f29a260612838ff2c889642680731780) | ✔ |
| tailor claims #1 | [`0xd62bd943…`](https://celoscan.io/tx/0xd62bd9436a6ce59d7af9d5c552fed279ef5277129613cc624aab73121e9ad502) | ✔ |
| duplicate createClaims, **reverted** (`OrderAlreadyPaid`) | [`0x66151f84…`](https://celoscan.io/tx/0x66151f84b3a82f986791a1bbe8394b441b13c610840f3653c525c6683bbdfd7b) | ✔ |

`verifyTx` finds `celo_0fa20309f0d2` on every transaction, including the reverted one and the deploy.

### Phase 2: agent and guards

| Proof | Tx | Status |
|---|---|---|
| Clean order settled from a customer payment by the watcher, no manual command | _pending_ | |
| Injected-note order held, then rejected by the owner | _pending_ | |
| Rate guard: re-quote, then hold | _pending_ | |
| `createClaims` to an unlisted address reverts onchain (`NotPayee`) | _pending: `npx tsx scripts/prove-unlisted.ts --bypass-guards`_ | |
| Altana grant / revoke | _optional mode, not granted_ | |

The checklist for these is in [docs/PROOFS.md](docs/PROOFS.md).

### Phase 3: gasless claims

| Proof | Status |
|---|---|
| Gasless claim on a Celo mainnet **fork**: supplier with 0 CELO paid ₦300 in real cNGN; deploy, addPayee, createClaims and the relayed claim all carry `celo_0fa20309f0d2`; replay refused | ✔ `npm run test:e2e` |
| First gasless claim on **mainnet** | ✔ [`0x6790047d…`](https://celoscan.io/tx/0x6790047d1db9623e16abc7a39d13596438e5aff64dcc230465a7a120f5b9112b) (see Real use) |

## Run it locally

```bash
npm install
cp .env.example .env              # fill in ATTRIBUTION_TAG, AGENT_PRIVATE_KEY, DOZI_CLAIMS_ADDRESS, ...

npm test                          # agent library (node:test)
npm run test:contracts            # DoziClaims (Foundry)
npm run test:e2e                  # gasless claim on a Celo mainnet fork
```

### Agent, watcher and app

```bash
npm run seed                                   # sample product: Ankara two-piece, $1.20, tailor ₦1,200 + rider ₦300
npm run dev                                    # /app, /owner, /pay/<invoiceId>, /api/invoices
npm run watch                                  # keep running: detect payments, then hold or settle
curl -X POST localhost:3000/api/invoices -H 'content-type: application/json' \
  -d '{"productId":"ankara-two-piece","note":"Size M please, gift wrap"}'
npx tsx scripts/proofs.ts                      # read-only pre-checks before the Phase 2 proofs
```

### One-off orders (Phase 1 script)

```bash
npx tsx scripts/run-order.ts --dry-run                            # guards + live preview quote, sends nothing
npx tsx scripts/run-order.ts orders/sample.json                   # convert + createClaims, writes receipts/<orderId>.json
npx tsx scripts/run-order.ts --claim --prove-duplicate            # also a payee claim and an onchain duplicate revert
npx tsx scripts/run-order.ts --resume swap=0x..,usdtApprove=0x..  # finish an order whose swap already landed
```

The Phase 1 script checks the rate against a fixed `.env` reference; the agent and watcher use the live reference.

### Deploy

```bash
OWNER_ADDRESS=0x... npx tsx scripts/deploy-claims.ts   # v1; writes deployments/<chainId>.json
npx tsx scripts/deploy-claims-v2.ts --send             # v2 (gasless claims); then set DOZI_CLAIMS_*=v2 in .env
npx tsx scripts/relayer-setup.ts                       # relayer address + balance
npx tsx scripts/migrate-store.ts --apply               # local data → Turso
npx tsx scripts/vercel-env.ts --apply                  # deploy vars → Vercel (never the agent keys)
```

See [docs/deploy.md](docs/deploy.md). The hosted store is **Turso (libSQL)**, shared by the deployed app and the watcher on the owner's machine; `/api/health` lists what's configured (never values).

### Layout

```
contracts/            DoziClaims + DoziClaimsV2 (Foundry): src, tests, deploy scripts
lib/dozi/             agent library; index.ts exports only the four verbs + guards
  verbs/              quote · convert · pay · receipt
  guards.ts           cost sheet, funds cover, duplicate order, allowlist, market rate
  rates.ts            live reference: FX API + Textile preview, median, cache, fallback
  clients.ts          the only place wallet clients are created (always tagged)
  signer.ts           AGENT_MODE=eoa | altana
  textile.ts          Textile FX RFQ v2 client (keyless taker proof)
scripts/              watch, proofs, run-order, deploy-claims(-v2), register (ERC-8004), spikes/
app/                  /, /app, /owner, /pay, /claim, /join, /r, /agent, /docs, /api
orders/  receipts/  deployments/
```

### Notes

- **Textile FX:** exact-output quotes (`buyAmount`) work. The smallest preview quote was about 0.007 USD₮; firm quotes have a 1 USD₮ minimum (`/v2/rfq/levels`).
- **Public RPC lag:** forno is load-balanced, so a read right after a write can hit a node that's a block behind. Dozi waits for an approved allowance to be visible before simulating `createClaims`.
- **Deploys and tagging:** `deployContract` isn't wrapped by `withAttribution`, so deploys go through the tagged `sendTransaction`.

## Development

```bash
npm run dev       # http://localhost:3000
npm run gen:abi   # regenerate lib/dozi/abi from contracts/
```
