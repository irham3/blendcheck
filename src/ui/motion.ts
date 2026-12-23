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

/** The board flips in and the two slips meet once each is fully on screen. */
export function revealSections(): void {
  if (reduced.matches) return
  gsap.from('#flaps span', { rotateX: -90, opacity: 0, duration: 0.35, stagger: 0.008, scrollTrigger: { trigger: '#flaps', start: 'top 80%' } })
  gsap.from('.slip', {
    x: (index) => (index ? 160 : -160),
    rotate: (index) => (index ? 14 : -14),
    opacity: 0,
    duration: 0.7,
    ease: 'back.out(1.4)',
    scrollTrigger: { trigger: '#slips', start: 'bottom 92%' },
  })
}

/** The third umbrella walks down the lane as the reader scrolls, and each sign answers as it passes. */
export function walkLane(): void {
  if (reduced.matches) return
  const pacer = document.querySelector<HTMLElement>('#pacer')!
  const lane = pacer.parentElement!
  gsap.to(pacer, { y: () => lane.offsetHeight - pacer.offsetHeight, rotate: 220, ease: 'none', scrollTrigger: { trigger: lane, start: 'top 65%', end: 'bottom 65%', scrub: 0.4, invalidateOnRefresh: true } })
  for (const sign of lane.querySelectorAll('.sign svg')) {
    gsap.from(sign, { scale: 0, duration: 0.45, ease: 'back.out(2.4)', scrollTrigger: { trigger: sign, start: 'center 88%' } })
  }
}

/** Motion drops the split pieces onto the crossing one after another. */
export function land(pieces: Element[]): void {
  if (reduced.matches) return
  pieces.forEach((piece, index) => animate(piece, { opacity: [0, 1], transform: ['translateY(-46px) rotate(-14deg)', 'none'] }, { duration: 0.35, delay: index * 0.07 }))
}

/** Motion owns the verdict card. */
export function enter(target: HTMLElement): void {
  if (!reduced.matches) animate(target, { opacity: [0, 1], transform: ['translateY(10px)', 'translateY(0)'] }, { duration: 0.25 })
}
