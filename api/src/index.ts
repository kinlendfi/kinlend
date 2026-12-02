import { createPublicClient, decodeEventLog, defineChain, encodeAbiParameters, encodeFunctionData, parseUnits, fallback, getAddress, http, isAddress, keccak256, parseAbi, type Address, type Hex } from 'viem'

interface Env { STATE: KVNamespace; RPC?: string; TG_TOKEN?: string; TG_SECRET?: string }

const chain = defineChain({
  id: 99901,
  name: 'Elysium',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.elysium.kinetiq.xyz'] } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
})

const MORPHO: Address = '0x8410eD2fCec62F4B314B15697F9c5e5524763A10'
const VAULT: Address = '0x5F2457E5d6FB28509e29b9b5330fD186b8D458D5'
const FRONTIER: Address = '0x62De41A1521cFC6EEb4ff1E2199c1c8f8A80Ffc5'
const VAULTS = [VAULT, FRONTIER]
const IRM: Address = '0x6f462fdda7037Fa5467b205A2ffa0B359fC89C64'
const USDC: Address = '0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65'
const LIQUIDATOR: Address = '0xdc549157506173f62699A486E644b4bD36Ce43f6'
const START_BLOCK = 13772683n
const EXPLORER_API = 'https://elysium.kinetiq.xyz/api'
const EXCLUDE = new Set([MORPHO, VAULT, FRONTIER, LIQUIDATOR, '0x0fd96fAe5eFBC5f97729Bf81Dc9b6F6eC3E417d0', '0x739c17a379ef86418d85d0Af93e9314E60cf69b8', '0x0000000000000000000000000000000000000000'].map((a) => a.toLowerCase()))
const LIQUIDATE_TOPIC = '0xa4946ede45d0c6f06a0f5ce92c9ad3b4751452d2fe0e25010783bcab57a67e41'
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

// Points per USD per day.
const SUPPLY_RATE = 1
const BORROW_RATE = 2
const REF_SHARE = 0.1
// Season 1 boosts: early-bird multiplier on all points, plus extra weight for borrows in selected markets.
const EARLY_MULT = 2
const EARLY_END = Date.UTC(2026, 11, 31, 17, 0, 0) / 1000
const BORROW_BOOST: Record<string, number> = { WHYPE: 1.5, kHYPE: 1.5, KNTQ: 1.5 }
const SEASON = { name: 'Season 1', start: '2026-11-30', earlyEnd: new Date(EARLY_END * 1000).toISOString() }
const MAX_DT = 3600

type Mkt = { key: string; collateral: Address; oracle: Address; lltv: bigint; decimals: number }
const MARKETS: Mkt[] = [
  { key: 'WHYPE', collateral: '0xbA876237B0F021A6c6D852d6c26E107997cC5E81', oracle: '0xcF5cc18A09023D15756b538Fd355d3f5f8393c1a', lltv: 770000000000000000n, decimals: 18 },
  { key: 'kHYPE', collateral: '0x248888D396A546A69A188f3Deb476964e581E9d0', oracle: '0x6f5d635bDa7Bf87dF92c9bAAb04BE15210A7f542', lltv: 770000000000000000n, decimals: 18 },
  { key: 'KNTQ', collateral: '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0', oracle: '0x1Ecf45284Ac9F7e6b6F758e937C08c32feE62232', lltv: 625000000000000000n, decimals: 18 },
  { key: 'MONTRA', collateral: '0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327', oracle: '0x5EC9Af850176217845445468eD3941486B18bD04', lltv: 385000000000000000n, decimals: 18 },
  { key: 'LiquidV', collateral: '0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D', oracle: '0xdc8037308fdb068Fa562AAE39AAdc89088130aF6', lltv: 385000000000000000n, decimals: 18 },
  { key: 'UETH', collateral: '0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd', oracle: '0x8283b5E03B4AaCa6679a5B5d61D53212c1FDf5af', lltv: 385000000000000000n, decimals: 18 },
  { key: 'EQNVDA', collateral: '0x5CeFf5C7316067b81B537a9aE011d6882f0A558A', oracle: '0x1D4657dc888Bf29f643a7f3C8994aD6D9df29A0F', lltv: 385000000000000000n, decimals: 8 },
  { key: 'EQSPCX', collateral: '0x8264c91CedFE6CC078116083d5a3e198c16B1898', oracle: '0x3f6ef3Ae920AA71119E6dB5c2b8B108a84b8F9Cd', lltv: 385000000000000000n, decimals: 8 },
  { key: 'EQTSLA', collateral: '0x7559191F12413d122493Fe43dE6d0B4544C6579F', oracle: '0x82E5B8DdDD858Ae8316A4b29220cfA35B3D5CC43', lltv: 385000000000000000n, decimals: 8 },
  { key: 'UNSEEN', collateral: '0x6d1523348ad84210eE51d08676618fF5DD2B2819', oracle: '0x679ad3146CfB5cd5F0047D59125888F88299F188', lltv: 385000000000000000n, decimals: 18 },
  { key: 'BLOB', collateral: '0x547A2a9C5AF6E4372EAD794e80EaF3F42dbBaaaC', oracle: '0xC3F72CeC095528D365e69453352fBc6C74f424DD', lltv: 385000000000000000n, decimals: 18 },
  { key: 'ICE', collateral: '0x49c08C6Bb912f512A467a2973FB93Cb2c91436dE', oracle: '0x96CF5C052553e5e0A52CC881FC56a2ceE6d16fa9', lltv: 385000000000000000n, decimals: 18 },
]
const params = (m: Mkt) => ({ loanToken: USDC, collateralToken: m.collateral, oracle: m.oracle, irm: IRM, lltv: m.lltv })
const marketId = (m: Mkt) =>
  keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }], [USDC, m.collateral, m.oracle, IRM, m.lltv]))
const IDS = MARKETS.map(marketId)
const ID_KEY = new Map(MARKETS.map((m, i) => [IDS[i].toLowerCase(), m.key]))

const morphoAbi = parseAbi([
  'function position(bytes32 id, address user) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)',
  'function market(bytes32 id) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)',
])
const irmAbi = parseAbi([
  'struct MarketParams { address loanToken; address collateralToken; address oracle; address irm; uint256 lltv; }',
  'struct Market { uint128 totalSupplyAssets; uint128 totalSupplyShares; uint128 totalBorrowAssets; uint128 totalBorrowShares; uint128 lastUpdate; uint128 fee; }',
  'function borrowRateView(MarketParams marketParams, Market market) view returns (uint256)',
])
const vaultAbi = parseAbi(['function balanceOf(address) view returns (uint256)', 'function totalAssets() view returns (uint256)', 'function totalSupply() view returns (uint256)'])
const oracleAbi = parseAbi(['function price() view returns (uint256)'])

