import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './style.css'
import { formatAmount, parseAmount } from '../core/amount.ts'
import { actionLink } from '../core/app.ts'
import { ERC20_FORWARDER } from '../core/chain.ts'
import { CROWD_MIN, crowdFor, exposedPair, groupByAmount, levelFor, loneFigures, nearestDeposit, popularAmounts, type AmountCrowd } from '../core/crowd.ts'
import { ownDeposit, transactionHash } from '../core/own.ts'
import { hoursForCompany, joinedSince } from '../core/timing.ts'
import type { Direction, Flow, Token } from '../core/types.ts'
import { showComparison } from './compare.ts'
import { day, mainToken, moment, plural, snapshot, tokenOf, tokens, walletFlows, withSymbol } from './data.ts'
import { byId, element } from './dom.ts'
import { setUpFigures } from './figures.ts'
import { drawHero, startHero } from './hero.ts'
import { fillTape, setUpLedger } from './ledger.ts'
import { goTo, refreshVerdict, startMotion } from './motion.ts'
import { setUpRequest } from './request.ts'
import { drawSplit, setUpSplit } from './splitter.ts'
import { drawTiming, setUpTiming, STOP_LABELS, STOPS, stopTime } from './timing-road.ts'
import { appear, resize } from './transitions.ts'
import { closeTo, tooSoon, verdictFor, type Verdict } from './verdict.ts'

const form = byId<HTMLFormElement>('check')
const amountInput = byId<HTMLInputElement>('amount')
const directionSelect = byId<HTMLSelectElement>('direction')
const tokenSelect = byId<HTMLSelectElement>('token')
const paidSelect = byId<HTMLSelectElement>('paid')
const act = byId<HTMLAnchorElement>('act')
/** The deposit read from a pasted transaction hash. */
let mine: Flow | null = null

const drawFigures = setUpFigures(pick, (token) => {
  const best = popularAmounts(groupByAmount(snapshot.flows, token.address))[0]
  pick(best ? formatAmount(best.amount, token.decimals) : amountInput.value, token.symbol)
})
const selectedToken = (): Token => tokens.find((token) => token.address === tokenSelect.value) ?? mainToken
const direction = (): Direction => (directionSelect.value === 'deposit' ? 'deposit' : 'withdraw')

/** When the deposit was made, or null when that is not known. */
function paidTime(): number | null {
  if (paidSelect.value === 'mine') return mine?.time ?? null
  return paidSelect.value === '' ? null : stopTime(Number(paidSelect.value))
}

function listPaidTimes(): void {
  const chosen = paidSelect.value
  const stops = STOP_LABELS.map((label, index) => new Option(`${label} ago`, String(index))).reverse()
  paidSelect.replaceChildren(new Option('some time ago', ''), ...(mine ? [new Option(`on ${moment(mine.time)}`, 'mine')] : []), ...stops)
  paidSelect.value = chosen
}

interface Answer extends Verdict {
  /** Where the button leads: a tool on this page, or AnomaPay itself. */
  next: { href: string; label: string; leaves: boolean } | null
  /** The figure whose wallets are lit in the crowd. */
  lit: bigint | null
}

