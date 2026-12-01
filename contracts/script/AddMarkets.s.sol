// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendTwapOracle} from "../src/KinlendTwapOracle.sol";
import {MP, IMorphoAdmin, IVault} from "./Deploy.s.sol";

/// @notice Adds long-tail markets (LiquidV, UNSEEN) to an existing Kinlend deployment.
/// Vault caps are submitted here and must be accepted with `acceptCap` after the vault timelock.
contract AddMarkets is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant LIQUIDV = 0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D;
    address constant UNSEEN = 0x6d1523348ad84210eE51d08676618fF5DD2B2819;
    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant RAMSES_LIQUIDV_WHYPE = 0x3D364901a3d4Cb33597Fc76C60eA2A93a5E413fE;
    address constant RAMSES_UNSEEN_WHYPE = 0x69c6e1Ab4d3B4A6D7810C6c383e429570B7147c0;
    uint256 constant LLTV = 0.385e18;
    uint256 constant CAP = 10_000e6;

    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address morpho = vm.parseJsonAddress(json, ".morpho");
        address irm = vm.parseJsonAddress(json, ".irm");
        address vault = vm.parseJsonAddress(json, ".vault");

        if (vm.envOr("ADD_LIQUIDV", true)) {
            _add(path, "liquidv", morpho, irm, vault, RAMSES_LIQUIDV_WHYPE, LIQUIDV);
        }
        if (vm.envOr("ADD_UNSEEN", true)) _add(path, "unseen", morpho, irm, vault, RAMSES_UNSEEN_WHYPE, UNSEEN);
    }

    function _add(
        string memory path,
        string memory key,
        address morpho,
        address irm,
        address vault,
        address pool,
        address token
    ) internal {
        vm.startBroadcast();
        address oracle = address(new KinlendTwapOracle(pool, token, AERO_USDC_WHYPE, USDC, 1800));
        MP memory mp = MP(USDC, token, oracle, irm, LLTV);
        IMorphoAdmin(morpho).createMarket(mp);
        IVault(vault).submitCap(mp, CAP);
        vm.stopBroadcast();
        vm.writeJson(vm.toString(oracle), path, string.concat(".oracles.", key));
        console2.log(key, oracle);
    }
}
