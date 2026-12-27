import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './style.css'
import { formatAmount, parseAmount } from '../core/amount.ts'
import { ERC20_FORWARDER } from '../core/chain.ts'
import { CROWD_MIN, crowdFor, exposedPair, groupByAmount, levelFor, loneFigures, nearestDeposit, type AmountCrowd } from '../core/crowd.ts'
import { movedTo } from '../core/routes.ts'
import { hoursForCompany, joinedSince, rushedWithdrawals } from '../core/timing.ts'
import type { Direction, Token } from '../core/types.ts'
import { showComparison } from './compare.ts'
import { day, mainToken, plural, snapshot, tokens, walletFlows, withSymbol } from './data.ts'
import { byId, element } from './dom.ts'
import { drawHero, startHero } from './hero.ts'
import { fillTape, setUpLedger, updateLedger } from './ledger.ts'
import { goTo, refreshVerdict, startMotion } from './motion.ts'
import { describeRecord, followRecord, type RecordState } from './record.ts'
import { resize } from './transitions.ts'
import { closeTo, tooSoon, verdictFor, type Verdict } from './verdict.ts'

/** Hours before the record was read, for each "when you paid in" choice. Shared links store the position. */
const STOPS = [336, 168, 72, 24, 6, 1, 1 / 6]
const STOP_LABELS = ['14 days', '7 days', '3 days', '1 day', '6 hours', '1 hour', '10 min']

const form = byId<HTMLFormElement>('check')
const amountInput = byId<HTMLInputElement>('amount')
const directionSelect = byId<HTMLSelectElement>('direction')
const tokenSelect = byId<HTMLSelectElement>('token')
const paidSelect = byId<HTMLSelectElement>('paid')
const act = byId<HTMLAnchorElement>('act')

const selectedToken = (): Token => tokens.find((token) => token.address === tokenSelect.value) ?? mainToken
const direction = (): Direction => (directionSelect.value === 'deposit' ? 'deposit' : 'withdraw')
const paidTime = (): number | null => (paidSelect.value === '' ? null : snapshot.updatedAt - STOPS[Number(paidSelect.value)]! * 3600)

interface Answer extends Verdict {
  /** The figure whose wallets are lit in the crowd. */
  lit: bigint | null
}

function answer(token: Token, groups: Map<bigint, AmountCrowd>, units: bigint | null, paidAt: number | null): Answer {
  if (units === null) {
    const { lone, total } = loneFigures(groups)
    return { headline: 'Type an amount', detail: `${lone} of the ${total} different ${token.symbol} amounts paid in so far came from one wallet each`, lit: null }
  }
  const crowd = crowdFor(groups, units)
  const near = direction() === 'withdraw' && crowd.depositors === 0 ? nearestDeposit(groups, units) : null
  const level = levelFor(direction(), near?.depositors ?? crowd.depositors)
  const joined = paidAt === null ? null : joinedSince(snapshot.flows, token.address, units, paidAt)
  const label = withSymbol(units, token)
  const lit = near?.amount ?? units
  if (joined === 0 && level !== 'one') {
    return { ...tooSoon(label, hoursForCompany(snapshot.flows, token.address, units, snapshot.updatedAt, CROWD_MIN)), lit }
  }
  const verdict = near ? closeTo(label, withSymbol(near.amount, token), near.depositors) : verdictFor(direction(), level, crowd.depositors, label)
  const since = joined === null ? '' : `. Since you paid in, ${plural(joined, 'other wallet')} paid in this much or more`
  return { headline: verdict.headline, detail: verdict.detail + since, lit }
}

function showAnswer({ headline, detail }: Verdict): void {
  const title = byId('headline')
  const changed = title.textContent !== '' && title.textContent !== headline
  title.textContent = headline
  byId('detail').textContent = detail
  if (changed) refreshVerdict()
}

/** The check as a fragment. It never reaches a server, so the typed figure stays in the browser. */
function checkQuery(): string {
  const query = new URLSearchParams({ token: selectedToken().symbol, direction: direction() })
  if (amountInput.value.trim()) query.set('amount', amountInput.value.trim())
  if (paidSelect.value !== '') query.set('paid', paidSelect.value)
  return `#${query}`
}

