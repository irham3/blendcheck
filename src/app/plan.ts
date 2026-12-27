import { calendarFile } from '../core/calendar.ts'
import { formatAmount } from '../core/amount.ts'
import { crowdFor, groupByAmount, popularAmounts } from '../core/crowd.ts'
import { COMPANY, companyFor, deposits, pieceState, readDeposit, schedule, takeOut, type Company, type Piece, type PieceState } from '../core/plan.ts'
import type { Flow } from '../core/types.ts'
import { plural, snapshot, tokenOf, withSymbol } from '../ui/data.ts'
import { build, button, element, icon, link } from '../ui/dom.ts'
import { anomaPayLink } from './anomapay.ts'
import { savedPlan, savePlan } from './store.ts'
import { advise, crowdOf, dayName, paidOn, sharedBy, stepOf, waitFor } from './words.ts'

const MOST_PIECES = 6
const DAY = 86_400

/** Edits are kept here until the plan is saved, so a redraw with newer data does not lose them. */
let draft: { tx: string; pieces: Piece[] } | null = null
/** The dice for each deposit's dates, so a suggestion drawn again with newer data keeps its days. */
const dice = new Map<string, number[]>()

function diceFor(tx: string): () => number {
  const rolls = dice.get(tx) ?? Array.from({ length: MOST_PIECES }, Math.random)
  dice.set(tx, rolls)
  let next = 0
  return () => rolls[next++ % rolls.length]!
}

export interface PlanActions {
  now: number
  example: boolean
  redraw(): void
  leave(): void
}

function piecesFor(deposit: Flow, now: number): Piece[] {
  if (draft?.tx === deposit.tx) return draft.pieces
  const suggested = readDeposit(snapshot.flows, deposit, now).split.parts.map((part) => part.amount)
  return savedPlan(deposit.tx) ?? schedule(snapshot.flows, deposit, suggested, now, diceFor(deposit.tx))
}

/** Drops unsaved edits, for example when another wallet is looked up. */
export function forgetDraft(): void {
  draft = null
}

/** A day to look at a piece: the planned one, or when enough wallets should have joined, tomorrow at the earliest. */
const reminderFor = (piece: Piece, company: Company, now: number): number => Math.max(piece.date, company.joined < COMPANY ? (company.expected ?? now + 2 * DAY) : now, now + DAY)

function describeState(state: PieceState, piece: Piece, company: Company, now: number): string {
  const date = dayName(piece.date)
  const enough = `${company.joined} other wallets have paid in this much or more since you did`
  const { wait, when } = waitFor(company)
  switch (state) {
    case 'taken':
      return `Taken out ${dayName(piece.takenAt!)}`
    case 'ready':
      return `Take this out now. ${enough}`
    case 'scheduled':
      return company.joined >= COMPANY ? `Take this out ${date}, so it does not leave together with the one before it` : `Take this out ${date}. ${COMPANY - company.joined} more wallets should have paid in this much by then`
    case 'waiting':
      return `${wait} to pay in this much. ${when}. Not ready today? Look again on ${dayName(reminderFor(piece, company, now))}`
    case 'later':
      return piece.date - now > DAY ? `Take this out ${date}, once the one before it is out` : 'Take this out a few days after the one before it'
  }
}