type Acct = { pts: number; refPts: number; ref?: string; supply: number; borrow: number; borrowW?: number }
type Liq = { market: string; borrower: string; liquidator: string; repaid: number; seized: string; tx: string; block: string }
type State = { lastBlock: string; lastSnap?: number; accts: Record<string, Acct>; liqs: Liq[] }

const client = (env: Env) =>
  createPublicClient({
    chain,
    transport: env.RPC
      ? http(env.RPC, { batch: true })
      : fallback([http('https://elysium.drpc.org', { batch: { batchSize: 20 }, retryCount: 3 }), http('https://rpc.elysium.kinetiq.xyz')], { retryCount: 2 }),
  })

const topicAddr = (t?: string) => (t && /^0x0{24}[0-9a-f]{40}$/i.test(t) ? ('0x' + t.slice(26)).toLowerCase() : undefined)

async function loadState(env: Env): Promise<State> {
  return ((await env.STATE.get('state', 'json')) as State | null) ?? { lastBlock: (START_BLOCK - 1n).toString(), accts: {}, liqs: [] }
}

async function index(env: Env) {
  const pc = client(env)
  const st = await loadState(env)
  const head = await pc.getBlockNumber()
  const from = BigInt(st.lastBlock) + 1n
  // Explorer API has no block-range cap (public RPCs cap getLogs at 100 blocks at ~10 blocks/s).
  type XLog = { address: string; topics: (string | null)[]; data: string; transactionHash: string; blockNumber: string }
  let upTo = head
  const logs: { address: string; topics: string[]; data: string; transactionHash: string; blockNumber: bigint }[] = []
  for (const addr of [MORPHO, ...VAULTS]) {
    const r = (await fetch(`${EXPLORER_API}?module=logs&action=getLogs&fromBlock=${from}&toBlock=${head}&address=${addr}`).then((x) => x.json())) as { status: string; message: string; result: XLog[] | null }
    if (r.status !== '1' && r.message !== 'No logs found') throw new Error(`explorer logs: ${r.message}`)
    const rows = (r.result ?? []).map((l) => ({ ...l, topics: l.topics.filter((t): t is string => !!t), blockNumber: BigInt(l.blockNumber) }))
    if (rows.length >= 1000) {
      const last = rows[rows.length - 1].blockNumber - 1n
      if (last < upTo) upTo = last
    }
    logs.push(...rows)
  }
  const fresh = logs.filter((l) => l.blockNumber <= upTo).sort((a, b) => Number(a.blockNumber - b.blockNumber))
  for (const l of fresh) {
    const t = l.topics
    const isVault = VAULTS.some((v) => v.toLowerCase() === l.address.toLowerCase())
    if (isVault && t[0] !== TRANSFER_TOPIC) continue
    if (!isVault && !ID_KEY.has((t[1] ?? '').toLowerCase())) continue
    for (const x of t.slice(1)) {
      const a = topicAddr(x)
      if (a && !EXCLUDE.has(a)) st.accts[a] ??= { pts: 0, refPts: 0, supply: 0, borrow: 0 }
    }
    if (!isVault && t[0] === LIQUIDATE_TOPIC) {
      const d = l.data.slice(2)
      const word = (i: number) => BigInt('0x' + d.slice(i * 64, i * 64 + 64))
      st.liqs.unshift({ market: ID_KEY.get(t[1].toLowerCase())!, liquidator: topicAddr(t[2])!, borrower: topicAddr(t[3])!, repaid: Number(word(0)) / 1e6, seized: word(2).toString(), tx: l.transactionHash, block: l.blockNumber.toString() })
    }
  }
  st.liqs = st.liqs.slice(0, 50)
  if (upTo >= from) st.lastBlock = upTo.toString()

  const users = Object.keys(st.accts) as Address[]
  if (users.length) {
    const [mks, vta, vts] = await Promise.all([
      Promise.all(IDS.map((id) => pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'market', args: [id] }))),
      Promise.all(VAULTS.map((v) => pc.readContract({ address: v, abi: vaultAbi, functionName: 'totalAssets' }))),
      Promise.all(VAULTS.map((v) => pc.readContract({ address: v, abi: vaultAbi, functionName: 'totalSupply' }))),
    ])
    const calls = users.flatMap((u) => [
      ...VAULTS.map((v) => ({ address: v, abi: vaultAbi, functionName: 'balanceOf', args: [u] }) as const),
      ...IDS.map((id) => ({ address: MORPHO, abi: morphoAbi, functionName: 'position', args: [id, u] }) as const),
    ])
    const res = await pc.multicall({ contracts: calls, allowFailure: false })
    const now = Math.floor(Date.now() / 1000)
    const dt = st.lastSnap ? Math.min(now - st.lastSnap, MAX_DT) : 0
    const per = IDS.length + VAULTS.length
    users.forEach((u, i) => {
      let supply = VAULTS.reduce((acc, _, k) => { const vs = res[i * per + k] as bigint; return acc + (vts[k] > 0n ? Number((vs * vta[k]) / vts[k]) / 1e6 : 0) }, 0)
      let borrow = 0
      let borrowW = 0
      IDS.forEach((_, j) => {
        const [ss, bs] = res[i * per + VAULTS.length + j] as readonly [bigint, bigint, bigint]
        const [tsa, tss, tba, tbs] = mks[j]
        supply += Number((ss * (tsa + 1n)) / (tss + 1_000_000n)) / 1e6
        const b = Number((bs * (tba + 1n)) / (tbs + 1_000_000n)) / 1e6
        borrow += b
        borrowW += b * (BORROW_BOOST[MARKETS[j].key] ?? 1)
      })
      const a = st.accts[u]
      const mult = st.lastSnap && st.lastSnap < EARLY_END ? EARLY_MULT : 1
      const earned = ((a.supply * SUPPLY_RATE + (a.borrowW ?? a.borrow) * BORROW_RATE) * dt * mult) / 86400
      a.pts += earned
      if (a.ref && st.accts[a.ref]) st.accts[a.ref].refPts += earned * REF_SHARE
      a.supply = supply
      a.borrow = borrow
      a.borrowW = borrowW
    })
    st.lastSnap = now
  }
  await env.STATE.put('state', JSON.stringify(st))
}

