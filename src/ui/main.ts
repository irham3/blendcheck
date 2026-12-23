import '@fontsource-variable/big-shoulders/wght.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './style.css'
import snapshotData from '../../data/flows.json'
import tokenData from '../../data/tokens.json'
import { formatAmount, parseAmount } from '../core/amount.ts'
import { actionLink } from '../core/app.ts'
import { ERC20_FORWARDER } from '../core/chain.ts'
import { CROWD_MIN, crowdFor, groupByAmount, levelFor, loneFigures, nearestDeposit, popularAmounts, splitIntoPopular, type AmountCrowd } from '../core/crowd.ts'
import { hoursForCompany, joinedSince } from '../core/timing.ts'
import { ownDeposit, transactionHash } from '../core/own.ts'
import type { Direction, Flow, Snapshot, Token } from '../core/types.ts'
import { setUpClock, STOP_LABELS, STOPS } from './clock.ts'
import { byId, element } from './dom.ts'
import { setUpSplitter, showBoard, showGiveaway } from './extras.ts'
import { placeIcons } from './icons.ts'
import { setUpLineup } from './lineup.ts'
import { enter, revealSections, startSmoothScroll, walkLane } from './motion.ts'
import { setUpPool } from './pool.ts'
import { setUpRequest } from './request.ts'
import { setUpStory } from './story.ts'
import { drawStreet } from './street.ts'
import { colourMap, decorate } from './umbrella.ts'
import { closeTo, tooSoon, verdictFor } from './verdict.ts'

const snapshot = snapshotData as Snapshot
const walletFlows = snapshot.flows.filter((flow) => flow.kind === 'wallet')
const activity = (token: Token): number => walletFlows.filter((flow) => flow.token === token.address).length
const tokens = (tokenData as Token[]).filter((token) => activity(token) > 0).sort((a, b) => activity(b) - activity(a))

const date = (seconds: number): string => new Date(seconds * 1000).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const blockNumber = new Intl.NumberFormat('en-US').format(snapshot.lastBlock)

const form = byId<HTMLFormElement>('check')
const amountInput = byId<HTMLInputElement>('amount')
const tokenSelect = byId<HTMLSelectElement>('token')
const paidSelect = byId<HTMLSelectElement>('paid')
const followFigure = setUpStory()
// Until something is typed, the story follows the real pair shown in the hero.
const EXAMPLE = '0.5'
let requested: { amount: string; symbol: string; wallets: number } | null = null
const refreshLink = setUpRequest(() => requested)
const drawPool = setUpPool(byId<HTMLCanvasElement>('pool'), byId<HTMLButtonElement>('pause'))
const drawSplitter = setUpSplitter()
const drawLineup = setUpLineup((value) => pick(value))
const drawClock = setUpClock(snapshot.flows, chooseStop)
/** The deposit read from a pasted transaction hash. */
let mine: Flow | null = null

const selectedToken = (): Token => tokens.find((token) => token.address === tokenSelect.value)!
const direction = (): Direction => new FormData(form).get('direction') as Direction

