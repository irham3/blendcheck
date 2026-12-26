import { joinedSince, rushedWithdrawals } from '../core/timing.ts'
import type { Flow, Token } from '../core/types.ts'
import { plural, snapshot, walletFlows, withSymbol } from './data.ts'
import { byId, element, icon } from './dom.ts'

/** Hours before the data was read, for each stop of the slider. */
export const STOPS = [336, 168, 72, 24, 6, 1, 1 / 6]
export const STOP_LABELS = ['14 days', '7 days', '3 days', '1 day', '6 hours', '1 hour', '10 min']
const DEFAULT_STOP = 3
const LANES = [4, 72, 38]

const hoursAgo = (time: number): number => (snapshot.updatedAt - time) / 3600
export const stopTime = (stop: number): number => snapshot.updatedAt - STOPS[stop]! * 3600

/** Where a moment sits on the road, 0 to 1, or null when it is older than the first stop. */
function place(hours: number): number | null {
  if (hours > STOPS[0]!) return null
  const next = STOPS.findIndex((stop) => stop <= hours)
  if (next === -1) return 1
  if (next === 0) return 0
  const [before, after] = [STOPS[next - 1]!, STOPS[next]!]
  return (next - 1 + (before - hours) / (before - after)) / (STOPS.length - 1)
}

/** Moves an umbrella that is already on the road, or puts a new one there. */
function umbrellaAt(position: number, top: string, className: string, existing?: HTMLElement): HTMLElement {
  const item = existing ?? element('li')
  if (!existing) item.append(icon('umbrella'))
  item.className = className
  item.style.left = `${position * 100}%`
  item.style.top = top
  return item
}

export function setUpTiming(choose: (stop: number) => void): void {
  const slider = byId<HTMLInputElement>('ago')
  slider.addEventListener('input', () => choose(Number(slider.value)))
  byId('ticks').replaceChildren(...STOP_LABELS.map((label) => element('li', label)))
  const { rushed, single } = rushedWithdrawals(snapshot.flows)
  byId('rushed').textContent = `${single} of ${rushed}`
}

export function drawTiming(token: Token, subject: bigint, paidAt: number | null, mine: Flow | null): void {
  const since = paidAt ?? stopTime(DEFAULT_STOP)
  const position = place(hoursAgo(since)) ?? 0
  const stop = Math.round(position * (STOPS.length - 1))
  const slider = byId<HTMLInputElement>('ago')
  slider.value = String(stop)
  slider.style.setProperty('--p', `${(stop / (STOPS.length - 1)) * 100}%`)
  slider.setAttribute('aria-valuetext', `${STOP_LABELS[stop]} ago`)

  const road = byId('road')
  const standing = [...road.querySelectorAll<HTMLElement>('li:not(.you)')]
  const marker = road.querySelector<HTMLElement>('.you')
  const you = umbrellaAt(position, '58px', 'you', marker ?? undefined)
  if (!marker) you.append(element('br'), element('b', 'you'))
  const others = walletFlows
    .filter((flow) => flow.direction === 'deposit' && flow.token === token.address && BigInt(flow.amount) >= subject && flow !== mine)
    .flatMap((flow) => {
      const at = place(hoursAgo(flow.time))
      return at === null ? [] : [{ at, after: flow.time > since }]
    })
    .map(({ at, after }, index) => umbrellaAt(at, `${LANES[index % LANES.length]}%`, after ? 'after' : 'before', standing[index]))
  for (const gone of standing.slice(others.length)) gone.remove()
  for (const item of [...others, you]) if (!item.isConnected) road.append(item)

  const company = joinedSince(snapshot.flows, token.address, subject, since, mine?.wallet)
  const label = withSymbol(subject, token)
  byId('odds').textContent = company ? `1 in ${company + 1}` : 'Only you'
  byId('odds-note').textContent = company
    ? `${plural(company, 'other wallet')} paid in ${label} or more after you, shown in white. Someone going by time has to choose between you`
    : `Nobody else paid in ${label} or more after you. Take it out now and the time points to you`
}
