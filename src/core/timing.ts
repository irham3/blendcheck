import type { Flow } from './types.ts'

const HOUR = 3600

/** Deposits of one token that are large enough to have paid for a withdrawal of `amount`. */
const covering = (flows: readonly Flow[], token: string, amount: bigint): Flow[] =>
  flows.filter((flow) => flow.kind === 'wallet' && flow.direction === 'deposit' && flow.token === token && BigInt(flow.amount) >= amount)

const wallets = (flows: readonly Flow[]): number => new Set(flows.map((flow) => flow.wallet)).size

/** Wallets, other than `own`, that paid in at least `amount` after a moment. */
export const joinedSince = (flows: readonly Flow[], token: string, amount: bigint, since: number, own?: string): number =>
  wallets(covering(flows, token, amount).filter((flow) => flow.time > since && flow.wallet !== own))

/** Hours to look back from `end` before `goal` wallets have paid in at least `amount`. Null when they never have. */
export function hoursForCompany(flows: readonly Flow[], token: string, amount: bigint, end: number, goal: number): number | null {
  const seen = new Set<string>()
  for (const flow of covering(flows, token, amount).sort((a, b) => b.time - a.time)) {
    seen.add(flow.wallet)
    if (seen.size >= goal) return (end - flow.time) / HOUR
  }
  return null
}
