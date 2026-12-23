import { formatAmount } from '../core/amount.ts'
import { exposedPair, type AmountCrowd } from '../core/crowd.ts'
import type { Direction, Flow, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { land } from './motion.ts'
import { NO_DEPOSIT, umbrella, YOU } from './umbrella.ts'

const MAX_SHOWN = 4

export interface Street {
  flows: readonly Flow[]
  token: Token
  groups: Map<bigint, AmountCrowd>
  colours: Map<bigint, string>
  direction: Direction
  figure: bigint | null
  /** The deposited amount just above the reader's, when nobody deposited theirs exactly. */
  near: AmountCrowd | null
  /** Nobody else has paid in enough since the reader's deposit. */
  soon: boolean
}

/** One side of the street: a row of payments of the same amount, with one tag for all of them. */
function side(id: string, umbrellas: string[], amount: string, who: string): void {
  const row = byId(id)
  row.replaceChildren(
    ...umbrellas.map((colour) => {
      const item = element('li')
      item.append(umbrella(colour))
      return item
    }),
  )
  byId(`${id}-amount`).textContent = amount
  byId(`${id}-who`).textContent = who
}

/** The first screen's scene: who paid this amount in, what is hidden, who takes it out, and what an outsider concludes. */
export function drawStreet({ flows, token, groups, colours, direction, figure, near, soon }: Street): void {
  const note = byId('spotlit')
  const label = (amount: bigint): string => `${formatAmount(amount, token.decimals)} ${token.symbol}`

  if (figure === null) {
    const pair = exposedPair(flows, token.address)
    byId('street').hidden = !pair
    if (!pair) {
      note.textContent = `No ${token.symbol} amount has gone in and come out again yet`
      return
    }
    const amount = BigInt(pair.deposit.amount)
    side('paid-in', [colours.get(amount)!], label(amount), 'one wallet, ever')
    side('taken-out', [colours.get(amount)!], label(amount), 'same person?')
    note.textContent = `Real example: only one wallet ever paid in ${label(amount)}, so an outsider can guess who took it out`
    return
  }

  byId('street').hidden = false
  const source = near ?? groups.get(figure)
  const others = source?.depositors ?? 0
  const colour = colours.get(source?.amount ?? figure) ?? NO_DEPOSIT
  const amount = label(figure)
  const crowd = Array.from({ length: Math.min(others, MAX_SHOWN) }, () => colour)
  const plural = `${others} ${others === 1 ? 'wallet' : 'wallets'}`
  if (direction === 'deposit') {
    side('paid-in', [...crowd, YOU], amount, others === 0 ? 'only you' : `${plural} and you`)
    side('taken-out', [YOU], amount, 'you, later')
    note.textContent = others === 0 ? `Take ${amount} out later and an outsider can tell it is yours` : `Take ${amount} out later and an outsider has to choose between ${others + 1} wallets`
  } else {
    side('paid-in', crowd, others === 0 ? 'Nobody' : label(source?.amount ?? figure), others === 0 ? `paid in ${amount}` : plural)
    side('taken-out', [YOU], amount, 'you')
    note.textContent = soon
      ? 'Nobody else has paid in enough since you did, so an outsider can go by the time'
      : others === 0
        ? 'The amount alone leads an outsider to no one'
        : others === 1
          ? 'An outsider links your withdrawal to that one wallet'
          : `An outsider cannot tell which of the ${others} wallets is you`
  }
  land([...byId('paid-in').children, ...byId('taken-out').children])
}
