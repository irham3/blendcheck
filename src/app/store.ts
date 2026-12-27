import type { Piece } from '../core/plan.ts'
import { isAddress } from './wallet.ts'

/** Whose payments are on screen. `wallet` is the id of a connected wallet, or null for a pasted address. */
export interface Subject {
  address: string
  wallet: string | null
  example: boolean
}

const SUBJECT = 'blendcheck:subject'
const PLANS = 'blendcheck:plans'

function readStored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** False when this browser refuses to store anything, for example in some private windows. */
function store(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function storedSubject(): Subject | null {
  const subject = readStored(SUBJECT) as Partial<Subject> | null
  if (!subject || !isAddress(subject.address)) return null
  return { address: subject.address, wallet: typeof subject.wallet === 'string' ? subject.wallet : null, example: subject.example === true }
}
export const storeSubject = (subject: Subject | null): boolean => store(SUBJECT, subject)

/** Seconds that a date can be made of. Anything else in storage would break the page each time it is drawn. */
const isTime = (value: unknown): boolean => Number.isFinite(value) && Math.abs(value as number) < 8.64e12

function isPiece(value: unknown): value is Piece {
  const piece = value as Partial<Piece> | null
  return !!piece && typeof piece.amount === 'string' && /^[1-9]\d*$/.test(piece.amount) && isTime(piece.date) && (piece.takenAt === undefined || isTime(piece.takenAt))
}

/** Saved plans by the transaction of the payment they are for. */
const plans = (): Record<string, unknown> => {
  const stored = readStored(PLANS)
  return stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
}

export function savedPlan(tx: string): Piece[] | null {
  const pieces = plans()[tx]
  return Array.isArray(pieces) && pieces.every(isPiece) ? pieces : null
}

export function savePlan(tx: string, pieces: readonly Piece[] | null): boolean {
  const others = Object.entries(plans()).filter(([key]) => key !== tx)
  const all = pieces ? [...others, [tx, pieces]] : others
  return store(PLANS, all.length > 0 ? Object.fromEntries(all) : null)
}
