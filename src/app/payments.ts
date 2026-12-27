import { CROWD_MIN } from '../core/crowd.ts'
import { COMPANY, deposits, pieceState, readDeposit, withdrawals, companyFor, type DepositReading } from '../core/plan.ts'
import type { Flow } from '../core/types.ts'
import { day, moment, plural, snapshot, tokenOf, walletFlows, withSymbol } from '../ui/data.ts'
import { build, button, element, icon, link } from '../ui/dom.ts'
import { savedPlan, type Subject } from './store.ts'
import { advise, crowdOf, dayName, paidOn, sharedBy, shortAddress, stepOf } from './words.ts'

export interface PaymentsActions {
  /** Looks somebody else up. */
  leave(): void
  refresh(): void
  now: number
  /** The payment whose hash was pasted, marked in the list. */
  marked: string | null
}

export const planHref = (tx: string): string => `./app#plan=${tx}`

/** What a saved plan says next, for the list. */
function planProgress(deposit: Flow, now: number): string | null {
  const pieces = savedPlan(deposit.tx)
  if (!pieces) return null
  const index = pieces.findIndex((piece) => !piece.takenAt)
  if (index === -1) return pieces.length > 0 ? 'Plan saved. Every amount is out' : 'Plan saved. Nothing to take out yet'
  const next = pieces[index]!
  const amount = withSymbol(BigInt(next.amount), tokenOf(deposit)!)
  const state = pieceState(pieces, index, companyFor(snapshot.flows, deposit, BigInt(next.amount), now), now)
  if (state === 'ready') return `Plan saved. ${amount} can come out now`
  return state === 'waiting' ? `Plan saved. ${amount} still needs more wallets after yours` : `Plan saved. Next is ${amount}, ${dayName(next.date)}`
}

function row(reading: DepositReading, { now, marked }: PaymentsActions): HTMLElement {
  const { deposit, advice, sharedBy: wallets, split } = reading
  const token = tokenOf(deposit)!
  const { answer, reason } = advise(reading, token)
  const progress = planProgress(deposit, now)
  const amount = withSymbol(BigInt(deposit.amount), token)
  const open = link(progress ? 'Open the plan' : 'Plan this one', planHref(deposit.tx), `btn ${advice === 'out' ? 'dark' : 'you'}`)
  open.setAttribute('aria-label', `${open.textContent}: ${amount}, ${paidOn(deposit.time).toLowerCase()}`)
  open.dataset['key'] = deposit.tx
  const pieces = split.parts.map((part) => withSymbol(part.amount, token)).join(' + ')
  return build(
    'li',
    'payment',
    build('div', 'what-paid', element('b', amount), element('span', paidOn(deposit.time)), marked === deposit.tx && element('span', 'The one you pasted', 'mark')),
    build('div', 'cover-of', crowdOf(wallets), element('span', sharedBy(wallets))),
    build('div', `answer ${advice}`, element('h2', answer), element('p', reason), advice === 'split' && element('p', `Suggested: ${pieces}`, 'suggest'), progress !== null && element('p', progress, 'progress')),
    open,
  )
}

function takenOut(list: readonly Flow[]): HTMLElement {
  const items = list.map((flow) => {
    const token = tokenOf(flow)
    return build('li', '', icon('out'), element('b', token ? withSymbol(BigInt(flow.amount), token) : 'Unknown token'), element('span', `${moment(flow.time)} UTC`))
  })
  return build(
    'section',
    'panel out-list',
    element('h2', `${plural(list.length, 'amount')} already taken out to this wallet`),
    element('p', 'Money that comes out to a wallet that also paid in is linked to it, whatever the amount. Send the next one to a wallet that has never paid in'),
    build('ul', '', ...items),
  )
}

function nothingFound(address: string, actions: PaymentsActions): HTMLElement {
  const option = (title: string, text: string, action: HTMLElement): HTMLElement => build('li', '', element('h2', title), element('p', text), action)
  return build(
    'section',
    'panel nothing',
    build('h1', '', 'No deposits from this wallet'),
    element('p', `${shortAddress(address)} has not paid into AnomaPay between ${day(walletFlows[0]!.time)} and ${moment(snapshot.updatedAt)} UTC. One of these is probably why`, 'lead'),
    build(
      'ul',
      'reasons',
      option('You have not paid in yet', 'Pick an amount many wallets already use before you do', link('Choose an amount to pay in', './app#pay-in', 'btn you')),
      option('You paid from another wallet', 'Look that one up, or paste the transaction hash of the deposit', button('Look up another wallet', 'light', actions.leave)),
      option('You paid minutes ago', 'New deposits show up here after a few minutes', button('Check again', 'light', actions.refresh)),
      option('You paid with a swap', "AnomaPay swaps go through its own contract, so the public list does not name your wallet and there is no amount of yours to trace", link('How it works', './how-it-works', 'btn light')),
    ),
  )
}

export function paymentsScreen(subject: Subject, actions: PaymentsActions): HTMLElement {
  const paidIn = deposits(snapshot.flows, subject.address).filter((flow) => tokenOf(flow))
  const out = withdrawals(snapshot.flows, subject.address)
  if (paidIn.length === 0) return build('div', 'stack', nothingFound(subject.address, actions), out.length > 0 && takenOut(out))
  const title = subject.example ? 'An example wallet, not yours' : 'Your deposits'
  const lead = `${shortAddress(subject.address)} paid in ${plural(paidIn.length, 'time')}. An amount is OK to take out once ${CROWD_MIN} wallets have used it and ${COMPANY} others paid in that much or more after you`
  const several = paidIn.length > 1
  return build(
    'div',
    'stack',
    build('div', 'heading', stepOf(2, 'Pick a deposit'), build('h1', '', title), element('p', lead, 'lead'), several && element('p', 'Take out one amount at a time, with two days or more between any two', 'lead')),
    build('ul', 'payments', ...paidIn.map((deposit) => row(readDeposit(snapshot.flows, deposit, actions.now), actions))),
    out.length > 0 && takenOut(out),
    build('p', 'also', 'Paying in again? ', link('Choose an amount others already use', './app#pay-in')),
  )
}