function check(): void {
  const token = selectedToken()
  const units = parseAmount(amountInput.value, token.decimals)
  const invalid = amountInput.value.trim() !== '' && units === null
  byId('amount-error').textContent = !invalid
    ? ''
    : transactionHash(amountInput.value)
      ? `No deposit with that hash up to ${date(snapshot.updatedAt)}. It may be newer, a swap or a withdrawal.`
      : 'Enter a number above zero, such as 2.5'
  amountInput.setAttribute('aria-invalid', String(invalid))

  const groups = groupByAmount(snapshot.flows, token.address)
  // Most shared first, so the colours match from one section to the next.
  const colours = colourMap([...groups.values()].filter((group) => group.depositors > 0).sort((a, b) => b.depositors - a.depositors).map((group) => group.amount))
  const subject = units ?? parseAmount(EXAMPLE, token.decimals)!
  followFigure({ label: `${formatAmount(subject, token.decimals)} ${token.symbol}`, wallets: crowdFor(groups, subject).depositors })
  const transfers = walletFlows.filter((flow) => flow.token === token.address)
  const paidAt = paidTime()
  const crowd = crowdFor(groups, units ?? 0n)
  const others = units === null || paidAt === null || direction() === 'deposit' ? null : joinedSince(snapshot.flows, token.address, units, paidAt, mine?.wallet)
  const near = units !== null && direction() === 'withdraw' && crowd.depositors === 0 ? nearestDeposit(groups, units) : null
  const byAmount = levelFor(direction(), near?.depositors ?? crowd.depositors)
  const soon = others === 0 && byAmount !== 'one'
  drawPool(transfers, colours)
  drawStreet({ flows: snapshot.flows, token, groups, colours, direction: direction(), figure: units, near, soon })
  explainMode()
  drawLineup({ token, groups, colours, direction: direction(), figure: units })
  drawSplitter(token, groups, colours, units)
  // Before anything is typed the timing road shows the most shared amount, or one whole token.
  const usual = popularAmounts(groups)[0]?.amount ?? 10n ** BigInt(token.decimals)
  drawClock({ flows: snapshot.flows, token, colours, subject: units ?? usual, end: snapshot.updatedAt, paidAt, own: mine?.wallet })
  showGiveaway(snapshot.flows, token, groups)
  // Until a figure is typed, the request offers the most shared one.
  const wanted = units ?? popularAmounts(groups)[0]?.amount
  requested = wanted === undefined ? null : { amount: formatAmount(wanted, token.decimals), symbol: token.symbol, wallets: crowdFor(groups, wanted).depositors }
  byId('request-figure').textContent = requested ? `${requested.amount} ${requested.symbol}` : token.symbol
  byId('request-note').textContent = units === null ? 'The most shared figure so far. Check another amount to change it' : 'The amount you checked at the top'
  refreshLink()

  const verdictCard = byId('verdict')
  const headline = byId('headline')
  const detail = byId('detail')
  const splitLink = byId('split-link')
  const act = byId<HTMLAnchorElement>('act')
  byId('act-note').textContent = ''
  act.hidden = true
  if (units === null) {
    const { lone, total } = loneFigures(groups)
    delete verdictCard.dataset['level']
    headline.textContent = total === 0 ? 'No deposits yet' : 'Type your amount'
    detail.textContent = total === 0 ? `Nobody has deposited ${token.symbol} yet.` : `${lone} of the ${total} different ${token.symbol} amounts paid in so far were used by just one wallet each. Those are easy to link.`
    byId('counts').textContent = ''
    splitLink.hidden = true
    return
  }

  const level = soon ? 'one' : byAmount
  const label = `${formatAmount(units, token.decimals)} ${token.symbol}`
  const verdict = soon
    ? tooSoon(label, hoursForCompany(snapshot.flows, token.address, units, snapshot.updatedAt, CROWD_MIN))
    : near
      ? closeTo(label, `${formatAmount(near.amount, token.decimals)} ${token.symbol}`, near.depositors)
      : verdictFor(direction(), level, crowd.depositors, label)
  verdictCard.dataset['level'] = level
  headline.textContent = verdict.headline
  detail.textContent = verdict.detail
  byId('counts').textContent = soon ? '' : publicRecord(crowd, others)
  splitLink.hidden = soon || direction() !== 'withdraw' || crowd.depositors >= 2 || splitIntoPopular(groups, units).parts.length === 0
  // One next step at a time: a figure that needs changing gets no shortcut to the withdraw screen.
  act.hidden = !splitLink.hidden || (level === 'one' && direction() === 'withdraw')
  act.href = actionLink(direction(), token.symbol)
  act.textContent = direction() === 'withdraw' ? `Take ${token.symbol} out in AnomaPay` : `Put ${token.symbol} into AnomaPay`
  enter(verdictCard)
}

/** What the public record adds to the verdict: company since your deposit when its time is known, otherwise the counts. */
function publicRecord(crowd: AmountCrowd, others: number | null): string {
  if (others !== null) return `Since then, ${others} other ${others === 1 ? 'wallet' : 'wallets'} paid in this much or more.`
  return crowd.deposits + crowd.withdrawals === 0 ? '' : `Public record for this exact amount: ${crowd.deposits} in, ${crowd.withdrawals} out.`
}

/** AnomaPay's screen opens with the token chosen but takes no amount, so the figure goes to the clipboard. */
function copyFigure(): void {
  const figure = amountInput.value.trim().replace(',', '.')
  const note = byId('act-note')
  navigator.clipboard.writeText(figure).then(
    () => (note.textContent = `${figure} copied. Paste it as the amount in AnomaPay.`),
    () => (note.textContent = `Type ${figure} as the amount in AnomaPay.`),
  )
}

