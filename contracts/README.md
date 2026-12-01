# Kinlend contracts

Morpho Blue + AdaptiveCurveIrm + MetaMorpho v1.1 vault, plus `KinlendTwapOracle` (30-minute TWAP from v3-style Elysium pools, optionally chained via WHYPE to USDC).

```bash
git clone --recursive https://github.com/morpho-org/morpho-blue lib/morpho-blue
git clone --recursive https://github.com/morpho-org/morpho-blue-irm lib/morpho-blue-irm
git clone --recursive https://github.com/morpho-org/metamorpho lib/metamorpho
git clone --recursive https://github.com/morpho-org/morpho-blue-oracles lib/morpho-blue-oracles
forge build

# fork test
anvil --fork-url https://rpc.elysium.kinetiq.xyz --chain-id 99901 &
cast rpc evm_mine
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --private-key <anvil key> --broadcast --slow --non-interactive
./script/smoke.sh

# mainnet
forge script script/Deploy.s.sol --rpc-url elysium --private-key $DEPLOYER_KEY --broadcast --slow --non-interactive
```

Addresses are written to `deployments/<chainId>.json`; copy them into `app/src/deployments.json`.
MetaMorphoV1_1Factory exceeds EIP-170 with paris codegen, so the vault is deployed directly.
