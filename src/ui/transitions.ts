import { reducedMotion } from './dom.ts'

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
const RESIZE = 'resize'

/** Runs `change` and lets the box grow or shrink to its new height instead of jumping. */
export function resize(box: HTMLElement, change: () => void): void {
  if (reducedMotion) {
    change()
    return
  }
  const before = box.offsetHeight
  change()
  for (const running of box.getAnimations()) if (running.id === RESIZE) running.cancel()
  const after = box.offsetHeight
  if (before === after) return
  const frames = [before, after].map((height) => ({ height: `${height}px`, overflow: 'clip' }))
  box.animate(frames, { id: RESIZE, duration: 340, easing: EASE })
}

/** Content that was just swapped fades up into place. */
export function appear(targets: Iterable<Element>, step = 0): void {
  if (reducedMotion) return
  for (const [index, target] of [...targets].entries()) {
    target.animate({ opacity: [0, 1], translate: ['0 8px', '0 0'] }, { duration: 320, delay: index * step, easing: EASE, fill: 'backwards' })
  }
}

/** The highlight of a radio group whose options differ in width, so it can slide between them. */
export function slideThumb(group: HTMLElement): void {
  const thumb = document.createElement('i')
  thumb.className = 'thumb'
  group.append(thumb)
  const move = (): void => {
    const option = group.querySelector<HTMLElement>('label:has(:checked)')
    if (!option) return
    thumb.style.width = `${option.offsetWidth}px`
    thumb.style.translate = `${option.offsetLeft}px 0`
  }
  group.addEventListener('change', move)
  new ResizeObserver(move).observe(group)
}
