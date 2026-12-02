import { defineChain, type Address } from 'viem'
import deployments from './deployments.json'

export const elysium = defineChain({
  id: 99901,
  name: 'Elysium',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.elysium.kinetiq.xyz', 'https://elysium.drpc.org'] },
  },
  blockExplorers: { default: { name: 'Elysium Explorer', url: 'https://elysium.kinetiq.xyz' } },
})

export type Token = {
  symbol: string
  name: string
  address: Address
  decimals: number
  color: string
  kind: 'Stable' | 'Core' | 'LST' | 'Crypto' | 'Stocks' | 'Ecosystem' | 'Memecoin'
}

export const TOKENS = {
  USDC: { symbol: 'USDC', name: 'USD Coin', address: '0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65', decimals: 6, color: '#2775CA', kind: 'Stable' },
  WHYPE: { symbol: 'WHYPE', name: 'Wrapped HYPE', address: '0xbA876237B0F021A6c6D852d6c26E107997cC5E81', decimals: 18, color: '#0F3933', kind: 'Core' },
  kHYPE: { symbol: 'kHYPE', name: 'Kinetiq Staked HYPE', address: '0x248888D396A546A69A188f3Deb476964e581E9d0', decimals: 18, color: '#00C2A8', kind: 'LST' },
  KNTQ: { symbol: 'KNTQ', name: 'Kinetiq', address: '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0', decimals: 18, color: '#111827', kind: 'Ecosystem' },
  MONTRA: { symbol: 'MONTRA', name: 'Montra', address: '0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327', decimals: 18, color: '#7C3AED', kind: 'Memecoin' },
  LiquidV: { symbol: 'LiquidV', name: 'LiquidV', address: '0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D', decimals: 18, color: '#2563EB', kind: 'Memecoin' },
  UETH: { symbol: 'UETH', name: 'Unit Ethereum', address: '0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd', decimals: 18, color: '#627EEA', kind: 'Crypto' },
  EQNVDA: { symbol: 'EQNVDA', name: 'EQX Tokenized NVIDIA', address: '0x5CeFf5C7316067b81B537a9aE011d6882f0A558A', decimals: 8, color: '#76B900', kind: 'Stocks' },
  EQSPCX: { symbol: 'EQSPCX', name: 'EQX Tokenized SpaceX', address: '0x8264c91CedFE6CC078116083d5a3e198c16B1898', decimals: 8, color: '#111111', kind: 'Stocks' },
  EQTSLA: { symbol: 'EQTSLA', name: 'EQX Tokenized Tesla', address: '0x7559191F12413d122493Fe43dE6d0B4544C6579F', decimals: 8, color: '#CC0000', kind: 'Stocks' },
  UNSEEN: { symbol: 'UNSEEN', name: 'unseen', address: '0x6d1523348ad84210eE51d08676618fF5DD2B2819', decimals: 18, color: '#374151', kind: 'Memecoin' },
  BLOB: { symbol: 'BLOB', name: 'Blob', address: '0x547A2a9C5AF6E4372EAD794e80EaF3F42dbBaaaC', decimals: 18, color: '#3B82F6', kind: 'Memecoin' },
  ICE: { symbol: 'ICE', name: 'Iceberg', address: '0x49c08C6Bb912f512A467a2973FB93Cb2c91436dE', decimals: 18, color: '#7DD3FC', kind: 'Memecoin' },
} satisfies Record<string, Token>

export type TokenKey = keyof typeof TOKENS

export type MarketConfig = {
  key: string
  collateral: TokenKey
  loan: TokenKey
  lltv: bigint
  oracleLabel: string
  oracle: Address
  blurb: string
}

type Deployments = {
  morpho: Address | ''
  irm: Address | ''
  vaultFactory: Address | ''
  liquidator?: Address | ''
  vaultFrontier?: Address | ''
  liquidatorV2?: Address | ''
  priceHub?: Address | ''
  leverage?: Address | ''
  vault: Address | ''
  oracles: Record<string, Address | ''>
  startBlock: number
}

export const DEPLOY = deployments as Deployments
export const ZERO = '0x0000000000000000000000000000000000000000' as Address
export const IS_LIVE = Boolean(DEPLOY.morpho)

const o = (k: string) => (DEPLOY.oracles[k] || ZERO) as Address

