import snapshotData from '../../data/flows.json'
import tokenData from '../../data/tokens.json'
import { formatAmount } from '../core/amount.ts'
import type { Flow, Snapshot, Token } from '../core/types.ts'

const allTokens = tokenData as Token[]
export const tokenAddresses: ReadonlySet<string> = new Set(allTokens.map((token) => token.address))

/** The public record as far as it has been read. `useSnapshot` replaces all of these together. */
export let snapshot: Snapshot
export let walletFlows: Flow[]
/** Tokens that have moved at least once, busiest first. */
export let tokens: Token[]
export let mainToken: Token

export function useSnapshot(next: Snapshot): void {
  snapshot = next
  walletFlows = next.flows.filter((flow) => flow.kind === 'wallet')
  const activity = (token: Token): number => walletFlows.filter((flow) => flow.token === token.address).length
  tokens = allTokens.filter((token) => activity(token) > 0).sort((a, b) => activity(b) - activity(a))
  mainToken = tokens[0]!
}
useSnapshot(snapshotData as Snapshot)

export const tokenOf = (flow: Flow): Token | undefined => allTokens.find((token) => token.address === flow.token)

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
