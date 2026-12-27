import { transactionHash } from '../core/own.ts'
import type { Flow } from '../core/types.ts'
import { moment, snapshot, walletFlows } from '../ui/data.ts'
import { build, button, element, link } from '../ui/dom.ts'
import { stepOf } from './words.ts'
import { connect, isAddress, wallets, type WalletOption } from './wallet.ts'

const SUBMIT = 'Check my deposits'

export interface StartActions {
  connected(option: WalletOption, address: string): void
  /** An address, or the wallet behind a pasted payment. */
  found(address: string, tx: string | null): void
  /** Whether the newest deposits are in. False when they could not be read, or not soon enough. */
  settled(): Promise<boolean>
  example(): void
}

/** Explains why a pasted hash leads to no payment in. */
function hashProblem(match: Flow | undefined): string {
  if (match?.kind === 'swap') return 'That payment went through a swap inside AnomaPay, so its amount says nothing about your wallet. Paste your wallet address instead'
  if (match) return 'That transaction took money out. Paste the one that paid it in, or your wallet address'
  return `No AnomaPay deposit has that hash up to ${moment(snapshot.updatedAt)} UTC. A new one shows up here after a few minutes`
}

/** The code wallets use when the visitor says no, which is not a fault (EIP-1193). */
const refused = (error: unknown): boolean => (error as { code?: unknown } | null)?.code === 4001

/** Reads what was pasted, or says what is wrong with it. */
export function readPasted(text: string, flows: readonly Flow[]): { address: string; tx: string | null } | { problem: string } {
  const pasted = text.trim()
  if (!pasted) return { problem: 'Paste a wallet address or a transaction hash first' }
  const tx = transactionHash(pasted)
  if (tx) {
    const match = flows.find((flow) => flow.tx === tx)
    return match?.kind === 'wallet' && match.direction === 'deposit' ? { address: match.wallet, tx } : { problem: hashProblem(match) }
  }
  const address = pasted.split('/').at(-1)!.replace(/[?#].*$/, '')
  if (isAddress(address)) return { address: address.toLowerCase(), tx: null }
  if (/^0x[0-9a-f]+(…|\.{2,})?([0-9a-f]+)?$/i.test(pasted) && pasted.length < 42) return { problem: 'Part of that address is missing. Copy the whole one from your wallet app, all 42 characters' }
  return { problem: 'That is not a wallet address or a transaction hash. An address starts with 0x and has 42 characters, a hash has 66' }
}

function walletButtons(actions: StartActions, problem: HTMLElement): HTMLElement {
  const row = build('div', 'wallets')
  row.append(
    ...wallets().map((option, index) => {
      const press = button(`Connect ${option.name}`, index === 0 ? 'you' : 'ghost', async () => {
        problem.textContent = ''
        press.disabled = true
        press.textContent = `Answer in ${option.name}`
        try {
          const address = await connect(option)
          // The visitor may have moved on with a pasted address while the wallet was open.
          if (!press.isConnected) return
          if (address) return actions.connected(option, address)
          problem.textContent = `${option.name} shared no address. Unlock it and try again, or paste your address below`
        } catch (error) {
          if (!refused(error)) console.warn(`${option.name}:`, error)
          problem.textContent = `${option.name} did not connect. Open it to see if it is waiting for you, then try again, or paste your address below`
        }
        press.disabled = false
        press.textContent = `Connect ${option.name}`
      })
      return press
    }),
  )
  return row
}

export function startScreen(actions: StartActions): HTMLElement {
  const hasWallet = wallets().length > 0
  const connectProblem = element('p', '', 'problem')
  connectProblem.setAttribute('role', 'alert')

  const input = element('input')
  input.id = 'who'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.placeholder = '0x…'
  input.setAttribute('aria-describedby', 'who-problem')
  const problem = element('p', '', 'problem')
  problem.id = 'who-problem'
  problem.setAttribute('role', 'alert')
  const submit = element('button', SUBMIT, `btn ${hasWallet ? 'light' : 'you'}`)
  submit.type = 'submit'
  const form = build('form', 'paste', input, submit)
  form.noValidate = true
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    let result = readPasted(input.value, snapshot.flows)
    // A hash can be newer than the record, so the read under way decides.
    if ('problem' in result && transactionHash(input.value.trim())) {
      submit.disabled = true
      submit.textContent = 'Reading the newest deposits'
      const complete = await actions.settled()
      submit.disabled = false
      submit.textContent = SUBMIT
      if (!form.isConnected) return
      result = readPasted(input.value, snapshot.flows)
      if ('problem' in result && !complete && !snapshot.flows.some((flow) => flow.tx === transactionHash(input.value.trim()))) {
        result = { problem: `That hash is not in the list up to ${moment(snapshot.updatedAt)} UTC, and newer deposits have not been read yet. Try again in a minute, or paste your wallet address` }
      }
    }
    if ('problem' in result) {
      problem.textContent = result.problem
      input.setAttribute('aria-invalid', 'true')
      input.focus()
      return
    }
    actions.found(result.address, result.tx)
  })
  input.addEventListener('input', () => {
    problem.textContent = ''
    input.removeAttribute('aria-invalid')
  })
  const label = element('label', hasWallet ? 'Or paste your wallet address, or the transaction hash of a deposit' : 'Paste your wallet address, or the transaction hash of a deposit')
  label.htmlFor = 'who'

  const panel = build(
    'section',
    'panel find',
    build('div', 'heading', stepOf(1, 'Find your deposits'), build('h1', '', 'Check your AnomaPay deposits'), element('p', 'You get the amounts to take out, with a day for each', 'lead')),
    hasWallet && walletButtons(actions, connectProblem),
    hasWallet && element('p', 'This shares your address with the page. It never asks for a signature', 'hint'),
    connectProblem,
    label,
    form,
    problem,
    !hasWallet && element('p', 'This browser has no wallet to connect, and none is needed. An address is enough', 'hint'),
    build(
      'div',
      'where',
      element('h2', 'Where your address goes'),
      element('p', 'It stays in this browser. The page downloads the whole public list from GitHub and public BNB Chain nodes, then looks for you in it here'),
    ),
  )
  const other = build(
    'section',
    'others',
    build('div', 'other', element('h2', 'I have not paid in yet'), element('p', 'Start with an amount many wallets already use, so taking it out later is harder to trace'), link('Choose an amount to pay in', './app#pay-in', 'btn light')),
    build(
      'div',
      'other',
      element('h2', 'Show me an example'),
      element('p', `The real public deposits of a wallet that is not yours, one of ${new Set(walletFlows.map((flow) => flow.wallet)).size} on the list`),
      button('Open the example', 'light', actions.example),
    ),
  )
  return build('div', 'start', panel, other)
}
