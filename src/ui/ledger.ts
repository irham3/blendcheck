import { formatAmount } from '../core/amount.ts'
import { exposedPair } from '../core/crowd.ts'
import type { Flow } from '../core/types.ts'
import { brief, mainToken, moment, tokenOf, walletFlows, withSymbol } from './data.ts'
import { byId, element, icon } from './dom.ts'
import { appear, resize, slideThumb } from './transitions.ts'

const PAGE = 6
const newestFirst = (): Flow[] => walletFlows.filter((flow) => tokenOf(flow)).reverse()
/** The row the page opens on: a real withdrawal that only one deposit fits. */
let chosen: Flow
let listed: Flow[]
let page = 0
let shown = ''

const rows = byId('rows')
const reading = byId('reading')
const newer = byId<HTMLButtonElement>('newer')
const older = byId<HTMLButtonElement>('older')
const movement = (flow: Flow): string => (flow.direction === 'deposit' ? 'Paid in' : 'Taken out')
const arrow = (flow: Flow): SVGSVGElement => icon(flow.direction === 'deposit' ? 'in' : 'out')
const sameFigure = (flow: Flow): boolean => flow.token === chosen.token && flow.amount === chosen.amount

function row(flow: Flow): HTMLTableRowElement {
  const token = tokenOf(flow)!
  const units = BigInt(flow.amount)
  const line = element('tr')
  const move = element('span', '', 'mv')
  move.append(arrow(flow), movement(flow))
  const button = element('button', `${brief(units, token, 6)} ${token.symbol}`)
  button.type = 'button'
  button.title = withSymbol(units, token)
  const [moveCell, amountCell] = [element('td'), element('td', '', 'm')]
  moveCell.append(move)
  amountCell.append(button)
  line.append(element('td', moment(flow.time)), moveCell, amountCell, element('td', `${flow.wallet.slice(0, 6)}…${flow.wallet.slice(-4)}`, 'w'))
  line.addEventListener('click', () => {
    chosen = flow
    markRows()
    resize(reading, drawReading)
    appear([...reading.children].slice(1, -1), 30)
  })
  return line
}

/** The rows stay in place when another one is chosen, so their colour can change smoothly. */
function markRows(): void {
  for (const [index, line] of [...rows.children].entries()) {
    const flow = listed[page * PAGE + index]!
    line.className = flow === chosen ? 'on' : sameFigure(flow) ? 'same' : ''
    line.querySelector('button')!.setAttribute('aria-pressed', String(flow === chosen))
  }
}

function draw(): void {
  const start = page * PAGE
  rows.replaceChildren(...listed.slice(start, start + PAGE).map(row))
  markRows()
  byId('page').textContent = `${start + 1} to ${Math.min(start + PAGE, listed.length)} of ${listed.length}`
  newer.disabled = page === 0
  older.disabled = start + PAGE >= listed.length
}

function drawReading(): void {
  const token = tokenOf(chosen)!
  const same = walletFlows.filter(sameFigure)
  byId('reading-figure').replaceChildren(`${formatAmount(BigInt(chosen.amount), token.decimals)} `, element('small', token.symbol))
  const lines = same.slice(0, 3).map((flow) => {
    const line = element('p')
    line.append(arrow(flow), element('span', movement(flow)), element('time', moment(flow.time)))
    return line
  })
  if (same.length > 3) lines.push(element('p', `and ${same.length - 3} more of the same amount`, 'more'))
  byId('reading-pair').replaceChildren(...lines)
  byId('reading-text').textContent = conclusion(same)
}

/** A withdrawal can only be paired with deposits made before it. */
function conclusion(same: Flow[]): string {
  const leaving = chosen.direction === 'withdraw'
  const wallets = new Set(same.filter((flow) => flow.direction === 'deposit' && (!leaving || flow.time < chosen.time)).map((flow) => flow.wallet)).size
  if (!leaving) {
    return wallets === 1 ? 'Only one wallet has paid this in. Taking out the same amount points straight back to it' : `${wallets} wallets have paid this in, so the amount alone does not single one out`
  }
  if (wallets === 0) return 'Nobody had paid in exactly this amount before, so the amount alone points to no wallet'
  return wallets === 1 ? 'Only one wallet had paid this in before. Whoever took it out is probably the same person' : `${wallets} wallets had paid this in before, so the amount alone does not say which one took it out`
}

const matchingRows = (direction: string): Flow[] => newestFirst().filter((flow) => !direction || flow.direction === direction)

function filter(direction: string): void {
  const matching = matchingRows(direction)
  const first = matching[0]
  if (!first) return
  shown = direction
  listed = matching
  chosen = first
  page = 0
  draw()
  appear(rows.children, 25)
  resize(reading, drawReading)
}

function turnPage(step: number): void {
  page += step
  draw()
  appear(rows.children, 25)
}

function openOnExample(): void {
  listed = newestFirst()
  chosen = exposedPair(walletFlows, mainToken.address)?.withdrawal ?? listed[0]!
  page = Math.max(Math.floor(listed.indexOf(chosen) / PAGE), 0)
}

/** Newer payments join the top of the list. The chosen row stays chosen and in view. */
export function updateLedger(): void {
  const before = listed.length
  listed = matchingRows(shown)
  if (listed.length === before) return
  chosen = listed.find((flow) => flow.tx === chosen.tx && flow.token === chosen.token) ?? listed[0]!
  page = Math.max(Math.floor(listed.indexOf(chosen) / PAGE), 0)
  draw()
  drawReading()
}

export function setUpLedger(): void {
  for (const input of document.querySelectorAll<HTMLInputElement>('input[name=show]')) input.addEventListener('change', () => filter(input.value))
  newer.addEventListener('click', () => turnPage(-1))
  older.addEventListener('click', () => turnPage(1))
  slideThumb(byId('filter'))
  openOnExample()
  draw()
  drawReading()
}

/** The strip under the hero: the latest transfers, twice over so it can loop. */
export function fillTape(): void {
  const strip = (): HTMLElement => {
    const group = element('div')
    for (const flow of newestFirst().slice(0, 18)) {
      const token = tokenOf(flow)!
      const item = element('span')
      item.append(arrow(flow), element('b', `${brief(BigInt(flow.amount), token, 4)} ${token.symbol}`), moment(flow.time))
      group.append(item)
    }
    return group
  }
  byId('tape').replaceChildren(strip(), strip())
}