function answer(token: Token, groups: Map<bigint, AmountCrowd>, units: bigint | null, paidAt: number | null, own: Flow | null): Answer {
  if (units === null) {
    const { lone, total } = loneFigures(groups)
    return { headline: 'Type an amount', detail: `${lone} of the ${total} different ${token.symbol} amounts paid in so far came from one wallet each`, next: null, lit: null }
  }
  const leaving = direction() === 'withdraw'
  const crowd = crowdFor(groups, units)
  const near = leaving && crowd.depositors === 0 ? nearestDeposit(groups, units) : null
  const level = levelFor(direction(), near?.depositors ?? crowd.depositors)
  const joined = paidAt === null ? null : joinedSince(snapshot.flows, token.address, units, paidAt, own?.wallet)
  const label = withSymbol(units, token)
  const lit = near?.amount ?? units
  if (joined === 0 && level !== 'one') {
    const wait = hoursForCompany(snapshot.flows, token.address, units, snapshot.updatedAt, CROWD_MIN)
    return { ...tooSoon(label, wait), next: { href: '#timing', label: 'See the timing', leaves: false }, lit }
  }
  const verdict = near ? closeTo(label, withSymbol(near.amount, token), near.depositors) : verdictFor(direction(), level, crowd.depositors, label)
  const since = joined === null ? '' : `. Since you paid in, ${plural(joined, 'other wallet')} paid in this much or more`
  const next =
    leaving && level === 'one'
      ? { href: '#tools', label: 'Find a safer amount', leaves: false }
      : { href: actionLink(direction(), token.symbol), label: leaving ? `Take ${token.symbol} out in AnomaPay` : `Put ${token.symbol} into AnomaPay`, leaves: true }
  return { headline: verdict.headline, detail: verdict.detail + since, next, lit }
}

function showAnswer({ headline, detail, next }: Answer): void {
  const title = byId('headline')
  const changed = title.textContent !== '' && title.textContent !== headline
  title.textContent = headline
  byId('detail').textContent = detail
  byId('act-note').textContent = ''
  act.hidden = next === null
  if (next) {
    act.href = next.href
    act.textContent = next.label
    act.target = next.leaves ? '_blank' : ''
  }
  if (changed) refreshVerdict()
}

function inputProblem(invalid: boolean): string {
  if (!invalid) return ''
  return transactionHash(amountInput.value) ? `No payment in with that hash up to ${day(snapshot.updatedAt)}. It may be newer, a swap or money taken out` : 'Enter a number above zero, such as 2.5'
}

function check(): void {
  const token = selectedToken()
  const units = parseAmount(amountInput.value, token.decimals)
  const invalid = amountInput.value.trim() !== '' && units === null
  byId('amount-error').textContent = inputProblem(invalid)
  byId('examples').hidden = invalid
  amountInput.setAttribute('aria-invalid', String(invalid))
  amountInput.style.setProperty('--length', String(Math.max(amountInput.value.length, 1)))
  byId('paid-field').hidden = direction() === 'deposit'

  // A deposit cannot fund a larger amount or another token.
  if (mine && paidSelect.value === 'mine' && units !== null && (mine.token !== token.address || BigInt(mine.amount) < units)) paidSelect.value = ''
  const own = paidSelect.value === 'mine' ? mine : null
  const groups = groupByAmount(snapshot.flows, token.address)
  const result = answer(token, groups, units, direction() === 'withdraw' ? paidTime() : null, own)
  showAnswer(result)
  drawHero(token, result.lit)
  drawFigures(token, groups, units)
  // Before anything is typed the road shows the most shared amount, or one whole token.
  drawTiming(token, units ?? popularAmounts(groups)[0]?.amount ?? 10n ** BigInt(token.decimals), paidTime(), own)
  drawSplit(token, groups)
}

function saveState(): void {
  const query = new URLSearchParams({ token: selectedToken().symbol, direction: direction() })
  if (amountInput.value.trim()) query.set('amount', amountInput.value.trim())
  if (paidSelect.value !== '' && paidSelect.value !== 'mine') query.set('paid', paidSelect.value)
  // The fragment never reaches a server, so the typed figure stays in the browser.
  history.replaceState(null, '', `#${query}`)
}

/** A shared link opens on the same check. Without one the page opens on a real example. */
function restoreState(): void {
  listPaidTimes()
  const query = new URLSearchParams(location.hash.slice(1))
  const token = tokens.find((candidate) => candidate.symbol === query.get('token'))
  if (!token) return
  tokenSelect.value = token.address
  directionSelect.value = query.get('direction') === 'deposit' ? 'deposit' : 'withdraw'
  amountInput.value = query.get('amount') ?? ''
  const paid = query.get('paid')
  if (paid && STOPS[Number(paid)] !== undefined) paidSelect.value = paid
}

function update(): void {
  saveState()
  resize(byId('console'), check)
}

