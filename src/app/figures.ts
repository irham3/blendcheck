import { formatAmount } from '../core/amount.ts'
import { CROWD_MIN, type AmountCrowd } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import { brief, plural, tokens, withSymbol } from '../ui/data.ts'
import { build, element, icon } from '../ui/dom.ts'

const COLUMNS = 12
const TALLEST = 5

type Draw = (token: Token, groups: Map<bigint, AmountCrowd>, figure: bigint | null) => void

/** Stacks of umbrellas, one per wallet that paid in the same figure. */
export function figuresPanel(pick: (value: string) => void, chooseToken: (token: Token) => void): { panel: HTMLElement; draw: Draw } {
  const switcher = element('fieldset', '', 'seg pale')
  switcher.append(element('legend', 'Token', 'sr'))
  const inputs = tokens.slice(0, 2).map((token) => {
    const input = element('input')
    input.type = 'radio'
    input.name = 'figure-token'
    input.value = token.address
    input.addEventListener('change', () => chooseToken(token))
    switcher.append(build('label', '', input, element('span', token.symbol)))
    return input
  })
  const count = element('span')
  const bars = element('ul')
  bars.id = 'bars'
  const more = element('p', '', 'caption')
  const panel = build(
    'section',
    'panel pale-panel',
    build('div', 'bar', switcher, count),
    build('div', 'plot', build('p', 'cover', element('span', `${CROWD_MIN} wallets, harder to trace`)), bars),
    more,
  )

  function column(group: AmountCrowd, token: Token): HTMLLIElement {
    const figure = formatAmount(group.amount, token.decimals)
    const press = element('button')
    press.type = 'button'
    press.setAttribute('aria-label', `${withSymbol(group.amount, token)}, ${plural(group.depositors, 'wallet')}`)
    press.append(build('span', 'st', ...Array.from({ length: Math.min(group.depositors, TALLEST) }, () => icon('umbrella')), group.depositors > TALLEST && element('small', `+${group.depositors - TALLEST}`)), element('span', brief(group.amount, token, 3), 'lb'))
    press.addEventListener('click', () => pick(figure))
    return build('li', '', press)
  }

  let drawn = ''
  const draw: Draw = (token, groups, figure) => {
    for (const input of inputs) input.checked = input.value === token.address
    const paidIn = [...groups.values()].filter((group) => group.depositors > 0).sort((a, b) => b.depositors - a.depositors || (a.amount < b.amount ? -1 : 1))
    const shown = paidIn.slice(0, COLUMNS)
    // The columns stay while they show the same thing, so the highlight can fade from one to the next.
    const contents = `${token.address} ${shown.map((group) => `${group.amount}:${group.depositors}`).join()}`
    if (contents !== drawn) bars.replaceChildren(...shown.map((group) => column(group, token)))
    drawn = contents
    for (const [index, group] of shown.entries()) bars.children[index]!.querySelector('button')!.setAttribute('aria-pressed', String(group.amount === figure))
    count.textContent = `${plural(paidIn.reduce((sum, group) => sum + group.deposits, 0), 'payment')} in so far`
    const hidden = paidIn.length - shown.length
    more.textContent = `Each umbrella is a wallet that paid in exactly that amount. Pick a tall stack${hidden > 0 ? `. ${plural(hidden, 'more amount')}, used by one wallet each, ${hidden === 1 ? 'is' : 'are'} not drawn` : ''}`
  }
  return { panel, draw }
}
