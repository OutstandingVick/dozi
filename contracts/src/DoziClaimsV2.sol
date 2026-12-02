// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {DoziClaims} from "./DoziClaims.sol";

/// @title DoziClaimsV2
/// @notice DoziClaims plus gasless claims: the payee signs an EIP-712 message and anyone (Dozi's
///         relayer) submits it. Funds always go to the payee, never to the submitter.
contract DoziClaimsV2 is DoziClaims, EIP712 {
    using SafeERC20 for IERC20;

    bytes32 public constant CLAIM_TYPEHASH = keccak256("Claim(uint256 claimId,address payee,uint256 deadline)");

    error SignatureExpired(uint256 deadline);
    error BadSignature();

    event ClaimRelayed(uint256 indexed claimId, address indexed relayer);

    constructor(IERC20 token_, address owner_, address agent_, uint256 reclaimDelay_)
        DoziClaims(token_, owner_, agent_, reclaimDelay_)
        EIP712("DoziClaims", "2")
    {}

    /// @notice The EIP-712 digest a payee signs to authorize claiming `claimId`.
    function claimDigest(uint256 claimId, address payee, uint256 deadline) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(CLAIM_TYPEHASH, claimId, payee, deadline)));
    }

    /// @notice Claim on the payee's behalf with their signature. Anyone may submit; the payee is paid.
    /// @dev A claim settles once, so a signature can't be replayed. Supports EOA and ERC-1271 payees.
    function claimWithSig(uint256 claimId, uint256 deadline, bytes calldata signature) external whenNotPaused nonReentrant {
        if (block.timestamp > deadline) revert SignatureExpired(deadline);
        Claim storage c = _openClaim(claimId);
        address payee = c.payee;
        if (!SignatureChecker.isValidSignatureNow(payee, claimDigest(claimId, payee, deadline), signature)) revert BadSignature();
        c.settled = true;
        emit Claimed(claimId, payee, c.amount);
        emit ClaimRelayed(claimId, msg.sender);
        token.safeTransfer(payee, c.amount);
    }
}
