import { animate, stagger } from 'motion'
import { formatAmount } from '../core/amount.ts'
import { crowdFor, loneFigures, type AmountCrowd } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import { plural, tokens, withSymbol } from './data.ts'
import { byId, element, icon, reducedMotion } from './dom.ts'

const COLUMNS = 12
const TALLEST = 5
const bars = byId('bars')

type Draw = (token: Token, groups: Map<bigint, AmountCrowd>, figure: bigint | null) => void

/** Stacks of umbrellas, one per wallet that paid in the same figure. */
export function setUpFigures(pick: (value: string) => void, chooseToken: (token: Token) => void): Draw {
  const inputs = tokens.slice(0, 2).map((token) => {
    const label = element('label')
    const input = element('input')
    input.type = 'radio'
    input.name = 'figure-token'
    input.value = token.address
    input.addEventListener('change', () => {
      chooseToken(token)
      if (!reducedMotion) animate('#bars svg', { y: [-24, 0], opacity: [0, 1] }, { delay: stagger(0.012), type: 'spring', bounce: 0.15, duration: 0.45 })
    })
    label.append(input, element('span', token.symbol))
    byId('figure-tokens').append(label)
    return input
  })

  function column(group: AmountCrowd, token: Token): HTMLLIElement {
    const item = element('li')
    const button = element('button')
    const stack = element('span', '', 'st')
    button.type = 'button'
    button.setAttribute('aria-label', `${withSymbol(group.amount, token)}, ${plural(group.depositors, 'wallet')}`)
    stack.append(...Array.from({ length: Math.min(group.depositors, TALLEST) }, () => icon('umbrella')))
    button.append(stack, element('span', formatAmount(group.amount, token.decimals), 'lb'))
    button.addEventListener('click', () => pick(formatAmount(group.amount, token.decimals)))
    item.append(button)
    return item
  }

  let drawn: Token | null = null

  return (token, groups, figure) => {
    for (const input of inputs) input.checked = input.value === token.address
    const paidIn = [...groups.values()].filter((group) => group.depositors > 0).sort((a, b) => b.depositors - a.depositors || (a.amount < b.amount ? -1 : 1))
    const { lone, total } = loneFigures(groups)
    byId('figure-count').textContent = `${plural(paidIn.reduce((sum, group) => sum + group.deposits, 0), 'payment')} in so far`
    byId('figures-title').textContent = `${lone} of ${total} ${token.symbol} amounts came from a single wallet`
    const shown = paidIn.slice(0, COLUMNS)
    // The columns are kept while the token is the same, so the highlight can fade from one to the next.
    if (drawn !== token) bars.replaceChildren(...shown.map((group) => column(group, token)))
    drawn = token
    for (const [index, group] of shown.entries()) bars.children[index]!.querySelector('button')!.setAttribute('aria-pressed', String(group.amount === figure))
    describe(token, figure, figure === null ? 0 : crowdFor(groups, figure).depositors, paidIn.length - COLUMNS)
  }
}

function describe(token: Token, figure: bigint | null, wallets: number, hidden: number): void {
  const caption = byId('figure-summary')
  if (figure !== null && wallets > 0) {
    caption.replaceChildren(element('b', `${withSymbol(figure, token)}, ${plural(wallets, 'wallet')}`), wallets === 1 ? '. A watcher needs no guess' : `. If you are one of them, a watcher has a 1 in ${wallets} guess`)
  } else {
    caption.textContent = 'Pick an amount to see how many wallets share it'
  }
  if (hidden > 0) caption.append(`. ${plural(hidden, 'more amount')} ${hidden === 1 ? 'is' : 'are'} not drawn`)
}
