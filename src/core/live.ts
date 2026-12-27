import { ERC20_FORWARDER } from './chain.ts'
import { decodeEvent, type EventLog } from './decode.ts'
import type { Flow, Snapshot } from './types.ts'

/** Public BNB Chain nodes that answer browsers without a key. Only the first keeps events older than about an hour. */
const ARCHIVE_NODE = 'https://bsc.api.pocket.network'
const RECENT_NODES = ['https://bsc-rpc.publicnode.com', 'https://public-bsc-mainnet.fastnode.io']
export const NODES = [ARCHIVE_NODE, ...RECENT_NODES]

/** The widest range every node above accepts. */
const SLICE = 5000
const RECENT_BLOCKS = 9000
/** Nodes differ by a few blocks. Staying behind the newest one means none is asked for blocks it lacks. */
const HEAD_MARGIN = 100
const AT_ONCE = 4
const ATTEMPTS = 12

const hex = (value: number): string => `0x${value.toString(16)}`
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function ask(node: string, method: string, params: unknown[]): Promise<unknown> {
  const response = await fetch(node, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
  })
  if (response.status === 429) throw new Error('busy')
  const { result } = (await response.json()) as { result?: unknown }
  if (result === undefined || result === null) throw new Error(`${method}: no result`)
  return result
}

/** Asks one node after another. The archive node sends each call to a different machine, and some refuse the range. */
async function askAny<T>(nodes: readonly string[], method: string, params: unknown[], valid: (result: unknown) => result is T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await ask(nodes[attempt % nodes.length]!, method, params)
      if (valid(result)) return result
      throw new Error(`${method}: unexpected result`)
    } catch (error) {
      if (attempt + 1 >= ATTEMPTS) throw error
      // A node that is asked too often lets callers back in within a minute.
      await pause(error instanceof Error && error.message === 'busy' ? 8000 : 300)
    }
  }
}

const isHex = (value: unknown): value is string => typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value)

function isEventLog(value: unknown): value is EventLog {
  const log = value as Partial<EventLog> | null
  return (
    !!log && isHex(log.address) && isHex(log.data) && isHex(log.transactionHash) && isHex(log.blockNumber) && isHex(log.blockTimestamp) &&
    Array.isArray(log.topics) && log.topics.every(isHex)
  )
}
const areEventLogs = (value: unknown): value is EventLog[] => Array.isArray(value) && value.every(isEventLog)
const isBlock = (value: unknown): value is { timestamp: string } => isHex((value as { timestamp?: unknown } | null)?.timestamp)

/**
 * Appends every payment in and out since `known` was read. `save` gets the longer record after each step, so a read
 * that fails half way keeps what it had. Only the forwarder's address is sent, never a wallet's.
 */
export async function readNewer(known: Snapshot, tokens: ReadonlySet<string>, save: (snapshot: Snapshot) => void): Promise<void> {
  // A node that lags behind what is known already is passed over.
  const isAhead = (value: unknown): value is string => isHex(value) && Number(value) >= known.lastBlock
  const head = Number(await askAny([...RECENT_NODES, ARCHIVE_NODE], 'eth_blockNumber', [], isAhead)) - HEAD_MARGIN
  const nodesFor = (from: number): readonly string[] => (from > head - RECENT_BLOCKS ? [...RECENT_NODES, ARCHIVE_NODE] : [ARCHIVE_NODE])
  const readSlice = async (from: number, to: number): Promise<Flow[]> => {
    const logs = await askAny(nodesFor(from), 'eth_getLogs', [{ address: ERC20_FORWARDER, fromBlock: hex(from), toBlock: hex(to) }], areEventLogs)
    return logs.map((log) => decodeEvent(log, tokens)).filter((flow) => flow !== null && flow.block >= from && flow.block <= to) as Flow[]
  }

  let { lastBlock, flows } = known
  while (lastBlock < head) {
    const slices: [number, number][] = []
    for (let from = lastBlock + 1; from <= head && slices.length < AT_ONCE; from += SLICE) slices.push([from, Math.min(from + SLICE - 1, head)])
    lastBlock = slices.at(-1)![1]
    const found = await Promise.all(slices.map(([from, to]) => readSlice(from, to)))
    const block = await askAny(nodesFor(lastBlock), 'eth_getBlockByNumber', [hex(lastBlock), false], isBlock)
    flows = [...flows, ...found.flat().sort((a, b) => a.block - b.block)]
    save({ updatedAt: Number(block.timestamp), lastBlock, flows })
  }
}

function isFlow(value: unknown): value is Flow {
  const flow = value as Partial<Flow> | null
  return (
    !!flow && isHex(flow.tx) && isHex(flow.token) && isHex(flow.wallet) &&
    Number.isInteger(flow.block) && Number.isInteger(flow.time) &&
    typeof flow.amount === 'string' && /^[1-9]\d*$/.test(flow.amount) &&
    ['deposit', 'withdraw'].includes(flow.direction ?? '') && ['wallet', 'swap', 'migration'].includes(flow.kind ?? '')
  )
}

/** Checks a record that came from the network or from this browser's storage. */
export function isSnapshot(value: unknown): value is Snapshot {
  const snapshot = value as Partial<Snapshot> | null
  // A record from the future would stop every later read, because nothing is newer.
  return !!snapshot && Number.isInteger(snapshot.updatedAt) && snapshot.updatedAt! < Date.now() / 1000 + 3600 && Number.isSafeInteger(snapshot.lastBlock) && Array.isArray(snapshot.flows) && snapshot.flows.length > 0 && snapshot.flows.every((flow) => isFlow(flow) && flow.block <= snapshot.lastBlock!)
}

/** BNB Chain makes at most this many blocks a second, with room to spare. */
const FASTEST_BLOCKS = 5

/** Whether `next` can be `known` read further: later, no shorter, and not ahead of what the chain can have produced. */
export function continues(known: Snapshot, next: Snapshot): boolean {
  const blocks = next.lastBlock - known.lastBlock
  return blocks > 0 && next.flows.length >= known.flows.length && blocks <= (next.updatedAt - known.updatedAt) * FASTEST_BLOCKS
}
