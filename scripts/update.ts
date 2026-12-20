// Reads AnomaPay forwarder transfers from the free SQD portal and merges them into data/flows.json.
// No API key. Run: npm run data:update
import { readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import { ERC20_FORWARDER, FIRST_BLOCK, TRANSFER_TOPIC } from '../src/core/chain.ts'
import { decodeFlow, type RawLog } from '../src/core/decode.ts'
import type { Flow, Snapshot, Token } from '../src/core/types.ts'

const PORTAL = 'https://portal.sqd.dev/datasets/binance-mainnet'
const FILE = new URL('../data/flows.json', import.meta.url)
const SLICE = 100_000

interface PortalBlock {
  header: { number: number; timestamp: number }
  logs?: RawLog[]
}

const tokens = new Set(
  (JSON.parse(readFileSync(new URL('../data/tokens.json', import.meta.url), 'utf8')) as Token[]).map((t) => t.address),
)

async function request(path: string, body?: unknown): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    let wait = Math.min(60_000, 2000 * attempt)
    try {
      const init: RequestInit = { signal: AbortSignal.timeout(90_000) }
      if (body !== undefined) {
        Object.assign(init, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      }
      const res = await fetch(`${PORTAL}${path}`, init)
      if (res.ok) return await res.text()
      wait = Math.max(wait, Number(res.headers.get('retry-after') ?? 0) * 1000)
      throw new Error(`HTTP ${res.status}`)
    } catch (error) {
      if (attempt >= 30) throw error
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

async function readRange(from: number, to: number): Promise<Flow[]> {
  const padded = `0x${ERC20_FORWARDER.slice(2).padStart(64, '0')}`
  const found: Flow[] = []
  let next = from
  while (next <= to) {
    const body = await request('/finalized-stream', {
      type: 'evm',
      fromBlock: next,
      toBlock: to,
      fields: {
        block: { number: true, timestamp: true },
        log: { address: true, topics: true, data: true, transactionHash: true },
      },
      logs: [
        { topic0: [TRANSFER_TOPIC], topic2: [padded] },
        { topic0: [TRANSFER_TOPIC], topic1: [padded] },
      ],
    })
    const blocks = body.split('\n').filter(Boolean).map((line) => JSON.parse(line) as PortalBlock)
    const last = blocks.at(-1)
    if (!last) throw new Error(`empty response at block ${next}`)
    for (const block of blocks) {
      for (const log of block.logs ?? []) {
        const flow = decodeFlow(log, block.header.number, block.header.timestamp, tokens)
        if (flow) found.push(flow)
      }
    }
    next = last.header.number + 1
  }
  return found
}

const previous: Snapshot = existsSync(FILE)
  ? (JSON.parse(readFileSync(FILE, 'utf8')) as Snapshot)
  : { updatedAt: 0, lastBlock: FIRST_BLOCK - 1, flows: [] }

const head = (JSON.parse(await request('/finalized-head')) as { number: number }).number
const flows = [...previous.flows]

// Saved after every slice, so a run cut short by rate limits resumes where it stopped.
function save(lastBlock: number): void {
  const snapshot: Snapshot = { updatedAt: Math.floor(Date.now() / 1000), lastBlock, flows }
  const temporary = new URL('../data/flows.tmp', import.meta.url)
  writeFileSync(temporary, `${JSON.stringify(snapshot)}\n`)
  renameSync(temporary, FILE)
}

for (let from = previous.lastBlock + 1; from <= head; from += SLICE) {
  const to = Math.min(head, from + SLICE - 1)
  const found = await readRange(from, to)
  flows.push(...found.sort((a, b) => a.block - b.block))
  save(to)
  console.log(`${found.length} flows in ${from}-${to}, ${flows.length} total`)
}
