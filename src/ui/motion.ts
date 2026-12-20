import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { animate } from 'motion/mini'

gsap.registerPlugin(ScrollTrigger)

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

/** One frame driver: GSAP's ticker moves Lenis, Lenis reports to ScrollTrigger. */
export function startSmoothScroll(): void {
  if (reduced.matches) return
  const lenis = new Lenis({ autoRaf: false, anchors: true })
  lenis.on('scroll', () => ScrollTrigger.update())
  gsap.ticker.add((seconds) => lenis.raf(seconds * 1000))
  gsap.ticker.lagSmoothing(0)
}

/** The public lines appear either side of the hidden part as the reader scrolls. */
export function revealTrace(ledger: HTMLElement): void {
  if (reduced.matches) return
  gsap.from(ledger.children, {
    opacity: 0.15,
    x: -16,
    stagger: 0.5,
    ease: 'none',
    scrollTrigger: { trigger: ledger, start: 'top 95%', end: 'top 55%', scrub: true },
  })
}

/** The crowd gathers around you. GSAP owns the dots; nothing else touches them. */
export function gatherDots(dots: Element[]): void {
  gsap.killTweensOf(dots)
  if (reduced.matches || dots.length === 0) return
  gsap.set(dots, { scale: 0, opacity: 0 })
  gsap.to(dots, { scale: 1, opacity: 1, duration: 0.3, ease: 'power2.out', stagger: { amount: 0.4 } })
}

/** Motion owns the verdict text. */
export function enter(target: HTMLElement): void {
  if (!reduced.matches) animate(target, { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0)'] }, { duration: 0.25 })
}
