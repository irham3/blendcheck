import '@fontsource-variable/big-shoulders/wght.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './style.css'
import snapshotData from '../../data/flows.json'
import tokenData from '../../data/tokens.json'
import { formatAmount, parseAmount } from '../core/amount.ts'
import { ERC20_FORWARDER } from '../core/chain.ts'
import { crowdFor, groupByAmount, levelFor, loneFigures, popularAmounts, splitIntoPopular } from '../core/crowd.ts'
import type { Direction, Flow, Snapshot, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { setUpSplitter, showBoard, showGiveaway } from './extras.ts'
import { placeIcons } from './icons.ts'
import { setUpLineup } from './lineup.ts'
import { enter, revealSections, startSmoothScroll, walkLane } from './motion.ts'
import { setUpPool } from './pool.ts'
import { setUpRequest } from './request.ts'
import { setUpStory } from './story.ts'
import { colourMap, decorate } from './umbrella.ts'
import { verdictFor } from './verdict.ts'

const snapshot = snapshotData as Snapshot
const walletFlows = snapshot.flows.filter((flow) => flow.kind === 'wallet')
const activity = (token: Token): number => walletFlows.filter((flow) => flow.token === token.address).length
const tokens = (tokenData as Token[]).filter((token) => activity(token) > 0).sort((a, b) => activity(b) - activity(a))

const form = byId<HTMLFormElement>('check')
const amountInput = byId<HTMLInputElement>('amount')
const tokenSelect = byId<HTMLSelectElement>('token')
const followFigure = setUpStory()
// Until something is typed, the story follows the real pair shown in the hero.
const EXAMPLE = '0.5'
let requested: { amount: string; symbol: string; wallets: number } | null = null
const refreshLink = setUpRequest(() => requested)
const drawPool = setUpPool(byId<HTMLCanvasElement>('pool'), byId<HTMLButtonElement>('pause'), byId('open'))
const drawSplitter = setUpSplitter()
const drawLineup = setUpLineup((value) => pick(value))

const selectedToken = (): Token => tokens.find((token) => token.address === tokenSelect.value)!
const direction = (): Direction => new FormData(form).get('direction') as Direction

function check(): void {
  const token = selectedToken()
  const units = parseAmount(amountInput.value, token.decimals)
  const invalid = amountInput.value.trim() !== '' && units === null
  byId('amount-error').textContent = invalid ? 'Enter a number above zero, such as 2.5' : ''
  amountInput.setAttribute('aria-invalid', String(invalid))

  const groups = groupByAmount(snapshot.flows, token.address)
  // Most shared first, so the colours match from one section to the next.
  const colours = colourMap([...groups.values()].filter((group) => group.depositors > 0).sort((a, b) => b.depositors - a.depositors).map((group) => group.amount))
  const subject = units ?? parseAmount(EXAMPLE, token.decimals)!
  followFigure({ label: `${formatAmount(subject, token.decimals)} ${token.symbol}`, wallets: crowdFor(groups, subject).depositors })
  const transfers = walletFlows.filter((flow) => flow.token === token.address)
  drawPool(transfers, colours, units)
  explainCheck(token, transfers, units)
  drawLineup({ token, groups, colours, direction: direction(), figure: units })
  drawSplitter(token, groups, colours, units)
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
  if (units === null) {
    const { lone, total } = loneFigures(groups)
    delete verdictCard.dataset['level']
    headline.textContent = total === 0 ? 'No deposits yet' : `${lone} of ${total}`
    detail.textContent = total === 0 ? `Nobody has deposited ${token.symbol} yet.` : `${token.symbol} figures deposited so far came from a single wallet. Type yours.`
    byId('counts').textContent = ''
    splitLink.hidden = true
    return
  }

  const crowd = crowdFor(groups, units)
  const level = levelFor(direction(), crowd.depositors)
  const verdict = verdictFor(direction(), level, crowd.depositors, `${formatAmount(units, token.decimals)} ${token.symbol}`)
  verdictCard.dataset['level'] = level
  headline.textContent = verdict.headline
  detail.textContent = verdict.detail
  byId('counts').textContent = `Public record for this exact figure: ${crowd.deposits} in, ${crowd.withdrawals} out.`
  splitLink.hidden = direction() !== 'withdraw' || crowd.depositors >= 2 || splitIntoPopular(groups, units).parts.length === 0
  enter(verdictCard)
}

/** Says what the two choices change, and which umbrellas the crossing has just picked out. */
function explainCheck(token: Token, transfers: readonly Flow[], units: bigint | null): void {
  byId('mode-note').textContent =
    direction() === 'withdraw'
      ? 'We check whether taking out this figure points back to one deposit.'
      : 'We check how many wallets you would stand among after paying this figure in.'
  const note = byId('spotlit')
  byId('key').hidden = units !== null
  if (units === null) {
    note.textContent = ''
    return
  }
  const count = transfers.filter((flow) => BigInt(flow.amount) === units).length
  const value = `${formatAmount(units, token.decimals)} ${token.symbol}`
  note.textContent =
    count === 0
      ? `No transfer of exactly ${value} yet, so no umbrella is circled`
      : `Circled on the crossing: ${count === 1 ? 'the one transfer' : `the ${count} transfers`} of exactly ${value}, in and out. The rest are faded.`
}

function describeSource(): void {
  const date = (seconds: number): string => new Date(seconds * 1000).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
  const contract = element('a', 'forwarder contract')
  contract.href = `https://bscscan.com/address/${ERC20_FORWARDER}#tokentxns`
  contract.rel = 'noreferrer'
  const since = walletFlows[0] ? ` from ${date(walletFlows[0].time)}` : ''
  byId('source').replaceChildren(
    `${walletFlows.length} public transfers${since} to block ${new Intl.NumberFormat('en-US').format(snapshot.lastBlock)}, read on ${date(snapshot.updatedAt)}. Verify them on the `,
    contract,
    '.',
  )
}

tokenSelect.replaceChildren(...tokens.map((token) => new Option(token.symbol, token.address)))
function saveState(): void {
  const query = new URLSearchParams({ token: selectedToken().symbol, direction: direction() })
  if (amountInput.value.trim()) query.set('amount', amountInput.value.trim())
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
form.addEventListener('input', update)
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
