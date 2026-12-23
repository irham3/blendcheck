import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { byId } from './dom.ts'

export interface Figure {
  label: string
  wallets: number
}

type View = 'watcher' | 'you'

const SVG = 'http://www.w3.org/2000/svg'
const STEPS = 18

function guess(wallets: number): string {
  if (wallets === 0) return 'No wallet deposited this figure, so the number alone leads nowhere.'
  if (wallets === 1) return 'Only one wallet deposited this figure. Same person, the watcher says.'
  return `${wallets} wallets deposited this figure. The watcher has to guess.`
}

function footprint(): SVGGElement {
  const place = document.createElementNS(SVG, 'g')
  const print = document.createElementNS(SVG, 'g')
  print.setAttribute('class', 'print')
  for (const [cx, rx, ry] of [[3, 10, 6], [-12, 5, 4.5]] as const) {
    const part = document.createElementNS(SVG, 'ellipse')
    part.setAttribute('cx', String(cx))
    part.setAttribute('rx', String(rx))
    part.setAttribute('ry', String(ry))
    print.append(part)
  }
  place.append(print)
  return place
}

/**
 * One figure walks into the pool and out again while the reader scrolls. The whole scene is one
 * screen tall and stays pinned until the walk is done. Returns a setter so it follows the check.
 */
export function setUpStory(): (figure: Figure) => void {
  const scene = byId('scene')
  const walker = byId('walker')
  const tag = byId('tag')
  const trail = byId('trail')
  const path = document.createElementNS(SVG, 'path')
  const prints = Array.from({ length: STEPS }, footprint)
  trail.append(path, ...prints)
  const enterNote = byId('note-in')
  const leaveNote = byId('note-out')
  let figure: Figure = { label: '', wallets: 0 }
  let view: View = 'watcher'

  function layTrail(): void {
    const width = scene.clientWidth
    const height = scene.clientHeight
    const foot = height - enterNote.offsetHeight - 20
    trail.setAttribute('viewBox', `0 0 ${width} ${height}`)
    path.setAttribute('d', `M${width * 0.17} ${foot}C${width * 0.3} 4 ${width * 0.7} 4 ${width * 0.83} ${foot}`)
    const length = path.getTotalLength()
    prints.forEach((print, index) => {
      const at = (length * (index + 0.5)) / STEPS
      const point = path.getPointAtLength(at)
      const ahead = path.getPointAtLength(at + 2)
      const angle = (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) / Math.PI
      print.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle}) translate(0 ${index % 2 ? 8 : -8})`)
    })
  }

  function render(): void {
    scene.dataset['view'] = view
    byId('roof-note').textContent = view === 'you' ? 'You still see your own balance' : 'The chain shows nothing here'
    tag.textContent = figure.label
    enterNote.querySelector('p')!.textContent =
      view === 'you'
        ? `Your ${figure.label}. You know it is yours.`
        : figure.wallets === 0
          ? `Nobody has paid in ${figure.label} yet. If you do, anyone can read it.`
          : `A wallet paid in ${figure.label}. Anyone can read it.`
    leaveNote.querySelector('p')!.textContent = view === 'you' ? 'Your way out. Only you know which deposit it came from.' : guess(figure.wallets)
  }

  for (const input of document.querySelectorAll<HTMLInputElement>('input[name="view"]')) {
    input.addEventListener('change', () => {
      view = input.value === 'you' ? 'you' : 'watcher'
      render()
    })
  }

  const start = (): number => Math.max(scene.clientWidth * 0.03, (tag.offsetWidth - walker.offsetWidth) / 2 + 8)
  const end = (): number => scene.clientWidth - (walker.offsetWidth + tag.offsetWidth) / 2 - 10
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const settle = (): void => {
    layTrail()
    if (still.matches) gsap.set(walker, { x: end(), zIndex: 6 })
  }
  settle()
  ScrollTrigger.addEventListener('refreshInit', layTrail)
  const resizes = new ResizeObserver(settle)
  resizes.observe(scene)
  resizes.observe(tag)

  // Without motion the walk rests finished: notes and footprints are visible, the figure is out.
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    gsap
      .timeline({ scrollTrigger: { trigger: '#watch', start: 'top top', end: '+=140%', pin: true, scrub: 0.5, invalidateOnRefresh: true } })
      .fromTo(walker, { x: start }, { x: () => scene.clientWidth * 0.45, ease: 'none', duration: 2 })
      .from(enterNote, { opacity: 0, duration: 0.4 }, 0.3)
      .to(walker, { x: end, ease: 'none', duration: 2 })
      .set(walker, { zIndex: 6 })
      .from(leaveNote, { opacity: 0, duration: 0.4 }, 3.2)
      .from(prints.map((print) => print.firstElementChild), { opacity: 0, stagger: 0.05, duration: 0.1 })
      .to({}, { duration: 0.9 })
  })

  return (next) => {
    figure = next
    render()
  }
}
