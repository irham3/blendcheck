export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`missing #${id}`)
  return element as T
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  return node
}

type Child = Node | string | false | null

/** An element with its children. Text always lands as text, never as markup. */
export function build<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = element(tag, '', className)
  node.append(...children.filter((child) => child !== false && child !== null))
  return node
}

export function button(label: string, className: string, press: () => void): HTMLButtonElement {
  const node = element('button', label, `btn ${className}`)
  node.type = 'button'
  node.addEventListener('click', press)
  return node
}

export function link(label: string, href: string, className = ''): HTMLAnchorElement {
  const node = element('a', label, className)
  node.href = href
  return node
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}, ...children: Node[]): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
  node.append(...children)
  return node
}

/** One of the symbols defined at the end of the page. */
export function icon(name: 'umbrella' | 'in' | 'out'): SVGSVGElement {
  return svg('svg', { 'aria-hidden': 'true', viewBox: name === 'umbrella' ? '0 0 100 100' : '0 0 256 256' }, svg('use', { href: `#${name}` }))
}

/** Copies text and says on the button itself whether it worked. */
export function copyFrom(button: HTMLButtonElement, text: string): void {
  const label = (button.dataset['label'] ??= button.textContent)
  // The shorter message must not shrink the button.
  button.style.minWidth = `${button.offsetWidth}px`
  const say = (message: string) => () => {
    button.textContent = message
    setTimeout(() => (button.textContent = label), 1800)
  }
  navigator.clipboard.writeText(text).then(say('Copied'), say('Copy failed'))
}
