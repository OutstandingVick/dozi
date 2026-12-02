# Phase 3 plan

## AskBots review findings

Checked 2026-12-02 on `OutstandingVick/dozi`: **no review found.** There are no issues (open or closed), no pull requests and no commit comments, so there are no `fix(review)` commits. If a review lands later, its findings go here, and the fixes follow as `fix(review): …` commits.

## Decisions

| Area | Choice | Why |
|---|---|---|
| Hosted store | **Turso (libSQL)** via `@libsql/client` | Same SQL as the Phase 2 SQLite store, so the schema carries over unchanged. Works from Vercel functions and from the local watcher. `file:` URLs run the test suite with no network. |
| Gasless claims | **DoziClaims v2** with EIP-712 `claimWithSig` | v1's `claim` requires `msg.sender == payee`, so makers would need CELO. With v2 the maker signs and a relayer submits, and funds still go only to the payee. |
| Relayer | Separate key (`RELAYER_PRIVATE_KEY`), tagged wallet client | Keeps the agent key out of a public endpoint. Every relayed tx carries `celo_0fa20309f0d2`. |
| Maker wallets | **MetaMask Embedded Wallets (Web3Auth)**, Google sign-in | Its docs have a Celo mainnet guide (chain `0xa4ec`). The default Google connection needs no Google Cloud project. Makers only sign typed data. |
| v1 | Stays live and documented | It holds the Phase 1–2 proofs. New orders pay into v2. |

## Needs the owner (accounts and credentials)

1. Create a Turso database and set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Create a Web3Auth project. Set `NEXT_PUBLIC_WEB3AUTH_CLIENT_ID`, enable Google, add Celo mainnet, and allowlist `http://localhost:3000` and `https://dozi-navy.vercel.app`.
3. Deploy v2 (one command), add payees from `/owner`, and fund the relayer with a little CELO.
