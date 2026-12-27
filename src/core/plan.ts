import { CROWD_MIN, crowdFor, groupByAmount, splitIntoPopular, type AmountCrowd, type Split } from './crowd.ts'
import { hoursForCompany, joinedSince } from './timing.ts'
import type { Flow } from './types.ts'

const DAY = 86_400
/** Other wallets that must have paid in enough since a deposit before its time stops pointing at one wallet. */
export const COMPANY = CROWD_MIN - 1
/** Days between two pieces. Drawn at random, so the pieces of one plan keep no rhythm. */
const SHORTEST_GAP = 2
const LONGEST_GAP = 5

export type Advice =
  /** Enough wallets share the amount and enough have paid in since. */
  | 'ready'
  /** The amount is shared, but too few have paid in since. */
  | 'wait'
  /** Smaller amounts have more wallets behind them. */
  | 'split'
  /** No smaller amount does better. */
  | 'hold'
  /** The same wallet later took out exactly this amount. */
  | 'out'

export interface Company {
  /** Other wallets that paid in at least the amount since the deposit. */
  joined: number
  /** When enough should have joined, judged by how fast they came lately. Null when they never came. */
  expected: number | null
}

export interface DepositReading {
  deposit: Flow
  /** Wallets that paid in exactly this amount, its own included. */
  sharedBy: number
  company: Company
  advice: Advice
  split: Split
}

export interface Piece {
  /** Token units, as text so a plan can be stored. */
  amount: string
  /** Unix time of the planned day. */
  date: number
  takenAt?: number
}

export type PieceState = 'taken' | 'ready' | 'scheduled' | 'waiting' | 'later'

export const deposits = (flows: readonly Flow[], wallet: string): Flow[] =>
  flows.filter((flow) => flow.wallet === wallet && flow.kind === 'wallet' && flow.direction === 'deposit').sort((a, b) => b.time - a.time)

export const withdrawals = (flows: readonly Flow[], wallet: string): Flow[] =>
  flows.filter((flow) => flow.wallet === wallet && flow.kind === 'wallet' && flow.direction === 'withdraw').sort((a, b) => b.time - a.time)

export function companyFor(flows: readonly Flow[], deposit: Flow, amount: bigint, now: number): Company {
  const joined = joinedSince(flows, deposit.token, amount, deposit.time, deposit.wallet)
  if (joined >= COMPANY) return { joined, expected: now }
  const others = flows.filter((flow) => flow.wallet !== deposit.wallet)
  const hours = hoursForCompany(others, deposit.token, amount, now, COMPANY - joined)
  return { joined, expected: hours === null ? null : now + hours * 3600 }
}

/**
 * Pieces for an amount. Well shared amounts come first: less shared ones are used only when the better ones would
 * leave more than half of it inside.
 */
export function splitFor(groups: Map<bigint, AmountCrowd>, amount: bigint): Split {
  let split: Split = { parts: [], rest: amount }
  for (const least of [CROWD_MIN, 3, 2]) {
    const shared = new Map([...groups].filter(([, group]) => group.depositors >= least))
    split = splitIntoPopular(shared, amount)
    if (split.rest * 2n <= amount) return split
  }
  return split
}

export function readDeposit(flows: readonly Flow[], deposit: Flow, now: number): DepositReading {
  const amount = BigInt(deposit.amount)
  const groups = groupByAmount(flows, deposit.token)
  const sharedBy = crowdFor(groups, amount).depositors
  const company = companyFor(flows, deposit, amount, now)
  const split = splitFor(groups, amount)
  const takenOut = flows.some(
    (flow) => flow.kind === 'wallet' && flow.direction === 'withdraw' && flow.wallet === deposit.wallet && flow.token === deposit.token && flow.amount === deposit.amount && flow.time > deposit.time,
  )
  return { deposit, sharedBy, company, split, advice: takenOut ? 'out' : adviceFor(sharedBy, company, split) }
}

function adviceFor(sharedBy: number, company: Company, split: Split): Advice {
  if (sharedBy >= CROWD_MIN) return company.joined >= COMPANY ? 'ready' : 'wait'
  const fewest = Math.min(...split.parts.map((part) => part.depositors))
  return split.parts.length > 0 && fewest > sharedBy ? 'split' : 'hold'
}

/** Dates for a list of amounts: the first once it has company, each next one a few days on. */
export function schedule(flows: readonly Flow[], deposit: Flow, amounts: readonly bigint[], now: number, random: () => number = Math.random): Piece[] {
  let earliest = now
  return amounts.map((amount) => {
    const { expected } = companyFor(flows, deposit, amount, now)
    const date = Math.max(earliest, expected ?? now + 7 * DAY)
    earliest = date + (SHORTEST_GAP + Math.floor(random() * (LONGEST_GAP - SHORTEST_GAP + 1))) * DAY
    return { amount: amount.toString(), date }
  })
}

/** Marks a piece as taken out. When that happens later than planned, the ones after it move on, so the gap stays. */
export function takeOut(pieces: readonly Piece[], index: number, now: number): Piece[] {
  const next = pieces.find((piece, at) => at > index && !piece.takenAt)
  const delay = next ? Math.max(0, now + SHORTEST_GAP * DAY - next.date) : 0
  return pieces.map((piece, at) => {
    if (at === index) return { ...piece, takenAt: now }
    return at > index && !piece.takenAt ? { ...piece, date: piece.date + delay } : piece
  })
}

const startOfDay = (seconds: number): number => new Date(seconds * 1000).setHours(0, 0, 0, 0)

/** What a piece can do now. Only the first one still inside is up; the rest keep their distance from it. */
export function pieceState(pieces: readonly Piece[], index: number, company: Company, now: number): PieceState {
  const piece = pieces[index]!
  if (piece.takenAt) return 'taken'
  if (pieces.findIndex((candidate) => !candidate.takenAt) !== index) return 'later'
  const dayReached = startOfDay(now) >= startOfDay(piece.date)
  // The first date only waits for company, so it gives way when company comes sooner.
  if (company.joined >= COMPANY && (dayReached || index === 0)) return 'ready'
  return dayReached ? 'waiting' : 'scheduled'
}
