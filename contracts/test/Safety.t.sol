// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {DoziClaims} from "../src/DoziClaims.sol";
import {BaseTest} from "./Base.t.sol";
import {ReentrantToken, IClaimTarget} from "./mocks/ReentrantToken.sol";

contract SafetyTest is BaseTest {
    bytes32 internal constant ORDER = keccak256("order-001");

    function setUp() public override {
        super.setUp();
        _pay(ORDER); // claim 1 = tailor 30,000; claim 2 = rider 5,000
    }

    // ---- reclaim ----

    function test_ownerReclaimsAfterDelay() public {
        vm.warp(block.timestamp + RECLAIM_DELAY);
        vm.prank(owner);
        claims.reclaim(2);
        assertEq(cngn.balanceOf(owner), 5_000e6);

        vm.prank(rider);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 2));
        claims.claim(2);
    }

    function test_reclaimTooEarly() public {
        uint256 availableAt = block.timestamp + RECLAIM_DELAY;
        vm.warp(availableAt - 1);
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.ReclaimTooEarly.selector, 2, availableAt));
        claims.reclaim(2);
    }

    function test_onlyOwnerReclaims() public {
        vm.warp(block.timestamp + RECLAIM_DELAY);
        vm.prank(agent);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.reclaim(2);
    }

    function test_cannotReclaimClaimedFunds() public {
        vm.prank(tailor);
        claims.claim(1);
        vm.warp(block.timestamp + RECLAIM_DELAY);
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 1));
        claims.reclaim(1);
    }

    // ---- pause ----

    function test_pauseBlocksCreateAndClaim() public {
        vm.prank(owner);
        claims.pause();

        vm.prank(tailor);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        claims.claim(1);

        (address[] memory p, uint256[] memory a) = _order(1e6, 1e6);
        vm.prank(agent);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        claims.createClaims(keccak256("order-002"), p, a);

        vm.prank(owner);
        claims.unpause();
        vm.prank(tailor);
        claims.claim(1);
        assertEq(cngn.balanceOf(tailor), 30_000e6);
    }

    function test_reclaimWorksWhilePaused() public {
        vm.prank(owner);
        claims.pause();
        vm.warp(block.timestamp + RECLAIM_DELAY);
        vm.prank(owner);
        claims.reclaim(1);
        assertEq(cngn.balanceOf(owner), 30_000e6);
    }

    function test_onlyOwnerPauses() public {
        vm.prank(agent);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.pause();
    }

    // ---- reentrancy ----

    function test_claimIsNotReentrant() public {
        ReentrantToken evil = new ReentrantToken();
        DoziClaims c = new DoziClaims(evil, owner, agent, RECLAIM_DELAY);
        vm.startPrank(owner);
        c.addPayee(tailor);
        c.addPayee(address(evil));
        vm.stopPrank();

        evil.mint(agent, 2e6);
        address[] memory p = new address[](2);
        p[0] = tailor;
        p[1] = address(evil);
        uint256[] memory a = new uint256[](2);
        a[0] = 1e6;
        a[1] = 1e6;
        vm.startPrank(agent);
        evil.approve(address(c), type(uint256).max);
        c.createClaims(ORDER, p, a);
        vm.stopPrank();

        // When the tailor's payout leaves the contract, the token tries to claim #2 mid-transfer.
        evil.arm(IClaimTarget(address(c)), 2);
        vm.prank(tailor);
        vm.expectRevert(ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        c.claim(1);
        assertEq(evil.balanceOf(address(c)), 2e6);
    }
}