export function planScreen(deposit: Flow, actions: PlanActions): HTMLElement {
  const { now, redraw } = actions
  const token = tokenOf(deposit)!
  const total = BigInt(deposit.amount)
  const groups = groupByAmount(snapshot.flows, deposit.token)
  const pieces = piecesFor(deposit, now)
  const saved = savedPlan(deposit.tx) !== null
  const rest = total - pieces.reduce((sum, piece) => sum + BigInt(piece.amount), 0n)
  const reading = readDeposit(snapshot.flows, deposit, now)
  const { answer, reason } = advise(reading, token)

  const change = (next: Piece[]): void => {
    draft = { tx: deposit.tx, pieces: next }
    if (saved) savePlan(deposit.tx, next)
    redraw()
  }
  const states = pieces.map((piece, index) => pieceState(pieces, index, companyFor(snapshot.flows, deposit, BigInt(piece.amount), now), now))

  const pieceRow = (piece: Piece, index: number): HTMLElement => {
    const units = BigInt(piece.amount)
    const state = states[index]!
    const wallets = crowdFor(groups, units).depositors
    const figure = formatAmount(units, token.decimals)
    const company = companyFor(snapshot.flows, deposit, units, now)
    const undo = (): void => change(pieces.map(({ amount, date, takenAt }, at) => (at === index || !takenAt ? { amount, date } : { amount, date, takenAt })))
    const remove = button('Remove', 'plain', () => change(pieces.filter((_, at) => at !== index)))
    remove.setAttribute('aria-label', `Remove ${figure} ${token.symbol}`)
    const taken = button('I took this out', state === 'ready' ? 'light' : 'plain', () => change(takeOut(pieces, index, now)))
    taken.dataset['key'] = `taken-${index}`
    return build(
      'li',
      `piece ${state}`,
      build('div', 'piece-amount', element('b', withSymbol(units, token)), crowdOf(wallets), element('span', wallets === 0 ? 'Nobody paid in this amount' : sharedBy(wallets))),
      build(
        'div',
        'piece-next',
        element('p', describeState(state, piece, company, now), 'state'),
        state !== 'taken' && state !== 'later' && anomaPayLink('withdraw', token, figure, state === 'ready' ? 'you' : 'ghost', state !== 'ready'),
        state !== 'taken' && state !== 'later' && taken,
      ),
      state === 'taken' ? button('Undo', 'plain', undo) : remove,
    )
  }

  const rows = pieces.map(pieceRow)

  const fits = popularAmounts(groups).filter((group) => group.amount <= rest)
  const add = pieces.length < MOST_PIECES && fits.length > 0 && build(
    'div',
    'add',
    element('p', 'Add another amount that fits'),
    build(
      'div',
      'chips',
      ...fits.slice(0, 6).map((group) =>
        button(`${formatAmount(group.amount, token.decimals)}, ${plural(group.depositors, 'wallet')}`, 'ghost', () => {
          const last = pieces.at(-1)
          const [fresh] = schedule(snapshot.flows, deposit, [group.amount], last ? Math.max(now, last.date + (2 + Math.floor(Math.random() * 4)) * DAY) : now)
          change([...pieces, fresh!])
        }),
      ),
    ),
  )

  const ready = states.includes('ready')
  const finished = pieces.length > 0 && states.every((state) => state === 'taken')
  return build(
    'div',
    'stack',
    build(
      'div',
      'heading',
      link('All deposits', './app#payments', 'back'),
      stepOf(3, 'Save the plan and follow it'),
      build('h1', '', `Your plan for ${withSymbol(total, token)}`),
      element('p', `${paidOn(deposit.time)}. ${answer}. ${reason}`, 'lead'),
    ),
    build(
      'div',
      'plan-grid',
      build(
        'section',
        'panel pieces',
        element('h2', planTitle(pieces.length, finished)),
        pieces.length > 0
          ? build('ol', '', ...rows)
          : element('p', `No amount shared by two or more wallets fits in ${withSymbol(rest, token)}. Leave it inside, and look again when more wallets have paid in`),
        rest > 0n && build('div', 'rest', element('b', withSymbol(rest, token)), element('span', pieces.length > 0 ? 'stays inside AnomaPay, because taking it out would stand out' : 'stays inside AnomaPay')),
        add,
      ),
      keepPanel(deposit, pieces, { ...actions, saved, primary: !ready }, otherPayments(deposit, now)),
    ),
  )
}

