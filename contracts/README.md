# DoziClaims

Holds cNGN for makers until they claim it. Dozi (the agent) locks each payee's share of an order. Each payee then claims their own share. The brand owner controls who can be paid.

## Roles

| Role | Can |
|---|---|
| `owner` (immutable) | `addPayee`, `removePayee`, `setAgent`, `reclaim` (after the delay), `pause` / `unpause` |
| `agent` | `createClaims` |
| a claim's `payee` | `claim` that one claim |

## Interface

```solidity
constructor(IERC20 token, address owner, address agent, uint256 reclaimDelay)

function createClaims(bytes32 orderId, address[] payees, uint256[] amounts) external returns (uint256 firstClaimId); // agent
function claim(uint256 claimId) external;                    // the claim's payee
function reclaim(uint256 claimId) external;                  // owner, after createdAt + reclaimDelay

function addPayee(address) external;   function removePayee(address) external;   // owner
function setAgent(address) external;   function pause() external;   function unpause() external; // owner

function isPayee(address) external view returns (bool);
function orderPaid(bytes32) external view returns (bool);
function claims(uint256) external view returns (address payee, uint64 createdAt, bool settled, bytes32 orderId, uint256 amount);
function claimCount() external view returns (uint256);
```

`createClaims` pulls the order total from the agent with `transferFrom`, so the agent has to approve the contract first. Claim ids start at 1, and the ids for one order are consecutive, starting at `firstClaimId`.

Events: `ClaimCreated(claimId, orderId, payee, amount)`, `Claimed(claimId, payee, amount)`, `Reclaimed(claimId, to, amount)`, `PayeeAdded`, `PayeeRemoved`, `AgentSet`, `Paused`, `Unpaused`.

## Invariants

1. **No strangers.** A claim can only be created for an address that is on the allowlist at that moment. Only the owner edits the allowlist. The agent can't add payees, whatever Altana's session policy allows.
2. **An order is paid at most once.** `orderPaid[orderId]` is set before any funds move, and a second `createClaims` for the same `orderId` reverts with `OrderAlreadyPaid`.
3. **Every claim settles once.** A claim is either claimed by its payee or reclaimed by the owner, never both and never twice.
4. **Only the payee withdraws their claim.** Not the agent, not another payee, not the owner (the owner can only `reclaim` after the delay, and the funds go to the owner).
5. **Funds are recoverable.** `reclaim` works while paused. Removing a payee doesn't cancel claims they already have.
6. **Balance covers open claims.** The contract's token balance is at least the sum of unsettled claim amounts. Funds only enter through `createClaims`, which pulls exactly the total it records.

All writes are `nonReentrant`. Errors are custom (no revert strings). Token transfers use `SafeERC20`.

## Develop

```bash
cd contracts
forge build
forge test
```

## Deploy

```bash
OWNER_ADDRESS=0x... AGENT_ADDRESS=0x... \
  forge script script/DeployDoziClaims.s.sol --rpc-url celo --broadcast --private-key $DEPLOYER_PRIVATE_KEY
```

On Celo Sepolia, also set `CNGN_ADDRESS`. `RECLAIM_DELAY_DAYS` defaults to 30.

## DoziClaimsV2: gasless claims

`DoziClaimsV2 is DoziClaims, EIP712`. Every v1 rule applies unchanged (allowlist, one payment per order, owner reclaim and pause). v2 adds one way to claim:

```solidity
function claimWithSig(uint256 claimId, uint256 deadline, bytes signature) external;   // anyone may submit
function claimDigest(uint256 claimId, address payee, uint256 deadline) external view returns (bytes32);
```

The payee signs EIP-712 typed data:

```
domain  { name: "DoziClaims", version: "2", chainId: 42220, verifyingContract: <v2 address> }
Claim   { claimId: uint256, payee: address, deadline: uint256 }
```

Dozi's relayer submits it, so the maker needs no CELO. Errors: `SignatureExpired(deadline)`, `BadSignature()`. Event: `ClaimRelayed(claimId, relayer)`, alongside v1's `Claimed`.

### Gasless-claim invariants

1. **Funds only ever go to the payee.** `claimWithSig` transfers to `claims[claimId].payee`, never to `msg.sender`. A relayer can submit, but it can't redirect the money.
2. **Only the payee can authorize.** The signature must verify for the claim's payee address (EOA via ECDSA, or a smart wallet via ERC-1271, using OZ `SignatureChecker`).
3. **No replay.** A claim settles exactly once (`settled`), so a used signature reverts with `AlreadySettled`. The signature is bound to `claimId`, `payee`, `deadline`, chain and contract, so it can't be reused on another claim, chain or deployment.
4. **Signatures expire.** Past `deadline`, the call reverts with `SignatureExpired`.
5. **The owner keeps control.** `pause()` stops `claimWithSig` too. `reclaim` still works after the delay and settles the claim, so it can no longer be signed for.

Tests: `test/ClaimWithSig.t.sol`, covering a valid signature, the wrong signer, binding to claim and deadline, replay, expiry, paused, already claimed, reclaimed, unknown claim, ERC-1271, and the v1 allowlist on v2.

### Deploy and switch

```bash
OWNER_ADDRESS=0x8caa60c01b7c57b95b1ba44f0b370b5e80d6faed npx tsx scripts/deploy-claims-v2.ts          # dry run
OWNER_ADDRESS=0x8caa60c01b7c57b95b1ba44f0b370b5e80d6faed npx tsx scripts/deploy-claims-v2.ts --send   # tagged deploy → deployments/42220-v2.json
npx tsx scripts/migrate-payees.ts                                                                    # which v1 payees v2 still needs
```

Then set `DOZI_CLAIMS_ADDRESS=<v2>` and `DOZI_CLAIMS_VERSION=2` (plus the `NEXT_PUBLIC_` equivalents for the web app), and add the payees on `/owner`. v1 (`0xd60f…b969`) stays deployed. It holds the Phase 1–2 proofs and its open claims can still be claimed.
