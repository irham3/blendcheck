import { moment, snapshot } from '../ui/data.ts'
import { build, button, element, icon } from '../ui/dom.ts'

/** Shown instead of an answer while the record misses the newest blocks. `goOn` appears when the read takes long. */
export function waitingScreen(goOn: (() => void) | null): HTMLElement {
  return build(
    'section',
    'panel waiting',
    build('span', 'umbrellas', icon('umbrella'), icon('umbrella'), icon('umbrella'), icon('umbrella')),
    build('h1', '', 'Reading the newest deposits'),
    element('p', 'Your answer depends on how many wallets used your amount, so it waits until all of them are counted. This usually takes a few seconds', 'lead'),
    goOn && element('p', `The BNB Chain nodes are slow right now. You can go on with the list up to ${moment(snapshot.updatedAt)} UTC. Newer deposits are missing from it`),
    goOn && button('Go on with the older list', 'light', goOn),
  )
}

/** The way out when the page itself fails. */
export function brokenScreen(startOver: () => void): HTMLElement {
  return build(
    'section',
    'panel waiting',
    build('h1', '', 'This page ran into a problem'),
    element('p', 'No money was moved. Blendcheck only reads. Your saved plans are still in this browser', 'lead'),
    build('div', 'wallets', button('Reload the page', 'you', () => location.reload()), button('Look up an address again', 'ghost', startOver)),
  )
}
