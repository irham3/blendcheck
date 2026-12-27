import type { Token } from '../core/types.ts'
import { plural } from '../ui/data.ts'
import { build, button, copyFrom, element, link } from '../ui/dom.ts'

interface Offer {
  token: Token
  amount: string
  wallets: number
}

const HOW = 'Paste it, and a link appears here that asks for exactly this amount in AnomaPay'

function describeOffer(offer: Offer | null): string {
  if (!offer) return 'Choose an amount above first'
  const asked = `Ask them for ${offer.amount} ${offer.token.symbol}`
  if (offer.wallets < 2) return `${asked} only if you must. ${offer.wallets === 0 ? 'Nobody has' : 'Only one wallet has'} used that amount, so pick a more common one above`
  return `${asked}. ${plural(offer.wallets, 'wallet')} already used that amount, so it is harder to trace when you take it out`
}

/** Turns the chosen amount into an AnomaPay payment request. The SDK is loaded only when someone asks for a link. */
export function requestPanel(): { panel: HTMLElement; offer: (next: Offer | null) => void } {
  let current: Offer | null = null
  let run = 0
  const title = element('p')
  const input = element('input')
  input.id = 'address'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.setAttribute('aria-describedby', 'link-status')
  const label = element('label', 'Your AnomaPay pay address, copied from the AnomaPay app')
  label.htmlFor = 'address'
  const status = element('p', HOW, 'hint')
  status.id = 'link-status'
  status.setAttribute('role', 'status')
  const open = link('Open the request', '', 'btn light')
  open.target = '_blank'
  open.rel = 'noreferrer'
  const copy = button('Copy the link', 'light', () => copyFrom(copy, open.href))
  const actions = build('div', 'wallets', copy, open)
  actions.hidden = true

  async function make(address: string): Promise<{ href: string | null; message: string }> {
    if (!address || !current) return { href: null, message: HOW }
    try {
      const { requestLink } = await import('../core/link.ts')
      const href = requestLink(address, current.token.symbol, current.amount)
      return { href, message: href ? `Send this link to the person who pays you. It asks for ${current.amount} ${current.token.symbol}. It is not signed, so use a channel they trust` : 'That is not a valid AnomaPay pay address. A wallet address that starts with 0x does not work here, AnomaPay shows you its own longer one' }
    } catch {
      return { href: null, message: 'The link builder did not load. Reload the page and try again' }
    }
  }

  async function update(): Promise<void> {
    const own = ++run
    const { href, message } = await make(input.value.trim())
    // A slower answer for older text must not replace a newer one.
    if (own !== run) return
    status.textContent = message
    actions.hidden = !href
    if (href) open.href = href
  }
  input.addEventListener('input', () => void update())

  const panel = build('section', 'panel request', build('div', '', element('h2', 'Someone else is paying you?'), title), build('div', 'ask-for', label, input, status, actions))
  const offer = (next: Offer | null): void => {
    current = next
    title.textContent = describeOffer(next)
    void update()
  }
  return { panel, offer }
}
