// Re-reads every transaction in data/flows.json from a public RPC and compares. Run: npm run data:verify
import { readFileSync } from 'node:fs'
import { decodeFlow } from '../src/core/decode.ts'
import type { Flow, Snapshot, Token } from '../src/core/types.ts'
import { blockTime, receipt } from './rpc.ts'

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T
const tokens = new Set(read<Token[]>('../data/tokens.json').map((token) => token.address))
const key = (flow: Flow): string => `${flow.tx} ${flow.token} ${flow.direction} ${flow.amount} ${flow.wallet} ${flow.block} ${flow.time}`
const stored = read<Snapshot>('../data/flows.json').flows

const chain: string[] = []
for (const tx of new Set(stored.map((flow) => flow.tx))) {
  const { blockNumber, logs } = await receipt(tx)
  const time = await blockTime(blockNumber)
  for (const log of logs) {
    const flow = decodeFlow(log, Number(blockNumber), time, tokens)
    if (flow) chain.push(key(flow))
  }
}

const expected = stored.map(key).sort()
if (JSON.stringify(expected) !== JSON.stringify(chain.sort())) {
  console.error(`mismatch: snapshot has ${expected.length} rows, chain returns ${chain.length}`)
  process.exit(1)
}
console.log(`${expected.length} rows match the chain`)
