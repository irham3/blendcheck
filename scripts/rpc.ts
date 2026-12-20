// Minimal JSON-RPC over a public BNB Chain endpoint, with retry. Override with BSC_RPC_URL.
import type { RawLog } from '../src/core/decode.ts'

const URL_ = process.env['BSC_RPC_URL'] ?? 'https://bsc-dataseed.bnbchain.org'

async function call<T>(method: string, params: unknown[]): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(URL_, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(20_000),
      })
      const body = (await res.json()) as { result?: T }
      if (body.result) return body.result
      throw new Error(`${method}: no result (HTTP ${res.status})`)
    } catch (error) {
      if (attempt >= 8) throw error
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt))
    }
  }
}

export const receipt = (hash: string) =>
  call<{ blockNumber: string; logs: RawLog[] }>('eth_getTransactionReceipt', [hash])

export const blockTime = async (block: string): Promise<number> =>
  Number((await call<{ timestamp: string }>('eth_getBlockByNumber', [block, false])).timestamp)
