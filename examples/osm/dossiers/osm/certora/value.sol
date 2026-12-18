// SPDX-License-Identifier: CC0-1.0
pragma solidity 0.5.12;

// ABI required to compile poke(). No selected rule calls into a feed.
interface DSValue {
    function peek() external view returns (bytes32 value, bool valid);
}
