import { CROWD_MIN } from '../core/crowd.ts'
import { COMPANY, type Company, type DepositReading } from '../core/plan.ts'
import type { Token } from '../core/types.ts'
import { moment, plural, withSymbol } from '../ui/data.ts'
import { build, element, icon } from '../ui/dom.ts'

const calendarDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/** A planned day where the visitor lives, "today" when it is. */
export function dayName(seconds: number): string {
  const date = new Date(seconds * 1000)
  return date.toDateString() === new Date().toDateString() ? 'today' : calendarDay.format(date).replace(',', '')
}

export const shortAddress = (address: string): string => `${address.slice(0, 6)}…${address.slice(-4)}`

const MOST_DRAWN = 7

/** One umbrella per wallet that paid in the amount. */
export function crowdOf(wallets: number): HTMLElement {
  const row = build('span', wallets >= CROWD_MIN ? 'umbrellas many' : 'umbrellas', ...Array.from({ length: Math.min(wallets, MOST_DRAWN) }, () => icon('umbrella')))
  row.setAttribute('aria-hidden', 'true')
  return row
}

export const sharedBy = (wallets: number): string => (wallets === 1 ? 'Only this wallet used it' : `Shared by ${wallets} wallets`)

/** What a wait depends on, then when that will probably be. The day is an estimate, because it needs other people to pay in. */
export function waitFor({ joined, expected }: Company): { wait: string; when: string } {
  const wait = `Wait for ${plural(COMPANY - joined, 'more wallet')}`
  if (expected === null) return { wait, when: 'Too few wallets have paid in lately to say when' }
  const date = dayName(expected)
  return { wait, when: `Probably ${date === 'today' ? 'later today' : `around ${date}`}, going by how fast wallets paid in lately` }
}

/** The answer for one payment in, then the reason. */
export function advise({ deposit, advice, sharedBy: wallets, company }: DepositReading, token: Token): { answer: string; reason: string } {
  const amount = withSymbol(BigInt(deposit.amount), token)
  const shared = wallets === 1 ? `Only one wallet has paid in ${amount}` : `Only ${wallets} wallets have paid in ${amount}`
  switch (advice) {
    case 'ready':
      return { answer: 'OK to take out now', reason: `${wallets} wallets share this amount, and ${plural(company.joined, 'other wallet')} paid in this much or more after you` }
    case 'wait': {
      const { wait, when } = waitFor(company)
      return { answer: wait, reason: `${when}. ${wallets} wallets share this amount, but only ${company.joined} others have paid in this much since you did, and ${COMPANY} is the least. Until then it is easy to guess that it is yours` }
    }
    case 'split':
      return { answer: 'Split it first', reason: `${shared}, so taking it out whole is easy to trace. Smaller amounts have more wallets behind them` }
    case 'hold':
      return { answer: 'Keep it inside for now', reason: `${shared}, and no smaller amount has more wallets behind it yet` }
    case 'out':
      return { answer: 'Looks taken out already', reason: `This wallet later took out exactly ${amount}. Anyone can link the two, because the wallet is the same` }
  }
}

export const paidOn = (seconds: number): string => `Paid in on ${moment(seconds)} UTC`

/** Where the visitor is on the way from an address to a plan. */
export const stepOf = (step: 1 | 2 | 3, title: string): HTMLElement => element('p', `Step ${step} of 3: ${title}`, 'step')
