// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {IOracle} from "morpho-blue/interfaces/IOracle.sol";

/// @notice USD prices (8 decimals) for assets without onchain TWAP liquidity, pushed by an offchain relayer
/// that reads Chainlink and Pyth. Each push is bounded relative to the previous price; the owner can
/// override after large gaps (e.g. earnings) and rotate the pusher. The owner is fixed at deployment.
contract KinlendPriceHub {
    struct Px {
        uint128 price;
        uint64 updatedAt;
    }

    uint256 public constant MAX_STEP_BPS = 2500;

    address public immutable OWNER;
    address public pusher;
    mapping(address => Px) public prices;

    event Pushed(address indexed asset, uint256 price);
    event PusherSet(address pusher);

    error NotOwner();
    error NotPusher();
    error StepTooLarge(address asset, uint256 prev, uint256 next);

    constructor(address owner, address pusher_) {
        OWNER = owner;
        pusher = pusher_;
        emit PusherSet(pusher_);
    }

    function push(address[] calldata assets, uint256[] calldata px) external {
        if (msg.sender != pusher) revert NotPusher();
        require(assets.length == px.length, "len");
        for (uint256 i; i < assets.length; ++i) {
            uint256 prev = prices[assets[i]].price;
            uint256 next = px[i];
            require(next > 0, "zero");
            if (prev == 0) revert StepTooLarge(assets[i], prev, next);
            uint256 diff = next > prev ? next - prev : prev - next;
            if (diff * 10_000 > prev * MAX_STEP_BPS) revert StepTooLarge(assets[i], prev, next);
            _set(assets[i], next);
        }
    }

    /// @notice Owner path for the first price and for gaps larger than MAX_STEP_BPS.
    function setPrice(address asset, uint256 px) external {
        if (msg.sender != OWNER) revert NotOwner();
        require(px > 0, "zero");
        _set(asset, px);
    }

    function setPusher(address pusher_) external {
        if (msg.sender != OWNER) revert NotOwner();
        pusher = pusher_;
        emit PusherSet(pusher_);
    }

    function _set(address asset, uint256 px) internal {
        prices[asset] = Px(uint128(px), uint64(block.timestamp));
        emit Pushed(asset, px);
    }
}

/// @notice Morpho Blue oracle reading a KinlendPriceHub price. Reverts when the price is older than MAX_AGE,
/// which pauses borrowing and liquidations until the relayer catches up. The loan token is treated as $1.
contract KinlendPushOracle is IOracle {
    KinlendPriceHub public immutable HUB;
    address public immutable ASSET;
    uint256 public immutable MAX_AGE;
    uint256 internal immutable SCALE;

    constructor(KinlendPriceHub hub, address asset, uint8 collateralDecimals, uint8 loanDecimals, uint256 maxAge) {
        HUB = hub;
        ASSET = asset;
        MAX_AGE = maxAge;
        SCALE = 10 ** (36 + uint256(loanDecimals) - uint256(collateralDecimals) - 8);
        price();
    }

    function price() public view returns (uint256) {
        (uint128 px, uint64 at) = HUB.prices(ASSET);
        require(px > 0, "no price");
        require(block.timestamp - at <= MAX_AGE, "stale");
        return uint256(px) * SCALE;
    }
}
