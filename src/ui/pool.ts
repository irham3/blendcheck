import type { Flow } from '../core/types.ts'
import { NO_DEPOSIT, umbrellaSprite } from './umbrella.ts'

interface Walker {
  amount: bigint
  x: number
  y: number
  speed: number
  size: number
  turn: number
}

const MAX_PIXEL_RATIO = 2

/** Extra pixels past each edge, so umbrellas enter and leave out of sight. */
const MARGIN = 60
/** Room kept at the bottom of the open lane for its caption. */
const CAPTION = 52

/**
 * The hero background: a crossing seen from above, one umbrella per real transfer.
 * Deposits walk right, withdrawals walk left, and the typed figure's umbrellas step into `open`,
 * the part of the crossing that no text covers.
 */
export function setUpPool(
  canvas: HTMLCanvasElement,
  pause: HTMLButtonElement,
  open: HTMLElement,
): (flows: readonly Flow[], colours: Map<bigint, string>, figure: bigint | null) => void {
  const context = canvas.getContext('2d')
  if (!context) {
    pause.hidden = true
    return () => {}
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let walkers: Walker[] = []
  let palette = new Map<bigint, string>()
  let chosen: bigint | null = null
  let paused = reduced.matches
  let visible = true
  let frame = 0
  let elapsed = 0
  let last = 0
  let lane = { top: 0, height: 0, end: 0 }

  function draw(context: CanvasRenderingContext2D): void {
    const { clientWidth: width, clientHeight: height } = canvas
    const seconds = elapsed / 1000
    context.clearRect(0, 0, width, height)
    context.fillStyle = 'rgba(246,242,231,.13)'
    for (let y = 20; y < height; y += 82) context.fillRect(width * 0.04, y, width * 0.92, 40)

    const room = Math.max(lane.height - CAPTION, CAPTION)
    const highlighted = walkers.some((walker) => walker.amount === chosen)
    for (const walker of [...walkers].sort((a, b) => Number(a.amount === chosen) - Number(b.amount === chosen))) {
      const match = walker.amount === chosen
      const progress = (((walker.x + walker.speed * seconds) % 1) + 1) % 1
      const x = progress * ((match ? lane.end : width) + MARGIN * 2) - MARGIN
      const y = (match ? lane.top + (0.42 + walker.y * 0.25) * room : walker.y * height) + Math.sin(seconds / 0.9 + walker.turn) * 6
      const size = match ? Math.min(walker.size * 1.65, room * 0.6) : walker.size
      context.globalAlpha = highlighted && !match ? 0.22 : 1
      context.fillStyle = 'rgba(0,0,0,.28)'
      context.beginPath()
      context.ellipse(x + 8, y + 13, size / 2, size / 2.3, 0, 0, Math.PI * 2)
      context.fill()
      if (match) {
        context.strokeStyle = '#fff'
        context.lineWidth = 4
        context.beginPath()
        context.arc(x, y, size / 2 + 6, 0, Math.PI * 2)
        context.stroke()
      }
      context.save()
      context.translate(x, y)
      context.rotate(walker.turn + seconds / 4)
      context.drawImage(umbrellaSprite(palette.get(walker.amount) ?? NO_DEPOSIT), -size / 2, -size / 2, size, size)
      context.restore()
    }
    context.globalAlpha = 1
  }

  const running = (): boolean => !paused && visible && !document.hidden

  function tick(now: number): void {
    elapsed += now - last
    last = now
    draw(context!)
    frame = running() ? requestAnimationFrame(tick) : 0
  }

  function sync(): void {
    cancelAnimationFrame(frame)
    frame = 0
    if (running()) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else draw(context!)
  }

  function resize(): void {
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO)
    canvas.width = canvas.clientWidth * ratio
    canvas.height = canvas.clientHeight * ratio
    lane = { top: open.offsetTop, height: open.offsetHeight, end: open.offsetLeft + open.offsetWidth }
    context!.setTransform(ratio, 0, 0, ratio, 0, 0)
    sync()
  }

  pause.hidden = reduced.matches
  pause.addEventListener('click', () => {
    paused = !paused
    pause.textContent = paused ? 'Play crossing' : 'Pause crossing'
    sync()
  })
  const resizes = new ResizeObserver(resize)
  resizes.observe(canvas)
  resizes.observe(open)
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    sync()
  }).observe(canvas)
  document.addEventListener('visibilitychange', sync)

  return (flows, colours, figure) => {
    palette = colours
    chosen = figure
    // Irrational steps spread the starting points without clumps and without randomness.
    walkers = flows.map((flow, index) => ({
      amount: BigInt(flow.amount),
      x: (index * 0.618_034) % 1,
      y: (index * 0.754_878) % 1,
      speed: (0.008 + ((index * 0.569_84) % 1) * 0.016) * (flow.direction === 'deposit' ? 1 : -1),
      size: 34 + ((index * 0.381_966) % 1) * 20,
      turn: index % 6,
    }))
    sync()
  }
}
