import '@fontsource-variable/host-grotesk/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import '../ui/style.css'
import './app.css'
import { readScreen } from '../core/routes.ts'
import { deposits, readDeposit } from '../core/plan.ts'
import { snapshot, tokenOf, walletFlows } from '../ui/data.ts'
import { build, button, byId, element } from '../ui/dom.ts'
import { describeRecord, followRecord, isCurrent, isFresh, refresh, staleWarning } from '../ui/record.ts'
import { appear } from '../ui/transitions.ts'
import { payInScreen } from './pay-in.ts'
import { paymentsScreen } from './payments.ts'
import { forgetDraft, planScreen } from './plan.ts'
import { startScreen } from './start.ts'
import { storedSubject, storeSubject, type Subject } from './store.ts'
import { describeAccount, findWallets, follow, sharedAddress, walletById, type Account, type WalletOption } from './wallet.ts'
import { shortAddress } from './words.ts'
import { brokenScreen, waitingScreen } from './states.ts'

const screen = byId('screen')
let subject: Subject | null = storedSubject()
let account: Account | null = null
let stopFollowing: (() => void) | null = null
let marked: string | null = null
let updatePayIn: (() => void) | null = null
/** True until the first read ends or the visitor chooses not to wait, unless the record at hand is minutes old. */
let waiting = false
let impatient = false
/** After this long the visitor may go on with the record at hand. */
const PATIENCE = 15_000

const nowSeconds = (): number => Math.floor(Date.now() / 1000)

/** Opens a screen. The list takes the place of the start screen in the history, so Back does not land on it twice. */
function go(fragment: '' | '#payments'): void {
  const address = `${location.pathname}${fragment}`
  if (location.hash === '') history.replaceState(null, '', address)
  else if (location.hash !== fragment) history.pushState(null, '', address)
  show()
  screen.focus({ preventScroll: true })
}

function look(next: Subject | null, tx: string | null = null): void {
  forgetDraft()
  marked = tx
  subject = next
  storeSubject(next)
  if (!next?.wallet) {
    stopFollowing?.()
    stopFollowing = null
    account = null
  }
  drawAccount()
}

/** Keeps the page on the address the wallet shares, whatever changes in the wallet. */
async function useWallet(option: WalletOption, address: string): Promise<void> {
  stopFollowing?.()
  const describe = async (): Promise<void> => {
    const next = await describeAccount(option, address).catch(() => ({ address, network: 'Network unknown', balance: null }))
    if (subject?.address !== address || subject.wallet !== option.id) return
    account = next
    drawAccount()
  }
  stopFollowing = follow(
    option,
    (changed) => {
      if (changed === address) return
      if (changed) {
        look({ address: changed, wallet: option.id, example: false })
        void useWallet(option, changed)
        go('#payments')
      } else leave()
    },
    () => void describe(),
  )
  await describe()
}

function leave(): void {
  look(null)
  go('')
}

/** After a reload the wallet may have been locked or switched, so it is asked again without opening it. */
async function reconnect(): Promise<void> {
  if (!subject?.wallet || stopFollowing) return
  const option = walletById(subject.wallet)
  if (!option) return
  stopFollowing = () => undefined
  const known = subject
  // A wallet that does not answer has not taken the address back.
  const address = await sharedAddress(option).catch(() => known.address)
  if (subject !== known) return
  if (!address) {
    if (readScreen(location.hash).name === 'pay-in') look(null)
    else leave()
    return
  }
  if (address !== subject.address) {
    look({ address, wallet: option.id, example: false })
    show()
  }
  await useWallet(option, address)
}

function drawAccount(): void {
  const place = byId('account')
  if (!subject) {
    place.replaceChildren()
    return
  }
  const { address, wallet, example } = subject
  const kind = example ? 'Example' : wallet ? (account?.network ?? 'Wallet') : 'Reading only'
  const short = element('b', shortAddress(address))
  short.title = address
  place.replaceChildren(
    build('p', '', element('span', kind), short, account?.balance ? element('span', account.balance, 'balance') : false),
    button(example ? 'Close the example' : wallet ? 'Disconnect' : 'Forget it', 'plain', leave),
  )
}

/** A wallet with one amount to split and one that can come out, so the example shows both answers. */
function exampleAddress(): string {
  const now = nowSeconds()
  const score = (address: string): number => {
    const paidIn = deposits(snapshot.flows, address).filter((flow) => tokenOf(flow))
    return new Set(paidIn.map((flow) => readDeposit(snapshot.flows, flow, now).advice).filter((advice) => advice !== 'out' && advice !== 'hold')).size * 10 - paidIn.length
  }
  const addresses = [...new Set(walletFlows.filter((flow) => flow.direction === 'deposit').map((flow) => flow.wallet))]
  return addresses.reduce((best, address) => (score(address) > score(best) ? address : best))
}

