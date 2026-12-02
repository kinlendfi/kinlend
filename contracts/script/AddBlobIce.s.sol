// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendTwapOracle} from "../src/KinlendTwapOracle.sol";
import {MP, IMorphoAdmin, IVault} from "./Deploy.s.sol";

/// @notice Adds BLOB and ICE markets and submits their Frontier vault caps (accept after the vault timelock).
contract AddBlobIce is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant BLOB = 0x547A2a9C5AF6E4372EAD794e80EaF3F42dbBaaaC;
    address constant ICE = 0x49c08C6Bb912f512A467a2973FB93Cb2c91436dE;
    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant RAMSES_BLOB_WHYPE = 0x87F04c2b3be96082A868A09A9D63491a26b38F94;
    address constant RAMSES_ICE_WHYPE = 0x779491Fc569c408c4bbB65390D1b873419D3918b;
    uint256 constant LLTV = 0.385e18;

    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address morpho = vm.parseJsonAddress(json, ".morpho");
        address irm = vm.parseJsonAddress(json, ".irm");
        address vault = vm.parseJsonAddress(json, ".vaultFrontier");
        _add(path, "blob", morpho, irm, vault, RAMSES_BLOB_WHYPE, BLOB, 10_000e6);
        _add(path, "ice", morpho, irm, vault, RAMSES_ICE_WHYPE, ICE, 2_000e6);
    }

    function _add(string memory path, string memory key, address morpho, address irm, address vault, address pool, address token, uint256 cap)
        internal
    {
        vm.startBroadcast();
        address oracle = address(new KinlendTwapOracle(pool, token, AERO_USDC_WHYPE, USDC, 1800));
        MP memory mp = MP(USDC, token, oracle, irm, LLTV);
        IMorphoAdmin(morpho).createMarket(mp);
        IVault(vault).submitCap(mp, cap);
        vm.stopBroadcast();
        vm.writeJson(vm.toString(oracle), path, string.concat(".oracles.", key));
        console2.log(key, oracle);
    }
}
