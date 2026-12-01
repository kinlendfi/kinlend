import { createPublicClient, fallback, http } from 'viem'
import { elysium } from '../config'

export const publicClient = createPublicClient({
  chain: elysium,
  batch: { multicall: false },
  transport: fallback([
    ...(import.meta.env.VITE_RPC ? [http(import.meta.env.VITE_RPC)] : []),
    http('https://rpc.elysium.kinetiq.xyz', { batch: { batchSize: 20 } }),
    http('https://elysium.drpc.org'),
  ]),
})

export const explorerTx = (h: string) => `https://elysium.kinetiq.xyz/tx/${h}`
export const explorerAddr = (a: string) => `https://elysium.kinetiq.xyz/address/${a}`
