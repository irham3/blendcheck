import { parseAmount } from '../core/amount.ts'
import type { Flow } from '../core/types.ts'
import { mainToken, moment, walletFlows } from './data.ts'
import { byId, svg } from './dom.ts'

interface Point {
  x: number
  y: number
}
interface Trace {
  path: SVGPathElement
  length: number
}
interface Drawing {
  entries: Trace[]
  exit: Trace
  arcs: Trace[]
  entering: SVGGElement[]
  leaving: SVGGElement
  plates: SVGGElement[]
  inside: SVGGElement
  receipt: SVGGElement
  finding: SVGGElement | null
}

const YELLOW = '#ffc62b'
const WIDE = 640
const MIDDLE = 0.52
const PLATES = 4
const RECEIPT = { x: -92, y: -42, width: 184, height: 84, rx: 8 }
const VAULT_ZONE = { left: 0.335, width: 0.33 }

const board = byId<HTMLElement>('route') as unknown as SVGSVGElement
const steps = [...byId('steps').children]

/** The drawing is a pure function of this, so it can be scrubbed, switched and resized at any point. */
let progress = 0
let drawing: Drawing | null = null

const share = (value: number, from: number, to: number): number => Math.min(Math.max((value - from) / (to - from), 0), 1)
const ease = (x: number): number => x * x * (3 - 2 * x)

function label(x: number, y: number, text: string, className: string, anchor = 'middle'): SVGTextElement {
  const node = svg('text', { x, y, class: className, 'text-anchor': anchor })
  node.textContent = text
  return node
}

function umbrella({ x, y }: Point, size: number): SVGGElement {
  const group = svg('g', { transform: `translate(${x} ${y})` }, svg('use', { href: '#umbrella', x: -size / 2, y: -size / 2, width: size, height: size }))
  group.style.color = YELLOW
  return group
}

function curve(from: Point, to: Point, wide: boolean): string {
  const middle = wide ? (from.x + to.x) / 2 : (from.y + to.y) / 2
  const [first, second] = wide ? [`${middle} ${from.y}`, `${middle} ${to.y}`] : [`${from.x} ${middle}`, `${to.x} ${middle}`]
  return `M${from.x} ${from.y}C${first} ${second} ${to.x} ${to.y}`
}

/** One slab of the vault. The top one carries the stripes of the crossing. */
function plate(size: number, isLid: boolean): SVGGElement {
  const half = size / 2
  const thick = 12
  const group = svg(
    'g',
    {},
    svg('path', { d: `M${-size} 0L0 ${half}L${size} 0V${thick}L0 ${half + thick}L${-size} ${thick}Z`, class: 'side' }),
    svg('path', { d: `M0 ${-half}L${size} 0L0 ${half}L${-size} 0Z`, class: isLid ? 'lid' : 'top' }),
  )
  if (!isLid) return group
  const corner = (u: number, v: number): string => `${size * (u + v - 1)} ${half * (v - u)}`
  for (let stripe = 0; stripe < 5; stripe++) {
    const u = 0.08 + stripe * 0.18
    group.append(svg('path', { d: `M${corner(u, 0.12)}L${corner(u + 0.1, 0.12)}L${corner(u + 0.1, 0.88)}L${corner(u, 0.88)}Z`, class: 'stripe' }))
  }
  return group
}

