import { crowdFor, exposedPair, groupByAmount, popularAmounts } from '../core/crowd.ts'
import { formatAmount } from '../core/amount.ts'
import { mainToken, plural, snapshot, withSymbol } from './data.ts'
import { byId, element, icon } from './dom.ts'

/** Two real amounts next to each other: one that a single wallet used and the one most wallets share. */
export function showComparison(check: (amount: string) => void): void {
  const groups = groupByAmount(snapshot.flows, mainToken.address)
  const exposed = exposedPair(snapshot.flows, mainToken.address)
  const examples = [exposed && crowdFor(groups, BigInt(exposed.deposit.amount)), popularAmounts(groups)[0]].filter((group) => !!group)
  const rows = examples.map(({ amount, depositors }) => {
    const item = element('li')
    const button = element('button', '', depositors === 1 ? 'alone' : '')
    const wallets = element('span', '', 'w')
    button.type = 'button'
    wallets.append(...Array.from({ length: Math.min(depositors, 7) }, () => icon('umbrella')))
    button.append(element('b', withSymbol(amount, mainToken)), wallets, element('span', `${plural(depositors, 'wallet')}, ${depositors === 1 ? 'easy to trace' : 'harder to trace'}`))
    button.addEventListener('click', () => check(formatAmount(amount, mainToken.decimals)))
    item.append(button)
    return item
  })
  byId('compare').replaceChildren(...rows)
}
