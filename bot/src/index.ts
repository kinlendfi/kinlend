import { fallback, createPublicClient, createWalletClient, defineChain, http, parseAbi, parseAbiItem, encodeAbiParameters, keccak256, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

interface Env {
  STATE: KVNamespace
  BOT_KEY: Hex
  PUSH_KEY?: Hex
  LIQUIDATOR: Address
  RPC?: string
}

const chain = defineChain({
  id: 99901,
  name: 'Elysium',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.elysium.kinetiq.xyz'] } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
})

const MORPHO: Address = '0x8410eD2fCec62F4B314B15697F9c5e5524763A10'
const IRM: Address = '0x6f462fdda7037Fa5467b205A2ffa0B359fC89C64'
const USDC: Address = '0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65'
const AERO_USDC_WHYPE: Address = '0x97796D80b6A1db78632f7451196b04f307329EB6'
const START_BLOCK = 13849900n // no Morpho borrows existed before this block
const LOG_CHUNK = 40_000n
const DRPC_CHUNKS = 80
// KV free tier allows 1k writes/day, so state is persisted at most every 10 minutes unless something changed.
const PERSIST_MS = 10 * 60_000

type Mkt = { key: string; collateral: Address; oracle: Address; lltv: bigint; path: Address[]; hops?: Hex[] }

const PRICE_HUB: Address = '0xBb06a528222b0caD45bB1CCB684166651a935436'
const LIQUIDATOR_V2: Address = '0x739c17a379ef86418d85d0Af93e9314E60cf69b8'
const POOL_KEY = [{ type: 'tuple', components: [{ name: 'currency0', type: 'address' }, { name: 'currency1', type: 'address' }, { name: 'fee', type: 'uint24' }, { name: 'tickSpacing', type: 'int24' }, { name: 'hooks', type: 'address' }] }] as const
const HOP = [{ type: 'uint8' }, { type: 'bytes' }] as const
const v4Hop = (c0: Address, c1: Address, fee: number, ts: number, hooks: Address) =>
  encodeAbiParameters(HOP, [1, encodeAbiParameters(POOL_KEY, [{ currency0: c0, currency1: c1, fee, tickSpacing: ts, hooks }])])
const ZERO: Address = '0x0000000000000000000000000000000000000000'
const EQNVDA: Address = '0x5CeFf5C7316067b81B537a9aE011d6882f0A558A'
const EQSPCX: Address = '0x8264c91CedFE6CC078116083d5a3e198c16B1898'
const EQTSLA: Address = '0x7559191F12413d122493Fe43dE6d0B4544C6579F'
// Chainlink feeds on Robinhood Chain; pushed to PRICE_HUB on Elysium.
const STOCK_FEEDS: { asset: Address; feed: Address; key: string }[] = [
  { key: 'EQNVDA', asset: EQNVDA, feed: '0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15' },
  { key: 'EQSPCX', asset: EQSPCX, feed: '0x42a95341ff361e81fd934F39943c5C98F6991844' },
  { key: 'EQTSLA', asset: EQTSLA, feed: '0x4A1166a659A55625345e9515b32adECea5547C38' },
]
const PUSH_DEVIATION_BPS = 30n
const PUSH_HEARTBEAT_S = 30n * 60n
const FEED_MAX_AGE_S = 4n * 86400n
const MAX_STEP_BPS = 2400n
const MARKETS: Mkt[] = [
  { key: 'WHYPE', collateral: '0xbA876237B0F021A6c6D852d6c26E107997cC5E81', oracle: '0xcF5cc18A09023D15756b538Fd355d3f5f8393c1a', lltv: 770000000000000000n, path: [AERO_USDC_WHYPE] },
  { key: 'kHYPE', collateral: '0x248888D396A546A69A188f3Deb476964e581E9d0', oracle: '0x6f5d635bDa7Bf87dF92c9bAAb04BE15210A7f542', lltv: 770000000000000000n, path: ['0x180Aa783D1cFFc984CECb27B710686146A8905Db', AERO_USDC_WHYPE] },
  { key: 'KNTQ', collateral: '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0', oracle: '0x1Ecf45284Ac9F7e6b6F758e937C08c32feE62232', lltv: 625000000000000000n, path: ['0x5ecB73050f35D8bD67231512C3bef91ad0b3dcc7', AERO_USDC_WHYPE] },
  { key: 'MONTRA', collateral: '0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327', oracle: '0x5EC9Af850176217845445468eD3941486B18bD04', lltv: 385000000000000000n, path: ['0xFAAF52394737A2CcA1853798E5641A6d8E7e4D92', AERO_USDC_WHYPE] },
  { key: 'LiquidV', collateral: '0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D', oracle: '0xdc8037308fdb068Fa562AAE39AAdc89088130aF6', lltv: 385000000000000000n, path: ['0x3D364901a3d4Cb33597Fc76C60eA2A93a5E413fE', AERO_USDC_WHYPE] },
  { key: 'UETH', collateral: '0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd', oracle: '0x8283b5E03B4AaCa6679a5B5d61D53212c1FDf5af', lltv: 385000000000000000n, path: ['0xb349B9E1227d6a77A232518d22109544C8302E38', AERO_USDC_WHYPE] },
  { key: 'EQNVDA', collateral: EQNVDA, oracle: '0x1D4657dc888Bf29f643a7f3C8994aD6D9df29A0F', lltv: 385000000000000000n, path: [], hops: [v4Hop(EQNVDA, USDC, 0x800000, 50, '0x005a4e0Cbf74C3f02f112143B3d04f175833bDe3')] },
  { key: 'EQSPCX', collateral: EQSPCX, oracle: '0x3f6ef3Ae920AA71119E6dB5c2b8B108a84b8F9Cd', lltv: 385000000000000000n, path: [], hops: [v4Hop(EQSPCX, USDC, 0x800000, 50, '0xf14aE20E9A018E5b4b2A549902b2992c3c2c7de3')] },
  { key: 'EQTSLA', collateral: EQTSLA, oracle: '0x82E5B8DdDD858Ae8316A4b29220cfA35B3D5CC43', lltv: 385000000000000000n, path: [], hops: [v4Hop(ZERO, EQTSLA, 3000, 60, ZERO), encodeAbiParameters(HOP, [2, '0x']), encodeAbiParameters(HOP, [0, encodeAbiParameters([{ type: 'address' }], [AERO_USDC_WHYPE])])] },
  { key: 'UNSEEN', collateral: '0x6d1523348ad84210eE51d08676618fF5DD2B2819', oracle: '0x679ad3146CfB5cd5F0047D59125888F88299F188', lltv: 385000000000000000n, path: ['0x69c6e1Ab4d3B4A6D7810C6c383e429570B7147c0', AERO_USDC_WHYPE] },
  { key: 'BLOB', collateral: '0x547A2a9C5AF6E4372EAD794e80EaF3F42dbBaaaC', oracle: '0xC3F72CeC095528D365e69453352fBc6C74f424DD', lltv: 385000000000000000n, path: ['0x87F04c2b3be96082A868A09A9D63491a26b38F94', AERO_USDC_WHYPE] },
  { key: 'ICE', collateral: '0x49c08C6Bb912f512A467a2973FB93Cb2c91436dE', oracle: '0x96CF5C052553e5e0A52CC881FC56a2ceE6d16fa9', lltv: 385000000000000000n, path: ['0x779491Fc569c408c4bbB65390D1b873419D3918b', AERO_USDC_WHYPE] },
]

const params = (m: Mkt) => ({ loanToken: USDC, collateralToken: m.collateral, oracle: m.oracle, irm: IRM, lltv: m.lltv })
const marketId = (m: Mkt) =>
  keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }], [USDC, m.collateral, m.oracle, IRM, m.lltv]))
