# Dozi

AI payout agent for Nigerian exporters, on Celo. When an international order is paid in USD₮, Dozi splits it by the product's cost sheet, converts exactly enough USD₮ → cNGN on Textile FX, and locks each supplier's share in a claim contract. Suppliers (tailor, fabric vendor, dispatch rider) claim with their own wallet.

Full documentation: **[dozi-navy.vercel.app/docs](https://dozi-navy.vercel.app/docs)**.

Dozi has four verbs: **quote, convert, pay, receipt**. It has no "send". The only place cNGN can go is `DoziClaims`, and only to payees the brand owner has allowlisted on-chain.

## Addresses (Celo mainnet, 42220)

| | |
|---|---|
| DoziClaims | [`0xd60fd5028fa77f6bbc78f0b644f898417655b969`](https://celoscan.io/address/0xd60fd5028fa77f6bbc78f0b644f898417655b969) · [deploy tx](https://celoscan.io/tx/0x0ecbdc826d665d6566dc6621f8a7db9c41eda44507cb04d61b4912ce5005535e) |
| Owner (allowlist, pause, reclaim) | `0x8CaA60C01B7c57B95b1BA44f0b370b5e80D6FAeD` |
| Agent | `0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3` |
| ERC-8004 agent | **#10200** · [8004scan](https://8004scan.io/agents/celo/10200) · [card](https://dozi-navy.vercel.app/agent.json) · [registration tx](https://celoscan.io/tx/0x3eb679d20a3965506c2305c1aa8633537f464df189dc5b941729dc41d4409416) |
| Attribution tag (ERC-8021) | `celo_0fa20309f0d2` |
| USD₮ / cNGN | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` / `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` |
| Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` |

## Phase 1: money rails ✅

The first mainnet order, `DOZI-P1-0001` ([receipt](receipts/DOZI-P1-0001.json)):

| Step | Tx | Tag |
|---|---|---|
| approve USD₮ → Textile reactor | [`0x0e576c5c…`](https://celoscan.io/tx/0x0e576c5caf20f2d870421aff96088c6b235bda3fa711ce65303671fb4cc32da8) | ✔ |
| convert 1.0417 USD₮ → 1,500 cNGN (rate 1439.95) | [`0x276f062c…`](https://celoscan.io/tx/0x276f062ca83188bd6e97051324046222087ca0f8ae2a300cb4b8077829de0c80) | ✔ |
| approve cNGN → DoziClaims | [`0xb3a382c0…`](https://celoscan.io/tx/0xb3a382c0a797bbe955152cfa68d8b387cecc3f385a3ad350a2a921ec535dfd7e) | ✔ |
| createClaims: tailor ₦1,200, rider ₦300 | [`0x03f0df12…`](https://celoscan.io/tx/0x03f0df12d8c2ccbec5dfd7729dbf9736f29a260612838ff2c889642680731780) | ✔ |
| tailor claims #1 | [`0xd62bd943…`](https://celoscan.io/tx/0xd62bd9436a6ce59d7af9d5c552fed279ef5277129613cc624aab73121e9ad502) | ✔ |
| duplicate createClaims, **reverted** (`OrderAlreadyPaid`) | [`0x66151f84…`](https://celoscan.io/tx/0x66151f84b3a82f986791a1bbe8394b441b13c610840f3653c525c6683bbdfd7b) | ✔ |

`verifyTx` finds `celo_0fa20309f0d2` on every transaction, including the reverted one and the deploy.

### Safety model

- **Can't pay a stranger.** `createClaims` reverts for any address not on the owner's allowlist. The agent can't edit the list. The owner manages it at [`/owner`](https://dozi-navy.vercel.app/owner) with MetaMask.
- **Can't pay twice.** `orderPaid[orderId]` is set before funds move, and a repeated order reverts on-chain (see above).
- **Only the payee claims.** Not the agent, not another payee. The owner can reclaim unclaimed funds after 30 days, and can pause.
- **Every tx is tagged.** All wallet clients come from one factory that wraps them with `withAttribution`, and it refuses to start without `ATTRIBUTION_TAG`. `deployContract` isn't wrapped by `withAttribution`, so deploys go through the tagged `sendTransaction`.
- **Rule-based guards, run before anything is sent:** amounts match the cost sheet, the order isn't already paid, every payee is allowlisted, USD₮ needed ≤ USD₮ paid, and the FX rate is within `MAX_RATE_DEVIATION_BPS` of the reference (the Phase 1 script uses a fixed reference from env; the Phase 2 agent uses a live reference, see **FX reference** below).

Contract details and invariants: [contracts/README.md](contracts/README.md).

## Phase 2: agent, intake, guards, mandate

### Flow

```
customer ──pays exact USD₮──▶ agent wallet
                                  │  scripts/watch.ts polls Transfer logs (persisted cursor, idempotent)
                                  ▼
                       invoice matched by unique amount (price + 1–99 µUSD₮ dust)
                                  │
              ┌── note check: regex always + LLM (optional, can only ADD a hold)
              ├── guards: cost sheet · not already paid · payees allowlisted
              ▼
   flagged? ──yes──▶ HELD ─▶ owner sees reason on /owner (+ email) ─▶ Approve (signed) │ Reject
      │no                                    approve re-runs every guard ◀──┘
      ▼
  quote (Textile, exact cNGN) ─▶ funds-cover + FX-deviation guards ─▶ convert ─▶ createClaims ─▶ receipt ─▶ SETTLED
                       (a failure after convert is resumed without a second swap)
```

- **Invoices:** `POST /api/invoices {productId, note}` returns a `/pay/<id>` link with the exact amount, the agent address and an EIP-681 QR. The customer's payment is theirs, so Dozi doesn't tag it.
- **Agent:** `lib/dozi/agent.ts` uses only the four verbs. Every decision is written to the `events` audit log in `data/dozi.db` (SQLite, local).
- **Escalation:** a held order stays in the `/owner` queue until the owner approves or rejects it. The owner is notified by **email** (Resend: `RESEND_API_KEY` + `OWNER_EMAIL`; chosen because it needs no bot, no business account and no domain to email yourself). The email and each held card carry a `wa.me` link to forward the details on WhatsApp in one tap. Automatic WhatsApp messages are sent **only if** `WHATSAPP_TOKEN` is set (Meta Cloud API, optional). With nothing configured, the watcher logs the hold.
- **FX reference:** the rate guard compares each firm quote with a live reference: the median of a public FX API (open.er-api.com) and a Textile preview quote for the same size, cached 60 s, 3 s timeout per source. If the quote is worse than the reference by more than `MAX_RATE_DEVIATION_BPS`, Dozi re-quotes once, then holds. If no source answers, it uses `REFERENCE_NGN_PER_USDT` and logs `reference: fallback`. Each receipt records the reference, its sources and the deviation.
- **LLM:** extraction, flagging and explanations only. It has no tools and never moves money. Invalid output or a refusal counts as suspicious. Without `LLM_API_KEY`, the regex checks run alone.
- **Owner (`/owner`):** payee allowlist (MetaMask) · held queue with plain-English reasons and **Approve / Reject**, signed by the owner wallet and verified server-side. Nothing moves until the owner decides · orders with receipts · Altana mandate.

### Guarantees

| Guarantee | Enforced by |
|---|---|
| Payees come only from the product's cost sheet, never from the customer's note | `buildOrder` (agent) |
| A note with payment instructions or an injection attempt is held, unpaid | regex check (always) ∪ LLM flag (can add, never remove) |
| Approval can never pay an unlisted address | guards re-run after approval **and** `DoziClaims` reverts `NotPayee` on-chain |
| An order is paid at most once | `DoziClaims.orderPaid` (on-chain) + invoice state machine |
| Every Dozi tx carries `celo_0fa20309f0d2` | tagged wallet clients; Altana `appCode`; `verifyTx` on every receipt |
| With Altana, Dozi can only call: USD₮/cNGN `approve`, the Textile reactor, `DoziClaims.createClaims`, within daily caps, until expiry | Altana session policy (on-chain), checked locally before relaying too |
| The owner can stop Dozi in one action | passkey **Revoke** (Altana) · MetaMask `pause` / `setAgent` (DoziClaims) |

### Altana mandate

Altana's admin key can't be a MetaMask wallet (MetaMask won't sign the EIP-7702 flow), so the **owner's passkey** is the admin.

1. `npx tsx scripts/altana-grant.ts` creates Dozi's session key in `.env` (`ALTANA_SESSION_KEY`, never printed) and prints the policy.
2. On `/owner`: **Create passkey wallet** → **Get exact fee quote** → **Confirm grant**. The browser authorizes Dozi's session key by its public key only.
3. Point `DoziClaims.setAgent` at the passkey wallet (button on `/owner`), set `AGENT_MODE=altana`, and Dozi pays out from that wallet.
4. **Revoke (passkey)** on `/owner` ends the session in one transaction. Dozi refuses to sign from then on.

Two limits: Altana policies can't restrict an `approve` spender or a transfer recipient, so the daily caps bound approvals and the `DoziClaims` allowlist bounds recipients. A first grant costs about 18.6 CELO in KeyStore fees.

### Proof transactions

| Proof | Tx | Status |
|---|---|---|
| Clean order settled from a customer payment, no manual command | _pending: pay an invoice while `scripts/watch.ts` runs_ | |
| Injected-note order held, then rejected by the owner | _pending_ | |
| `createClaims` to an unlisted address reverts on-chain (`NotPayee`) | _pending: `npx tsx scripts/prove-unlisted.ts --bypass-guards`_ | |
| Altana grant / revoke | _optional, pending_ | |

### Run Phase 2 locally

```bash
npm run seed                                   # sample product: Ankara two-piece, $1.20, tailor ₦1,200 + rider ₦300
npm run dev                                    # /owner, /pay/<invoiceId>, /api/invoices
npx tsx scripts/watch.ts                       # keep running: detect payments, then hold or settle
curl -X POST localhost:3000/api/invoices -H 'content-type: application/json' \
  -d '{"productId":"ankara-two-piece","note":"Size M please, gift wrap"}'
```

## Phase 3: the product people see

A supplier with no crypto wallet and no CELO can join with Google, get added as a payee, receive a claim link (the owner shares it on WhatsApp in one tap), and claim their naira without paying gas. The owner runs everything from a phone at a deployed URL.

### The app (`/app`)

A read-only, bento-style dashboard for the day-to-day: overview (naira out, USD₮ in, live rate, orders that need you), **New order** (create an invoice and share its pay link), orders with filters and a per-order detail page, products, suppliers with their on-chain allowlist status, a rate calculator, and a deployment status page. Anything that needs the owner's signature stays on `/owner`. `GET /api/rate?ngn=1460` serves the live reference it uses.

### Flows

```
OWNER (/owner, MetaMask)                SUPPLIER (phone, Google)                 DOZI
create invite ──WhatsApp link──▶  /join/<id> → Google sign-in → embedded
                                  wallet on Celo → signs "Join" (proves address)
"Add as payee" (tagged addPayee) ◀── invite ready
                                                                          customer pays invoice
                                                                          → watcher → guards →
                                                                          convert → createClaims (v2)
                                  ◀── claim link: owner's one-tap WhatsApp Share on /owner (auto-sent only if WHATSAPP_TOKEN is set)
                                  /claim/<id> → Google → signs EIP-712 Claim ──▶ POST /api/claims/<id>/relay
                                                                          verify sig · simulate ·
                                                                          tagged relayer → claimWithSig
                                  ✔ ₦ in their wallet, 0 gas paid  ◀────── /r/<order> public receipt
```

### Pieces

| | |
|---|---|
| **DoziClaimsV2** | v1 plus `claimWithSig(claimId, deadline, sig)`. The payee signs EIP-712 `Claim(claimId, payee, deadline)`, anyone submits, and funds always go to the payee. No replay (a claim settles once), signatures expire, pause applies, ERC-1271 payees are supported. See [contracts/README.md](contracts/README.md#dozi-claimsv2-gasless-claims). |
| **Relayer** | `POST /api/claims/[id]/relay` checks the deadline, the claim's state and the payee's signature (off-chain), simulates, then submits from a **separate, tagged** relayer key. One relay per claim, 3 attempts per 10 minutes. |
| **Embedded wallet** | **MetaMask Embedded Wallets (Web3Auth)**, Google sign-in. Its docs have a [Celo mainnet guide](https://docs.metamask.io/embedded-wallets/connect-blockchain/evm/celo/) (chain `0xa4ec`), the default Google connection needs no Google Cloud project, and Celo is configured in code (`chains` + `defaultChainId`). Suppliers only sign typed data and never send a transaction. |
| **Hosted store** | **Turso (libSQL)**: the same SQL as the Phase 2 SQLite store, with versioned migrations. The deployed app and the watcher on the owner's machine share it. Tests run in-memory or against a libSQL file (`npm run test:file`). |
| **Owner dashboard** | Mobile-first `/owner`: held queue, orders (dollars in, naira out, rate, receipt and claim links with WhatsApp share), product and cost-sheet editor, supplier invites with one-click "Add as payee", Altana mandate, raw allowlist. Server actions are owner-signed. |
| **Public receipt** | `/r/[orderId]`: product, USD₮ in, rate, each supplier's naira by label with live claim status, and every tx with its `verifyTx` result. No addresses or personal data. |

### Live

| Page | URL | Works on Vercel |
|---|---|---|
| Landing | https://dozi-navy.vercel.app | ✔ |
| Owner | https://dozi-navy.vercel.app/owner | ✔ once the Turso + env vars are set (`/api/health`) |
| Join / claim / receipt | `/join/<id>`, `/claim/<id>`, `/r/<orderId>` | ✔ once Turso, the relayer key and the Web3Auth client ID are set |
| Health | https://dozi-navy.vercel.app/api/health | ✔ (lists what's configured, never values) |

### Addresses

| | |
|---|---|
| DoziClaimsV2 | _pending: `npx tsx scripts/deploy-claims-v2.ts --send`_ |
| Relayer | `0x472932466713FfeF19E84265F52F0032D4fE95f0` (fund with a little CELO) |
| DoziClaims v1 | `0xd60fd5028fa77f6bbc78f0b644f898417655b969` (Phase 1–2 proofs, still claimable with `?v=1`) |

### Proof

| Proof | Status |
|---|---|
| Gasless claim on a Celo mainnet **fork**: supplier with 0 CELO paid ₦300 in real cNGN; deploy, addPayee, createClaims and the relayed claim all carry `celo_0fa20309f0d2`; replay refused | ✔ `npm run test:e2e` |
| First gasless claim on **mainnet** | _pending: after v2 is deployed and an order settles into it_ |

### Run Phase 3

```bash
npx tsx scripts/deploy-claims-v2.ts --send      # with OWNER_ADDRESS=0x8caa…faed; then set DOZI_CLAIMS_*=v2 in .env
npx tsx scripts/relayer-setup.ts                # relayer address + balance
npx tsx scripts/migrate-store.ts --apply        # local data → Turso
npx tsx scripts/vercel-env.ts --apply           # deploy vars → Vercel (never the agent keys)
npm run test:e2e                                # gasless claim on a mainnet fork
```

See [docs/deploy.md](docs/deploy.md) and [docs/phase3-plan.md](docs/phase3-plan.md).

## Run it

```bash
npm install
cp .env.example .env              # fill in ATTRIBUTION_TAG, AGENT_PRIVATE_KEY, DOZI_CLAIMS_ADDRESS, ...

npm test                          # agent library (node:test)
npm run test:contracts            # DoziClaims (Foundry)

npx tsx scripts/run-order.ts --dry-run                            # guards + live preview quote, sends nothing
npx tsx scripts/run-order.ts orders/sample.json                   # convert + createClaims, writes receipts/<orderId>.json
npx tsx scripts/run-order.ts --claim --prove-duplicate            # also a payee claim and an on-chain duplicate revert
npx tsx scripts/run-order.ts --resume swap=0x..,usdtApprove=0x..  # finish an order whose swap already landed
```

Deploy your own claims contract: `OWNER_ADDRESS=0x... npx tsx scripts/deploy-claims.ts` (writes `deployments/<chainId>.json`).

### Layout

```
contracts/            DoziClaims (Foundry): src, tests, deploy script
lib/dozi/             agent library; index.ts exports only the four verbs + guards
  verbs/              quote · convert · pay · receipt
  guards.ts           cost sheet, funds cover, duplicate order, allowlist, FX deviation
  clients.ts          the only place wallet clients are created (always tagged)
  signer.ts           AGENT_MODE=eoa | altana (Altana stub, see below)
  textile.ts          Textile FX RFQ v2 client (keyless taker proof)
scripts/              run-order, deploy-claims, register (ERC-8004), spikes/
app/owner/            owner page: payee allowlist via MetaMask
orders/  receipts/  deployments/
```

### Notes from Phase 1

- **Textile FX:** exact-output quotes (`buyAmount`) work. The smallest preview quote was about 0.007 USD₮; firm quotes have a 1 USD₮ minimum (`/v2/rfq/levels`). The fee is 2 bps, inside the price.
- **Public RPC lag:** forno is load-balanced, so a read right after a write can hit a node that's a block behind. Dozi now waits for an approved allowance to be visible before simulating `createClaims`.
- **Altana is not wired in yet** (`AGENT_MODE=altana` refuses to start). A first session grant costs about 18.6 CELO in KeyStore fees, and session policies limit contracts and functions but not recipients. The on-chain allowlist in DoziClaims enforces the recipient rule instead. See [docs/phase0-risk-spikes.md](docs/phase0-risk-spikes.md).

## Development

```bash
npm run dev       # http://localhost:3000 (owner page at /owner)
npm run gen:abi   # regenerate lib/dozi/abi from contracts/
```
