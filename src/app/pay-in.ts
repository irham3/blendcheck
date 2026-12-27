import { formatAmount, parseAmount } from '../core/amount.ts'
import { crowdFor, groupByAmount, levelFor, popularAmounts } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import { mainToken, snapshot, tokens, withSymbol } from '../ui/data.ts'
import { build, element, link } from '../ui/dom.ts'
import { verdictFor } from '../ui/verdict.ts'
import { anomaPayLink } from './anomapay.ts'
import { figuresPanel } from './figures.ts'
import { requestPanel } from './request.ts'

/** Choose an amount before paying in. Returns the screen and a way to redraw it when newer payments arrive. */
export function payInScreen(wantedToken: string | null, wantedAmount: string | null): { screen: HTMLElement; update: () => void } {
  let token: Token = tokens.find((candidate) => candidate.symbol === wantedToken?.toUpperCase()) ?? mainToken
  const mostShared = (): string => {
    const best = popularAmounts(groupByAmount(snapshot.flows, token.address))[0]
    return best ? formatAmount(best.amount, token.decimals) : '1'
  }

  const input = element('input')
  input.id = 'pay-amount'
  input.inputMode = 'decimal'
  input.autocomplete = 'off'
  input.value = wantedAmount ?? mostShared()
  input.setAttribute('aria-describedby', 'pay-problem')
  const label = element('label', 'Or type an amount')
  label.htmlFor = 'pay-amount'
  const unit = element('span')
  const problem = element('p', '', 'problem')
  problem.id = 'pay-problem'
  problem.setAttribute('role', 'alert')
  const answer = build('div', 'answer-now')
  answer.setAttribute('aria-live', 'polite')
  const request = requestPanel()
  const figures = figuresPanel(
    (value) => {
      input.value = value
      draw()
    },
    (next) => {
      token = next
      input.value = mostShared()
      draw()
    },
  )

  function draw(): void {
    const groups = groupByAmount(snapshot.flows, token.address)
    const units = parseAmount(input.value, token.decimals)
    unit.textContent = token.symbol
    problem.textContent = units === null ? 'Enter a number above zero, such as 2.5' : ''
    input.setAttribute('aria-invalid', String(units === null))
    figures.draw(token, groups, units)
    request.offer(units === null ? null : { token, amount: formatAmount(units, token.decimals), wallets: crowdFor(groups, units).depositors })
    if (units === null) {
      answer.replaceChildren()
      return
    }
    const wallets = crowdFor(groups, units).depositors
    const verdict = verdictFor('deposit', levelFor('deposit', wallets), wallets, withSymbol(units, token))
    answer.replaceChildren(
      element('h2', verdict.headline),
      element('p', verdict.detail),
      anomaPayLink('deposit', token, formatAmount(units, token.decimals), wallets > 0 ? 'you' : 'ghost'),
      build('p', 'hint', 'After you have paid, ', link('find your payment here', './app'), ' and plan how it comes out'),
    )
  }
  input.addEventListener('input', draw)
  draw()

  const screen = build(
    'div',
    'stack',
    build('div', 'heading', build('h1', '', 'Choose an amount to pay in'), element('p', 'The amount you pay in is public. Pick one that many wallets already used. When it comes out later, it could belong to any of them', 'lead')),
    build('div', 'pay-grid', figures.panel, build('section', 'panel choice', build('div', 'typed', label, build('div', 'field', input, unit), problem), answer)),
    request.panel,
  )
  return { screen, update: draw }
}
