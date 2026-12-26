import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './style.css'
import './guide.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { animate, inView, stagger } from 'motion'
import { reducedMotion } from './dom.ts'

function startMotion(): void {
  gsap.registerPlugin(ScrollTrigger)
  const lenis = new Lenis({ anchors: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((seconds) => lenis.raf(seconds * 1000))
  gsap.ticker.lagSmoothing(0)
  gsap.fromTo('.intro', { backgroundPositionY: '30%' }, { backgroundPositionY: '70%', ease: 'none', scrollTrigger: { trigger: '.intro', start: 'top top', scrub: true } })
  for (const group of document.querySelectorAll('[data-arrive]')) {
    inView(group, () => void animate([...group.children], { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.06), type: 'spring', bounce: 0, duration: 0.6 }), { amount: 0.2 })
  }
}

if (!reducedMotion) startMotion()
