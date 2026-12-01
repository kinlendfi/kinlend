# Kinlend

The lending layer for [Elysium](https://elysium.kinetiq.xyz) (chain ID 99901), built on Morpho Blue and MetaMorpho.

Lend USDC and earn interest from borrowers. Borrow USDC against HYPE, kHYPE, KNTQ, UETH, tokenized stocks and Elysium tokens, each in its own isolated market.

- App: https://kinlend.org
- Docs: https://kinlend.org/docs
- API and MCP: https://api.kinlend.org (MCP endpoint: `/mcp`)
- X: https://x.com/Kinlendfinance

## Repository

| Folder | What it is |
| --- | --- |
| `contracts/` | Foundry project: deploy scripts for Morpho Blue, AdaptiveCurveIrm and MetaMorpho vaults, plus Kinlend's TWAP and push oracles, liquidator and 1-click leverage router |
| `app/` | Web app (Vite, React, viem) |
| `api/` | Cloudflare Worker: points indexer, history, vault stats, public API, MCP server and Telegram alerts |
| `bot/` | Cloudflare Worker: permissionless liquidation bot |

## Mainnet contracts (Elysium)

| Contract | Address |
| --- | --- |
| Morpho Blue | `0x8410eD2fCec62F4B314B15697F9c5e5524763A10` |
| Core USDC vault (MetaMorpho) | `0x5F2457E5d6FB28509e29b9b5330fD186b8D458D5` |
| Frontier USDC vault (MetaMorpho) | `0x62De41A1521cFC6EEb4ff1E2199c1c8f8A80Ffc5` |
| Leverage router | `0x0fd96fAe5eFBC5f97729Bf81Dc9b6F6eC3E417d0` |
| Liquidator | `0x739c17a379ef86418d85d0Af93e9314E60cf69b8` |

All markets, oracles and the IRM are listed in [`contracts/deployments/99901.json`](contracts/deployments/99901.json).

## Run the app

```bash
cd app
npm install
npm run dev
```

## Security

Morpho Blue and MetaMorpho are used unmodified. Kinlend's own oracles, liquidator and leverage router have not been audited yet. Lending carries risk, including total loss of collateral. Report issues to team@kinlend.org.
