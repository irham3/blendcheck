import { gsap } from 'gsap'
import { formatAmount } from '../core/amount.ts'
import { popularAmounts, type AmountCrowd } from '../core/crowd.ts'
import type { Direction, Token } from '../core/types.ts'
import { byId, element } from './dom.ts'
import { NO_DEPOSIT, umbrella, YOU } from './umbrella.ts'

const MAX_SHOWN = 14
const SHUFFLE_SECONDS = 1.6

export interface Lineup {
  token: Token
  groups: Map<bigint, AmountCrowd>
  colours: Map<bigint, string>
  direction: Direction
  figure: bigint | null
}

/**
 * The wallets behind one figure, standing in a line-up. They keep trading places while a watcher's
 * light moves over them: the more of them, the less the light knows.
 */
export function setUpLineup(pick: (value: string) => void): (next: Lineup) => void {
  const stage = byId('stage')
  const crowd = byId('crowd')
  const beam = byId('beam')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let motion: gsap.core.Timeline | null = null
  let visible = false

  const sync = (): void => {
    motion?.paused(!visible || reduced.matches)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    sync()
  }).observe(stage)

  /** Every member keeps its slot in the grid and moves by offset to the next one's slot. */
  function shuffle(members: HTMLElement[]): void {
    motion?.kill()
    motion = null
    if (members.length > 0) gsap.set(members, { clearProps: 'transform' })
    gsap.set(beam, { xPercent: -50, yPercent: -50, x: stage.clientWidth / 2, y: stage.clientHeight / 2 })
    if (reduced.matches || members.length === 0) return
    gsap.from(members, { y: -120, opacity: 0, duration: 0.6, ease: 'back.out(1.6)', stagger: 0.08 })
    const slots = members.map((node) => ({ x: node.offsetLeft, y: node.offsetTop, w: node.offsetWidth, h: node.offsetHeight }))
    motion = gsap.timeline({ repeat: -1, delay: 0.9 })
    const turns = Math.max(members.length, 3)
    for (let turn = 1; turn <= turns; turn += 1) {
      const at = (turn - 1) * SHUFFLE_SECONDS
      members.forEach((node, index) => {
        const slot = slots[(index + turn) % members.length]!
        motion!.to(node, { x: slot.x - slots[index]!.x, y: slot.y - slots[index]!.y, duration: 0.8, ease: 'power2.inOut' }, at)
      })
      const target = slots[(turn * 2) % slots.length]!
      motion.to(beam, { x: crowd.offsetLeft + target.x + target.w / 2, y: crowd.offsetTop + target.y + target.h / 2, duration: 1.1, ease: 'sine.inOut' }, at + 0.35)
    }
    sync()
  }

  function member(colour: string, label: string): HTMLElement {
    const item = element('li')
    const shade = element('span', '', 'shade')
    shade.append(umbrella(colour))
    item.append(shade, element('b', label))
    return item
  }

  function figureButton(group: AmountCrowd, next: Lineup): HTMLLIElement {
    const value = formatAmount(group.amount, next.token.decimals)
    const button = element('button')
    button.type = 'button'
    button.setAttribute('aria-pressed', String(group.amount === next.figure))
    const dots = element('span', '', 'mini')
    dots.setAttribute('aria-hidden', 'true')
    dots.append(...Array.from({ length: Math.min(group.depositors, 6) }, () => umbrella(next.colours.get(group.amount)!)))
    button.append(element('strong', value), dots, element('span', `${group.depositors} ${group.depositors === 1 ? 'wallet' : 'wallets'}`))
    button.addEventListener('click', () => pick(value))
    const item = element('li')
    item.append(button)
    return item
  }

  return (next) => {
    const { token, groups, figure, direction } = next
    const shared = popularAmounts(groups)
    const lone = [...groups.values()].filter((group) => group.depositors === 1)
    byId('shared').replaceChildren(...(shared.length ? shared.map((group) => figureButton(group, next)) : [element('li', `No ${token.symbol} figure has two wallets yet.`)]))
    byId('loners').replaceChildren(...lone.map((group) => figureButton(group, next)))

    // Before anything is typed, the stage shows the most shared figure.
    const subject = figure ?? shared[0]?.amount ?? lone[0]?.amount
    if (subject === undefined) {
      byId('lineup').hidden = true
      return
    }
    byId('lineup').hidden = false
    const wallets = groups.get(subject)?.depositors ?? 0
    const joining = direction === 'deposit' && figure !== null
    const people = wallets + (joining ? 1 : 0)
    const value = `${formatAmount(subject, token.decimals)} ${token.symbol}`
    const colour = next.colours.get(subject) ?? NO_DEPOSIT

    const members = Array.from({ length: Math.min(wallets, MAX_SHOWN) }, () => member(colour, 'wallet'))
    if (joining) members.push(member(YOU, 'you'))
    crowd.replaceChildren(...members)

    const odds = people === 0 ? 'No match' : people === 1 ? 'Found you' : `1 in ${people}`
    byId('odds').textContent = odds
    stage.dataset['state'] = people < 2 ? 'caught' : 'hidden'
    byId('odds-note').textContent =
      people === 0
        ? `No wallet ever deposited ${value}, so there is nobody to stand among.`
        : people === 1
          ? `${joining ? 'Nobody else has' : 'Only one wallet ever'} deposited ${value}. The watcher does not need to guess.`
          : `${joining ? 'With you,' : 'If yours is one of them,'} ${people} wallets share ${value}. That is how many the watcher has to choose from.`
    shuffle(members)
  }
}
