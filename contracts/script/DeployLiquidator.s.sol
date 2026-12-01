// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendLiquidator} from "../src/KinlendLiquidator.sol";

/// @notice Deploys the flash liquidator owned by the bot wallet (`BOT` env var).
contract DeployLiquidator is Script {
    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        address morpho = vm.parseJsonAddress(vm.readFile(path), ".morpho");
        address bot = vm.envAddress("BOT");
        vm.startBroadcast();
        address liq = address(new KinlendLiquidator(morpho, bot));
        vm.stopBroadcast();
        vm.writeJson(vm.toString(liq), path, ".liquidator");
        console2.log("liquidator", liq);
    }
}
