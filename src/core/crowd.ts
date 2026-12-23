import type { Direction, Flow } from './types.ts'

export type Level = 'alone' | 'unmatched' | 'one' | 'thin' | 'crowd'

/** Fewest wallets sharing an amount before we call it cover. */
export const CROWD_MIN = 5

export interface AmountCrowd {
  amount: bigint
  /** Distinct wallets that deposited exactly this amount. */
  depositors: number
  deposits: number
  withdrawals: number
}

/** Exact-amount groups for one token, counting only transfers a person made (no swap or migration legs). */
export function groupByAmount(flows: readonly Flow[], token: string): Map<bigint, AmountCrowd> {
  const groups = new Map<bigint, AmountCrowd>()
  const wallets = new Map<bigint, Set<string>>()
  for (const flow of flows) {
    if (flow.kind !== 'wallet' || flow.token !== token) continue
    const amount = BigInt(flow.amount)
    let group = groups.get(amount)
    if (!group) {
      group = { amount, depositors: 0, deposits: 0, withdrawals: 0 }
      groups.set(amount, group)
      wallets.set(amount, new Set())
    }
    if (flow.direction === 'withdraw') {
      group.withdrawals += 1
      continue
    }
    group.deposits += 1
    const seen = wallets.get(amount)!
    seen.add(flow.wallet)
    group.depositors = seen.size
  }
  return groups
}

export function crowdFor(groups: Map<bigint, AmountCrowd>, amount: bigint): AmountCrowd {
  return groups.get(amount) ?? { amount, depositors: 0, deposits: 0, withdrawals: 0 }
}

/**
 * The deposited amount an outsider would pair with a withdrawal nobody deposited exactly: the closest one
 * that is at most 1% larger, the gap a fee or rounding leaves. Null when there is none.
 */
export function nearestDeposit(groups: Map<bigint, AmountCrowd>, amount: bigint): AmountCrowd | null {
  let nearest: AmountCrowd | null = null
  for (const group of groups.values()) {
    if (group.depositors === 0 || group.amount <= amount || (group.amount - amount) * 100n > group.amount) continue
    if (!nearest || group.amount < nearest.amount) nearest = group
  }
  return nearest
}

export function levelFor(direction: Direction, depositors: number): Level {
  if (depositors === 0) return direction === 'deposit' ? 'alone' : 'unmatched'
  if (depositors === 1) return 'one'
  return depositors < CROWD_MIN ? 'thin' : 'crowd'
}

const bigintDesc = (a: bigint, b: bigint): number => (a > b ? -1 : a < b ? 1 : 0)

/** Amounts more than one wallet has deposited, most shared first. */
export function popularAmounts(groups: Map<bigint, AmountCrowd>): AmountCrowd[] {
  return [...groups.values()]
    .filter((group) => group.depositors >= 2)
    .sort((a, b) => b.depositors - a.depositors || bigintDesc(a.amount, b.amount))
}

/** How many deposited figures have only ever come from one wallet. */
export function loneFigures(groups: Map<bigint, AmountCrowd>): { lone: number; total: number } {
  const deposited = [...groups.values()].filter((group) => group.depositors > 0)
  return { lone: deposited.filter((group) => group.depositors === 1).length, total: deposited.length }
}

/** A figure one wallet deposited and somebody later withdrew: what a watcher would pair. */
export function exposedPair(flows: readonly Flow[], token: string): { deposit: Flow; withdrawal: Flow } | null {
  const groups = groupByAmount(flows, token)
  const own = flows.filter((flow) => flow.kind === 'wallet' && flow.token === token)
  for (const deposit of own) {
    if (deposit.direction !== 'deposit' || groups.get(BigInt(deposit.amount))?.depositors !== 1) continue
    const withdrawal = own.find((flow) => flow.direction === 'withdraw' && flow.amount === deposit.amount && flow.time > deposit.time)
    if (withdrawal) return { deposit, withdrawal }
  }
  return null
}

export interface Split {
  parts: AmountCrowd[]
  /** What stays shielded. */
  rest: bigint
}

/** Covers as much of an amount as possible with shared amounts, largest first. */
export function splitIntoPopular(groups: Map<bigint, AmountCrowd>, amount: bigint, maxParts = 4): Split {
  const bySize = popularAmounts(groups).sort((a, b) => bigintDesc(a.amount, b.amount))
  const parts: AmountCrowd[] = []
  let rest = amount
  while (parts.length < maxParts) {
    const next = bySize.find((group) => group.amount <= rest)
    if (!next) break
    parts.push(next)
    rest -= next.amount
  }
  return { parts, rest }
}