/** The part of the board nobody outside can see into. */
function zones(width: number, height: number): SVGElement[] {
  const area = { x: width * VAULT_ZONE.left, y: -1, width: width * VAULT_ZONE.width, height: height + 2 }
  const hatch = svg('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, svg('path', { d: 'M.5 0V7', stroke: '#fff', 'stroke-opacity': 0.075 }))
  const shapes: SVGElement[] = [hatch, svg('rect', { ...area, class: 'zone' }), svg('rect', { ...area, fill: 'url(#hatch)' })]
  if (height <= 300) return shapes
  for (const x of [width * 0.17, width * 0.83]) {
    shapes.push(svg('image', { href: './brand/partners/bnb-chain-symbol.svg', x: x - 70, y: height - 41, width: 20, height: 20 }), label(x - 42, height - 26, 'Public on BNB Chain', 'zt', 'start'))
  }
  shapes.push(label(width / 2, height - 26, 'Private, nothing is shown', 'zt'))
  return shapes
}

function vaultSign(x: number, y: number): SVGGElement {
  return svg(
    'g',
    { transform: `translate(${x} ${y})` },
    svg('rect', { x: -70, y: -17, width: 140, height: 34, rx: 6, class: 'card' }),
    svg('image', { href: './brand/partners/anomapay-icon.svg', x: -60, y: -11, width: 22, height: 22 }),
    label(-30, 5, 'AnomaPay', 'cn', 'start'),
  )
}

/** What Blendcheck adds to the picture, sitting on the line that links the two ends. */
function findingSign({ x, y }: Point, count: number): SVGGElement {
  const text = count === 1 ? 'Blendcheck finds 1 match' : `Blendcheck finds ${count} matches`
  const half = count === 1 ? 118 : 128
  return svg(
    'g',
    { transform: `translate(${x} ${Math.max(y, 24)})` },
    svg('rect', { x: -half, y: -17, width: half * 2, height: 34, rx: 6, class: 'card' }),
    umbrella({ x: 20 - half, y: 0 }, 22),
    label(38 - half, 5, text, 'cn', 'start'),
  )
}

/** The wallets that paid the figure in, and the withdrawal of it if one came after them. */
function readStory(figure: string): { deposits: Flow[]; withdrawal: Flow | undefined } {
  const units = parseAmount(figure, mainToken.decimals)
  const matching = walletFlows.filter((flow) => flow.token === mainToken.address && BigInt(flow.amount) === units)
  const deposits = [...new Map(matching.filter((flow) => flow.direction === 'deposit').map((flow) => [flow.wallet, flow])).values()]
  const last = matching.findLast((flow) => flow.direction === 'withdraw')
  return { deposits, withdrawal: last && deposits.every((flow) => flow.time < last.time) ? last : undefined }
}

const trace = (path: SVGPathElement): Trace => ({ path, length: path.getTotalLength() })

export function buildRoute(): void {
  const { clientWidth, clientHeight } = board
  if (!clientWidth || !clientHeight) return
  const wide = clientWidth > WIDE
  const zoom = wide ? Math.min(Math.max(Math.min(clientWidth / 900, clientHeight / 420), 1), 1.4) : 1
  const width = clientWidth / zoom
  const height = clientHeight / zoom
  const figure = document.querySelector<HTMLInputElement>('input[name=route]:checked')!.value
  const { deposits, withdrawal } = readStory(figure)
  const count = deposits.length
  const alone = count === 1
  const size = wide ? 46 : 36
  const slab = Math.min(wide ? width * 0.135 : 88, height * 0.29)
  const vault = { x: width / 2, y: height * MIDDLE }
  const exitPoint = wide ? { x: width * 0.85, y: height * MIDDLE } : { x: width / 2, y: height - 52 }
  const wallets = deposits.map((_, index): Point => {
    if (wide) return { x: width * 0.2, y: alone ? height * MIDDLE : height * 0.16 + (index * height * (height > 300 ? 0.62 : 0.72)) / (count - 1) }
    return { x: alone ? width / 2 : 30 + (index * (width - 60)) / (count - 1), y: 34 }
  })
  const arcPath = (from: Point, index: number): string => {
    if (wide) {
      const lift = height * (index * 0.03 - 0.03)
      return `M${from.x} ${from.y - (alone ? size / 2 : 0)}C${width * 0.27} ${lift} ${width * 0.72} ${lift} ${exitPoint.x} ${exitPoint.y - 46}`
    }
    const left = alone || index < count / 2
    return `M${from.x} ${from.y}C${left ? -20 : width + 20} ${height * 0.3} ${left ? -10 : width + 10} ${height * 0.75} ${exitPoint.x + (left ? -92 : 92)} ${exitPoint.y}`
  }

  const line = (d: string, className: string): SVGPathElement => svg('path', { d, class: className })
  const rails = [...wallets.map((wallet) => curve(wallet, vault, wide)), curve(vault, exitPoint, wide)].map((d) => line(d, 'rail'))
  const entries = wallets.map((wallet) => line(curve(wallet, vault, wide), 'flow'))
  const exit = line(curve(vault, exitPoint, wide), 'flow')
  const arcs = wallets.map((wallet, index) => line(arcPath(wallet, index), alone ? 'arc sure' : 'arc'))
  const entering = wallets.map((wallet) => umbrella(wallet, size * 0.62))
  const leaving = umbrella(vault, size * 0.62)
  const inside = umbrella({ x: 0, y: 0 }, size * 0.9)
  const plates = Array.from({ length: PLATES }, (_, index) => plate(slab, index === PLATES - 1))
  const stack = svg('g', { transform: `translate(${vault.x} ${vault.y})` }, ...plates.slice(0, 2), inside, ...plates.slice(2))
  const names = wide
    ? wallets.flatMap(({ x, y }, index) => {
        const { wallet, time } = deposits[index]!
        const right = x - size / 2 - 10
        return [label(right, y - 3, `${wallet.slice(0, 5)}…${wallet.slice(-3)}`, 'mono', 'end'), label(right, y + 15, moment(time), 'when', 'end')]
      })
    : []
  const receipt = svg(
    'g',
    {},
    svg('rect', { ...RECEIPT, class: 'card' }),
    label(-76, -14, withdrawal ? 'Taken out' : 'If taken out now', 'ct', 'start'),
    label(-76, 11, `${figure} ${mainToken.symbol}`, 'cv', 'start'),
    label(-76, 31, withdrawal ? moment(withdrawal.time) : `${count} wallets could match`, 'ct', 'start'),
  )
  const slot = svg('g', { transform: `translate(${exitPoint.x} ${exitPoint.y})` }, svg('rect', { ...RECEIPT, class: 'slot' }), label(0, 5, 'Not taken out yet', 'zt'), receipt)
  const sign = vaultSign(vault.x, vault.y + slab / 2 + (wide ? 50 : 34))

  const middleArc = trace(arcs[Math.floor(count / 2)]!)
  const finding = wide ? findingSign(middleArc.path.getPointAtLength(middleArc.length / 2), count) : null

  board.setAttribute('viewBox', `0 0 ${width} ${height}`)
  board.replaceChildren(...(wide ? zones(width, height) : []), ...arcs, ...rails, ...entries, exit, ...entering, leaving, stack, sign, ...wallets.map((wallet) => umbrella(wallet, size)), ...names, slot, ...(finding ? [finding] : []))
  drawing = { entries: entries.map(trace), exit: trace(exit), arcs: arcs.map(trace), entering, leaving, plates, inside, receipt, finding }
  byId('last-step').textContent = alone ? '1 match, easy to trace' : `${count} matches, harder to trace`
  drawRoute(progress)
}

function reveal({ path, length }: Trace, amount: number, traveller?: SVGGElement): void {
  path.style.strokeDasharray = `${length * amount} ${length}`
  // A round cap would leave a dot at the start of an empty dash.
  path.style.visibility = amount > 0 ? 'visible' : 'hidden'
  if (!traveller) return
  const { x, y } = path.getPointAtLength(length * amount)
  traveller.setAttribute('transform', `translate(${x} ${y}) rotate(${amount * 180})`)
  traveller.style.opacity = amount > 0.02 && amount < 0.97 ? '1' : '0'
}

export function drawRoute(value: number): void {
  progress = value
  if (!drawing) return
  const { entries, exit, arcs, entering, leaving, plates, inside, receipt, finding } = drawing
  const paidIn = ease(share(value, 0.04, 0.3))
  const within = ease(share(value, 0.28, 0.42)) - ease(share(value, 0.46, 0.56))
  entries.forEach((entry, index) => reveal(entry, paidIn, entering[index]))
  reveal(exit, ease(share(value, 0.5, 0.7)), leaving)
  for (const arc of arcs) reveal(arc, ease(share(value, 0.74, 0.96)))
  plates.forEach((slab, index) => slab.setAttribute('transform', `translate(0 ${(1.5 - index) * (20 + within * 15)})`))
  inside.style.opacity = String(within)
  receipt.style.opacity = String(share(value, 0.64, 0.72))
  if (finding) finding.style.opacity = String(share(value, 0.84, 0.92))
  const current = [0.28, 0.5, 0.74].filter((start) => value >= start).length
  steps.forEach((step, index) => step.classList.toggle('on', index === current))
}
