// SPDX-License-Identifier: CC0-1.0
pragma solidity 0.5.12;

import "../src/osm.sol";

interface Vm {
    function warp(uint256) external;
    function prank(address) external;
    function expectRevert(bytes calldata) external;
}

contract OSMTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address constant reader = address(0x1234);
    bytes32 constant first = bytes32(uint256(71499988600000000));
    bytes32 constant second = bytes32(uint256(72080000000000000));
    OSM osm;
    bytes32 price;
    bool valid;

    // The test controls the upstream response. OSM handles both buffers.
    function peek() external view returns (bytes32, bool) {
        return (price, valid);
    }

    function setUp() public {
        osm = new OSM(address(this));
        osm.kiss(reader);
        valid = true;
        price = first;
        vm.warp(3600);
        osm.poke();
        slots(0, false, first, true);
        price = second;
        vm.warp(7200);
        osm.poke();
        slots(first, true, second, true);
    }

    function slots(bytes32 current, bool hasCurrent, bytes32 staged, bool hasStaged) internal {
        vm.prank(reader);
        (bytes32 cur, bool curOk) = osm.peek();
        vm.prank(reader);
        (bytes32 nxt, bool nxtOk) = osm.peep();
        require(cur == current && curOk == hasCurrent, "peek mismatch");
        require(nxt == staged && nxtOk == hasStaged, "peep mismatch");
        if (hasCurrent) {
            vm.prank(reader);
            require(osm.read() == current, "read mismatch");
        } else {
            vm.expectRevert("OSM/no-current-value");
            vm.prank(reader);
            osm.read();
        }
    }

    function stopped() internal {
        require(osm.stopped() == 1 && osm.pass(), "expected eligible but stopped");
        vm.expectRevert("OSM/is-stopped");
        osm.poke();
        require(osm.zzz() == 7200, "unexpected update");
    }

    function testStopKeepsBothQuotesUntilAnUpdateAfterStart() public {
        osm.stop();
        slots(first, true, second, true);
        vm.warp(86400);
        stopped();
        slots(first, true, second, true);
        osm.start();
        slots(first, true, second, true);
        price = bytes32(uint256(42));
        osm.poke();
        slots(second, true, price, true);
    }

    function testVoidClearsBothAndRestartNeedsTwoValidPokes() public {
        osm.void();
        slots(0, false, 0, false);
        vm.warp(10800);
        stopped();
        slots(0, false, 0, false);
        osm.start();
        slots(0, false, 0, false);
        osm.poke();
        slots(0, false, second, true);
        osm.stop();
        slots(0, false, second, true);
        osm.start();
        vm.warp(14400);
        price = first;
        osm.poke();
        slots(second, true, first, true);
    }

    function testEligibilityAndInvalidSource() public {
        vm.warp(10799);
        require(!osm.pass(), "one second too early");
        vm.expectRevert("OSM/not-passed");
        osm.poke();
        slots(first, true, second, true);
        vm.warp(10800);
        require(osm.pass(), "eligible at boundary");
        valid = false;
        price = bytes32(uint256(42));
        osm.poke();
        slots(first, true, second, true);
        require(osm.zzz() == 7200 && osm.pass(), "invalid quote consumed the interval");
        valid = true;
        vm.prank(address(0x5678));
        osm.poke();
        slots(second, true, price, true);
        require(osm.zzz() == 10800 && !osm.pass(), "valid update did not advance the clock");
    }

    function testLateUpdateRoundsDownToTheHour() public {
        vm.warp(14399);
        price = first;
        osm.poke();
        require(osm.zzz() == 10800 && !osm.pass(), "wrong interval");
        slots(second, true, first, true);
        vm.warp(14400);
        require(osm.pass(), "new interval starts one second later");
        price = second;
        osm.poke();
        slots(first, true, second, true);
    }

    function testWardAndReaderAreIndependent() public {
        vm.expectRevert("OSM/contract-not-whitelisted");
        osm.peek();
        vm.expectRevert("OSM/not-authorized");
        vm.prank(reader);
        osm.stop();
        require(osm.stopped() == 0, "reader stopped the feed");
        osm.stop();
        osm.diss(reader);
        vm.expectRevert("OSM/contract-not-whitelisted");
        vm.prank(reader);
        osm.peek();
        vm.expectRevert("OSM/contract-not-whitelisted");
        vm.prank(reader);
        osm.peep();
        vm.expectRevert("OSM/contract-not-whitelisted");
        vm.prank(reader);
        osm.read();
        osm.kiss(reader);
        slots(first, true, second, true);
    }
}
