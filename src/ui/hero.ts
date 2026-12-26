import { animate } from 'motion'
import { groupByAmount } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import type { CrowdItem, CrowdScene } from './crowd-scene.ts'
import { plural, walletFlows, withSymbol } from './data.ts'
import { byId, element, reducedMotion } from './dom.ts'

const canvas = byId<HTMLCanvasElement>('crowd')
const flag = byId('flag')
let scene: CrowdScene | null = null
let running = false

/** Every wallet that paid in this token, with the ones that share the figure lit. */
export function drawHero(token: Token, figure: bigint | null): void {
  const people = new Map<string, CrowdItem>()
  for (const flow of walletFlows) {
    if (flow.token !== token.address || flow.direction !== 'deposit') continue
    const key = `${flow.wallet}${flow.amount}`
    people.set(key, { key, lit: figure !== null && BigInt(flow.amount) === figure })
  }
  const wallets = figure === null ? 0 : (groupByAmount(walletFlows, token.address).get(figure)?.depositors ?? 0)
  flag.hidden = !scene || wallets === 0
  if (figure !== null) flag.replaceChildren(element('b', withSymbol(figure, token)), element('span', `used by ${plural(wallets, 'wallet')}`))
  scene?.show([...people.values()])
}

/** The picture loads after the check, which works without it. */
export async function startHero(redraw: () => void): Promise<void> {
  try {
    const { createCrowdScene } = await import('./crowd-scene.ts')
    scene = createCrowdScene(canvas, {
      still: reducedMotion,
      onFocus: (x, y) => {
        flag.style.left = `${x}px`
        flag.style.top = `${y + canvas.offsetTop}px`
      },
    })
  } catch {
    canvas.remove()
    return
  }
  const { open, resize, run } = scene
  redraw()
  run(running)
  new ResizeObserver(resize).observe(canvas)
  if (!reducedMotion) {
    animate(0, 1, { duration: 1.5, ease: 'easeOut', onUpdate: (value) => (open.value = value) })
    animate(flag, { opacity: [0, 1] }, { duration: 0.4, delay: 0.7 })
  }
}

/** Remembered, because the page may ask before the picture has loaded. */
export function runHero(on: boolean): void {
  running = on
  scene?.run(on)
}
