# Dozi

AI payout agent for Nigerian exporters. When an international order is paid in USD₮, Dozi converts on Textile FX and pays each maker (tailor, supplier, rider) in cNGN within minutes, under an owner-controlled Altana mandate: spend cap, payee list, expiry, one-tap revoke.

## ERC-8004 registration (Celo mainnet)

| | |
|---|---|
| Agent ID | **10200** |
| Identity Registry | [`0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`](https://celoscan.io/address/0x8004A169FB4a3325136EB29fA0ceB6D2e539a432) |
| Owner | [`0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3`](https://celoscan.io/address/0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3) |
| Agent card | https://dozi-navy.vercel.app/agent.json |
| Registration tx | [`0x3eb679d2…4d409416`](https://celoscan.io/tx/0x3eb679d20a3965506c2305c1aa8633537f464df189dc5b941729dc41d4409416) |
| Attribution tag | `celo_ed5ff827b4f9` (ERC-8021) |

## Development

```bash
npm install
npm run dev
```

## Registering

`scripts/register.mts` registers the agent card with the Identity Registry and checks the attribution tag on the transaction. It reads `AGENT_PRIVATE_KEY`, `AGENT_URI` and `ATTRIBUTION_TAG` from `.env`.

```bash
npm run register
```

Running it again mints a new agent ID. Dozi is already registered as 10200.
