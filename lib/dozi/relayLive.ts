import "server-only";
import { createPublicClient, http, type Address } from "viem";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";
import { doziClaimsV2Abi } from "./abi/doziClaimsV2";
import { claimTypedData } from "./claimTypedData";
import { createRelayerWallet } from "./relayer";
import type { RelayDeps } from "./relay";
import type { Db } from "./store/db";

/** Relay dependencies wired to Celo mainnet and the tagged relayer wallet. */
export function liveRelayDeps(db: Db, contract: Address): RelayDeps {
  const publicClient = createPublicClient({ chain: celo, transport: http(process.env.RPC_URL) });
  const wallet = createRelayerWallet();
  const call = (args: { claimId: bigint; deadline: bigint; signature: `0x${string}` }) =>
    ({ address: contract, abi: doziClaimsV2Abi, functionName: "claimWithSig", args: [args.claimId, args.deadline, args.signature] }) as const;
  return {
    db,
    contract,
    relayer: wallet.account.address,
    attributionTag: process.env.ATTRIBUTION_TAG ?? "",
    readClaim: async (id) => {
      const [payee, , settled, , amount] = await publicClient.readContract({ address: contract, abi: doziClaimsV2Abi, functionName: "claims", args: [id] });
      return payee === "0x0000000000000000000000000000000000000000" ? undefined : { payee, settled, amount };
    },
    paused: () => publicClient.readContract({ address: contract, abi: doziClaimsV2Abi, functionName: "paused" }),
    // viem's publicClient.verifyTypedData handles EOAs and ERC-1271 smart wallets.
    verifySignature: ({ payee, claimId, deadline, signature }) => publicClient.verifyTypedData({ address: payee, signature, ...claimTypedData(contract, claimId, payee, deadline) }),
    simulate: async (args) => {
      await publicClient.simulateContract({ ...call(args), account: wallet.account });
    },
    send: (args) => wallet.writeContract(call(args)),
    waitFor: async (hash) => (await publicClient.waitForTransactionReceipt({ hash })).status,
    tagCodes: async (hash) => (await verifyTx({ client: publicClient, hash }))?.codes ?? [],
  };
}
