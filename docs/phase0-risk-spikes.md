# Phase 0 risk spikes

Checked 2026-12-01 on Celo mainnet (42220).

## 1. Textile FX: USD₮ → cNGN

**Status:** quote ✅ · tagged swap: script ready, not run yet (spends real USD₮)

- API: v2 RFQ at `https://api.textilecredit.com/v2` (v1 is closed to new integrations). Keyless: the taker signs an EIP-712 `TakerControl` proof, so no API key is needed.
- The Celo USD₮ → cNGN corridor is live. `GET /v2/rfq/levels?chainId=42220` gives a minimum of **1 USD₮** and about 8,985 USD₮ of depth.
- Live preview: **1 USD₮ → 1,444.97 cNGN**, fee 0.000199 USD₮ (2 bps, included in the price).
- Addresses: USD₮ `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` (both 6 decimals), reactor/spender `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`.
- Textile has no recipient field, so a payout is three steps: approve → swap into the agent wallet → transfer cNGN to the maker.
- Tagging: the wallet client is extended with `withAttribution(ATTRIBUTION_TAG)`, so the swap's calldata carries the ERC-8021 suffix, and `verifyTx` checks it afterwards.

```bash
npx tsx scripts/spikes/textile-swap.mts            # quote only
npx tsx scripts/spikes/textile-swap.mts --execute  # needs ≥1 USD₮ in the agent wallet
```

Expected last line: `tag check: OK`.

## 2. Altana: smart wallet + session key

**Status:** wallet + fee quote ✅ · grant/revoke: script ready, not run yet (needs ~18.6 CELO)

- SDK `@altananetwork/sdk@1.2.0`, `createClient({ chains: [CELO] })`. No API key.
- The "smart wallet" address equals the owner EOA (`0x920F…40C3`). Altana upgrades the EOA in place.
- Mandate in the spike: 5 USD₮/day cap, calls limited to USD₮ `approve`/`transfer` and the Textile reactor, 7-day expiry, plus revoke.
- **Cost:** the first grant needs about **18.59 CELO**, almost all of it KeyStore registration, paid twice on a first grant (admin key + session key). The wallet has 7.9 CELO. `register: false` skips the fee but also skips the on-chain KeyStore record that makes revocation publicly visible.
- **Can it restrict recipients? No.** A `CallPermission` is `{ to?, signature? }`, and spend caps are per token per period. There are no constraints on arguments, so allowing `USDT.transfer(address,uint256)` allows transfers to *any* address. The payee list has to be enforced elsewhere: in Dozi's own code, or with a small payout-router contract that holds the allowlist, with the session limited to calling only that router.
- The SDK warns that it generates an in-memory session key if no `sessionSigner` is passed. Production should generate and store its own key.

```bash
npx tsx scripts/spikes/altana-session.mts            # address + fee quote
npx tsx scripts/spikes/altana-session.mts --execute  # grant then revoke
```

## 3. Google sign-in wallet

**Status:** test page built ✅ · login: needs a client ID, then a manual Google login

- Provider: **MetaMask Embedded Wallets (Web3Auth)**. Its docs have a Celo mainnet guide (chain `0xa4ec`). Google works out of the box with Web3Auth's own OAuth app, so no Google Cloud project is needed.
- Page: `/login-test` signs in with Google, then shows the address and whether the chain is Celo (with a switch button).
- Setup:
  1. Create a project at https://developer.metamask.io → copy the Client ID.
  2. Use **Sapphire Devnet** for localhost (Mainnet rejects localhost origins). Allowlist `http://localhost:3000`, and later `https://dozi-navy.vercel.app`.
  3. Enable Google under Social Connections. Add Celo mainnet under Chains & Networks if it isn't listed.
  4. Put `NEXT_PUBLIC_WEB3AUTH_CLIENT_ID=...` in `.env.local`, run `npm run dev`, then open http://localhost:3000/login-test.
- Note: the default Google connection and a custom Google OAuth client give **different addresses** for the same user. Pick one before onboarding real users.
