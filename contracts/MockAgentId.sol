// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MockAgentId
/// @notice TEST-ONLY mock of the SPACE ID Agent ID registry (ERC-721).
/// @dev Deployed on BSC TESTNET only, because the official Agent ID
///      registry (0x60b9262456de011f7d15a54cdd8c48baaa8b022f) does not exist
///      on testnet. NEVER deploy this to mainnet and NEVER point the
///      mainnet AgentRadar at it — mainnet must use the official registry.
///      Minimal on purpose: only `balanceOf` (the one function AgentRadar
///      reads) plus a `mint` helper so test accounts can become holders.
contract MockAgentId {
    mapping(address owner => uint256 balance) private _balances;

    /// @notice Give `to` one mock Agent ID (test helper).
    function mint(address to) external {
        _balances[to] += 1;
    }

    /// @notice Number of mock Agent IDs held by `owner`.
    function balanceOf(address owner) external view returns (uint256) {
        return _balances[owner];
    }
}
