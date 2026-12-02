# Deploying Dozi

Dozi runs in two places that share one hosted database:

| Where | What | Keys it holds |
|---|---|---|
| **Vercel** (`https://dozi-navy.vercel.app`) | landing page, `/owner`, `/pay`, `/join`, `/claim`, `/r`, APIs, **claim relayer** | relayer key, Turso token |
| **Your machine** | `scripts/watch.ts`: watches payments and runs the agent (convert → pay) | agent key, Altana session key, LLM key |

Both read and write the same **Turso** database, so `/owner` on Vercel shows what the agent did on your machine.

## 1. Hosted store (Turso)

1. Create a database at [turso.tech](https://turso.tech) (free tier is fine): `turso db create dozi`, then `turso db show dozi --url` and `turso db tokens create dozi`.
2. Put `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `.env`.
3. Copy your local data across: `npx tsx scripts/migrate-store.ts` (dry run), then `--apply`.

## 2. Environment variables

See `lib/dozi/deployCheck.ts` for the full list. Copy them from `.env` to Vercel:

```bash
npx tsx scripts/vercel-env.ts            # dry run: shows what would be set, values hidden
npx tsx scripts/vercel-env.ts --apply    # sets them on Vercel (production)
```

These are never sent: `AGENT_PRIVATE_KEY`, `ALTANA_SESSION_KEY`, test-payee keys and `LLM_API_KEY`. They stay on your machine with the watcher.

## 3. Check

`https://dozi-navy.vercel.app/api/health` says which features are configured (never their values) and whether the store is reachable.

## Web3Auth (maker Google sign-in)

At [developer.metamask.io](https://developer.metamask.io), create a project on **Sapphire Mainnet** and copy the Client ID into `NEXT_PUBLIC_WEB3AUTH_CLIENT_ID`. Enable **Google** under Social Connections, and allowlist `https://dozi-navy.vercel.app` (and `http://localhost:3000` for local dev with `NEXT_PUBLIC_WEB3AUTH_NETWORK=devnet`). Celo mainnet is configured in code.
