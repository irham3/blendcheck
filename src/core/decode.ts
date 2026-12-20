import { CALL_FORWARDER, ERC20_FORWARDER, LEGACY_FORWARDER, TRANSFER_TOPIC } from './chain.ts'
import type { Flow, FlowKind } from './types.ts'

export interface RawLog {
  address: string
  topics: string[]
  data: string
  transactionHash: string
}

const addressFromTopic = (topic: string): string => `0x${topic.slice(-40)}`.toLowerCase()

function kindOf(wallet: string): FlowKind {
  if (wallet === CALL_FORWARDER) return 'swap'
  return wallet === LEGACY_FORWARDER ? 'migration' : 'wallet'
}

/** Turns an ERC-20 Transfer touching the forwarder into a pool flow, or null if it is something else. */
export function decodeFlow(log: RawLog, block: number, time: number, tokens: ReadonlySet<string>): Flow | null {
  const [topic, fromTopic, toTopic] = log.topics
  const token = log.address.toLowerCase()
  if (topic !== TRANSFER_TOPIC || !fromTopic || !toTopic || !tokens.has(token)) return null
  const from = addressFromTopic(fromTopic)
  const to = addressFromTopic(toTopic)
  if (from !== ERC20_FORWARDER && to !== ERC20_FORWARDER) return null
  const direction = to === ERC20_FORWARDER ? 'deposit' : 'withdraw'
  const wallet = direction === 'deposit' ? from : to
  const amount = BigInt(log.data).toString()
  if (amount === '0') return null
  return { tx: log.transactionHash, block, time, token, direction, amount, wallet, kind: kindOf(wallet) }
}