async function markets(env: Env) {
  const pc = client(env)
  return Promise.all(MARKETS.map(async (m, i) => {
    const mk = await pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'market', args: [IDS[i]] })
    const [tsa, tss, tba, tbs, lu, fee] = mk
    const [rate, px] = await Promise.all([
      lu > 0n ? pc.readContract({ address: IRM, abi: irmAbi, functionName: 'borrowRateView', args: [params(m), { totalSupplyAssets: tsa, totalSupplyShares: tss, totalBorrowAssets: tba, totalBorrowShares: tbs, lastUpdate: lu, fee }] }).catch(() => 0n) : 0n,
      pc.readContract({ address: m.oracle, abi: oracleAbi, functionName: 'price' }).catch(() => 0n),
    ])
    const util = tsa > 0n ? Number(tba) / Number(tsa) : 0
    const borrowApy = Math.expm1((Number(rate) / 1e18) * 31_536_000)
    return {
      market: `${m.key}/USDC`, id: IDS[i], params: { ...params(m), lltv: m.lltv.toString() },
      lltv: Number(m.lltv) / 1e18, totalSupplyUsd: Number(tsa) / 1e6, totalBorrowUsd: Number(tba) / 1e6, utilization: util,
      borrowApy, supplyApy: borrowApy * util * (1 - Number(fee) / 1e18),
      collateralPriceUsd: px > 0n ? (Number(px) / 1e36) * 10 ** (m.decimals - 6) : null,
    }
  }))
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type, mcp-session-id, mcp-protocol-version, accept' }
const json = (d: unknown, status = 200, maxAge = 30) => Response.json(d, { status, headers: { ...CORS, 'cache-control': `max-age=${maxAge}` } })

const refMessage = (user: string, referrer: string) => `Kinlend referral\n\nI was referred by ${getAddress(referrer)}.\nWallet: ${getAddress(user)}`

async function bindRef(req: Request, env: Env) {
  const body = (await req.json().catch(() => ({}))) as { user?: string; referrer?: string; signature?: Hex }
  const { user, referrer, signature } = body
  if (!user || !referrer || !signature || !isAddress(user) || !isAddress(referrer)) return json({ error: 'bad request' }, 400, 0)
  const u = user.toLowerCase(), r = referrer.toLowerCase()
  if (u === r) return json({ error: 'cannot refer yourself' }, 400, 0)
  const ok = await client(env).verifyMessage({ address: user, message: refMessage(user, referrer), signature }).catch(() => false)
  if (!ok) return json({ error: 'invalid signature' }, 401, 0)
  const st = await loadState(env)
  st.accts[u] ??= { pts: 0, refPts: 0, supply: 0, borrow: 0 }
  st.accts[r] ??= { pts: 0, refPts: 0, supply: 0, borrow: 0 }
  if (st.accts[u].ref) return json({ error: 'referrer already set', ref: st.accts[u].ref }, 409, 0)
  if (st.accts[r].ref === u) return json({ error: 'circular referral' }, 400, 0)
  st.accts[u].ref = r
  await env.STATE.put('state', JSON.stringify(st))
  return json({ ok: true, ref: r }, 200, 0)
}

function board(st: State) {
  return Object.entries(st.accts)
    .filter(([address]) => !EXCLUDE.has(address))
    .map(([address, a]) => ({ address, points: a.pts + a.refPts, supplyUsd: a.supply, borrowUsd: a.borrow, referrals: 0, ref: a.ref }))
    .map((row, _, all) => ({ ...row, referrals: all.filter((x) => x.ref === row.address).length }))
    .sort((x, y) => y.points - x.points)
}

const txAbi = parseAbi([
  'struct MarketParams { address loanToken; address collateralToken; address oracle; address irm; uint256 lltv; }',
  'function supplyCollateral(MarketParams marketParams, uint256 assets, address onBehalf, bytes data)',
  'function withdrawCollateral(MarketParams marketParams, uint256 assets, address onBehalf, address receiver)',
  'function borrow(MarketParams marketParams, uint256 assets, uint256 shares, address onBehalf, address receiver) returns (uint256, uint256)',
  'function repay(MarketParams marketParams, uint256 assets, uint256 shares, address onBehalf, bytes data) returns (uint256, uint256)',
  'function deposit(uint256 assets, address receiver) returns (uint256)',
  'function withdraw(uint256 assets, address receiver, address owner) returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
])
const MARKET_KEYS = MARKETS.map((m) => m.key)
const MCP_TOOLS = [
  { name: 'get_markets', description: 'List every Kinlend market on Elysium (chain 99901): LLTV, total supply/borrow in USD, utilization, borrow and supply APY, collateral oracle price.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_position', description: 'Read a wallet\'s Kinlend positions: vault deposit, and per market collateral, debt and health factor (liquidatable below 1).', inputSchema: { type: 'object', properties: { address: { type: 'string', description: '0x wallet address' } }, required: ['address'] } },
  { name: 'get_points', description: 'Read a wallet\'s Kinlend Season 1 points, rank and referrals.', inputSchema: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] } },
  {
    name: 'build_transaction',
    description: 'Build unsigned transactions (to, data, value) for a Kinlend action. The server never signs. Steps must be sent in order from `account`. Amounts are human units (USDC for vault_deposit/vault_withdraw/borrow/repay, collateral token for supply_collateral/withdraw_collateral).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['vault_deposit', 'vault_withdraw', 'supply_collateral', 'withdraw_collateral', 'borrow', 'repay'] },
        market: { type: 'string', enum: MARKET_KEYS, description: 'Collateral market (not needed for vault actions)' },
        vault: { type: 'string', enum: ['core', 'frontier'], description: 'Vault for vault actions (default core)' },
        amount: { type: 'string', description: 'Amount in token units, e.g. "100.5"' },
        account: { type: 'string', description: 'Wallet that will sign' },
      },
      required: ['action', 'amount', 'account'],
    },
  },
  {
    name: 'get_swap_quote',
    description: 'Quote a swap on Elysium or a bridge into/out of Elysium via Relay and LI.FI, best route first. Returns unsigned transactions for `account` to sign on the source chain. Use 0x0000000000000000000000000000000000000000 for the native token. Amount is in base units (e.g. "100000000" for 100 USDC).',
    inputSchema: {
      type: 'object',
      properties: {
        fromChain: { type: 'number', description: 'Source chain id, e.g. 8453 Base, 42161 Arbitrum, 1 Ethereum, 999 HyperEVM, 99901 Elysium' },
        toChain: { type: 'number', description: 'Destination chain id (default 99901)' },
        fromToken: { type: 'string' }, toToken: { type: 'string' },
        amount: { type: 'string', description: 'Amount in base units' },
        account: { type: 'string', description: 'Wallet that will sign and receive' },
      },
      required: ['fromChain', 'fromToken', 'toToken', 'amount', 'account'],
    },
  },
]

