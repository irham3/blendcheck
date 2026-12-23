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
/** The real payments stay behind the scene that explains them. */
const QUIET = 0.4

/**
 * The hero background: every real transfer of the token as one umbrella, coloured by amount.
 * Payments into AnomaPay walk right, payments out walk left.
 */
export function setUpPool(canvas: HTMLCanvasElement, pause: HTMLButtonElement): (flows: readonly Flow[], colours: Map<bigint, string>) => void {
  const context = canvas.getContext('2d')
  if (!context) {
    pause.hidden = true
    return () => {}
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let walkers: Walker[] = []
  let palette = new Map<bigint, string>()
  let paused = reduced.matches
  let visible = true
  let frame = 0
  let elapsed = 0
  let last = 0

  function draw(context: CanvasRenderingContext2D): void {
    const { clientWidth: width, clientHeight: height } = canvas
    const seconds = elapsed / 1000
    context.clearRect(0, 0, width, height)
    context.fillStyle = 'rgba(246,242,231,.13)'
    for (let y = 20; y < height; y += 82) context.fillRect(width * 0.04, y, width * 0.92, 40)

    context.globalAlpha = QUIET
    for (const walker of walkers) {
      const progress = (((walker.x + walker.speed * seconds) % 1) + 1) % 1
      const x = progress * (width + MARGIN * 2) - MARGIN
      const y = walker.y * height + Math.sin(seconds / 0.9 + walker.turn) * 6
      context.save()
      context.translate(x, y)
      context.rotate(walker.turn + seconds / 4)
      context.drawImage(umbrellaSprite(palette.get(walker.amount) ?? NO_DEPOSIT), -walker.size / 2, -walker.size / 2, walker.size, walker.size)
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
    context!.setTransform(ratio, 0, 0, ratio, 0, 0)
    sync()
  }

  pause.hidden = reduced.matches
  pause.addEventListener('click', () => {
    paused = !paused
    pause.textContent = paused ? 'Play animation' : 'Pause animation'
    sync()
  })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    sync()
  }).observe(canvas)
  document.addEventListener('visibilitychange', sync)

  return (flows, colours) => {
    palette = colours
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
