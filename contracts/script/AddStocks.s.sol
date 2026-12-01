// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendPriceHub, KinlendPushOracle} from "../src/KinlendPushOracle.sol";
import {KinlendLiquidatorV2} from "../src/KinlendLiquidatorV2.sol";
import {MP, IMorphoAdmin, IVault} from "./Deploy.s.sol";

/// @notice Adds EQX tokenized stock markets priced by a pushed Chainlink feed, plus the v4-capable liquidator.
/// Env: BOT (pusher + liquidator owner), PX_EQNVDA / PX_EQSPCX / PX_EQTSLA (USD, 8 decimals).
contract AddStocks is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant WHYPE = 0xbA876237B0F021A6c6D852d6c26E107997cC5E81;
    address constant POOL_MANAGER = 0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1;
    address constant EQNVDA = 0x5CeFf5C7316067b81B537a9aE011d6882f0A558A;
    address constant EQSPCX = 0x8264c91CedFE6CC078116083d5a3e198c16B1898;
    address constant EQTSLA = 0x7559191F12413d122493Fe43dE6d0B4544C6579F;
    uint256 constant LLTV = 0.385e18;
    uint256 constant MAX_AGE = 2 hours;

    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address morpho = vm.parseJsonAddress(json, ".morpho");
        address irm = vm.parseJsonAddress(json, ".irm");
        address frontier = vm.parseJsonAddress(json, ".vaultFrontier");
        address bot = vm.envAddress("BOT");

        vm.startBroadcast();
        address owner = msg.sender;
        KinlendPriceHub hub = new KinlendPriceHub(owner, bot);
        address o1 = _market(hub, morpho, irm, frontier, EQNVDA, vm.envUint("PX_EQNVDA"), 3_000e6);
        address o2 = _market(hub, morpho, irm, frontier, EQSPCX, vm.envUint("PX_EQSPCX"), 3_000e6);
        address o3 = _market(hub, morpho, irm, frontier, EQTSLA, vm.envUint("PX_EQTSLA"), 2_000e6);
        address liq = address(new KinlendLiquidatorV2(morpho, POOL_MANAGER, WHYPE, bot));
        vm.stopBroadcast();

        vm.writeJson(vm.toString(address(hub)), path, ".priceHub");
        vm.writeJson(vm.toString(liq), path, ".liquidatorV2");
        vm.writeJson(vm.toString(o1), path, ".oracles.eqnvda");
        vm.writeJson(vm.toString(o2), path, ".oracles.eqspcx");
        vm.writeJson(vm.toString(o3), path, ".oracles.eqtsla");
        console2.log("hub", address(hub));
        console2.log("liquidatorV2", liq);
        console2.log("eqnvda/eqspcx/eqtsla oracles", o1, o2, o3);
    }

    function _market(KinlendPriceHub hub, address morpho, address irm, address frontier, address token, uint256 px, uint256 cap)
        internal
        returns (address oracle)
    {
        hub.setPrice(token, px);
        oracle = address(new KinlendPushOracle(hub, token, 8, 6, MAX_AGE));
        MP memory mp = MP(USDC, token, oracle, irm, LLTV);
        IMorphoAdmin(morpho).createMarket(mp);
        IVault(frontier).submitCap(mp, cap);
    }
}