/** A pasted transaction hash becomes the figure of that deposit. */
function readOwnDeposit(): void {
  const hash = transactionHash(amountInput.value)
  const own = hash && ownDeposit(snapshot.flows, hash)
  const token = own && tokens.find((candidate) => candidate.address === own.token)
  if (!own || !token) return
  mine = own
  listPaidTimes()
  paidSelect.value = 'mine'
  form.querySelector<HTMLInputElement>('input[value="withdraw"]')!.checked = true
  pick(formatAmount(BigInt(own.amount), token.decimals), token.symbol)
}

/** Says what the two choices change. */
function explainMode(): void {
  const leaving = direction() === 'withdraw'
  byId('mode-note').textContent = leaving ? 'Checks if it points to one deposit. Nothing you type is sent' : 'Checks how many wallets you join. Nothing you type is sent'
  byId('paid-field').hidden = !leaving
}

/** When the deposit was made, counted back from the moment the data was read. */
function paidTime(): number | null {
  if (paidSelect.value === 'mine') return mine?.time ?? null
  return paidSelect.value === '' ? null : snapshot.updatedAt - STOPS[Number(paidSelect.value)]! * 3600
}

function listPaidTimes(): void {
  const chosen = paidSelect.value
  const stops = STOP_LABELS.map((label, index) => new Option(`${label} ago`, String(index))).reverse()
  paidSelect.replaceChildren(new Option('Not sure', ''), ...(mine ? [new Option(date(mine.time), 'mine')] : []), ...stops)
  paidSelect.value = chosen
  if (paidSelect.selectedIndex === -1) paidSelect.value = ''
}

function chooseStop(stop: number): void {
  form.querySelector<HTMLInputElement>('input[value="withdraw"]')!.checked = true
  paidSelect.value = String(stop)
  update()
}

function describeSource(): void {
  const contract = element('a', 'forwarder contract')
  contract.href = `https://bscscan.com/address/${ERC20_FORWARDER}#tokentxns`
  contract.rel = 'noreferrer'
  const since = walletFlows[0] ? ` from ${date(walletFlows[0].time)}` : ''
  byId('basis').textContent = `Independent tool. Checks all ${walletFlows.length} public payments${since.replace('from', 'since')}, by amount and by time, then opens AnomaPay.`
  byId('source').replaceChildren(
    `${walletFlows.length} public transfers${since} to block ${blockNumber}, read on ${date(snapshot.updatedAt)}. Verify them on the `,
    contract,
    '.',
  )
}

tokenSelect.replaceChildren(...tokens.map((token) => new Option(token.symbol, token.address)))
function saveState(): void {
  const query = new URLSearchParams({ token: selectedToken().symbol, direction: direction() })
  if (amountInput.value.trim()) query.set('amount', amountInput.value.trim())
  if (paidSelect.value !== '' && paidSelect.value !== 'mine') query.set('paid', paidSelect.value)
  // The fragment never reaches a server, so the typed figure stays in the browser.
  history.replaceState(null, '', `#${query}`)
}

/** A shared link opens on the same check. */
function restoreState(): void {
  const query = new URLSearchParams(location.hash.slice(1))
  const token = tokens.find((candidate) => candidate.symbol === query.get('token'))
  if (token) tokenSelect.value = token.address
  if (query.get('direction') === 'deposit') form.querySelector<HTMLInputElement>('input[value="deposit"]')!.checked = true
  amountInput.value = query.get('amount') ?? ''
  listPaidTimes()
  const paid = query.get('paid')
  if (paid && STOPS[Number(paid)] !== undefined) paidSelect.value = paid
}

function update(): void {
  saveState()
  check()
}

/** Sets the amount from a button elsewhere on the page. */
function pick(value: string, symbol?: string): void {
  const token = tokens.find((candidate) => candidate.symbol === symbol)
  if (token) tokenSelect.value = token.address
  amountInput.value = value
  update()
}

form.addEventListener('submit', (event) => event.preventDefault())
form.addEventListener('input', () => {
  update()
  readOwnDeposit()
})
byId('act').addEventListener('click', copyFigure)
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try]')) {
  button.addEventListener('click', () => pick(button.dataset['try']!, 'USDT'))
}
decorate()
placeIcons()
restoreState()
showBoard(walletFlows, tokens)
check()
describeSource()
startSmoothScroll()
revealSections()
walkLane()
