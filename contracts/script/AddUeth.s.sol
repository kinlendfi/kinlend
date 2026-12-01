// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendTwapOracle} from "../src/KinlendTwapOracle.sol";
import {MP, IMorphoAdmin, IVault} from "./Deploy.s.sol";

/// @notice Adds the UETH/USDC market and submits a cap on the Frontier vault (accept after its timelock).
contract AddUeth is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant UETH = 0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd;
    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant RAMSES_UETH_WHYPE = 0xb349B9E1227d6a77A232518d22109544C8302E38;
    uint256 constant LLTV = 0.385e18;
    uint256 constant CAP = 5_000e6;

    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address morpho = vm.parseJsonAddress(json, ".morpho");
        address irm = vm.parseJsonAddress(json, ".irm");
        address frontier = vm.parseJsonAddress(json, ".vaultFrontier");

        vm.startBroadcast();
        address oracle = address(new KinlendTwapOracle(RAMSES_UETH_WHYPE, UETH, AERO_USDC_WHYPE, USDC, 1800));
        MP memory mp = MP(USDC, UETH, oracle, irm, LLTV);
        IMorphoAdmin(morpho).createMarket(mp);
        IVault(frontier).submitCap(mp, CAP);
        vm.stopBroadcast();
        vm.writeJson(vm.toString(oracle), path, ".oracles.ueth");
        console2.log("ueth oracle", oracle);
    }
}
