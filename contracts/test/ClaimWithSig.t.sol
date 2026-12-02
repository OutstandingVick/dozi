// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {DoziClaims} from "../src/DoziClaims.sol";
import {DoziClaimsV2} from "../src/DoziClaimsV2.sol";
import {MockCNGN} from "./mocks/MockCNGN.sol";
import {Mock1271Wallet} from "./mocks/Mock1271Wallet.sol";

contract ClaimWithSigTest is Test {
    MockCNGN internal cngn;
    DoziClaimsV2 internal claims;

    address internal owner = makeAddr("owner");
    address internal agent = makeAddr("agent");
    address internal relayer = makeAddr("relayer");
    address internal stranger = makeAddr("stranger");
    uint256 internal tailorKey = 0xA11CE;
    uint256 internal riderKey = 0xB0B;
    address internal tailor;
    address internal rider;

    bytes32 internal constant ORDER = keccak256("order-001");
    event ClaimRelayed(uint256 indexed claimId, address indexed relayer);
    event Claimed(uint256 indexed claimId, address indexed payee, uint256 amount);

    function setUp() public {
        tailor = vm.addr(tailorKey);
        rider = vm.addr(riderKey);
        cngn = new MockCNGN();
        claims = new DoziClaimsV2(cngn, owner, agent, 30 days);
        vm.startPrank(owner);
        claims.addPayee(tailor);
        claims.addPayee(rider);
        vm.stopPrank();
        cngn.mint(agent, 10_000e6);
        vm.startPrank(agent);
        cngn.approve(address(claims), type(uint256).max);
        address[] memory p = new address[](2);
        p[0] = tailor;
        p[1] = rider;
        uint256[] memory a = new uint256[](2);
        a[0] = 1_200e6;
        a[1] = 300e6;
        claims.createClaims(ORDER, p, a); // #1 tailor 1,200; #2 rider 300
        vm.stopPrank();
    }

    function _sign(uint256 key, uint256 claimId, address payee, uint256 deadline) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, claims.claimDigest(claimId, payee, deadline));
        return abi.encodePacked(r, s, v);
    }

    function test_relayerSubmitsPayeeSignature_fundsGoToPayee() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 1, tailor, deadline);
        vm.expectEmit(address(claims));
        emit Claimed(1, tailor, 1_200e6);
        vm.expectEmit(address(claims));
        emit ClaimRelayed(1, relayer);
        vm.prank(relayer);
        claims.claimWithSig(1, deadline, sig);
        assertEq(cngn.balanceOf(tailor), 1_200e6);
        assertEq(cngn.balanceOf(relayer), 0);
        (,, bool settled,,) = claims.claims(1);
        assertTrue(settled);
    }

    function test_wrongSignerRejected() public {
        uint256 deadline = block.timestamp + 1 hours;
        // Rider signs for the tailor's claim.
        bytes memory sig = _sign(riderKey, 1, tailor, deadline);
        vm.prank(relayer);
        vm.expectRevert(DoziClaimsV2.BadSignature.selector);
        claims.claimWithSig(1, deadline, sig);
        // A stranger's key can't claim either.
        sig = _sign(0xBAD, 1, tailor, deadline);
        vm.expectRevert(DoziClaimsV2.BadSignature.selector);
        claims.claimWithSig(1, deadline, sig);
    }

    function test_signatureIsBoundToClaimAndDeadline() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sigFor2 = _sign(riderKey, 2, rider, deadline);
        // Using claim #2's signature for claim #1 fails.
        vm.expectRevert(DoziClaimsV2.BadSignature.selector);
        claims.claimWithSig(1, deadline, sigFor2);
        // Changing the deadline breaks the signature.
        vm.expectRevert(DoziClaimsV2.BadSignature.selector);
        claims.claimWithSig(2, deadline + 1, sigFor2);
    }

    function test_replayRejected() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 1, tailor, deadline);
        claims.claimWithSig(1, deadline, sig);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 1));
        claims.claimWithSig(1, deadline, sig);
        assertEq(cngn.balanceOf(tailor), 1_200e6);
    }

    function test_expiredRejected() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 1, tailor, deadline);
        vm.warp(deadline + 1);
        vm.expectRevert(abi.encodeWithSelector(DoziClaimsV2.SignatureExpired.selector, deadline));
        claims.claimWithSig(1, deadline, sig);
    }

    function test_pausedRejected() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 1, tailor, deadline);
        vm.prank(owner);
        claims.pause();
        vm.expectRevert(Pausable.EnforcedPause.selector);
        claims.claimWithSig(1, deadline, sig);
    }

    function test_alreadyClaimedDirectlyRejected() public {
        vm.prank(tailor);
        claims.claim(1);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 1, tailor, deadline);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 1));
        claims.claimWithSig(1, deadline, sig);
    }

    function test_reclaimedClaimCannotBeSigned() public {
        vm.warp(block.timestamp + 30 days);
        vm.prank(owner);
        claims.reclaim(2);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(riderKey, 2, rider, deadline);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 2));
        claims.claimWithSig(2, deadline, sig);
    }

    function test_unknownClaim() public {
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory sig = _sign(tailorKey, 99, tailor, deadline);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.UnknownClaim.selector, 99));
        claims.claimWithSig(99, deadline, sig);
    }

    function test_smartWalletPayeeViaErc1271() public {
        uint256 walletOwnerKey = 0xC0FFEE;
        Mock1271Wallet wallet = new Mock1271Wallet(vm.addr(walletOwnerKey));
        vm.prank(owner);
        claims.addPayee(address(wallet));
        address[] memory p = new address[](1);
        p[0] = address(wallet);
        uint256[] memory a = new uint256[](1);
        a[0] = 50e6;
        vm.prank(agent);
        claims.createClaims(keccak256("order-002"), p, a); // #3
        uint256 deadline = block.timestamp + 1 hours;
        claims.claimWithSig(3, deadline, _sign(walletOwnerKey, 3, address(wallet), deadline));
        assertEq(cngn.balanceOf(address(wallet)), 50e6);
    }

    function test_v1RulesStillApply() public {
        // Agent can't pay a stranger on v2 either.
        address[] memory p = new address[](1);
        p[0] = stranger;
        uint256[] memory a = new uint256[](1);
        a[0] = 1e6;
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.NotPayee.selector, stranger));
        claims.createClaims(keccak256("order-003"), p, a);
    }
}