function check(): void {
  const token = selectedToken()
  const units = parseAmount(amountInput.value, token.decimals)
  const invalid = amountInput.value.trim() !== '' && units === null
  byId('amount-error').textContent = invalid ? 'Enter a number above zero, such as 2.5' : ''
  byId('examples').hidden = invalid
  amountInput.setAttribute('aria-invalid', String(invalid))
  amountInput.style.setProperty('--length', String(Math.max(amountInput.value.length, 1)))
  byId('paid-field').hidden = direction() === 'deposit'

  const paying = direction() === 'deposit'
  const result = answer(token, groupByAmount(snapshot.flows, token.address), units, paying ? null : paidTime())
  showAnswer(result)
  drawHero(token, result.lit)
  act.textContent = paying ? 'Choose an amount in the app' : 'Find my payments in the app'
  act.href = paying ? `./app${checkQuery()}` : './app'
}

/** A shared link opens on the same check. Without one the page opens on a real example. */
function restoreState(): void {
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
  history.replaceState(null, '', checkQuery())
  resize(byId('console'), check)
}

/** Sets the amount from elsewhere on the page. */
function pick(value: string): void {
  tokenSelect.value = mainToken.address
  amountInput.value = value
  update()
}

function listTokens(): void {
  const chosen = tokenSelect.value
  tokenSelect.replaceChildren(...tokens.map((token) => new Option(token.symbol, token.address)))
  if (chosen) tokenSelect.value = chosen
}

function describeSource(state: RecordState): void {
  const contract = element('a', 'forwarder contract')
  contract.href = `https://bscscan.com/address/${ERC20_FORWARDER}#tokentxns`
  contract.rel = 'noreferrer'
  const block = new Intl.NumberFormat('en-US').format(snapshot.lastBlock)
  byId('basis').textContent = `${walletFlows.length} public transfers read since ${day(walletFlows[0]!.time)}`
  byId('source').replaceChildren('Blendcheck reads every token transfer in and out of the AnomaPay ', contract, ` on BNB Chain, now up to block ${block}. Anyone watching the chain sees the same list`)
  byId('read-at').textContent = describeRecord(state)
  const { rushed, single } = rushedWithdrawals(snapshot.flows)
  byId('rushed').textContent = `${rushed} amounts were taken out within an hour of a payment in that was large enough to cover them. For ${single} of those, only one wallet had paid in that much in that hour`
}

function listen(): void {
  form.addEventListener('submit', (event) => event.preventDefault())
  form.addEventListener('input', update)
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try]')) button.addEventListener('click', () => pick(button.dataset['try']!))
}

const compare = (): void =>
  showComparison((amount) => {
    pick(amount)
    goTo('#top')
  })

/** The page opens on a real amount that one wallet paid in and somebody later took out. */
function openOnExposed(): void {
  const exposed = exposedPair(snapshot.flows, mainToken.address)
  if (!exposed) return
  const figure = formatAmount(BigInt(exposed.deposit.amount), mainToken.decimals)
  amountInput.value = figure
  const choice = document.querySelector<HTMLInputElement>('input[name=route]')!
  choice.value = figure
  choice.nextElementSibling!.textContent = `${figure} ${mainToken.symbol}`
}

function start(): void {
  listTokens()
  openOnExposed()
  paidSelect.replaceChildren(new Option('some time ago', ''), ...STOP_LABELS.map((label, index) => new Option(`${label} ago`, String(index))).reverse())
  restoreState()
  setUpLedger()
  fillTape()
  compare()
  listen()
  check()
  describeSource('reading')
  startMotion()
  void startHero(check)

  let drawnBlock = snapshot.lastBlock
  followRecord((state) => {
    describeSource(state)
    if (snapshot.lastBlock === drawnBlock) return
    drawnBlock = snapshot.lastBlock
    listTokens()
    updateLedger()
    fillTape()
    compare()
    resize(byId('console'), check)
  })
}

/** An old link to a section that moved goes to the app. */
function followMoved(): boolean {
  const target = movedTo(location.hash)
  if (target) location.replace(target)
  return target !== null
}
addEventListener('hashchange', followMoved)
if (!followMoved()) start()
