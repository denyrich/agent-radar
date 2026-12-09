// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../AgentRadar.sol";
import "../MockAgentId.sol";

/// @title AgentRadarTest
/// @notice Unit tests for AgentRadar: Agent ID gating, 24h check-in
///         cooldown, one-claim-per-(holder, mintId), and event emission.
contract AgentRadarTest is Test {
    MockAgentId internal registry;
    AgentRadar internal radar;

    address internal holder = makeAddr("holder");
    address internal holder2 = makeAddr("holder2");
    address internal nonHolder = makeAddr("nonHolder");

    event CheckIn(address indexed holder, uint256 timestamp);
    event RadarClaim(address indexed holder, uint256 indexed mintId, uint256 timestamp);

    function setUp() public {
        registry = new MockAgentId();
        radar = new AgentRadar(address(registry));
        registry.mint(holder);
        registry.mint(holder2);
        // nonHolder intentionally receives nothing.
    }

    // ---- registry wiring ----

    function test_RegistryAddressStored() public view {
        assertEq(address(radar.agentIdRegistry()), address(registry));
    }

    function test_HasAgentIdView() public view {
        assertTrue(radar.hasAgentId(holder));
        assertTrue(radar.hasAgentId(holder2));
        assertFalse(radar.hasAgentId(nonHolder));
    }

    function test_ConstructorRevertsOnZeroRegistry() public {
        vm.expectRevert("AgentRadar: registry is zero address");
        new AgentRadar(address(0));
    }

    // ---- gating: non-holder is rejected on every write ----

    function test_NonHolderCheckInReverts() public {
        vm.prank(nonHolder);
        vm.expectRevert(AgentRadar.NotAgentIdHolder.selector);
        radar.checkIn();
    }

    function test_NonHolderClaimRadarReverts() public {
        vm.prank(nonHolder);
        vm.expectRevert(AgentRadar.NotAgentIdHolder.selector);
        radar.claimRadar(1);
    }

    function test_NonHolderCannotClaimEvenAfterHolderClaims() public {
        vm.prank(holder);
        radar.claimRadar(7);
        vm.prank(nonHolder);
        vm.expectRevert(AgentRadar.NotAgentIdHolder.selector);
        radar.claimRadar(7);
    }

    // ---- checkIn: happy path + event + counters ----

    function test_HolderCheckInSucceeds() public {
        vm.prank(holder);
        vm.expectEmit(true, false, false, true, address(radar));
        emit CheckIn(holder, block.timestamp);
        radar.checkIn();

        assertEq(radar.lastCheckIn(holder), block.timestamp);
        assertEq(radar.getCheckInCount(holder), 1);
    }

    function test_CheckInDoesNotAffectOtherHolders() public {
        vm.prank(holder);
        radar.checkIn();
        assertEq(radar.getCheckInCount(holder2), 0);
        assertEq(radar.lastCheckIn(holder2), 0);
    }

    // ---- checkIn: 24h cooldown ----

    function test_SecondCheckInWithin24hReverts() public {
        vm.prank(holder);
        radar.checkIn();

        vm.prank(holder);
        vm.expectRevert(
            abi.encodeWithSelector(
                AgentRadar.CheckInCooldownActive.selector,
                block.timestamp + 1 days
            )
        );
        radar.checkIn();
    }

    function test_CheckInOneSecondBeforeCooldownEndsReverts() public {
        vm.prank(holder);
        radar.checkIn();

        uint256 nextAllowed = radar.lastCheckIn(holder) + 1 days;
        vm.warp(nextAllowed - 1);
        vm.prank(holder);
        vm.expectRevert(
            abi.encodeWithSelector(
                AgentRadar.CheckInCooldownActive.selector,
                nextAllowed
            )
        );
        radar.checkIn();
    }

    function test_CheckInAfterExactly24hSucceeds() public {
        vm.prank(holder);
        radar.checkIn();

        vm.warp(block.timestamp + 1 days);
        vm.prank(holder);
        radar.checkIn();

        assertEq(radar.getCheckInCount(holder), 2);
    }

    function test_CheckInAfter25hSucceeds() public {
        vm.prank(holder);
        radar.checkIn();

        uint256 t = block.timestamp;
        vm.warp(t + 25 hours);
        vm.prank(holder);
        radar.checkIn();

        assertEq(radar.getCheckInCount(holder), 2);
        assertEq(radar.lastCheckIn(holder), block.timestamp);
    }

    // ---- claimRadar: happy path + event + counters ----

    function test_HolderClaimRadarSucceeds() public {
        vm.prank(holder);
        vm.expectEmit(true, true, false, true, address(radar));
        emit RadarClaim(holder, 42, block.timestamp);
        radar.claimRadar(42);

        assertTrue(radar.hasClaimed(holder, 42));
        assertEq(radar.getClaimCount(holder), 1);
    }

    function test_ClaimDifferentMintIdsSucceeds() public {
        vm.startPrank(holder);
        radar.claimRadar(1);
        radar.claimRadar(2);
        radar.claimRadar(3);
        vm.stopPrank();

        assertEq(radar.getClaimCount(holder), 3);
        assertTrue(radar.hasClaimed(holder, 1));
        assertTrue(radar.hasClaimed(holder, 2));
        assertTrue(radar.hasClaimed(holder, 3));
        assertFalse(radar.hasClaimed(holder, 4));
    }

    function test_ClaimSameMintIdByDifferentHolderSucceeds() public {
        vm.prank(holder);
        radar.claimRadar(9);
        vm.prank(holder2);
        radar.claimRadar(9);

        assertTrue(radar.hasClaimed(holder, 9));
        assertTrue(radar.hasClaimed(holder2, 9));
        assertEq(radar.getClaimCount(holder), 1);
        assertEq(radar.getClaimCount(holder2), 1);
    }

    // ---- claimRadar: double claim rejected ----

    function test_DoubleClaimSameMintIdReverts() public {
        vm.prank(holder);
        radar.claimRadar(5);

        vm.prank(holder);
        vm.expectRevert(
            abi.encodeWithSelector(AgentRadar.AlreadyClaimed.selector, 5)
        );
        radar.claimRadar(5);

        assertEq(radar.getClaimCount(holder), 1);
    }

    function test_DoubleClaimRevertsEvenAfterOtherClaims() public {
        vm.startPrank(holder);
        radar.claimRadar(1);
        radar.claimRadar(2);
        vm.expectRevert(
            abi.encodeWithSelector(AgentRadar.AlreadyClaimed.selector, 1)
        );
        radar.claimRadar(1);
        vm.stopPrank();

        assertEq(radar.getClaimCount(holder), 2);
    }

    // ---- no value / no approval surface ----

    function test_ContractHasNoPayableFallback() public {
        // Sending BNB to the contract must fail (no receive/fallback).
        (bool ok,) = address(radar).call{value: 1 ether}("");
        assertFalse(ok);
        assertEq(address(radar).balance, 0);
    }

    function test_MintIdZeroIsAcceptedAsPlainRecord() public {
        // mintId is an off-chain id recorded as given; 0 is a valid record.
        vm.prank(holder);
        radar.claimRadar(0);
        assertTrue(radar.hasClaimed(holder, 0));
    }
}
