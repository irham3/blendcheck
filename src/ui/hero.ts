import { animate } from 'motion'
import { groupByAmount } from '../core/crowd.ts'
import type { Token } from '../core/types.ts'
import type { CrowdItem, CrowdScene, TagSpot } from './crowd-scene.ts'
import { brief, plural, walletFlows, withSymbol } from './data.ts'
import { byId, element, reducedMotion } from './dom.ts'

const canvas = byId<HTMLCanvasElement>('crowd')
const flag = byId('flag')
const tagLayer = byId('tags')
const panel = document.querySelector<HTMLElement>('.console')!
const tags = new Map<string, HTMLElement>()
const tagText = new Map<string, string>()
let scene: CrowdScene | null = null
let running = false

/** Amount labels ride along with the grey umbrellas, wherever nothing else needs the space. */
function placeTags(spots: TagSpot[], width: number): void {
  const wide = width > 700
  const top = canvas.offsetTop
  const box = canvas.getBoundingClientRect()
  const taken = flag.hidden ? null : flag.getBoundingClientRect()
  const area = { left: wide ? width * 0.6 : 40, right: width - 46, top: wide ? 20 : 210, bottom: panel.offsetTop - 34 - (wide ? 0 : top) }
  const live = new Set<string>()
  for (const { key, x, y } of spots) {
    const underFlag = taken && Math.abs(x + box.left - (taken.left + taken.width / 2)) < taken.width / 2 + 50 && Math.abs(y + box.top - taken.top) < 34
    if (underFlag || x < area.left || x > area.right || y < area.top || y > area.bottom) continue
    live.add(key)
    let tag = tags.get(key)
    if (!tag) {
      tag = element('span', tagText.get(key))
      tagLayer.append(tag)
      tags.set(key, tag)
    }
    tag.style.transform = `translate(${x}px, ${y + top}px) translate(-50%, 0)`
  }
  for (const [key, tag] of tags) {
    if (live.has(key)) continue
    tag.remove()
    tags.delete(key)
  }
}

/** Every wallet that paid in this token, with the ones that share the figure lit. */
export function drawHero(token: Token, figure: bigint | null): void {
  const people = new Map<string, CrowdItem>()
  for (const flow of walletFlows) {
    if (flow.token !== token.address || flow.direction !== 'deposit') continue
    const key = `${flow.wallet}${flow.amount}`
    people.set(key, { key, lit: figure !== null && BigInt(flow.amount) === figure })
    tagText.set(key, brief(BigInt(flow.amount), token, 4))
  }
  const wallets = figure === null ? 0 : (groupByAmount(walletFlows, token.address).get(figure)?.depositors ?? 0)
  flag.hidden = !scene || wallets === 0
  if (figure !== null) flag.replaceChildren(element('b', withSymbol(figure, token)), element('span', wallets === 1 ? 'one wallet, on its own' : `${plural(wallets, 'wallet')}, same amount`))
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
      onTags: placeTags,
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
