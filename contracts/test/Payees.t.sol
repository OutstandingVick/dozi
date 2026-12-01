// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {DoziClaims} from "../src/DoziClaims.sol";
import {BaseTest} from "./Base.t.sol";

contract PayeesTest is BaseTest {
    event PayeeAdded(address indexed payee);
    event PayeeRemoved(address indexed payee);

    function test_ownerAddsPayee() public {
        vm.expectEmit(address(claims));
        emit PayeeAdded(tailor);
        vm.prank(owner);
        claims.addPayee(tailor);
        assertTrue(claims.isPayee(tailor));
    }

    function test_ownerRemovesPayee() public {
        vm.startPrank(owner);
        claims.addPayee(tailor);
        vm.expectEmit(address(claims));
        emit PayeeRemoved(tailor);
        claims.removePayee(tailor);
        vm.stopPrank();
        assertFalse(claims.isPayee(tailor));
    }

    function test_agentCannotAddPayee() public {
        vm.prank(agent);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.addPayee(stranger);
    }

    function test_strangerCannotRemovePayee() public {
        vm.prank(owner);
        claims.addPayee(tailor);
        vm.prank(stranger);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.removePayee(tailor);
    }

    function test_revertsOnZeroOrDuplicate() public {
        vm.startPrank(owner);
        vm.expectRevert(DoziClaims.ZeroAddress.selector);
        claims.addPayee(address(0));
        claims.addPayee(tailor);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.AlreadyPayee.selector, tailor));
        claims.addPayee(tailor);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.NotPayee.selector, rider));
        claims.removePayee(rider);
        vm.stopPrank();
    }

    function test_onlyOwnerSetsAgent() public {
        vm.prank(agent);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.setAgent(stranger);
        vm.prank(owner);
        claims.setAgent(rider);
        assertEq(claims.agent(), rider);
    }

    function testFuzz_nonOwnerCannotAdd(address caller, address payee) public {
        vm.assume(caller != owner);
        vm.prank(caller);
        vm.expectRevert(DoziClaims.NotOwner.selector);
        claims.addPayee(payee);
    }
}
