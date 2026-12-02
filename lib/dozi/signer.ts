import type { Account } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { DoziConfig } from "./config";

/**
 * Who signs Dozi's transactions. The verbs only ever see a `DoziSigner`, so Phase 2
 * can swap the plain EOA for an Altana session key without touching them.
 */
export interface DoziSigner {
  readonly mode: DoziConfig["AGENT_MODE"];
  /** The viem account the tagged wallet client signs with. */
  readonly account: Account;
}

export class AltanaNotReadyError extends Error {
  constructor() {
    super(
      "AGENT_MODE=altana needs a granted session: run `npx tsx scripts/altana-grant.ts` (and `--confirm`), " +
        "which writes data/altana-session.json, and set ALTANA_SESSION_KEY. Until then use AGENT_MODE=eoa.",
    );
    this.name = "AltanaNotReadyError";
  }
}

export function createSigner(config: DoziConfig): DoziSigner {
  switch (config.AGENT_MODE) {
    case "eoa":
      return { mode: "eoa", account: privateKeyToAccount(config.AGENT_PRIVATE_KEY) };
    case "altana":
      // Altana sessions are async to load (ESM SDK + session file): use loadAltanaWallet() in lib/dozi/altana.ts.
      throw new AltanaNotReadyError();
  }
}