/** Sets the amount from elsewhere on the page. */
function pick(value: string, symbol?: string): void {
  const token = tokens.find((candidate) => candidate.symbol === symbol)
  if (token) tokenSelect.value = token.address
  amountInput.value = value
  update()
}

/** A pasted transaction hash becomes the figure of that deposit. */
function readOwnDeposit(): void {
  const hash = transactionHash(amountInput.value)
  const own = hash && ownDeposit(snapshot.flows, hash)
  if (own) useDeposit(own)
}

function useDeposit(own: Flow): void {
  const token = tokenOf(own)
  if (!token) return
  mine = own
  listPaidTimes()
  paidSelect.value = 'mine'
  directionSelect.value = 'withdraw'
  pick(formatAmount(BigInt(own.amount), token.decimals), token.symbol)
}

function checkFlow(flow: Flow): void {
  const token = tokenOf(flow)!
  pick(formatAmount(BigInt(flow.amount), token.decimals), token.symbol)
  goTo('#top')
}

/** AnomaPay's screen opens with the token chosen but takes no amount, so the figure goes to the clipboard. */
function copyFigure(): void {
  if (act.target !== '_blank') return
  const figure = amountInput.value.trim().replace(',', '.')
  const say = (text: string) => () => {
    byId('act-note').textContent = text
    appear([byId('act-note')])
  }
  navigator.clipboard.writeText(figure).then(say(`${figure} copied`), say(`Type ${figure} there`))
}

/** Shows what a transaction hash fills in, on a real deposit. */
function showHashExample(): void {
  const example = exposedPair(snapshot.flows, mainToken.address)?.deposit ?? walletFlows.find((flow) => flow.direction === 'deposit' && flow.token === mainToken.address)!
  const wallets = crowdFor(groupByAmount(snapshot.flows, example.token), BigInt(example.amount)).depositors
  byId('hash').textContent = `${example.tx.slice(0, 14)}…${example.tx.slice(-8)}`
  byId('hash-amount').textContent = withSymbol(BigInt(example.amount), mainToken)
  byId('hash-time').textContent = moment(example.time)
  byId('hash-wallets').textContent = plural(wallets, 'wallet')
  byId('hash-use').addEventListener('click', () => {
    useDeposit(example)
    goTo('#top')
  })
}

function describeSource(): void {
  const contract = element('a', 'forwarder contract')
  contract.href = `https://bscscan.com/address/${ERC20_FORWARDER}#tokentxns`
  contract.rel = 'noreferrer'
  const block = new Intl.NumberFormat('en-US').format(snapshot.lastBlock)
  byId('basis').textContent = `${walletFlows.length} public transfers read since ${day(walletFlows[0]!.time)}`
  byId('source').replaceChildren('Blendcheck reads every token transfer in and out of the AnomaPay ', contract, ` on BNB Chain, up to block ${block} on ${day(snapshot.updatedAt)}. Anyone watching the chain sees the same list`)
}

function listen(): void {
  form.addEventListener('submit', (event) => event.preventDefault())
  form.addEventListener('input', () => {
    update()
    readOwnDeposit()
  })
  act.addEventListener('click', copyFigure)
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try]')) {
    button.addEventListener('click', () => {
      pick(button.dataset['try']!, mainToken.symbol)
      if (button.closest('.cell')) goTo('#top')
    })
  }
  for (const link of document.querySelectorAll('[data-focus]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      goTo('#top', () => amountInput.focus({ preventScroll: true }))
    })
  }
}

tokenSelect.replaceChildren(...tokens.map((token) => new Option(token.symbol, token.address)))
restoreState()
setUpLedger(checkFlow)
setUpTiming((stop) => {
  directionSelect.value = 'withdraw'
  paidSelect.value = String(stop)
  update()
})
setUpSplit(selectedToken)
setUpRequest()
fillTape()
showComparison((amount) => {
  pick(amount, mainToken.symbol)
  goTo('#top')
})
showHashExample()
describeSource()
listen()
check()
startMotion()
void startHero(check)
