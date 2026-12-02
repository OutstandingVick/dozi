# Dozi

AI payout agent for Nigerian exporters, on Celo. When an international order is paid in USD₮, Dozi splits it by the product's cost sheet, converts exactly enough USD₮ → cNGN on Textile FX, and locks each maker's share in a claim contract. Makers (tailor, supplier, rider) claim with their own wallet.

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
- **Rule-based guards, run before anything is sent:** amounts match the cost sheet, the order isn't already paid, every payee is allowlisted, USD₮ needed ≤ USD₮ paid, and the FX rate is within `MAX_RATE_DEVIATION_BPS` of the reference (Phase 1 uses a fixed reference rate from env).

Contract details and invariants: [contracts/README.md](contracts/README.md).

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
