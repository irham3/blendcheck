import { gsap } from 'gsap'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { animate } from 'motion/mini'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

export function startSmoothScroll(): void {
  if (!reduced.matches) new Lenis({ autoRaf: true, anchors: true })
}

/** The crowd gathers around you. GSAP owns the dots; nothing else touches them. */
export function gatherDots(dots: Element[]): void {
  gsap.killTweensOf(dots)
  if (reduced.matches || dots.length === 0) return
  gsap.fromTo(dots, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'power2.out', stagger: { amount: 0.4 } })
}

/** Motion owns the verdict text. */
export function enter(target: HTMLElement): void {
  if (!reduced.matches) animate(target, { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0)'] }, { duration: 0.25 })
}
