import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-600.css'
import './style.css'
import snapshotData from '../../data/flows.json'
import tokenData from '../../data/tokens.json'
import { formatAmount, parseAmount } from '../core/amount.ts'
import { ERC20_FORWARDER } from '../core/chain.ts'
import { crowdFor, groupByAmount, levelFor, loneFigures, popularAmounts, splitIntoPopular, type AmountCrowd } from '../core/crowd.ts'
import type { Direction, Snapshot, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { enter, gatherDots, revealTrace, startSmoothScroll } from './motion.ts'
import { setUpPool } from './pool.ts'
import { setUpRequest } from './request.ts'
import { setUpStory } from './story.ts'
import { showTrace } from './trace.ts'
import { verdictFor } from './verdict.ts'

const MAX_DOTS = 120
const snapshot = snapshotData as Snapshot
const walletFlows = snapshot.flows.filter((flow) => flow.kind === 'wallet')
const activity = (token: Token): number => walletFlows.filter((flow) => flow.token === token.address).length
const tokens = (tokenData as Token[]).filter((token) => activity(token) > 0).sort((a, b) => activity(b) - activity(a))

const form = byId<HTMLFormElement>('check')
const amountInput = byId<HTMLInputElement>('amount')
const tokenSelect = byId<HTMLSelectElement>('token')
const result = byId('result')
const followFigure = setUpStory()
// Until something is typed, the story follows the real pair shown in the hero.
const EXAMPLE = '0.5'
let shown: { amount: string; symbol: string; wallets: number } | null = null
const refreshLink = setUpRequest(() => shown)
const drawPool = setUpPool(byId<HTMLCanvasElement>('pool'), byId<HTMLButtonElement>('pause'))

const selectedToken = (): Token => tokens.find((token) => token.address === tokenSelect.value)!
const direction = (): Direction => new FormData(form).get('direction') as Direction

function drawDots(wallets: number, label: string): void {
  const field = byId('field')
  const you = element('span', '', 'dot you')
  const others = Array.from({ length: Math.min(wallets, MAX_DOTS) }, () => element('span', '', 'dot'))
  field.replaceChildren(you, ...others)
  field.setAttribute('aria-label', label)
  gatherDots(others)
}

function showSplit(groups: Map<bigint, AmountCrowd>, units: bigint, token: Token): void {
  const note = byId('split')
  const { parts, rest } = splitIntoPopular(groups, units)
  note.hidden = direction() !== 'withdraw' || parts.length === 0 || crowdFor(groups, units).depositors >= 2
  if (note.hidden) return
  const list = parts.map((part) => formatAmount(part.amount, token.decimals)).join(' + ')
  const kept = rest > 0n ? ` and leave ${formatAmount(rest, token.decimals)} shielded` : ''
  note.textContent = `Try ${list} ${token.symbol} instead${kept}. Space the pieces days apart, or they can be added back together.`
}

function check(): void {
  const token = selectedToken()
  const units = parseAmount(amountInput.value, token.decimals)
  const invalid = amountInput.value.trim() !== '' && units === null
  byId('amount-error').textContent = invalid ? 'Enter a number above zero, such as 2.5' : ''
  amountInput.setAttribute('aria-invalid', String(invalid))
  result.hidden = units === null
  const subject = units ?? parseAmount(EXAMPLE, token.decimals)!
  followFigure({
    label: `${formatAmount(subject, token.decimals)} ${token.symbol}`,
    wallets: crowdFor(groupByAmount(snapshot.flows, token.address), subject).depositors,
  })
  drawPool(
    walletFlows.filter((flow) => flow.token === token.address),
    units,
  )
  if (units === null) {
    shown = null
    refreshLink()
    return
  }

  const groups = groupByAmount(snapshot.flows, token.address)
  const crowd = crowdFor(groups, units)
  shown = { amount: formatAmount(units, token.decimals), symbol: token.symbol, wallets: crowd.depositors }
  refreshLink()
  const verdict = verdictFor(direction(), levelFor(direction(), crowd.depositors), crowd.depositors, `${shown.amount} ${token.symbol}`)
  const headline = byId('headline')
  headline.textContent = verdict.headline
  byId('detail').textContent = verdict.detail
  byId('counts').textContent = `Public record for this exact figure: ${crowd.deposits} in, ${crowd.withdrawals} out.`
  drawDots(crowd.depositors, `${verdict.headline}. The orange dot is you.`)
  showSplit(groups, units, token)
  enter(headline)
}

function listShared(): void {
  const token = selectedToken()
  const groups = groupByAmount(snapshot.flows, token.address)
  const { lone, total } = loneFigures(groups)
  byId('lone').textContent =
    total === 0
      ? `Nobody has deposited ${token.symbol} yet.`
      : `${lone} of ${total} ${token.symbol} figures deposited so far came from a single wallet.`
  const items = popularAmounts(groups).slice(0, 8).map((group) => {
    const value = formatAmount(group.amount, token.decimals)
    const button = element('button')
    button.type = 'button'
    button.append(element('strong', `${value} ${token.symbol}`), element('span', `${group.depositors} wallets`, 'muted'))
    button.addEventListener('click', () => {
      amountInput.value = value
      saveState()
      check()
      result.scrollIntoView({ block: 'nearest' })
    })
    const item = element('li')
    item.append(button)
    return item
  })
  byId('shared').replaceChildren(...(items.length ? items : [element('li', `No ${token.symbol} figure has been deposited by two wallets yet.`)]))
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

form.addEventListener('submit', (event) => event.preventDefault())
form.addEventListener('input', () => {
  saveState()
  listShared()
  check()
})
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try]')) {
  button.addEventListener('click', () => {
    const usdt = tokens.find((token) => token.symbol === 'USDT')
    if (usdt) tokenSelect.value = usdt.address
    amountInput.value = button.dataset.try ?? ''
    saveState()
    listShared()
    check()
  })
}
restoreState()
listShared()
check()
describeSource()
startSmoothScroll()
if (showTrace(snapshot.flows, tokens.find((token) => token.symbol === 'USDT'))) revealTrace(byId('trace').querySelector('ol')!)
