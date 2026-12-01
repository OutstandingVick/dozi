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
      "AGENT_MODE=altana is not implemented yet. Phase 0 found that a first grant costs about 18.6 CELO in KeyStore fees, " +
        "and session policies cannot restrict recipients (DoziClaims' allowlist enforces that instead). Use AGENT_MODE=eoa for Phase 1.",
    );
    this.name = "AltanaNotReadyError";
  }
}

export function createSigner(config: DoziConfig): DoziSigner {
  switch (config.AGENT_MODE) {
    case "eoa":
      return { mode: "eoa", account: privateKeyToAccount(config.AGENT_PRIVATE_KEY) };
    case "altana":
      // TODO(phase-2): grant a session (cap + allowlist: USD₮, cNGN, Textile reactor, DoziClaims; expiry)
      // and route sends through client.execute({ session, calls }) from @altananetwork/sdk.
      throw new AltanaNotReadyError();
  }
}