async function swapQuote(a: Record<string, string>) {
  if (!isAddress(a.account ?? '') || !isAddress(a.fromToken ?? '') || !isAddress(a.toToken ?? '')) throw new Error('account, fromToken and toToken must be addresses')
  if (!/^\d+$/.test(String(a.amount))) throw new Error('amount must be base units')
  const fromChain = Number(a.fromChain), toChain = Number(a.toChain ?? 99901)
  const u = new URL('https://li.quest/v1/quote')
  Object.entries({ fromChain, toChain, fromToken: a.fromToken, toToken: a.toToken, fromAmount: a.amount, fromAddress: a.account, toAddress: a.account, slippage: 0.005, integrator: 'kinlend' }).forEach(([k, v]) => u.searchParams.set(k, String(v)))
  const [relay, lifi] = await Promise.allSettled([
    fetch('https://api.relay.link/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: a.account, recipient: a.account, originChainId: fromChain, destinationChainId: toChain, originCurrency: a.fromToken, destinationCurrency: a.toToken, amount: String(a.amount), tradeType: 'EXACT_INPUT' }) })
      .then((r) => r.json() as Promise<any>).then((d) => {
        if (!d.steps) throw new Error(d.message ?? 'no route')
        return { provider: 'Relay', toAmount: d.details.currencyOut.amount as string, seconds: d.details.timeEstimate, steps: d.steps.flatMap((s: any) => s.items.map((it: any) => ({ description: s.description ?? s.id, chainId: it.data.chainId, to: it.data.to, data: it.data.data, value: it.data.value ?? '0' }))) }
      }),
    fetch(u).then((r) => r.json() as Promise<any>).then((d) => {
      if (!d.transactionRequest) throw new Error(d.message ?? 'no route')
      const tr = d.transactionRequest
      const steps = []
      if (BigInt(a.fromToken) !== 0n && d.estimate.approvalAddress) steps.push({ description: `Approve ${d.estimate.approvalAddress} (skip if allowance is enough)`, chainId: fromChain, to: a.fromToken, data: encodeFunctionData({ abi: parseAbi(['function approve(address,uint256)']), functionName: 'approve', args: [d.estimate.approvalAddress, BigInt(a.amount)] }), value: '0' })
      steps.push({ description: `Execute via ${d.toolDetails?.name ?? d.tool}`, chainId: Number(tr.chainId ?? fromChain), to: tr.to, data: tr.data, value: BigInt(tr.value ?? 0).toString() })
      return { provider: 'LI.FI', toAmount: d.estimate.toAmount as string, seconds: d.estimate.executionDuration, steps }
    }),
  ])
  const quotes = [relay, lifi].flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])).sort((x, y) => (BigInt(y.toAmount) > BigInt(x.toAmount) ? 1 : -1))
  if (!quotes.length) throw new Error(`No route: ${[relay, lifi].map((r) => (r.status === 'rejected' ? String(r.reason?.message ?? r.reason) : '')).join('; ')}`)
  const errors = [relay, lifi].flatMap((r, i) => (r.status === 'rejected' ? [`${i ? 'LI.FI' : 'Relay'}: ${String(r.reason?.message ?? r.reason).slice(0, 160)}`] : []))
  return { fromChain, toChain, quotes, ...(errors.length ? { errors } : {}) }
}

async function position(env: Env, address: Address) {
  const pc = client(env)
  const [vs, vta, vts, rows] = await Promise.all([
    pc.readContract({ address: VAULT, abi: vaultAbi, functionName: 'balanceOf', args: [address] }),
    pc.readContract({ address: VAULT, abi: vaultAbi, functionName: 'totalAssets' }),
    pc.readContract({ address: VAULT, abi: vaultAbi, functionName: 'totalSupply' }),
    Promise.all(MARKETS.map(async (m, i) => {
      const [[ss, bs, col], mk, px] = await Promise.all([
        pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'position', args: [IDS[i], address] }),
        pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'market', args: [IDS[i]] }),
        pc.readContract({ address: m.oracle, abi: oracleAbi, functionName: 'price' }).catch(() => 0n),
      ])
      const debt = (bs * (mk[2] + 1n) + mk[3] + 1_000_000n - 1n) / (mk[3] + 1_000_000n)
      const maxBorrow = (((col * px) / 10n ** 36n) * m.lltv) / 10n ** 18n
      return { market: `${m.key}/USDC`, collateral: Number(col) / 10 ** m.decimals, supplied: Number((ss * (mk[0] + 1n)) / (mk[1] + 1_000_000n)) / 1e6, debtUsdc: Number(debt) / 1e6, maxBorrowUsdc: Number(maxBorrow) / 1e6, healthFactor: debt > 0n ? Number((maxBorrow * 10_000n) / debt) / 10_000 : null }
    })),
  ])
  const [fs, fta, fts] = await Promise.all([pc.readContract({ address: FRONTIER, abi: vaultAbi, functionName: 'balanceOf', args: [address] }), pc.readContract({ address: FRONTIER, abi: vaultAbi, functionName: 'totalAssets' }), pc.readContract({ address: FRONTIER, abi: vaultAbi, functionName: 'totalSupply' })])
  return { address, vaultDepositUsdc: vts > 0n ? Number((vs * vta) / vts) / 1e6 : 0, frontierVaultDepositUsdc: fts > 0n ? Number((fs * fta) / fts) / 1e6 : 0, markets: rows.filter((r) => r.collateral || r.supplied || r.debtUsdc) }
}

function buildTx(a: { action: string; market?: string; vault?: string; amount: string; account: string }) {
  if (!isAddress(a.account)) throw new Error('account must be an address')
  const account = getAddress(a.account)
  const vaultAction = a.action.startsWith('vault_')
  const V = a.vault === 'frontier' ? FRONTIER : VAULT
  const vName = a.vault === 'frontier' ? 'Kinlend Frontier USDC' : 'Kinlend Core USDC'
  const m = MARKETS.find((x) => x.key.toLowerCase() === (a.market ?? '').toLowerCase())
  if (!vaultAction && !m) throw new Error(`market must be one of ${MARKET_KEYS.join(', ')}`)
  const usdc = () => parseUnits(a.amount, 6)
  const coll = () => parseUnits(a.amount, m!.decimals)
  const step = (to: Address, data: Hex, description: string) => ({ to, data, value: '0', description })
  const approve = (token: Address, spender: Address, amt: bigint, sym: string) => step(token, encodeFunctionData({ abi: txAbi, functionName: 'approve', args: [spender, amt] }), `Approve ${a.amount} ${sym}`)
  switch (a.action) {
    case 'vault_deposit': return [approve(USDC, V, usdc(), 'USDC'), step(V, encodeFunctionData({ abi: txAbi, functionName: 'deposit', args: [usdc(), account] }), `Deposit ${a.amount} USDC into ${vName}`)]
    case 'vault_withdraw': return [step(V, encodeFunctionData({ abi: txAbi, functionName: 'withdraw', args: [usdc(), account, account] }), `Withdraw ${a.amount} USDC from ${vName}`)]
    case 'supply_collateral': return [approve(m!.collateral, MORPHO, coll(), m!.key), step(MORPHO, encodeFunctionData({ abi: txAbi, functionName: 'supplyCollateral', args: [params(m!), coll(), account, '0x'] }), `Post ${a.amount} ${m!.key} as collateral`)]
    case 'withdraw_collateral': return [step(MORPHO, encodeFunctionData({ abi: txAbi, functionName: 'withdrawCollateral', args: [params(m!), coll(), account, account] }), `Withdraw ${a.amount} ${m!.key} collateral`)]
    case 'borrow': return [step(MORPHO, encodeFunctionData({ abi: txAbi, functionName: 'borrow', args: [params(m!), usdc(), 0n, account, account] }), `Borrow ${a.amount} USDC against ${m!.key}`)]
    case 'repay': return [approve(USDC, MORPHO, usdc(), 'USDC'), step(MORPHO, encodeFunctionData({ abi: txAbi, functionName: 'repay', args: [params(m!), usdc(), 0n, account, '0x'] }), `Repay ${a.amount} USDC in ${m!.key} market`)]
  }
  throw new Error('unknown action')
}

