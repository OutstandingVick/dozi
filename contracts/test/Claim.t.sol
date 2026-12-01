// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {DoziClaims} from "../src/DoziClaims.sol";
import {BaseTest} from "./Base.t.sol";

contract ClaimTest is BaseTest {
    bytes32 internal constant ORDER = keccak256("order-001");

    event Claimed(uint256 indexed claimId, address indexed payee, uint256 amount);

    function setUp() public override {
        super.setUp();
        _pay(ORDER); // claim 1 = tailor 30,000; claim 2 = rider 5,000
    }

    function test_payeeClaims() public {
        vm.expectEmit(address(claims));
        emit Claimed(1, tailor, 30_000e6);
        vm.prank(tailor);
        claims.claim(1);

        assertEq(cngn.balanceOf(tailor), 30_000e6);
        assertEq(cngn.balanceOf(address(claims)), 5_000e6);
        (,, bool settled,,) = claims.claims(1);
        assertTrue(settled);
    }

    function test_nonPayeeRejected() public {
        vm.prank(stranger);
        vm.expectRevert(DoziClaims.NotClaimPayee.selector);
        claims.claim(1);

        // Another valid payee cannot take someone else's claim either.
        vm.prank(rider);
        vm.expectRevert(DoziClaims.NotClaimPayee.selector);
        claims.claim(1);

        vm.prank(agent);
        vm.expectRevert(DoziClaims.NotClaimPayee.selector);
        claims.claim(1);
    }

    function test_cannotClaimTwice() public {
        vm.startPrank(tailor);
        claims.claim(1);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadySettled.selector, 1));
        claims.claim(1);
        vm.stopPrank();
        assertEq(cngn.balanceOf(tailor), 30_000e6);
    }

    function test_unknownClaim() public {
        vm.prank(tailor);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.UnknownClaim.selector, 99));
        claims.claim(99);
    }

    function test_removedPayeeCanStillClaim() public {
        vm.prank(owner);
        claims.removePayee(rider);
        vm.prank(rider);
        claims.claim(2);
        assertEq(cngn.balanceOf(rider), 5_000e6);
    }
}
