import { byId } from './dom.ts'

/** The SDK is loaded only when someone asks for a link. */
export function setUpRequest(current: () => { amount: string; symbol: string; wallets: number } | null): () => void {
  const input = byId<HTMLInputElement>('address')
  const status = byId('link-status')
  const link = byId<HTMLAnchorElement>('link')
  const copy = byId<HTMLButtonElement>('copy')
  let run = 0

  async function refresh(): Promise<void> {
    const own = ++run
    const target = current()
    let href: string | null = null
    let message = ''
    if (input.value.trim() && !target) {
      message = 'Enter an amount above first.'
    } else if (input.value.trim() && target) {
      try {
        const { requestLink } = await import('../core/link.ts')
        href = requestLink(input.value, target.symbol, target.amount)
        const alone = target.wallets < 2 ? ' Few or no others have used this figure, so consider one from the list above.' : ''
        message = href ? `Request for ${target.amount} ${target.symbol}. The link is not signed, so send it over a channel the payer trusts.${alone}` : 'That is not a valid AnomaPay pay address.'
      } catch {
        message = 'The link builder did not load. Reload the page and try again.'
      }
    }
    if (own !== run) return
    status.textContent = message
    link.hidden = copy.hidden = !href
    if (href) link.href = href
  }

  input.addEventListener('input', () => void refresh())
  copy.addEventListener('click', () => {
    navigator.clipboard.writeText(link.href).then(
      () => (status.textContent = 'Link copied.'),
      () => (status.textContent = 'Copy failed. Open the link and copy it from the address bar.'),
    )
  })
  return () => void refresh()
}
