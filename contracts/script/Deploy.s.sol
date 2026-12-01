// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {KinlendTwapOracle} from "../src/KinlendTwapOracle.sol";

struct MP {
    address loanToken;
    address collateralToken;
    address oracle;
    address irm;
    uint256 lltv;
}

interface IMorphoAdmin {
    function enableIrm(address irm) external;
    function enableLltv(uint256 lltv) external;
    function createMarket(MP memory marketParams) external;
    function setFeeRecipient(address) external;
}

interface IFactory {
    function createMetaMorpho(address, uint256, address, string memory, string memory, bytes32) external returns (address);
}

interface IVault {
    function setCurator(address) external;
    function setIsAllocator(address, bool) external;
    function submitCap(MP memory, uint256) external;
    function acceptCap(MP memory) external;
    function setSupplyQueue(bytes32[] calldata) external;
    function setFeeRecipient(address) external;
    function submitTimelock(uint256) external;
}

contract Deploy is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant WHYPE = 0xbA876237B0F021A6c6D852d6c26E107997cC5E81;
    address constant KHYPE = 0x248888D396A546A69A188f3Deb476964e581E9d0;
    address constant KNTQ = 0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0;
    address constant MONTRA = 0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327;

    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant AERO_KHYPE_WHYPE = 0x180Aa783D1cFFc984CECb27B710686146A8905Db;
    address constant AERO_KNTQ_WHYPE = 0x5ecB73050f35D8bD67231512C3bef91ad0b3dcc7;
    address constant RAMSES_MONTRA_WHYPE = 0xFAAF52394737A2CcA1853798E5641A6d8E7e4D92;

    uint32 constant WINDOW = 1800;

    address morpho;
    address irm;
    address factory;
    address vault;
    address[4] oracles;
    MP[4] mps;

    function run() external {
        vm.startBroadcast();
        _core();
        _markets();
        _vault();
        vm.stopBroadcast();
        _write();
    }

    function _core() internal {
        morpho = vm.deployCode("Morpho.sol:Morpho", abi.encode(msg.sender));
        irm = vm.deployCode("AdaptiveCurveIrm.sol:AdaptiveCurveIrm", abi.encode(morpho));
        IMorphoAdmin(morpho).enableIrm(irm);
        IMorphoAdmin(morpho).enableLltv(0.77e18);
        IMorphoAdmin(morpho).enableLltv(0.625e18);
        IMorphoAdmin(morpho).enableLltv(0.385e18);
        oracles[0] = address(new KinlendTwapOracle(AERO_USDC_WHYPE, WHYPE, address(0), USDC, WINDOW));
        oracles[1] = address(new KinlendTwapOracle(AERO_KHYPE_WHYPE, KHYPE, AERO_USDC_WHYPE, USDC, WINDOW));
        oracles[2] = address(new KinlendTwapOracle(AERO_KNTQ_WHYPE, KNTQ, AERO_USDC_WHYPE, USDC, WINDOW));
        oracles[3] = address(new KinlendTwapOracle(RAMSES_MONTRA_WHYPE, MONTRA, AERO_USDC_WHYPE, USDC, WINDOW));
    }

    function _markets() internal {
        mps[0] = MP(USDC, WHYPE, oracles[0], irm, 0.77e18);
        mps[1] = MP(USDC, KHYPE, oracles[1], irm, 0.77e18);
        mps[2] = MP(USDC, KNTQ, oracles[2], irm, 0.625e18);
        mps[3] = MP(USDC, MONTRA, oracles[3], irm, 0.385e18);
        for (uint256 i; i < 4; i++) IMorphoAdmin(morpho).createMarket(mps[i]);
    }

    function _vault() internal {
        uint256[4] memory caps = [uint256(1_000_000e6), 50_000e6, 200_000e6, 50_000e6];
        bytes32[] memory queue = new bytes32[](4);
        vault = vm.deployCode(
            "MetaMorphoV1_1.sol:MetaMorphoV1_1", abi.encode(msg.sender, morpho, 0, USDC, "Kinlend Core USDC", "klUSDC")
        );
        IVault(vault).setCurator(msg.sender);
        IVault(vault).setIsAllocator(msg.sender, true);
        for (uint256 i; i < 4; i++) {
            IVault(vault).submitCap(mps[i], caps[i]);
            IVault(vault).acceptCap(mps[i]);
            queue[i] = keccak256(abi.encode(mps[i]));
        }
        IVault(vault).setSupplyQueue(queue);
        IVault(vault).submitTimelock(1 days);
    }

    function _write() internal {
        string memory o = "o";
        vm.serializeAddress(o, "whype", oracles[0]);
        vm.serializeAddress(o, "khype", oracles[1]);
        vm.serializeAddress(o, "kntq", oracles[2]);
        string memory oj = vm.serializeAddress(o, "montra", oracles[3]);
        string memory j = "d";
        vm.serializeAddress(j, "morpho", morpho);
        vm.serializeAddress(j, "irm", irm);
        vm.serializeAddress(j, "vaultFactory", factory);
        vm.serializeAddress(j, "vault", vault);
        vm.serializeUint(j, "startBlock", block.number);
        string memory out = vm.serializeString(j, "oracles", oj);
        vm.writeJson(out, string.concat("./deployments/", vm.toString(block.chainid), ".json"));
        console2.log("morpho", morpho);
        console2.log("vault", vault);
    }
}