async function mcpCall(env: Env, name: string, args: Record<string, string>) {
  if (name === 'get_markets') return { chainId: 99901, morpho: MORPHO, vault: VAULT, frontierVault: FRONTIER, markets: await markets(env) }
  if (name === 'get_position') { if (!isAddress(args.address ?? '')) throw new Error('address required'); return position(env, getAddress(args.address)) }
  if (name === 'get_points') {
    if (!isAddress(args.address ?? '')) throw new Error('address required')
    const st = await loadState(env); const rows = board(st); const a = args.address.toLowerCase(); const i = rows.findIndex((r) => r.address === a)
    return { address: a, rank: i >= 0 ? i + 1 : null, points: rows[i]?.points ?? 0, referrals: rows[i]?.referrals ?? 0, referralLink: `https://kinlend.org/?ref=${a}` }
  }
  if (name === 'build_transaction') return { chainId: 99901, steps: buildTx(args as never) }
  if (name === 'get_swap_quote') return swapQuote(args)
  throw new Error(`unknown tool ${name}`)
}

const historyAbi = parseAbi([
  'event Supply(bytes32 indexed id, address indexed caller, address indexed onBehalf, uint256 assets, uint256 shares)',
  'event Withdraw(bytes32 indexed id, address caller, address indexed onBehalf, address indexed receiver, uint256 assets, uint256 shares)',
  'event Borrow(bytes32 indexed id, address caller, address indexed onBehalf, address indexed receiver, uint256 assets, uint256 shares)',
  'event Repay(bytes32 indexed id, address indexed caller, address indexed onBehalf, uint256 assets, uint256 shares)',
  'event SupplyCollateral(bytes32 indexed id, address indexed caller, address indexed onBehalf, uint256 assets)',
  'event WithdrawCollateral(bytes32 indexed id, address caller, address indexed onBehalf, address indexed receiver, uint256 assets)',
  'event Liquidate(bytes32 indexed id, address indexed caller, address indexed borrower, uint256 repaidAssets, uint256 repaidShares, uint256 seizedAssets, uint256 badDebtAssets, uint256 badDebtShares)',
  'event Deposit(address indexed sender, address indexed owner, uint256 assets, uint256 shares)',
  'event Withdraw(address indexed sender, address indexed receiver, address indexed owner, uint256 assets, uint256 shares)',
])
const MKT_DEC = new Map(MARKETS.map((m, i) => [IDS[i].toLowerCase(), m]))

async function history(address: Address) {
  const t = '0x' + address.slice(2).toLowerCase().padStart(64, '0')
  type XLog = { address: string; topics: (string | null)[]; data: string; transactionHash: string; timeStamp: string; blockNumber: string; logIndex: string }
  let partial = false
  const q = async (addr: string, topic: 2 | 3): Promise<XLog[]> => {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(`${EXPLORER_API}?module=logs&action=getLogs&fromBlock=${START_BLOCK}&toBlock=latest&address=${addr}&topic${topic}=${t}`).then((r) => r.json() as Promise<{ result: XLog[] | string | null; message?: string }>)
        if (Array.isArray(r.result)) return r.result
        if (r.message === 'No logs found') return []
      } catch {}
      await new Promise((res) => setTimeout(res, 400 * (i + 1)))
    }
    partial = true
    return []
  }
  const raw = (await Promise.all([q(MORPHO, 2), q(MORPHO, 3), ...VAULTS.flatMap((v) => [q(v, 2), q(v, 3)])])).flat()
  const seen = new Set<string>()
  const rows = []
  for (const l of raw) {
    const k = l.transactionHash + l.logIndex
    if (seen.has(k)) continue
    seen.add(k)
    let ev
    try { ev = decodeEventLog({ abi: historyAbi, topics: l.topics.filter((x): x is Hex => !!x) as [Hex, ...Hex[]], data: l.data as Hex }) } catch { continue }
    const a = ev.args as Record<string, any>
    const isVault = l.address.toLowerCase() !== MORPHO.toLowerCase()
    const me = address.toLowerCase()
    const m = isVault ? undefined : MKT_DEC.get(String(a.id).toLowerCase())
    if (!isVault && !m) continue
    let type: string, amount: number, token: string
    if (isVault) {
      if (ev.eventName === 'Deposit' && String(a.owner).toLowerCase() === me) { type = 'Vault deposit'; amount = Number(a.assets) / 1e6; token = 'USDC' }
      else if (ev.eventName === 'Withdraw' && String(a.owner).toLowerCase() === me) { type = 'Vault withdraw'; amount = Number(a.assets) / 1e6; token = 'USDC' }
      else continue
    } else {
      const who = String(a.onBehalf ?? a.borrower ?? '').toLowerCase()
      if (who !== me) continue
      const coll = ['SupplyCollateral', 'WithdrawCollateral'].includes(ev.eventName)
      type = ({ Supply: 'Supply', Withdraw: 'Withdraw', Borrow: 'Borrow', Repay: 'Repay', SupplyCollateral: 'Add collateral', WithdrawCollateral: 'Remove collateral', Liquidate: 'Liquidated' } as Record<string, string>)[ev.eventName] ?? ev.eventName
      amount = ev.eventName === 'Liquidate' ? Number(a.repaidAssets) / 1e6 : coll ? Number(a.assets) / 10 ** m!.decimals : Number(a.assets) / 1e6
      token = coll ? m!.key : 'USDC'
      if (ev.eventName === 'Liquidate') rows.push({ type: 'Collateral seized', market: `${m!.key}/USDC`, amount: Number(a.seizedAssets) / 10 ** m!.decimals, token: m!.key, tx: l.transactionHash, time: Number(BigInt(l.timeStamp)), block: Number(BigInt(l.blockNumber)) })
    }
    rows.push({ type, market: isVault ? (l.address.toLowerCase() === FRONTIER.toLowerCase() ? 'Frontier vault' : 'Core vault') : `${m!.key}/USDC`, amount, token, tx: l.transactionHash, time: Number(BigInt(l.timeStamp)), block: Number(BigInt(l.blockNumber)) })
  }
  rows.sort((x, y) => y.block - x.block)
  return { address, events: rows.slice(0, 200), partial }
}

