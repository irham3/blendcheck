/** The screens of /app, kept in the fragment so a reload, a bookmark and Back all land on the same one. */
export type Screen = { name: 'start' } | { name: 'payments' } | { name: 'plan'; tx: string } | { name: 'pay-in'; token: string | null; amount: string | null }

export function readScreen(fragment: string): Screen {
  const query = new URLSearchParams(fragment.replace(/^#/, ''))
  const tx = query.get('plan')?.toLowerCase()
  if (tx && /^0x[0-9a-f]{64}$/.test(tx)) return { name: 'plan', tx }
  // A check shared from the landing page: an amount to pay in opens on that amount.
  if (query.has('pay-in') || query.get('direction') === 'deposit') return { name: 'pay-in', token: query.get('token'), amount: query.get('amount') }
  return query.has('payments') ? { name: 'payments' } : { name: 'start' }
}

/** Sections that used to sit on the landing page and now live in the app. */
const MOVED: Record<string, string> = { tools: '', split: '', timing: '', figures: '#pay-in', request: '#pay-in' }

/** Where an old link to a section of the landing page goes now. Null when the landing page still answers it. */
export function movedTo(fragment: string): string | null {
  const id = fragment.replace(/^#/, '')
  return Object.hasOwn(MOVED, id) ? `./app${MOVED[id]}` : null
}
