import { formatAmount, parseAmount } from '../core/amount.ts'
import { groupByAmount, splitIntoPopular, type AmountCrowd } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import { plural, snapshot, withSymbol } from './data.ts'
import { byId, copyFrom, element, icon } from './dom.ts'
import { appear } from './transitions.ts'

const slider = byId<HTMLInputElement>('slide')

function piece(group: AmountCrowd, token: Token): HTMLLIElement {
  const item = element('li')
  const crowd = element('span', '', 'w')
  const figure = formatAmount(group.amount, token.decimals)
  crowd.append(...Array.from({ length: group.depositors }, () => icon('umbrella')))
  item.style.setProperty('--g', figure)
  item.append(element('b', figure), crowd, element('span', plural(group.depositors, 'wallet')))
  return item
}

function planLine(label: string, units: bigint, token: Token, className = ''): HTMLLIElement {
  const item = element('li', '', className)
  item.append(element('span', label), element('b', withSymbol(units, token)))
  return item
}

/** Only the lines that were not there before move in, so dragging the slider stays calm. */
function swap(list: HTMLElement, items: HTMLElement[]): void {
  const before = new Set([...list.children].map((item) => item.textContent))
  list.replaceChildren(...items)
  if (before.size > 0) appear(items.filter((item) => !before.has(item.textContent)))
}

export function drawSplit(token: Token, groups: Map<bigint, AmountCrowd>): void {
  const units = parseAmount(Number(slider.value).toFixed(1), token.decimals)!
  const { parts, rest } = splitIntoPopular(groups, units)
  slider.style.setProperty('--p', `${((Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min))) * 100}%`)
  byId('sum').textContent = withSymbol(units, token)

  const pieces = parts.map((group) => piece(group, token))
  const plan = parts.map((group, index) => planLine(index === 0 ? 'First' : 'A few days later', group.amount, token))
  if (rest > 0n) {
    const left = element('li', '', 'rest')
    left.append(element('b', formatAmount(rest, token.decimals)), element('span', 'leave inside'))
    pieces.push(left)
    plan.push(planLine('Keep inside', rest, token, 'keep'))
  }
  swap(byId('parts'), pieces)
  swap(byId('plan'), plan)
  byId('split-note').textContent = parts.length ? 'Based on public data so far. It lowers the odds of a match, it does not guarantee privacy' : `No common ${token.symbol} amount fits in this yet`
}

export function setUpSplit(selected: () => Token): void {
  slider.addEventListener('input', () => drawSplit(selected(), groupByAmount(snapshot.flows, selected().address)))
  const button = byId<HTMLButtonElement>('copy-plan')
  button.addEventListener('click', () => copyFrom(button, [...byId('plan').children].map((line) => [...line.children].map((part) => part.textContent).join(': ')).join('\n')))
}
