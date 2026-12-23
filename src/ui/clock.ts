import { formatAmount } from '../core/amount.ts'
import { joinedSince, rushedWithdrawals } from '../core/timing.ts'
import type { Flow, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { umbrella, YOU } from './umbrella.ts'

/** Hours before the data was read, oldest first: the stops on the road and in the "Paid in" list. */
export const STOPS = [336, 168, 72, 24, 6, 1, 1 / 6] as const
export const STOP_LABELS = ['14 days', '7 days', '3 days', '1 day', '6 hours', '1 hour', '10 min'] as const
const ROWS = 3

/** Share of the road, 0 at the oldest stop and 1 at the newest. */
function place(hours: number): number | null {
  if (hours > STOPS[0]) return null
  const next = STOPS.findIndex((stop) => stop <= hours)
  if (next === -1) return 1
  if (next === 0) return 0
  const [older, newer] = [STOPS[next - 1]!, STOPS[next]!]
  return (next - 1 + (older - hours) / (older - newer)) / (STOPS.length - 1)
}

export interface Clock {
  flows: readonly Flow[]
  token: Token
  colours: Map<bigint, string>
  /** The amount being taken out. */
  subject: bigint
  end: number
  /** When the deposit was made, in unix seconds. Null until chosen. */
  paidAt: number | null
  own: string | undefined
}

/** Real deposits on a road that runs from two weeks ago to now. Those after yours are your company. */
export function setUpClock(flows: readonly Flow[], choose: (stop: number) => void): (next: Clock) => void {
  const slider = byId<HTMLInputElement>('ago')
  slider.max = String(STOPS.length - 1)
  slider.addEventListener('input', () => choose(Number(slider.value)))
  byId('ticks').replaceChildren(...STOP_LABELS.map((label) => element('li', label)))
  const { rushed, single } = rushedWithdrawals(flows)
  byId('rushed').textContent = `${single} of ${rushed}`

  return ({ flows, token, colours, subject, end, paidAt, own }) => {
    const deposits = flows.filter((flow) => flow.kind === 'wallet' && flow.direction === 'deposit' && flow.token === token.address && BigInt(flow.amount) >= subject)
    const since = paidAt ?? end - 24 * 3600
    const hours = (end - since) / 3600
    const at = place(hours) ?? 0
    slider.value = String(Math.round(at * (STOPS.length - 1)))
    const nearest = STOP_LABELS[Number(slider.value)]!
    slider.setAttribute('aria-valuetext', `${nearest} ago`)

    const you = element('li', '', 'mine')
    you.append(umbrella(YOU), element('b', 'you'))
    you.style.setProperty('left', `${at * 100}%`)
    byId('road').replaceChildren(
      ...deposits.flatMap((flow, index) => {
        const spot = place((end - flow.time) / 3600)
        if (spot === null || flow.wallet === own) return []
        const item = element('li', '', flow.time > since ? 'after' : 'before')
        item.append(umbrella(colours.get(BigInt(flow.amount))!))
        item.style.setProperty('left', `${spot * 100}%`)
        item.style.setProperty('top', `${8 + (index % ROWS) * 26}%`)
        return [item]
      }),
      you,
    )
    const others = joinedSince(flows, token.address, subject, since, own)
    const value = `${formatAmount(subject, token.decimals)} ${token.symbol}`
    byId('clock').dataset['state'] = others === 0 ? 'caught' : 'hidden'
    byId('clock-odds').textContent = others === 0 ? 'Only you' : `1 in ${others + 1}`
    byId('clock-note').textContent =
      others === 0
        ? `Nobody else paid in ${value} or more after you. Take it out now and the time gives you away.`
        : `${others} other ${others === 1 ? 'wallet' : 'wallets'} paid in ${value} or more after you. An outsider going by time has to choose.`
  }
}
