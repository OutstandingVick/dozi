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
