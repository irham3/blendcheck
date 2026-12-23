import { formatAmount, parseAmount } from '../core/amount.ts'
import { exposedPair, loneFigures, splitIntoPopular, type AmountCrowd } from '../core/crowd.ts'
import type { Flow, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { land } from './motion.ts'
import { NO_DEPOSIT, umbrella } from './umbrella.ts'

const BOARD_ROWS = 6
const BOARD_CHARS = 9

const when = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/** The newest public transfers, drawn as a departures board. */
export function showBoard(flows: readonly Flow[], tokens: readonly Token[]): void {
  const rows = [...flows]
    .sort((a, b) => b.time - a.time)
    .flatMap((flow) => {
      const token = tokens.find((candidate) => candidate.address === flow.token)
      return token ? [{ flow, token }] : []
    })
    .slice(0, BOARD_ROWS)
  byId('flaps').replaceChildren(
    ...rows.map(({ flow, token }) => {
      const full = formatAmount(BigInt(flow.amount), token.decimals)
      const short = full.length > BOARD_CHARS ? `${full.slice(0, BOARD_CHARS - 1)}…` : full
      const figure = element('strong')
      figure.setAttribute('role', 'img')
      figure.setAttribute('aria-label', `${full} ${token.symbol}`)
      figure.append(...[...short.padEnd(BOARD_CHARS)].map((character) => element('span', character)), element('small', token.symbol))
      const row = element('li', '', flow.direction)
      row.append(element('time', `${when.format(flow.time * 1000)} UTC`), figure, element('em', flow.direction === 'deposit' ? 'Way in' : 'Way out'))
      return row
    }),
  )
}

/** A real matching pair from the data, shown without wallet addresses or transaction links. */
export function showGiveaway(flows: readonly Flow[], token: Token, groups: Map<bigint, AmountCrowd>): void {
  const { lone, total } = loneFigures(groups)
  byId('stat').textContent = `${lone} of ${total}`
  byId('stat-note').textContent = `${token.symbol} figures were deposited by a single wallet`
  const pair = exposedPair(flows, token.address)
  byId('slips').hidden = !pair
  if (!pair) return
  for (const [id, flow] of [['slip-in', pair.deposit], ['slip-out', pair.withdrawal]] as const) {
    const slip = byId(id)
    slip.querySelector('strong')!.textContent = `${formatAmount(BigInt(flow.amount), token.decimals)} ${token.symbol}`
    slip.querySelector('time')!.textContent = day.format(flow.time * 1000)
  }
}

/** A slider that breaks an amount into figures several wallets already use. */
export function setUpSplitter(): (token: Token, groups: Map<bigint, AmountCrowd>, colours: Map<bigint, string>, figure: bigint | null) => void {
  const section = byId('split')
  const slider = byId<HTMLInputElement>('slide')
  let draw = (): void => {}
  let standing = ''
  slider.addEventListener('input', () => draw())

  return (token, groups, colours, figure) => {
    const shared = [...groups.values()].filter((group) => group.depositors > 1).map((group) => Number(formatAmount(group.amount, token.decimals)))
    section.hidden = shared.length === 0
    if (section.hidden) return
    const top = shared.sort((a, b) => b - a).slice(0, 3).reduce((sum, value) => sum + value, 0) * 1.5
    const typed = figure === null ? null : Number(formatAmount(figure, token.decimals))
    const max = Number(Math.max(top, (typed ?? 0) * 1.25).toPrecision(2))
    slider.max = String(max)
    slider.min = String(max / 1000)
    const decimals = Math.max(0, 2 - Math.floor(Math.log10(max)))
    slider.value = String(typed ?? max * 0.62)

    draw = () => {
      const exact = figure !== null && typed === Number(slider.value) ? figure : null
      const total = exact ?? parseAmount(Number(slider.value).toFixed(decimals), token.decimals)
      if (total === null) return
      const { parts, rest } = splitIntoPopular(groups, total)
      const piece = (colour: string, amount: bigint, note: string): HTMLLIElement => {
        const item = element('li')
        item.append(umbrella(colour), element('strong', formatAmount(amount, token.decimals)), element('span', note))
        return item
      }
      const label = `${formatAmount(total, token.decimals)} ${token.symbol}`
      slider.setAttribute('aria-valuetext', label)
      byId('sum').textContent = label
      byId('parts').replaceChildren(
        ...parts.map((part) => piece(colours.get(part.amount)!, part.amount, `${part.depositors} wallets`)),
        ...(rest > 0n ? [piece(NO_DEPOSIT, rest, 'leave it inside')] : []),
      )
      byId('split-note').textContent = parts.length === 0 ? 'Smaller than every shared figure, so there is nothing to blend with yet' : 'A suggestion from public data, not a privacy guarantee'
      // Pieces only step onto the crossing when the set changes, not on every pixel of the drag.
      const set = parts.map((part) => part.amount).join()
      if (set !== standing) land([...byId('parts').children])
      standing = set
    }
    draw()
  }
}
