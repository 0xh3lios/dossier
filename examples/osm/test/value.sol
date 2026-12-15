// SPDX-License-Identifier: CC0-1.0
pragma solidity 0.5.12;

// Only this function is called by the pinned OSM.
interface DSValue {
    function peek() external view returns (bytes32, bool);
}
