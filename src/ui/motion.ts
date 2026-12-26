import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { animate, inView, press, stagger } from 'motion'
import { byId, reducedMotion } from './dom.ts'
import { runHero } from './hero.ts'
import { buildRoute, drawRoute } from './route.ts'

const SPRING = { type: 'spring', bounce: 0 } as const
const navHeight = (): number => document.querySelector<HTMLElement>('.nav')!.offsetHeight
let lenis: Lenis | null = null

/** Brings a section under the navbar, then runs `after`. */
export function goTo(selector: string, after?: () => void): void {
  if (lenis) {
    lenis.scrollTo(selector, { offset: -navHeight(), onComplete: () => after?.() })
    return
  }
  document.querySelector(selector)?.scrollIntoView()
  after?.()
}

/** The verdict fades in when it changes. */
export function refreshVerdict(): void {
  if (!reducedMotion) animate(byId('verdict'), { opacity: [0.2, 1], y: [6, 0] }, { duration: 0.28, ease: [0.23, 1, 0.32, 1] })
}

/** Splits the statement into words, so it can light up as it is read. */
function splitClaim(): void {
  const claim = byId('claim')
  const words = [...claim.childNodes].flatMap((node) =>
    (node.textContent ?? '').split(/(\s+)/).map((text) => {
      if (!text.trim()) return document.createTextNode(text)
      const word = document.createElement('span')
      word.textContent = text
      word.classList.toggle('key', node.nodeName === 'EM')
      return word
    }),
  )
  claim.replaceChildren(...words)
}

function startScrolling(): void {
  gsap.registerPlugin(ScrollTrigger)
  const scroller = new Lenis({ anchors: { offset: -navHeight() } })
  scroller.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((seconds) => scroller.raf(seconds * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis = scroller
  // Sections change height with the answer, which moves every trigger below them.
  const remeasure = gsap.delayedCall(0.2, () => ScrollTrigger.refresh()).pause()
  const observer = new ResizeObserver(() => remeasure.restart(true))
  for (const id of ['top', 'ledger', 'tools']) observer.observe(byId(id))
}

function followRoute(): void {
  const state = { value: 0 }
  const draw = (): void => drawRoute(state.value)
  ScrollTrigger.create({
    trigger: '#follow',
    start: () => `top top+=${navHeight()}`,
    end: '+=140%',
    pin: true,
    onUpdate: ({ progress }) => gsap.to(state, { value: Math.min(progress * 1.12, 1), duration: 0.45, ease: 'power2.out', overwrite: true, onUpdate: draw }),
  })
  for (const input of document.querySelectorAll('input[name=route]')) {
    input.addEventListener('change', () => gsap.fromTo(state, { value: 0 }, { value: 1, duration: 2.4, ease: 'none', overwrite: true, onUpdate: draw }))
  }
}

function scrollScenes(): void {
  splitClaim()
  gsap.fromTo('#claim span', { opacity: 0.22 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.claim', start: 'top 72%', end: 'bottom 68%', scrub: 0.4 } })
  gsap.fromTo('.stage', { backgroundPositionY: '20%' }, { backgroundPositionY: '80%', ease: 'none', scrollTrigger: { trigger: '.stage', scrub: true } })
  gsap.fromTo('.end', { backgroundPositionY: '10%' }, { backgroundPositionY: '70%', ease: 'none', scrollTrigger: { trigger: '.end', scrub: true } })
  gsap.from('.reading', { y: 70, ease: 'none', scrollTrigger: { trigger: '.stage', start: 'top 90%', end: 'top 30%', scrub: 0.5 } })
  gsap.from('.end h2 span', { x: (index: number) => (index ? 90 : -90), ease: 'none', scrollTrigger: { trigger: '.end', start: 'top bottom', end: 'center 60%', scrub: 0.5 } })
}

/** Plays once when its section arrives. Only what it animated is cleared, so sizes set by the data survive. */
function arrive(targets: string, trigger: string, vars: gsap.TweenVars): void {
  gsap.from(targets, { ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger, start: 'top 82%', once: true }, ...vars })
}

function entrances(): void {
  gsap.from('.pitch h1 span, .pitch p', { y: 34, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' })
  arrive('#rows tr', '.sheet', { y: 14, opacity: 0, duration: 0.45, stagger: 0.045 })
  arrive('#bars svg', '.plot', { y: -60, opacity: 0, duration: 0.55, stagger: { amount: 0.45 } })
  arrive('#road li:not(.you)', '#road', { x: -50, opacity: 0, duration: 0.7, stagger: { amount: 0.3 } })
  arrive('#parts li', '#parts', { scaleX: 0, transformOrigin: 'left', duration: 0.6, stagger: 0.07 })
  for (const cell of document.querySelectorAll('.cell')) inView(cell, () => void animate(cell, { opacity: [0, 1], y: [26, 0] }, { ...SPRING, duration: 0.7 }), { amount: 0.15 })
  inView('.near', () => void animate('.near .hit', { opacity: [0, 1], x: [-24, 0] }, { ...SPRING, duration: 0.8, delay: 0.25 }))
  inView('.faq', () => void animate('.faq details', { opacity: [0, 1], y: [18, 0] }, { ...SPRING, delay: stagger(0.06), duration: 0.5 }), { amount: 0.3 })
  press('.btn', (button) => {
    animate(button, { scale: 0.96 }, { ...SPRING, duration: 0.2 })
    return () => animate(button, { scale: 1 }, { type: 'spring', bounce: 0.3, duration: 0.4 })
  })
}

/** The moving strip and the crowd run only while they are on screen and not paused. */
function startLoops(): void {
  const strip = gsap.to('#tape', { xPercent: -50, duration: 70, ease: 'none', repeat: -1, paused: true })
  const button = byId<HTMLButtonElement>('pause')
  const visible = { hero: false, strip: false }
  let paused = false
  const sync = (): void => {
    runHero(visible.hero && !paused)
    strip.paused(!visible.strip || paused)
  }
  const watch = (target: Element, name: keyof typeof visible): void => {
    new IntersectionObserver(([entry]) => {
      visible[name] = entry?.isIntersecting ?? false
      sync()
    }).observe(target)
  }
  watch(byId('top'), 'hero')
  watch(document.querySelector('.ticker')!, 'strip')
  button.addEventListener('click', () => {
    paused = !paused
    button.textContent = paused ? 'Play motion' : 'Pause motion'
    sync()
  })
}

export function startMotion(): void {
  new ResizeObserver(buildRoute).observe(byId('route'))
  for (const input of document.querySelectorAll('input[name=route]')) input.addEventListener('change', buildRoute)
  if (reducedMotion) {
    drawRoute(1)
    return
  }
  startScrolling()
  followRoute()
  scrollScenes()
  entrances()
  startLoops()
}
