import { actionLink } from '../core/app.ts'
import type { Direction, Token } from '../core/types.ts'
import { build, element, link } from '../ui/dom.ts'
import { appear } from '../ui/transitions.ts'

/**
 * A link that opens AnomaPay's own screen in a new tab. That screen takes the token from the address but no amount,
 * so the amount goes to the clipboard.
 * Someone who is signed out lands on the sign-up page instead, and the token is lost. The note under it says what to do there.
 */
export function anomaPayLink(direction: Direction, token: Token, amount: string, className: string, early = false): HTMLElement {
  const paying = direction === 'deposit'
  const anchor = link(`Copy ${amount} and open AnomaPay${early ? ' anyway' : ''}`, actionLink(direction, token.symbol), `btn ${className}`)
  anchor.target = '_blank'
  anchor.rel = 'noreferrer'
  const steps = (enter: string): string =>
    `If it asks you to sign in, do that and press this again. Then ${enter} ${amount} as the amount and ${paying ? 'pay from your wallet' : 'send it to a wallet that has never paid in'}`
  const note = element('p', `Opens the AnomaPay screen to ${paying ? 'pay in' : 'take out'} ${token.symbol}, in a new tab. ${steps('paste')}`, 'hint')
  note.setAttribute('role', 'status')
  anchor.addEventListener('click', () => {
    const say = (start: string, enter: string) => () => {
      note.textContent = `${start}. AnomaPay should be open in another tab. ${steps(enter)}`
      appear([note])
    }
    navigator.clipboard.writeText(amount).then(say(`${amount} is copied`, 'paste'), say('This browser blocked the copy', 'type'))
  })
  return build('div', 'open', anchor, note)
}