const ID_TO_MKT = new Map(MARKETS.map((m) => [marketId(m).toLowerCase(), m]))

const morphoAbi = parseAbi([
  'function position(bytes32 id, address user) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)',
  'function market(bytes32 id) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)',
])
const oracleAbi = parseAbi(['function price() view returns (uint256)'])
const liqAbi = parseAbi([
  'struct MarketParams { address loanToken; address collateralToken; address oracle; address irm; uint256 lltv; }',
  'function liquidate(MarketParams mp, address borrower, uint256 seizedAssets, uint256 repaidShares, address[] path, uint256 minProfit) returns (uint256)',
])
const liqV2Abi = parseAbi([
  'struct MarketParams { address loanToken; address collateralToken; address oracle; address irm; uint256 lltv; }',
  'function liquidate(MarketParams mp, address borrower, uint256 seizedAssets, uint256 repaidShares, bytes[] hops, uint256 minProfit) returns (uint256)',
])
const hubAbi = parseAbi(['function prices(address) view returns (uint128 price, uint64 updatedAt)', 'function push(address[] assets, uint256[] px)'])
const feedAbi = parseAbi(['function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)'])
const robinhood = defineChain({ id: 4663, name: 'Robinhood Chain', nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: ['https://rpc.mainnet.chain.robinhood.com'] } } })

