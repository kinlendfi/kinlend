// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";

struct MP {
    address loanToken;
    address collateralToken;
    address oracle;
    address irm;
    uint256 lltv;
}

interface IVault {
    function setCurator(address) external;
    function setIsAllocator(address, bool) external;
    function submitCap(MP memory, uint256) external;
    function acceptCap(MP memory) external;
    function setSupplyQueue(bytes32[] calldata) external;
    function submitTimelock(uint256) external;
}

contract DeployFrontier is Script {
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant MONTRA = 0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327;
    address constant LIQUIDV = 0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D;
    address constant UNSEEN = 0x6d1523348ad84210eE51d08676618fF5DD2B2819;

    function run() external {
        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address morpho = vm.parseJsonAddress(json, ".morpho");
        address irm = vm.parseJsonAddress(json, ".irm");
        MP[3] memory mps = [
            MP(USDC, MONTRA, vm.parseJsonAddress(json, ".oracles.montra"), irm, 0.385e18),
            MP(USDC, LIQUIDV, vm.parseJsonAddress(json, ".oracles.liquidv"), irm, 0.385e18),
            MP(USDC, UNSEEN, vm.parseJsonAddress(json, ".oracles.unseen"), irm, 0.385e18)
        ];
        uint256[3] memory caps = [uint256(25_000e6), 10_000e6, 10_000e6];
        bytes32[] memory queue = new bytes32[](3);

        vm.startBroadcast();
        address vault = vm.deployCode(
            "MetaMorphoV1_1.sol:MetaMorphoV1_1", abi.encode(msg.sender, morpho, 0, USDC, "Kinlend Frontier USDC", "kfUSDC")
        );
        IVault(vault).setCurator(msg.sender);
        IVault(vault).setIsAllocator(msg.sender, true);
        for (uint256 i; i < 3; i++) {
            IVault(vault).submitCap(mps[i], caps[i]);
            IVault(vault).acceptCap(mps[i]);
            queue[i] = keccak256(abi.encode(mps[i]));
        }
        IVault(vault).setSupplyQueue(queue);
        IVault(vault).submitTimelock(1 days);
        vm.stopBroadcast();

        vm.writeJson(vm.toString(vault), path, ".vaultFrontier");
        console2.log("frontier vault", vault);
    }
}
