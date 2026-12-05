import { z } from "zod";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { celo, celoSepolia } from "viem/chains";

/** Fixed Celo mainnet addresses. */
export const ADDRESSES = {
  usdt: getAddress("0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e"),
  cngn: getAddress("0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f"),
  textileReactor: getAddress("0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3"),
  identityRegistry: getAddress("0x8004A169FB4a3325136EB29fA0ceB6D2e539a432"),
} as const;

export const CHAINS = { 42220: celo, 11142220: celoSepolia } as const;
export type ChainId = keyof typeof CHAINS;

export const EXPLORERS: Record<ChainId, string> = {
  42220: "https://celoscan.io",
  11142220: "https://celo-sepolia.blockscout.com",
};

export const TEXTILE_API = "https://api.textilecredit.com/v2";

const address = z
  .string()
  .refine((v) => isAddress(v), "not an address")
  .transform((v) => getAddress(v) as Address);

const privateKey = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, "must be a 0x-prefixed 32-byte hex key")
  .transform((v) => v as Hex);

const schema = z.object({
  ATTRIBUTION_TAG: z.string().regex(/^celo_[0-9a-z]+$/, "must look like celo_xxxxxxxx"),
  AGENT_MODE: z.enum(["eoa", "altana"]).default("eoa"),
  AGENT_PRIVATE_KEY: privateKey,
  CHAIN_ID: z.coerce
    .number()
    .refine((v): v is ChainId => v in CHAINS, "unsupported chain")
    .default(42220),
  RPC_URL: z.string().url().optional(),
  DOZI_CLAIMS_ADDRESS: address.optional(),
  /** 1 = Phase 1 contract (payee pays gas), 2 = gasless claims via claimWithSig. */
  DOZI_CLAIMS_VERSION: z.coerce.number().int().min(1).max(2).default(1),
  MAX_RATE_DEVIATION_BPS: z.coerce.number().int().min(0).max(10_000).default(150),
  /**
   * "live" (default): median of the FX API and a Textile preview. "fallback": skip live sources and
   * use REFERENCE_NGN_PER_USDT, logged as reference: fallback (used to prove the rate hold).
   */
  RATE_REFERENCE_SOURCES: z.enum(["live", "fallback"]).default("live"),
  /** Fallback reference FX rate (cNGN per 1 USD₮), used and logged only when no live source answers. */
  REFERENCE_NGN_PER_USDT: z.string().regex(/^\d+(\.\d+)?$/).optional(),
});

export type DoziConfig = z.infer<typeof schema> & { CHAIN_ID: ChainId };

export class ConfigError extends Error {
  constructor(issues: string[]) {
    super(`Invalid Dozi config:\n  - ${issues.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

/** Parse and validate env. Never includes secret values in errors. */
export function loadConfig(env: Record<string, string | undefined> = process.env): DoziConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }
  return parsed.data as DoziConfig;
}

export function chainOf(config: DoziConfig) {
  return CHAINS[config.CHAIN_ID];
}

export function explorerTx(config: DoziConfig, hash: Hex): string {
  return `${EXPLORERS[config.CHAIN_ID]}/tx/${hash}`;
}
