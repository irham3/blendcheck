/** Umbrellas are the page's unit: one per wallet or transfer, coloured by amount. */
const PALETTE = ['#ff5a43', '#ffc62b', '#5bb8ff', '#0f9d8a', '#ff93b3', '#f6f2e7', '#ff8a1f', '#8fd14f']
export const NO_DEPOSIT = '#8b93a5'
export const YOU = '#ffffff'
const INK = '#181c27'
const SVG = 'http://www.w3.org/2000/svg'
const PANELS = 8
/** Past the eighth figure the palette repeats with a second colour on every other panel. */
const SECOND = ['', ` ${INK}`, ' #f6f2e7']

/** Same amount, same umbrella, in every section. The value is one colour, or two separated by a space. */
export function colourMap(figures: readonly bigint[]): Map<bigint, string> {
  return new Map(figures.map((figure, index) => [figure, PALETTE[index % PALETTE.length]! + SECOND[Math.floor(index / PALETTE.length) % SECOND.length]!]))
}

function panel(index: number): string {
  const step = (Math.PI * 2) / PANELS
  const at = (angle: number, radius: number): string => `${50 + radius * Math.cos(angle)} ${50 + radius * Math.sin(angle)}`
  const from = index * step
  return `M50 50L${at(from, 46)}Q${at(from + step / 2, 40)} ${at(from + step, 46)}Z`
}

const panels = Array.from({ length: PANELS }, (_, index) => panel(index))

export function umbrella(colour: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('aria-hidden', 'true')
  const add = (name: string, attributes: Record<string, string>): void => {
    const node = document.createElementNS(SVG, name)
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
    svg.append(node)
  }
  const [base = NO_DEPOSIT, second] = colour.split(' ')
  panels.forEach((d, index) => {
    add('path', { d, fill: index % 2 && second ? second : base })
    if (index % 2 && !second) add('path', { d, fill: '#000', opacity: '.14' })
  })
  add('circle', { cx: '50', cy: '50', r: '6', fill: INK })
  return svg
}

const sprites = new Map<string, HTMLCanvasElement>()

/** A pre-drawn umbrella for canvas. */
export function umbrellaSprite(colour: string): HTMLCanvasElement {
  let sprite = sprites.get(colour)
  if (sprite) return sprite
  sprite = document.createElement('canvas')
  sprite.width = sprite.height = 160
  const context = sprite.getContext('2d')!
  context.scale(1.6, 1.6)
  const [base = NO_DEPOSIT, second] = colour.split(' ')
  panels.forEach((d, index) => {
    const shape = new Path2D(d)
    context.fillStyle = index % 2 && second ? second : base
    context.fill(shape)
    if (index % 2 && !second) {
      context.fillStyle = 'rgba(0,0,0,.14)'
      context.fill(shape)
    }
  })
  context.fillStyle = INK
  context.beginPath()
  context.arc(50, 50, 6, 0, Math.PI * 2)
  context.fill()
  sprites.set(colour, sprite)
  return sprite
}

/** Fills every `[data-umbrella]` placeholder in the page. */
export function decorate(): void {
  for (const slot of document.querySelectorAll<HTMLElement>('[data-umbrella]')) slot.replaceChildren(umbrella(slot.dataset['umbrella']!))
}
