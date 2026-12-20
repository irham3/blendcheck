import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { byId } from './dom.ts'

export interface Figure {
  label: string
  wallets: number
}

type View = 'watcher' | 'you'

/** Where the figure sits on the rail at each step, as a share of the rail. */
const STOPS = [0, 50, 100, 100]

function guess(wallets: number): string {
  if (wallets === 0) return 'No wallet deposited this figure, so matching the number alone leads nowhere.'
  if (wallets === 1) return 'Exactly one wallet deposited this figure. The watcher points at it.'
  return `${wallets} wallets deposited this figure. The watcher has to guess between them.`
}

/** Scroll story for one figure. Returns a setter so it follows whatever the reader is checking. */
export function setUpStory(): (figure: Figure) => void {
  const stage = byId('stage-diagram')
  const chip = byId('chip')
  const steps = [...document.querySelectorAll<HTMLElement>('#story [data-step]')]
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let figure: Figure = { label: '', wallets: 0 }
  let step = 0
  let view: View = 'watcher'

  function render(): void {
    stage.dataset['step'] = String(step)
    stage.dataset['view'] = view
    for (const node of steps) node.classList.toggle('current', Number(node.dataset['step']) === step)
    chip.textContent = step === 1 && view === 'watcher' ? '?' : figure.label
    byId('stage-inside').textContent = view === 'you' ? `Your note: ${figure.label}` : 'Hidden'
    byId('stage-note').textContent =
      step === 3 && view === 'watcher'
        ? guess(figure.wallets)
        : view === 'you'
          ? 'You know which deposit and which withdrawal are yours.'
          : step === 1
            ? 'Nothing in here is readable from the chain.'
            : 'The wallet and the figure are public.'
    const place = { xPercent: STOPS[step] ?? 0 }
    if (reduced.matches) gsap.set('#rail', place)
    else gsap.to('#rail', { ...place, duration: 0.5, ease: 'power2.inOut', overwrite: true })
  }

  for (const input of document.querySelectorAll<HTMLInputElement>('input[name="view"]')) {
    input.addEventListener('change', () => {
      view = input.value === 'you' ? 'you' : 'watcher'
      render()
    })
  }
  // Without motion the steps are plain text and the diagram rests on the last one.
  for (const node of reduced.matches ? [] : steps) {
    const index = Number(node.dataset['step'])
    ScrollTrigger.create({
      trigger: node,
      start: 'top 70%',
      end: 'bottom 70%',
      onToggle: (trigger) => {
        if (!trigger.isActive) return
        step = index
        render()
      },
    })
  }
  if (reduced.matches) step = steps.length - 1

  return (next) => {
    figure = next
    byId('stage-figure').textContent = next.label
    render()
  }
}