async function pushPrices(env: Env, pc: ReturnType<typeof createPublicClient>, transport: ReturnType<typeof http>, errors: string[]) {
  const rh = createPublicClient({ chain: robinhood, transport: fallback([http('https://robinhood-rpc.publicnode.com'), http('https://rpc.mainnet.chain.robinhood.com')]) })
  const now = BigInt(Math.floor(Date.now() / 1000))
  const assets: Address[] = []
  const px: bigint[] = []
  await Promise.all(STOCK_FEEDS.map(async (f) => {
    try {
      const [[, answer, , feedAt], [cur, at]] = await Promise.all([
        rh.readContract({ address: f.feed, abi: feedAbi, functionName: 'latestRoundData' }),
        pc.readContract({ address: PRICE_HUB, abi: hubAbi, functionName: 'prices', args: [f.asset] }),
      ])
      if (answer <= 0n || now - feedAt > FEED_MAX_AGE_S) return errors.push(`${f.key} feed stale`)
      const diff = answer > cur ? answer - cur : cur - answer
      if (cur > 0n && diff * 10_000n > cur * MAX_STEP_BPS) return errors.push(`${f.key} step too large, owner must setPrice`)
      if (cur === 0n || diff * 10_000n > cur * PUSH_DEVIATION_BPS || now - BigInt(at) > PUSH_HEARTBEAT_S) {
        assets.push(f.asset)
        px.push(answer)
      }
    } catch (e) {
      errors.push(`${f.key} price: ${String(e).slice(0, 120)}`)
    }
  }))
  if (!assets.length) return
  try {
    const account = privateKeyToAccount(env.PUSH_KEY ?? env.BOT_KEY)
    const { request } = await pc.simulateContract({ account, address: PRICE_HUB, abi: hubAbi, functionName: 'push', args: [assets, px] })
    const hash = await createWalletClient({ account, chain, transport }).writeContract(request)
    await pc.waitForTransactionReceipt({ hash, timeout: 30_000 })
  } catch (e) {
    errors.push(`push: ${String(e).slice(0, 160)}`)
  }
}

const borrowEvent = parseAbiItem('event Borrow(bytes32 indexed id, address caller, address indexed onBehalf, address indexed receiver, uint256 assets, uint256 shares)')

const WAD = 10n ** 18n
const ORACLE_SCALE = 10n ** 36n
const lif = (lltv: bigint) => {
  const v = (WAD * WAD) / (WAD - (3n * (WAD - lltv)) / 10n)
  return v < 1150000000000000000n ? v : 1150000000000000000n
}

type State = { lastBlock: string; borrowers: Record<string, string[]>; lastRun?: string; lastLiq?: unknown[]; errors?: string[] }

