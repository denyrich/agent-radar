// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../contracts/AgentRadar.sol";
import "../contracts/MockAgentId.sol";

/// @title DeployAgentRadar
/// @notice Deploy script for AgentRadar (Binance Agent ID Hackathon entry).
///
///         TESTNET (chain 97):
///           forge script script/Deploy.s.sol:DeployAgentRadar \
///             --rpc-url bsc_testnet --broadcast
///           Deploys MockAgentId (test-only registry stand-in, because the
///           official registry is not on testnet), mints 1 mock Agent ID to
///           the deployer, then deploys AgentRadar pointed at the mock.
///
///         MAINNET (chain 56) — ONLY after Deny's explicit approval:
///           forge script script/Deploy.s.sol:DeployAgentRadar \
///             --rpc-url bsc --broadcast
///           Deploys AgentRadar pointed at the OFFICIAL registry
///           0x60b9262456de011f7d15a54cdd8c48baaa8b022f. No mock is deployed.
///
///         The deployer key comes from env var PRIVATE_KEY. NEVER commit it.
///         This script moves NO funds and requests NO approval: deployment
///         only spends gas.
contract DeployAgentRadar is Script {
    /// @notice Official SPACE ID Agent ID registry on BSC mainnet (chain 56).
    address internal constant OFFICIAL_REGISTRY =
        0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        vm.startBroadcast(deployerKey);

        address registry;
        if (block.chainid == 56) {
            // MAINNET: official registry only. No mock, no exceptions.
            registry = OFFICIAL_REGISTRY;
            console.log("chain: BSC mainnet (56)");
            console.log("registry: official Agent ID (SPACE ID)");
        } else {
            // TESTNET (or any non-mainnet chain): mock registry stand-in.
            MockAgentId mock = new MockAgentId();
            mock.mint(deployer);
            registry = address(mock);
            console.log("chain: testnet/other, chainid:", block.chainid);
            console.log("registry: MockAgentId (TEST ONLY)");
            console.log("mock registry:", registry);
            console.log("mock Agent ID minted to deployer:", deployer);
        }

        AgentRadar radar = new AgentRadar(registry);
        console.log("AgentRadar:", address(radar));
        console.log("registry used:", address(radar.agentIdRegistry()));
        console.log("deployer:", deployer);

        vm.stopBroadcast();
    }
}
