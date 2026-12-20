import { formatAmount } from '../core/amount.ts'
import { exposedPair } from '../core/crowd.ts'
import type { Flow, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' })

function row(target: HTMLElement, label: string, flow: Flow, token: Token): void {
  target.replaceChildren(
    element('span', label),
    element('strong', `${formatAmount(BigInt(flow.amount), token.decimals)} ${token.symbol}`),
    element('time', when.format(flow.time * 1000), 'muted'),
  )
}

/** A real matching pair from the data, shown without wallet addresses or tx links. */
export function showTrace(flows: readonly Flow[], token: Token | undefined): boolean {
  const pair = token && exposedPair(flows, token.address)
  byId('trace').hidden = !pair
  if (!token || !pair) return false
  row(byId('trace-in'), 'Public: deposited', pair.deposit, token)
  row(byId('trace-out'), 'Public: withdrawn', pair.withdrawal, token)
  byId('trace-note').textContent = 'Only one wallet ever deposited this figure, so a watcher would guess both lines are the same money. It is a guess, not proof.'
  return true
}