export const MARKETS: MarketConfig[] = [
  { key: 'whype', collateral: 'WHYPE', loan: 'USDC', lltv: 770000000000000000n, oracle: o('whype'), oracleLabel: 'TWAP 30m · USDC/WHYPE (Aero CL)', blurb: 'Borrow USDC against HYPE, the native asset of Elysium. Deposit HYPE and it is wrapped for you.' },
  { key: 'khype', collateral: 'kHYPE', loan: 'USDC', lltv: 770000000000000000n, oracle: o('khype'), oracleLabel: 'TWAP 30m · kHYPE/WHYPE → USDC', blurb: 'Borrow USDC against kHYPE and keep earning Kinetiq staking yield on your collateral.' },
  { key: 'kntq', collateral: 'KNTQ', loan: 'USDC', lltv: 625000000000000000n, oracle: o('kntq'), oracleLabel: 'TWAP 30m · KNTQ/WHYPE → USDC', blurb: 'Borrow USDC against KNTQ, the Kinetiq governance token.' },
  { key: 'montra', collateral: 'MONTRA', loan: 'USDC', lltv: 385000000000000000n, oracle: o('montra'), oracleLabel: 'TWAP 30m · MONTRA/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against MONTRA, the Montra launchpad token. Long-tail market with a conservative LLTV.' },
  { key: 'liquidv', collateral: 'LiquidV', loan: 'USDC', lltv: 385000000000000000n, oracle: o('liquidv'), oracleLabel: 'TWAP 30m · LiquidV/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against LiquidV. Long-tail market with a conservative LLTV and a 10k USDC vault cap.' },
  { key: 'ueth', collateral: 'UETH', loan: 'USDC', lltv: 385000000000000000n, oracle: o('ueth'), oracleLabel: 'TWAP 30m · UETH/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against ETH, bridged to Elysium by Unit. Thin onchain liquidity, so the LLTV is conservative.' },
  { key: 'eqnvda', collateral: 'EQNVDA', loan: 'USDC', lltv: 385000000000000000n, oracle: o('eqnvda'), oracleLabel: 'Chainlink NVDA/USD · pushed by Kinlend relayer', blurb: 'Borrow USDC against tokenized NVIDIA stock (EQX). Priced from Chainlink by a Kinlend relayer, with a conservative LLTV and a small vault cap. Prices move only in US market hours.' },
  { key: 'eqspcx', collateral: 'EQSPCX', loan: 'USDC', lltv: 385000000000000000n, oracle: o('eqspcx'), oracleLabel: 'Chainlink SPCX/USD · pushed by Kinlend relayer', blurb: 'Borrow USDC against tokenized SpaceX stock (EQX). Priced from Chainlink by a Kinlend relayer, with a conservative LLTV and a small vault cap. Prices move only in US market hours.' },
  { key: 'eqtsla', collateral: 'EQTSLA', loan: 'USDC', lltv: 385000000000000000n, oracle: o('eqtsla'), oracleLabel: 'Chainlink TSLA/USD · pushed by Kinlend relayer', blurb: 'Borrow USDC against tokenized Tesla stock (EQX). Priced from Chainlink by a Kinlend relayer, with a conservative LLTV and a small vault cap. Prices move only in US market hours.' },
  { key: 'unseen', collateral: 'UNSEEN', loan: 'USDC', lltv: 385000000000000000n, oracle: o('unseen'), oracleLabel: 'TWAP 30m · UNSEEN/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against UNSEEN. Long-tail market with a conservative LLTV and a 10k USDC vault cap.' },
  { key: 'blob', collateral: 'BLOB', loan: 'USDC', lltv: 385000000000000000n, oracle: o('blob'), oracleLabel: 'TWAP 30m · BLOB/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against BLOB. Long-tail market with a conservative LLTV and a 10k USDC vault cap.' },
  { key: 'ice', collateral: 'ICE', loan: 'USDC', lltv: 385000000000000000n, oracle: o('ice'), oracleLabel: 'TWAP 30m · ICE/WHYPE (Ramses) → USDC', blurb: 'Borrow USDC against ICE (Iceberg). Thin liquidity, so it has a conservative LLTV and a small 2k USDC vault cap.' },
]

export const SOCIAL = { x: 'https://x.com/Kinlendfinance', xHandle: '@Kinlendfinance', github: 'https://github.com/kinlendfi' }

export const API_URL = 'https://api.kinlend.org'
export const BOT_URL = 'https://bot.kinlend.org'
export const REF_KEY = 'kinlend_ref'

export const VAULTS = [
  { address: DEPLOY.vault, tag: 'Flagship', blurb: 'Conservative. Allocated to WHYPE, kHYPE, KNTQ and MONTRA markets.' },
  { address: DEPLOY.vaultFrontier ?? '', tag: 'Higher yield', blurb: 'Long-tail Elysium collateral: MONTRA, LiquidV, UNSEEN, BLOB, ICE and UETH. Tokenized stocks coming soon. Higher rates, higher risk.' },
].filter((v) => v.address)
