import { CROWD_MIN, type Level } from '../core/crowd.ts'
import type { Direction } from '../core/types.ts'

export interface Verdict {
  headline: string
  detail: string
}

export function verdictFor(direction: Direction, level: Level, wallets: number, amount: string): Verdict {
  if (level === 'alone') {
    return {
      headline: `Nobody has deposited ${amount}`,
      detail: 'You would be the only one. Taking the same figure out later points back to your wallet.',
    }
  }
  if (level === 'unmatched') {
    return {
      headline: `No deposit of ${amount} exists`,
      detail: 'The figure points to no wallet. It can still be traced if it is part of a deposit you split.',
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

/** Nobody deposited this exact amount, but it sits just under one that was. */
export function closeTo(amount: string, near: string, wallets: number): Verdict {
  return {
    headline: `Very close to ${near}`,
    detail: `${wallets === 1 ? 'One wallet' : `${wallets} wallets`} paid in ${near}. An outsider allows for a fee, so ${amount} ${wallets === 1 ? 'points at that wallet' : `leaves ${wallets} wallets to pick from`}.`,
  }
}

/** Rounded for reading: "3 hours", "4 days". */
export function duration(hours: number): string {
  const [value, unit] = hours < 1 ? [Math.max(Math.round(hours * 60), 1), 'minute'] : hours < 48 ? [Math.round(hours), 'hour'] : [Math.round(hours / 24), 'day']
  return `${value} ${unit}${value === 1 ? '' : 's'}`
}

/** Nobody else has paid in enough since the deposit, so the time points at it. */
export function tooSoon(amount: string, wait: number | null): Verdict {
  return {
    headline: 'Too soon to take it out',
    detail: `No other wallet has paid in ${amount} or more since you did, so the time points to you. ${wait === null ? 'Few wallets move this much, so a smaller amount would find company sooner.' : `The last ${CROWD_MIN} such wallets arrived over ${duration(wait)}. Wait about that long.`}`,
  }
}
