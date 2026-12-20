import type { Level } from '../core/crowd.ts'
import type { Direction } from '../core/types.ts'

export interface Verdict {
  headline: string
  detail: string
}

export function verdictFor(direction: Direction, level: Level, wallets: number, amount: string): Verdict {
  if (level === 'alone') {
    return {
      headline: `Nobody has deposited ${amount}`,
      detail: 'You would be the only one. A later withdrawal of the same figure points straight back to your wallet.',
    }
  }
  if (level === 'unmatched') {
    return {
      headline: `No deposit of ${amount} exists`,
      detail: 'The figure alone does not tie this withdrawal to a wallet. It can still be traced if it is part of a deposit you split.',
    }
  }
  const headline = wallets === 1 ? `One wallet has deposited ${amount}` : `${wallets} wallets have deposited ${amount}`
  if (direction === 'deposit') {
    const note = level === 'crowd' ? 'That is real cover.' : 'That is thin cover.'
    return { headline, detail: `You would be one of ${wallets + 1}. ${note}` }
  }
  if (level === 'one') {
    return { headline, detail: 'A withdrawal of this figure points at that wallet. If it is yours, take out a different amount.' }
  }
  const note = level === 'crowd' ? 'That is real cover.' : 'That is thin cover.'
  return { headline, detail: `If yours is one of them, a watcher has to pick between ${wallets} wallets. ${note}` }
}
