import { CROWD_MIN, type Level } from '../core/crowd.ts'
import type { Direction } from '../core/types.ts'

export interface Verdict {
  headline: string
  detail: string
}

export function verdictFor(direction: Direction, level: Level, wallets: number, amount: string): Verdict {
  if (level === 'alone') {
    return {
      headline: 'This would stand out',
      detail: `Nobody has paid in ${amount} yet, so you would be the only one. Taking the same amount out later points back to your wallet`,
    }
  }
  if (level === 'unmatched') {
    return {
      headline: 'No match for this amount',
      detail: `Nobody has paid in ${amount}, so it points to no wallet. It can still be traced if it is part of a larger amount you paid in`,
    }
  }
  if (direction === 'deposit') {
    return level === 'crowd'
      ? { headline: 'This blends in', detail: `${wallets} wallets have paid in ${amount}, so a watcher has to pick between them` }
      : { headline: 'This blends in a little', detail: `You would be one of only ${wallets + 1} wallets that paid in ${amount}. A more common amount hides you better` }
  }
  if (level === 'one') {
    return { headline: 'Easy to trace', detail: `Only one wallet has paid in ${amount}, so taking it out points to that wallet. If it is yours, take out a different amount` }
  }
  return level === 'crowd'
    ? { headline: 'Harder to trace', detail: `${wallets} wallets have paid in ${amount}. If yours is one of them, a watcher has to pick between ${wallets}` }
    : { headline: 'Still fairly easy to trace', detail: `Only ${wallets} wallets have paid in ${amount}, so a watcher has few to pick from. A more common amount hides you better` }
}

/** Nobody deposited this exact amount, but it sits just under one that was. */
export function closeTo(amount: string, near: string, wallets: number): Verdict {
  return {
    headline: `Very close to ${near}`,
    detail: `${wallets === 1 ? 'One wallet' : `${wallets} wallets`} paid in ${near}. An outsider allows for a fee, so ${amount} ${wallets === 1 ? 'points at that wallet' : `leaves ${wallets} wallets to pick from`}`,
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
    detail: `No other wallet has paid in ${amount} or more since you did, so the time points to you. ${wait === null ? 'Few wallets move this much, so a smaller amount would find company sooner' : `The last ${CROWD_MIN} such wallets arrived over ${duration(wait)}. Wait about that long`}`,
  }
}
