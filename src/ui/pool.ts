import type { Flow } from '../core/types.ts'

interface Note {
  lane: number
  deposit: boolean
  amount: bigint
  phase: number
}

const PERIOD_MS = 24_000
const MAX_PIXEL_RATIO = 2
const WIDE_PX = 896
const GAP_OFFSET_PX = 40

/**
 * The hero background, drawn from the real transfers: one line per figure,
 * deposits travelling into the hidden pool from the left, withdrawals leaving to the right.
 * A figure used often reads as a busy line; a lonely one as a single dot.
 */
export function setUpPool(canvas: HTMLCanvasElement, pause: HTMLButtonElement): (flows: readonly Flow[], figure: bigint | null) => void {
  const context = canvas.getContext('2d')
  if (!context) {
    pause.hidden = true
    return () => {}
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let notes: Note[] = []
  let lanes = 1
  let chosen: bigint | null = null
  let paused = reduced.matches
  let visible = true
  let frame = 0
  let elapsed = 0
  let last = 0

  function draw(context: CanvasRenderingContext2D): void {
    const { clientWidth: width, clientHeight: height } = canvas
    const style = getComputedStyle(canvas)
    const ink = style.getPropertyValue('--dot')
    const accent = style.getPropertyValue('--you')
    // On wide screens the hidden column sits in the gap between the two hero columns.
    const gate = width / 2 + (width >= WIDE_PX ? GAP_OFFSET_PX : 0)
    const half = Math.min(28, width * 0.05)
    context.clearRect(0, 0, width, height)

    context.strokeStyle = ink
    context.lineWidth = 1
    context.globalAlpha = 0.14
    context.beginPath()
    for (let y = -width; y < height; y += 9) {
      context.moveTo(gate - half, y + 2 * half)
      context.lineTo(gate + half, y)
    }
    context.save()
    context.clip(new Path2D(`M${gate - half} 0h${2 * half}v${height}h${-2 * half}z`))
    context.stroke()
    context.restore()

    context.globalAlpha = 0.07
    context.beginPath()
    for (let lane = 0; lane < lanes; lane += 1) {
      const y = ((lane + 0.5) / lanes) * height
      context.moveTo(0, y)
      context.lineTo(gate - half, y)
      context.moveTo(gate + half, y)
      context.lineTo(width, y)
    }
    context.stroke()

    for (const note of notes) {
      const y = ((note.lane + 0.5) / lanes) * height
      const progress = (note.phase + elapsed / PERIOD_MS) % 1
      const x = note.deposit ? progress * (gate - half) : gate + half + progress * (width - gate - half)
      const match = note.amount === chosen
      context.globalAlpha = match ? 1 : 0.42
      context.fillStyle = context.strokeStyle = match ? accent : ink
      context.beginPath()
      context.moveTo(x - (match ? 56 : 28), y)
      context.lineTo(x, y)
      context.stroke()
      context.beginPath()
      context.arc(x, y, match ? 5 : 3, 0, Math.PI * 2)
      context.fill()
    }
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
    pause.textContent = paused ? 'Play background' : 'Pause background'
    sync()
  })
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    sync()
  }).observe(canvas)
  document.addEventListener('visibilitychange', sync)

  return (flows, figure) => {
    const figures = [...new Set(flows.map((flow) => BigInt(flow.amount)))].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0))
    const laneOf = new Map(figures.map((amount, lane) => [amount, lane]))
    lanes = figures.length || 1
    chosen = figure
    // The golden ratio spreads the starting points without clumps and without randomness.
    notes = flows.map((flow, index) => ({
      lane: laneOf.get(BigInt(flow.amount))!,
      deposit: flow.direction === 'deposit',
      amount: BigInt(flow.amount),
      phase: (index * 0.618_034) % 1,
    }))
    sync()
  }
}