const mmAbi = parseAbi([
  'function name() view returns (string)',
  'function totalAssets() view returns (uint256)',
  'function totalSupply() view returns (uint256)',
  'function fee() view returns (uint96)',
  'function owner() view returns (address)',
  'function curator() view returns (address)',
  'function timelock() view returns (uint256)',
  'function withdrawQueueLength() view returns (uint256)',
  'function withdrawQueue(uint256) view returns (bytes32)',
  'function config(bytes32) view returns (uint184 cap, bool enabled, uint64 removableAt)',
  'function balanceOf(address) view returns (uint256)',
])

async function vaultInfo(env: Env, vault: Address) {
  const pc = client(env)
  const [name, ta, ts, fee, owner, curator, timelock, qn, ms] = await Promise.all([
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'name' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'totalAssets' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'totalSupply' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'fee' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'owner' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'curator' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'timelock' }),
    pc.readContract({ address: vault, abi: mmAbi, functionName: 'withdrawQueueLength' }),
    markets(env),
  ])
  const ids = await Promise.all(Array.from({ length: Number(qn) }, (_, i) => pc.readContract({ address: vault, abi: mmAbi, functionName: 'withdrawQueue', args: [BigInt(i)] })))
  const alloc = await Promise.all(ids.map(async (id) => {
    const [[ss], cfg, mk] = await Promise.all([
      pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'position', args: [id, vault] }),
      pc.readContract({ address: vault, abi: mmAbi, functionName: 'config', args: [id] }),
      pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'market', args: [id] }),
    ])
    const m = ms.find((x) => x.id.toLowerCase() === id.toLowerCase())
    const assets = Number((ss * (mk[0] + 1n)) / (mk[1] + 1_000_000n)) / 1e6
    return { market: m?.market ?? id, id, assets, cap: Number(cfg[0]) / 1e6, supplyApy: m?.supplyApy ?? 0, utilization: m?.utilization ?? 0 }
  }))
  const total = Number(ta) / 1e6
  const apy = total > 0 ? alloc.reduce((a, r) => a + r.assets * r.supplyApy, 0) / total * (1 - Number(fee) / 1e18) : 0
  const users = Object.keys((await loadState(env)).accts) as Address[]
  const bals = users.length ? await pc.multicall({ contracts: users.map((u) => ({ address: vault, abi: mmAbi, functionName: 'balanceOf', args: [u] }) as const), allowFailure: false }) : []
  const depositors = users.map((u, i) => ({ address: u, assets: ts > 0n ? Number((bals[i] * ta) / ts) / 1e6 : 0 })).filter((d) => d.assets >= 0.01).sort((a, b) => b.assets - a.assets)
  return { address: vault, name, totalAssetsUsd: total, apy, fee: Number(fee) / 1e18, owner, curator, timelockSec: Number(timelock), idleUsd: Math.max(0, total - alloc.reduce((a, r) => a + r.assets, 0)), allocation: alloc, depositorCount: depositors.length, depositors: depositors.slice(0, 50) }
}

type Snap = [number, number, number, number, number | null]
const CHART_MAX = 30 * 144
async function snapshotCharts(env: Env) {
  const ms = await markets(env)
  const t = Math.floor(Date.now() / 1000)
  await Promise.all(ms.map(async (m) => {
    const key = `chart:${m.market.split('/')[0]}`
    const cur = ((await env.STATE.get(key, 'json')) as Snap[] | null) ?? []
    if (cur.length && t - cur[cur.length - 1][0] < 300) return
    cur.push([t, +m.supplyApy.toFixed(6), +m.borrowApy.toFixed(6), +m.utilization.toFixed(5), m.collateralPriceUsd === null ? null : +m.collateralPriceUsd.toPrecision(8)])
    await env.STATE.put(key, JSON.stringify(cur.slice(-CHART_MAX)))
  }))
  await Promise.all(VAULTS.map(async (v) => {
    const key = `vchart:${v.toLowerCase()}`
    const cur = ((await env.STATE.get(key, 'json')) as [number, number, number][] | null) ?? []
    if (cur.length && t - cur[cur.length - 1][0] < 300) return
    const info = await vaultInfo(env, v)
    cur.push([t, +info.apy.toFixed(6), +info.totalAssetsUsd.toFixed(2)])
    await env.STATE.put(key, JSON.stringify(cur.slice(-CHART_MAX)))
  }))
}

type TgState = { chats: Record<string, { addrs: string[]; sent: Record<string, { lvl: number; at: number }> }>; liqBlock?: string; daily?: string }
const TG_WARN = 1.15, TG_CRIT = 1.05
async function tgSend(env: Env, chat: string | number, text: string) {
  if (!env.TG_TOKEN) return
  await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }) })
}
const tgLoad = async (env: Env) => ((await env.STATE.get('tg', 'json')) as TgState | null) ?? { chats: {} }
const shortA = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