async function run(env: Env) {
  // drpc free tier rejects getLogs ranges >100 blocks, so logs go to the Kinetiq RPC.
  const transport = env.RPC
    ? http(env.RPC, { batch: true })
    : fallback([http("https://elysium.drpc.org", { batch: { batchSize: 20 }, retryCount: 3 }), http('https://rpc.elysium.kinetiq.xyz')], { retryCount: 2 })
  const pc = createPublicClient({ chain, transport })
  const logsPc = createPublicClient({ chain, transport: http(env.RPC || 'https://rpc.elysium.kinetiq.xyz', { retryCount: 0 }) })
  const st: State = (await env.STATE.get('state', 'json')) ?? { lastBlock: (START_BLOCK - 1n).toString(), borrowers: {} }
  const errors: string[] = []
  const borrowersBefore = JSON.stringify(st.borrowers)

  await pushPrices(env, pc, transport as ReturnType<typeof http>, errors)
  const head = await pc.getBlockNumber()
  const addLogs = (logs: { args: { id?: Hex; onBehalf?: Address } }[]) => {
    for (const l of logs) {
      const id = (l.args.id as string).toLowerCase()
      if (!ID_TO_MKT.has(id)) continue
      const set = new Set(st.borrowers[id] ?? [])
      set.add((l.args.onBehalf as string).toLowerCase())
      st.borrowers[id] = [...set]
    }
  }
  let from = BigInt(st.lastBlock) + 1n
  // Kinetiq RPC allows wide ranges but rate-limits Workers; drpc free tier caps ranges at 100 blocks.
  try {
    const to = from + LOG_CHUNK - 1n < head ? from + LOG_CHUNK - 1n : head
    if (head - from < BigInt(DRPC_CHUNKS) * 100n) throw new Error('small gap, use drpc')
    if (from <= to) {
      addLogs(await logsPc.getLogs({ address: MORPHO, event: borrowEvent, fromBlock: from, toBlock: to }))
      st.lastBlock = to.toString()
      from = to + 1n
    }
  } catch (e) {
    if (!String(e).includes('small gap')) errors.push(`kinetiq logs: ${String(e).slice(0, 120)}`)
    try {
      const ranges: [bigint, bigint][] = []
      for (let f = from; f <= head && ranges.length < DRPC_CHUNKS; f += 100n) ranges.push([f, f + 99n < head ? f + 99n : head])
      const res = await Promise.all(ranges.map(([a, b]) => pc.getLogs({ address: MORPHO, event: borrowEvent, fromBlock: a, toBlock: b })))
      res.forEach(addLogs)
      if (ranges.length) {
        st.lastBlock = ranges[ranges.length - 1][1].toString()
        from = BigInt(st.lastBlock) + 1n
      }
    } catch (e2) {
      errors.push(`drpc logs: ${String(e2).slice(0, 120)}`)
    }
  }

  const liquidations: unknown[] = []
  for (const [id, users] of Object.entries(st.borrowers)) {
    const m = ID_TO_MKT.get(id)!
    if (!users.length) continue
    const [mk, px] = await Promise.all([
      pc.readContract({ address: MORPHO, abi: morphoAbi, functionName: 'market', args: [id as Hex] }),
      pc.readContract({ address: m.oracle, abi: oracleAbi, functionName: 'price' }).catch((e) => { errors.push(`${m.key} oracle: ${String(e).slice(0, 120)}`); return 0n }),
    ])
    if (px === 0n) continue
    const [, , tba, tbs] = mk
    const positions = await pc.multicall({
      contracts: users.map((u) => ({ address: MORPHO, abi: morphoAbi, functionName: 'position', args: [id as Hex, u as Address] }) as const),
      allowFailure: false,
    })
    const still: string[] = []
    for (let i = 0; i < users.length; i++) {
      const [, bs, coll] = positions[i] as readonly [bigint, bigint, bigint]
      if (bs === 0n) continue
      still.push(users[i])
      const borrowed = (bs * (tba + 1n) + (tbs + 1_000_000n) - 1n) / (tbs + 1_000_000n)
      const maxBorrow = (((coll * px) / ORACLE_SCALE) * m.lltv) / WAD
      if (borrowed <= maxBorrow) continue
      const seizeFull = (((borrowed * lif(m.lltv)) / WAD) * ORACLE_SCALE) / px
      const [seized, shares] = seizeFull <= coll ? [0n, bs] : [coll, 0n]
      try {
        const account = privateKeyToAccount(env.BOT_KEY)
        const wc = createWalletClient({ account, chain, transport })
        let hash: Hex
        if (m.hops) {
          // Thin v4 exits: fall back to partial liquidations when the full size is unprofitable.
          let req
          for (const div of [1n, 2n, 4n, 10n]) {
            const args = div === 1n ? [seized, shares] as const : [0n, bs / div] as const
            req = await pc.simulateContract({ account, address: LIQUIDATOR_V2, abi: liqV2Abi, functionName: 'liquidate', args: [params(m), users[i] as Address, args[0], args[1], m.hops, 0n] })
              .then((r) => r.request).catch((e) => { if (div === 10n) throw e; return undefined })
            if (req) break
          }
          hash = await wc.writeContract(req!)
        } else {
          const { request } = await pc.simulateContract({
            account, address: env.LIQUIDATOR, abi: liqAbi, functionName: 'liquidate',
            args: [params(m), users[i] as Address, seized, shares, m.path, 0n],
          })
          hash = await wc.writeContract(request)
        }
        liquidations.push({ market: m.key, borrower: users[i], hash, at: new Date().toISOString() })
      } catch (e) {
        errors.push(`${m.key} ${users[i]}: ${String(e).slice(0, 160)}`)
      }
    }
    st.borrowers[id] = still
  }

  const borrowersAfter = JSON.stringify(st.borrowers)
  const due = !st.lastRun || Date.now() - Date.parse(st.lastRun) > PERSIST_MS
  if (liquidations.length) st.lastLiq = [...liquidations, ...(st.lastLiq ?? [])].slice(0, 20)
  if (due || liquidations.length || JSON.stringify(errors.slice(0, 10)) !== JSON.stringify(st.errors ?? []) || borrowersAfter !== borrowersBefore) {
    st.lastRun = new Date().toISOString()
    st.errors = errors.slice(0, 10)
    await env.STATE.put('state', JSON.stringify(st))
  }
  if (await env.STATE.get('fatal')) await env.STATE.delete('fatal')
  return st
}

export default {
  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      run(env).catch(async (e) => {
        console.error('run failed', e)
        await env.STATE.put('fatal', JSON.stringify({ at: new Date().toISOString(), error: String(e).slice(0, 400) }))
      }),
    )
  },
  async fetch(req: Request, env: Env) {
    const st = (await env.STATE.get('state', 'json')) as State | null
    const fatal = await env.STATE.get('fatal', 'json')
    const borrowers = st ? Object.values(st.borrowers).reduce((a, b) => a + b.length, 0) : 0
    return Response.json({ liquidator: env.LIQUIDATOR, lastRun: st?.lastRun, lastBlock: st?.lastBlock, borrowers, lastLiquidations: st?.lastLiq ?? [], errors: st?.errors ?? [], fatal }, { headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=30' } })
  },
}
