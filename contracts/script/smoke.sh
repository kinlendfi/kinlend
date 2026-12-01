#!/usr/bin/env bash
# Fork smoke test: run against an anvil fork of Elysium after `forge script script/Deploy.s.sol`.
set -euo pipefail
C=~/.foundry/bin/cast; R=${RPC:-http://127.0.0.1:8545}
D=deployments/99901.json
MORPHO=$(jq -r .morpho $D); IRM=$(jq -r .irm $D); VAULT=$(jq -r .vault $D)
USDC=0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65; WHYPE=0xbA876237B0F021A6c6D852d6c26E107997cC5E81
USER=0x70997970C51812dc3A010C7d01b50e0d17dc79C8; UK=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
WHALE=0x97796D80b6A1db78632f7451196b04f307329EB6
for k in whype khype kntq montra; do
  p=$($C call $(jq -r .oracles.$k $D) "price()(uint256)" --rpc-url $R | cut -d' ' -f1)
  echo "oracle $k USD $(python3 -c "print($p/1e36*1e12)")"
done
$C rpc anvil_impersonateAccount $WHALE --rpc-url $R >/dev/null
$C rpc anvil_setBalance $WHALE 0x8AC7230489E80000 --rpc-url $R >/dev/null
$C send $USDC "transfer(address,uint256)" $USER 10000000000 --from $WHALE --unlocked --rpc-url $R >/dev/null
s() { $C send "$@" --private-key $UK --rpc-url $R >/dev/null; }
s $USDC "approve(address,uint256)" $VAULT 5000000000
s $VAULT "deposit(uint256,address)" 5000000000 $USER
echo "vault totalAssets $($C call $VAULT 'totalAssets()(uint256)' --rpc-url $R)"
MP="($USDC,$WHYPE,$(jq -r .oracles.whype $D),$IRM,770000000000000000)"
ID=$($C keccak $($C abi-encode "f((address,address,address,address,uint256))" "$MP"))
s $WHYPE "deposit()" --value 10ether
s $WHYPE "approve(address,uint256)" $MORPHO 10000000000000000000
s $MORPHO "supplyCollateral((address,address,address,address,uint256),uint256,address,bytes)" "$MP" 10000000000000000000 $USER 0x
s $MORPHO "borrow((address,address,address,address,uint256),uint256,uint256,address,address)" "$MP" 300000000 0 $USER $USER
echo "market $($C call $MORPHO 'market(bytes32)(uint128,uint128,uint128,uint128,uint128,uint128)' $ID --rpc-url $R | tr '\n' ' ')"
echo "position $($C call $MORPHO 'position(bytes32,address)(uint256,uint128,uint128)' $ID $USER --rpc-url $R | tr '\n' ' ')"
echo "borrowRate/s $($C call $IRM 'borrowRateView((address,address,address,address,uint256),(uint128,uint128,uint128,uint128,uint128,uint128))(uint256)' "$MP" "($($C call $MORPHO 'market(bytes32)(uint128,uint128,uint128,uint128,uint128,uint128)' $ID --rpc-url $R | cut -d' ' -f1 | paste -sd,))" --rpc-url $R)"
# borrowing past LLTV must revert
if $C send $MORPHO "borrow((address,address,address,address,uint256),uint256,uint256,address,address)" "$MP" 600000000 0 $USER $USER --private-key $UK --rpc-url $R >/dev/null 2>&1; then echo "FAIL: overborrow allowed"; exit 1; else echo "overborrow reverted OK"; fi
s $USDC "approve(address,uint256)" $MORPHO 1000000000
s $MORPHO "repay((address,address,address,address,uint256),uint256,uint256,address,bytes)" "$MP" 0 $($C call $MORPHO 'position(bytes32,address)(uint256,uint128,uint128)' $ID $USER --rpc-url $R | sed -n 2p | cut -d' ' -f1) $USER 0x
s $MORPHO "withdrawCollateral((address,address,address,address,uint256),uint256,address,address)" "$MP" 10000000000000000000 $USER $USER
echo "after repay+withdraw $($C call $MORPHO 'position(bytes32,address)(uint256,uint128,uint128)' $ID $USER --rpc-url $R | tr '\n' ' ')"
echo SMOKE OK