function drawScreen(): { node: HTMLElement; title: string } {
  const now = nowSeconds()
  const wanted = readScreen(location.hash)
  updatePayIn = null
  if (waiting && (subject || wanted.name === 'plan' || wanted.name === 'pay-in')) return { node: waitingScreen(impatient ? stopWaiting : null), title: 'Reading the newest deposits' }
  if (wanted.name === 'pay-in') {
    const { screen: node, update } = payInScreen(wanted.token, wanted.amount)
    updatePayIn = update
    return { node, title: 'Choose an amount to pay in' }
  }
  if (wanted.name === 'plan') {
    const deposit = snapshot.flows.find((flow) => flow.tx === wanted.tx && flow.kind === 'wallet' && flow.direction === 'deposit')
    if (deposit && tokenOf(deposit) && (!subject || subject.address === deposit.wallet)) {
      subject ??= { address: deposit.wallet, wallet: null, example: false }
      drawAccount()
      return { node: planScreen(deposit, { now, example: subject.example, redraw, leave }), title: 'Your plan' }
    }
  }
  if (subject) {
    const node = paymentsScreen(subject, { leave, refresh: () => void refresh(), now, marked })
    return { node, title: 'Your deposits' }
  }
  const node = startScreen({
    connected: (option, address) => {
      look({ address, wallet: option.id, example: false })
      void useWallet(option, address)
      go('#payments')
    },
    found: (address, tx) => {
      look({ address, wallet: null, example: false }, tx)
      go('#payments')
    },
    settled: async () => {
      await Promise.race([refresh(), new Promise((resolve) => setTimeout(resolve, PATIENCE))])
      return isCurrent()
    },
    example: () => {
      look({ address: exampleAddress(), wallet: null, example: true })
      go('#payments')
    },
  })
  return { node, title: 'Check your deposits' }
}

/** Puts the warning about an old record on a screen, or takes it off, without touching what the visitor typed. */
function warn(node: Element): void {
  node.querySelector(':scope > .stale')?.remove()
  const warning = node.matches('.start, .waiting') ? null : staleWarning()
  if (warning) node.prepend(build('div', 'stale', element('p', warning), button('Try again', 'light', () => void refresh())))
}

/** The screen for the address bar, or a way out when drawing it fails. */
function draw(): { node: HTMLElement; title: string } {
  try {
    const drawn = drawScreen()
    warn(drawn.node)
    return drawn
  } catch (error) {
    return broken(error)
  }
}

function broken(error: unknown): { node: HTMLElement; title: string } {
  console.error(error)
  return { node: brokenScreen(leave), title: 'Something went wrong' }
}

function stopWaiting(): void {
  if (!waiting) return
  waiting = false
  show()
}

function show(): void {
  const held = screen.contains(document.activeElement)
  const { node, title } = draw()
  document.title = `${title}: Blendcheck`
  screen.replaceChildren(node)
  if (held) screen.focus({ preventScroll: true })
  appear(node.children, 60)
  scrollTo(0, 0)
}

/** Draws the same screen again with newer data, and puts the focus back where it was. */
function redraw(): void {
  const active = document.activeElement
  const key = active instanceof HTMLElement && screen.contains(active) ? active.dataset['key'] : undefined
  const lost = active !== null && screen.contains(active)
  const { node, title } = draw()
  document.title = `${title}: Blendcheck`
  screen.replaceChildren(node)
  if (!lost) return
  const again = key ? screen.querySelector<HTMLElement>(`[data-key="${key}"]`) : null
  ;(again ?? screen).focus({ preventScroll: true })
}

function listen(): void {
  addEventListener('hashchange', () => {
    show()
    screen.focus({ preventScroll: true })
  })
  let asked = false
  byId('refresh').addEventListener('click', () => {
    asked = true
    void refresh()
  })

  let drawnBlock = snapshot.lastBlock
  followRecord((state) => {
    byId('record').textContent = describeRecord(state)
    const again = byId<HTMLButtonElement>('refresh')
    again.disabled = state === 'reading'
    const upToDate = asked && state === 'current'
    again.textContent = state === 'behind' ? 'Try again' : upToDate ? 'Up to date' : 'Check again'
    if (upToDate) setTimeout(() => (again.textContent = 'Check again'), 3000)
    if (state !== 'reading') asked = false
    if (waiting) {
      if (state === 'reading') return
      drawnBlock = snapshot.lastBlock
      if (screen.querySelector('#who')) waiting = false
      else stopWaiting()
      return
    }
    const warned = screen.querySelector('.stale') !== null
    const due = !screen.querySelector('.start, .waiting') && staleWarning() !== null
    if (snapshot.lastBlock === drawnBlock && warned === due) return
    drawnBlock = snapshot.lastBlock
    if (updatePayIn) {
      updatePayIn()
      warn(screen.firstElementChild!)
    }
    // The start screen shows nothing from the record, and may be holding half an address.
    else if (!screen.querySelector('#who')) redraw()
  })
}

function fail(reason: unknown): void {
  const { node, title } = broken(reason)
  document.title = `${title}: Blendcheck`
  screen.replaceChildren(node)
  screen.focus({ preventScroll: true })
}
addEventListener('error', ({ error, filename }) => {
  // Extensions raise errors here too. Only the page's own files count.
  if (error instanceof Error && filename.startsWith(location.origin)) fail(error)
})

// The stored record is taken up while listening starts, so nothing may be drawn before its age is known.
waiting = true
listen()
waiting = !isFresh()
setTimeout(() => {
  impatient = true
  if (waiting && !screen.querySelector('#who')) show()
}, PATIENCE)
show()
drawAccount()
findWallets(() => {
  void reconnect()
  // Drawing again would drop the button that waits for the wallet's answer.
  if (screen.querySelector('.wallets button:disabled')) return
  const typed = screen.querySelector<HTMLInputElement>('#who')
  if (typed && !typed.value && document.activeElement !== typed) redraw()
})