async function tgUpdate(env: Env, u: any) {
  const msg = u.message
  if (!msg?.text) return
  const chat = String(msg.chat.id)
  const [cmd, arg] = msg.text.trim().split(/\s+/)
  const st = await tgLoad(env)
  const c = (st.chats[chat] ??= { addrs: [], sent: {} })
  const help = 'Kinlend health alerts.\n\n/watch 0x… — get alerts when a wallet\'s health factor drops below 1.15 (warning) or 1.05 (critical)\n/unwatch 0x… — stop alerts\n/status — current health of watched wallets\n\nYou also get a message if a watched wallet is liquidated, and a daily summary at 08:00 WIB.'
  if (cmd.startsWith('/watch')) {
    if (!arg || !isAddress(arg)) return tgSend(env, chat, 'Send: /watch 0xYourWallet')
    if (c.addrs.length >= 5) return tgSend(env, chat, 'Up to 5 wallets per chat.')
    if (!c.addrs.includes(arg.toLowerCase())) c.addrs.push(arg.toLowerCase())
    await env.STATE.put('tg', JSON.stringify(st))
    return tgSend(env, chat, `Watching ${shortA(arg)}. Checked every 10 minutes.`)
  }
  if (cmd.startsWith('/unwatch')) {
    c.addrs = c.addrs.filter((a) => a !== arg?.toLowerCase())
    if (!c.addrs.length) delete st.chats[chat]
    await env.STATE.put('tg', JSON.stringify(st))
    return tgSend(env, chat, 'Removed.')
  }
  if (cmd.startsWith('/status')) {
    if (!c.addrs.length) return tgSend(env, chat, 'No wallets yet. Send /watch 0x…')
    const lines = await Promise.all(c.addrs.map(async (a) => {
      const p = await position(env, getAddress(a))
      const rows = p.markets.filter((r) => r.debtUsdc > 0)
      return `<b>${shortA(a)}</b>\n` + (rows.length ? rows.map((r) => `${r.market}: health ${r.healthFactor?.toFixed(2)} · debt ${r.debtUsdc.toFixed(2)} USDC`).join('\n') : 'No open borrows')
    }))
    return tgSend(env, chat, lines.join('\n\n'))
  }
  return tgSend(env, chat, help)
}

async function tgAlerts(env: Env) {
  if (!env.TG_TOKEN) return
  const st = await tgLoad(env)
  const now = Date.now()
  let dirty = false
  const pos = new Map<string, Awaited<ReturnType<typeof position>>>()
  for (const [chat, c] of Object.entries(st.chats)) {
    for (const a of c.addrs) {
      if (!pos.has(a)) pos.set(a, await position(env, getAddress(a)))
      for (const r of pos.get(a)!.markets) {
        const k = `${a}:${r.market}`
        const hf = r.healthFactor
        const lvl = hf === null ? 0 : hf < TG_CRIT ? 2 : hf < TG_WARN ? 1 : 0
        const prev = c.sent[k]
        if (lvl === 0) { if (prev) { delete c.sent[k]; dirty = true } continue }
        if (prev && prev.lvl >= lvl && now - prev.at < 6 * 3600_000) continue
        await tgSend(env, chat, `${lvl === 2 ? '🔴 Critical' : '🟠 Warning'}: ${shortA(a)} on <b>${r.market}</b>\nHealth factor <b>${hf!.toFixed(3)}</b> (liquidation at 1.00)\nDebt ${r.debtUsdc.toFixed(2)} USDC · collateral ${r.collateral.toPrecision(6)}\n\nRepay or add collateral: https://kinlend.org/portfolio`)
        c.sent[k] = { lvl, at: now }
        dirty = true
      }
    }
  }
  const liqs = (await loadState(env)).liqs
  const maxBlock = liqs.reduce((m, l) => (BigInt(l.block) > m ? BigInt(l.block) : m), 0n)
  if (st.liqBlock === undefined) { st.liqBlock = maxBlock.toString(); dirty = true }
  else if (maxBlock > BigInt(st.liqBlock)) {
    const fresh = liqs.filter((l) => BigInt(l.block) > BigInt(st.liqBlock!))
    for (const [chat, c] of Object.entries(st.chats)) for (const l of fresh) {
      if (!c.addrs.includes(l.borrower.toLowerCase())) continue
      await tgSend(env, chat, `⚠️ <b>Liquidated</b>: ${shortA(l.borrower)} on <b>${l.market}/USDC</b>\nDebt repaid ${l.repaid.toFixed(2)} USDC by a liquidator, part of your collateral was seized.\nhttps://elysium.kinetiq.xyz/tx/${l.tx}\n\nCheck what is left: https://kinlend.org/portfolio`)
    }
    st.liqBlock = maxBlock.toString()
    dirty = true
  }
  const d = new Date(now + 7 * 3600_000)
  const today = d.toISOString().slice(0, 10)
  if (d.getUTCHours() >= 8 && st.daily !== today) {
    st.daily = today
    dirty = true
    for (const [chat, c] of Object.entries(st.chats)) {
      const lines = c.addrs.map((a) => {
        const p = pos.get(a)!
        const rows = p.markets.filter((r) => r.debtUsdc > 0 || r.supplied > 0)
        const vault = p.vaultDepositUsdc + p.frontierVaultDepositUsdc
        const body = rows.map((r) => r.debtUsdc > 0 ? `${r.market}: health <b>${r.healthFactor?.toFixed(2)}</b> · debt ${r.debtUsdc.toFixed(2)} USDC` : `${r.market}: supplied ${r.supplied.toFixed(2)} USDC`)
        if (vault > 0) body.push(`Vaults: ${vault.toFixed(2)} USDC`)
        return `<b>${shortA(a)}</b>\n${body.join('\n') || 'No open positions'}`
      })
      if (lines.length) await tgSend(env, chat, `☀️ <b>Daily Kinlend summary</b>\n\n${lines.join('\n\n')}\n\nhttps://kinlend.org/portfolio`)
    }
  }
  if (dirty) await env.STATE.put('tg', JSON.stringify(st))
}

async function mcp(req: Request, env: Env) {
  if (req.method !== 'POST') return json({ error: 'MCP endpoint: POST JSON-RPC (Streamable HTTP, stateless)' }, 405, 0)
  const body = (await req.json().catch(() => null)) as unknown
  type Msg = { jsonrpc: '2.0'; id?: string | number; method: string; params?: Record<string, any> }
  const one = async (m: Msg) => {
    if (m.id === undefined) return null
    const ok = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result })
    try {
      if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion ?? '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'kinlend', version: '1.0.0' }, instructions: 'Kinlend is a Morpho Blue lending protocol on Elysium (chain 99901). Read markets and positions, then build unsigned transactions for the user\'s wallet to sign.' })
      if (m.method === 'ping') return ok({})
      if (m.method === 'tools/list') return ok({ tools: MCP_TOOLS })
      if (m.method === 'tools/call') {
        try { return ok({ content: [{ type: 'text', text: JSON.stringify(await mcpCall(env, m.params?.name, m.params?.arguments ?? {}), null, 2) }] }) }
        catch (e) { return ok({ content: [{ type: 'text', text: String(e instanceof Error ? e.message : e).slice(0, 300) }], isError: true }) }
      }
      return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } }
    } catch (e) { return { jsonrpc: '2.0', id: m.id, error: { code: -32603, message: String(e).slice(0, 200) } } }
  }
  if (!body) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400, 0)
  const res = Array.isArray(body) ? (await Promise.all(body.map(one))).filter(Boolean) : await one(body as Msg)
  if (!res || (Array.isArray(res) && !res.length)) return new Response(null, { status: 202, headers: CORS })
  return json(res, 200, 0)
}