/** The wallet's other payments that can still come out, in words, or null when there are none. */
function otherPayments(deposit: Flow, now: number): string | null {
  const others = deposits(snapshot.flows, deposit.wallet).filter((flow) => flow.tx !== deposit.tx && tokenOf(flow) && readDeposit(snapshot.flows, flow, now).advice !== 'out')
  if (others.length === 0) return null
  const amounts = others.slice(0, 3).map((flow) => withSymbol(BigInt(flow.amount), tokenOf(flow)!))
  return others.length > 3 ? `${amounts.join(', ')} and ${others.length - 3} more` : amounts.join(' and ')
}

function planTitle(count: number, finished: boolean): string {
  if (finished) return 'Everything in this plan is out'
  if (count === 0) return 'Nothing to take out yet'
  return count === 1 ? 'One amount to take out' : `${count} amounts, days apart`
}

function downloadCalendar(dates: readonly number[], now: number): void {
  const file = new Blob([calendarFile(dates, `${location.origin}${location.pathname}`, now)], { type: 'text/calendar' })
  const url = URL.createObjectURL(file)
  const anchor = link('', url)
  anchor.download = 'blendcheck-plan.ics'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function keepPanel(deposit: Flow, pieces: Piece[], { now, example, redraw, leave, saved, primary }: PlanActions & { saved: boolean; primary: boolean }, others: string | null): HTMLElement {
  const problem = element('p', '', 'problem')
  problem.setAttribute('role', 'alert')
  const rules = build(
    'div',
    'rules',
    element('h2', 'Rules for every amount'),
    build(
      'ul',
      '',
      element('li', 'Send it to a wallet that has never paid in. The same wallet on both sides links the two, whatever the amount'),
      element('li', 'Keep the days apart. If they all leave on one day, anyone can add them up to what you paid in'),
      others !== null && element('li', `You also paid in ${others}. Take only one amount out at a time, from any deposit, and leave two days or more before the next`),
      element('li', 'All this makes a match less likely. Nothing makes it impossible'),
    ),
  )
  if (example) {
    return build('section', 'panel keep', element('h2', 'This is an example'), element('p', 'It uses the public deposits of a wallet that is not yours. Look up your own to save a plan and get its dates for your calendar'), button('Check my deposits', primary ? 'you' : 'light', leave), rules)
  }
  if (!saved) {
    const save = button('Save this plan', primary ? 'you' : 'light', () => {
      if (savePlan(deposit.tx, pieces)) redraw()
      else problem.textContent = 'This browser does not let the page store anything. Leave private browsing, or note the dates yourself'
    })
    save.dataset['key'] = 'keep'
    return build('section', 'panel keep', element('h2', 'Keep this plan'), element('p', 'It is stored in this browser only. Come back any time: the page reads new deposits and tells you when an amount is ready'), save, problem, rules)
  }
  const dates = pieces.flatMap((piece, index) => {
    const company = companyFor(snapshot.flows, deposit, BigInt(piece.amount), now)
    const state = pieceState(pieces, index, company, now)
    if (state === 'taken' || state === 'ready') return []
    return dayName(piece.date) === 'today' || piece.date < now ? reminderFor(piece, company, now) : piece.date
  })
  const days = [...new Set(dates.map(dayName))]
  const pending = days.length > 0
  const calendar = button('Download the calendar file', primary ? 'you' : 'light', () => downloadCalendar(dates, now))
  calendar.dataset['key'] = 'keep'
  let sure = false
  const remove = button('Delete this plan', 'plain', () => {
    if (!sure) {
      sure = true
      remove.textContent = 'Press again to delete it. This cannot be undone'
      return
    }
    savePlan(deposit.tx, null)
    forgetDraft()
    redraw()
  })
  return build(
    'section',
    'panel keep',
    build('h2', 'saved', icon('umbrella'), 'Saved in this browser'),
    element('p', 'Come back to this page any time. It reads new deposits and tells you when an amount is ready'),
    pending && calendar,
    pending && element('p', `${days.length === 1 ? 'A reminder' : 'Reminders'} for ${days.join(', ')}. No amounts and no wallet in ${days.length === 1 ? 'it' : 'them'}`, 'hint'),
    remove,
    rules,
  )
}
