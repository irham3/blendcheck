import snapshotData from '../../data/flows.json'
import tokenData from '../../data/tokens.json'
import { formatAmount } from '../core/amount.ts'
import type { Flow, Snapshot, Token } from '../core/types.ts'

export const snapshot = snapshotData as Snapshot
export const walletFlows = snapshot.flows.filter((flow) => flow.kind === 'wallet')

const activity = (token: Token): number => walletFlows.filter((flow) => flow.token === token.address).length
/** Tokens that have moved at least once, busiest first. */
export const tokens = (tokenData as Token[]).filter((token) => activity(token) > 0).sort((a, b) => activity(b) - activity(a))
export const mainToken = tokens[0]!
const tokenByAddress = new Map(tokens.map((token) => [token.address, token]))
export const tokenOf = (flow: Flow): Token | undefined => tokenByAddress.get(flow.token)

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`
export const withSymbol = (units: bigint, token: Token): string => `${formatAmount(units, token.decimals)} ${token.symbol}`

/** Shortens a long figure for tight places. The full one stays available elsewhere. */
export function brief(units: bigint, token: Token, places: number): string {
  const text = formatAmount(units, token.decimals)
  if (units > 0n && Number(text) < 0.0001) return '<0.0001'
  const dot = text.indexOf('.')
  return dot === -1 || text.length - dot - 1 <= places ? text : `${text.slice(0, dot + 1 + places)}…`
}

const clock = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
/** Built from parts, because browsers disagree on the word between date and time. */
export function moment(seconds: number): string {
  const parts = Object.fromEntries(clock.formatToParts(seconds * 1000).map((part) => [part.type, part.value]))
  return `${parts['day']} ${parts['month']}, ${parts['hour']}:${parts['minute']}`
}
export const day = (seconds: number): string => new Date(seconds * 1000).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