const OPS_WALLET = '0xbac9f3f4231ee60699c80807375e8adfa043b465'
const OPS_RE = /oracle|push|feed|step too large|fatal|not running/i
async function opsAlerts(env: Env) {
  if (!env.TG_TOKEN) return
  const st = await tgLoad(env)
  const chats = Object.entries(st.chats).filter(([, c]) => c.addrs.includes(OPS_WALLET)).map(([id]) => id)
  if (!chats.length) return
  const bot = (await fetch('https://bot.kinlend.org/').then((r) => r.json()).catch(() => null)) as { lastRun?: string; errors?: string[]; fatal?: { error?: string } | null } | null
  const errs = [...(bot?.errors ?? []), ...(bot?.fatal?.error ? [`fatal: ${bot.fatal.error}`] : [])].filter((e) => OPS_RE.test(e))
  if (!bot || !bot.lastRun || Date.now() - Date.parse(bot.lastRun) > 10 * 60_000) errs.push('liquidation bot not running for 10+ minutes')
  const sent = ((await env.STATE.get('ops:sent', 'json')) as Record<string, number> | null) ?? {}
  const now = Date.now()
  const fresh = errs.filter((e) => !sent[e.slice(0, 80)] || now - sent[e.slice(0, 80)] > 6 * 3600_000)
  if (!fresh.length) return
  for (const e of fresh) sent[e.slice(0, 80)] = now
  for (const k of Object.keys(sent)) if (now - sent[k] > 86_400_000) delete sent[k]
  await env.STATE.put('ops:sent', JSON.stringify(sent))
  const text = `🛠 <b>Kinlend ops alert</b>\n\n${fresh.map((e) => `• ${e.slice(0, 200).replace(/</g, '&lt;')}`).join('\n')}\n\nhttps://bot.kinlend.org`
  for (const c of chats) await tgSend(env, c, text)
}

export default {
  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(index(env).catch((e) => console.error('index failed', e)))
    ctx.waitUntil(snapshotCharts(env).catch((e) => console.error('charts failed', e)))
    ctx.waitUntil(tgAlerts(env).catch((e) => console.error('tg failed', e)))
    ctx.waitUntil(opsAlerts(env).catch((e) => console.error('ops failed', e)))
  },
  async fetch(req: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(req.url)
    const path = url.pathname.replace(/\/+$/, '') || '/'
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
    try {
      if (path === '/mcp') return await mcp(req, env)
      if (path === '/ref' && req.method === 'POST') return await bindRef(req, env)
      if (path === '/ref/message') {
        const u = url.searchParams.get('user') ?? '', r = url.searchParams.get('referrer') ?? ''
        if (!isAddress(u) || !isAddress(r)) return json({ error: 'bad request' }, 400, 0)
        return json({ message: refMessage(u, r) }, 200, 0)
      }
      if (path === '/markets') {
        const cache = (caches as unknown as { default: Cache }).default
        const hit = await cache.match(req)
        if (hit) return hit
        const res = json({ chainId: 99901, morpho: MORPHO, vault: VAULT, frontierVault: FRONTIER, markets: await markets(env) })
        ctx.waitUntil(cache.put(req, res.clone()))
        return res
      }
      if (req.method === 'POST' && env.TG_SECRET && path === `/tg/${env.TG_SECRET}`) {
        ctx.waitUntil(tgUpdate(env, await req.json()).catch((e) => console.error('tg update', e)))
        return json({ ok: true }, 200, 0)
      }
      const st = await loadState(env)
      if (path === '/points' || path === '/leaderboard') {
        const rows = board(st)
        return json({ updated: st.lastSnap ?? null, rules: { supplyPerUsdDay: SUPPLY_RATE, borrowPerUsdDay: BORROW_RATE, referralShare: REF_SHARE, earlyMultiplier: EARLY_MULT, earlyEnd: SEASON.earlyEnd, earlyActive: Date.now() / 1000 < EARLY_END, borrowBoost: BORROW_BOOST, season: SEASON }, total: rows.length, leaderboard: rows.slice(0, 100).map((r, i) => ({ rank: i + 1, ...r })) }, 200, 60)
      }
      const m = path.match(/^\/points\/(0x[0-9a-fA-F]{40})$/)
      if (m) {
        const a = m[1].toLowerCase()
        const rows = board(st)
        const i = rows.findIndex((r) => r.address === a)
        const row = rows[i]
        return json({ address: a, rank: i >= 0 ? i + 1 : null, points: row?.points ?? 0, ownPoints: st.accts[a]?.pts ?? 0, referralPoints: st.accts[a]?.refPts ?? 0, supplyUsd: row?.supplyUsd ?? 0, borrowUsd: row?.borrowUsd ?? 0, referrals: row?.referrals ?? 0, ref: row?.ref ?? null, updated: st.lastSnap ?? null }, 200, 0)
      }
      if (path === '/liquidations') return json({ liquidations: st.liqs }, 200, 60)
      const h = path.match(/^\/history\/(0x[0-9a-fA-F]{40})$/)
      if (h) { const r = await history(getAddress(h[1])); return json(r, 200, r.partial ? 0 : 30) }
      const vm = path.match(/^\/vaults\/(0x[0-9a-fA-F]{40})$/)
      if (vm) {
        const v = VAULTS.find((x) => x.toLowerCase() === vm[1].toLowerCase())
        if (!v) return json({ error: 'unknown vault' }, 404, 60)
        const [info, hist] = await Promise.all([vaultInfo(env, v), env.STATE.get(`vchart:${v.toLowerCase()}`, 'json')])
        return json({ ...info, history: { fields: ['time', 'apy', 'totalAssetsUsd'], points: hist ?? [] } }, 200, 60)
      }
      const c = path.match(/^\/charts\/([A-Za-z]+)$/)
      if (c) {
        const k = MARKETS.find((x) => x.key.toLowerCase() === c[1].toLowerCase())?.key
        if (!k) return json({ error: 'unknown market' }, 404, 60)
        const pts = ((await env.STATE.get(`chart:${k}`, 'json')) as Snap[] | null) ?? []
        return json({ market: `${k}/USDC`, fields: ['time', 'supplyApy', 'borrowApy', 'utilization', 'priceUsd'], points: pts }, 200, 120)
      }
      if (path === '/') return json({ name: 'Kinlend API', endpoints: ['POST /mcp', '/markets', '/points', '/points/:address', '/liquidations', '/history/:address', '/charts/:market', '/vaults/:address', 'POST /ref'] }, 200, 300)
      return json({ error: 'not found' }, 404, 60)
    } catch (e) {
      return json({ error: String(e).slice(0, 200) }, 500, 0)
    }
  },
}
