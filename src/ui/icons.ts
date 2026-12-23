import exact from '@phosphor-icons/core/assets/bold/equals-bold.svg?raw'
import wait from '@phosphor-icons/core/assets/bold/hourglass-bold.svg?raw'
import local from '@phosphor-icons/core/assets/bold/lock-simple-bold.svg?raw'
import skip from '@phosphor-icons/core/assets/bold/funnel-bold.svg?raw'
import hint from '@phosphor-icons/core/assets/bold/puzzle-piece-bold.svg?raw'
import mirror from '@phosphor-icons/core/assets/bold/arrows-left-right-bold.svg?raw'
import inn from '@phosphor-icons/core/assets/bold/sign-in-bold.svg?raw'
import out from '@phosphor-icons/core/assets/bold/sign-out-bold.svg?raw'

const icons: Record<string, string> = { exact, wait, local, skip, hint, mirror, inn, out }

/** Fills every `[data-icon]` placeholder. The markup is bundled at build time, never user input. */
export function placeIcons(): void {
  for (const slot of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    slot.innerHTML = icons[slot.dataset['icon']!]!
    slot.firstElementChild?.setAttribute('aria-hidden', 'true')
    slot.firstElementChild?.setAttribute('fill', 'currentColor')
  }
}
