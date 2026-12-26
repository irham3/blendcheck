import { formatAmount } from '../core/amount.ts'
import { groupByAmount, popularAmounts } from '../core/crowd.ts'
import { mainToken, snapshot, withSymbol } from './data.ts'
import { byId, copyFrom } from './dom.ts'
import { resize } from './transitions.ts'

/** Offers the most shared figure as a payment request. The SDK is loaded only when someone asks for a link. */
export function setUpRequest(): void {
  const best = popularAmounts(groupByAmount(snapshot.flows, mainToken.address))[0]
  if (!best) {
    byId('request').hidden = true
    return
  }
  byId('request-figure').textContent = withSymbol(best.amount, mainToken)
  byId('request-note').textContent = `shared by ${best.depositors} wallets`

  const input = byId<HTMLInputElement>('address')
  const link = byId<HTMLAnchorElement>('link')
  const copy = byId<HTMLButtonElement>('copy-link')
  const figure = formatAmount(best.amount, mainToken.decimals)
  let run = 0

  async function build(address: string): Promise<{ href: string | null; message: string }> {
    if (!address) return { href: null, message: '' }
    try {
      const { requestLink } = await import('../core/link.ts')
      const href = requestLink(address, mainToken.symbol, figure)
      return { href, message: href ? 'The link is not signed, so send it over a channel the payer trusts' : 'That is not a valid AnomaPay pay address' }
    } catch {
      return { href: null, message: 'The link builder did not load. Reload the page and try again' }
    }
  }

  input.addEventListener('input', async () => {
    const own = ++run
    const { href, message } = await build(input.value.trim())
    // A slower answer for older text must not replace a newer one.
    if (own !== run) return
    resize(byId('request-result'), () => {
      byId('link-status').textContent = message
      byId('link-actions').hidden = !href
    })
    if (href) link.href = href
  })
  copy.addEventListener('click', () => copyFrom(copy, link.href))
}
