/** Read-only use of a browser wallet: it is asked for an address, the network and a balance, never for a signature. */

interface Provider {
  request(call: { method: string; params?: unknown[] }): Promise<unknown>
  on?(event: string, listener: (value: unknown) => void): void
  removeListener?(event: string, listener: (value: unknown) => void): void
}

export interface WalletOption {
  /** Reverse domain name the wallet announces, used to find it again after a reload. */
  id: string
  name: string
  provider: Provider
}

export interface Account {
  address: string
  network: string
  /** Null when the wallet is on another network or did not answer. */
  balance: string | null
}

const BNB_CHAIN = 56
const FALLBACK_ID = 'window.ethereum'
const options = new Map<string, WalletOption>()

interface Announcement {
  info?: { rdns?: unknown; name?: unknown }
  provider?: Provider
}

/** Collects the wallets installed in this browser (EIP-6963), and calls `changed` when one shows up. */
export function findWallets(changed: () => void): void {
  addEventListener('eip6963:announceProvider', (event) => {
    const { info, provider } = (event as CustomEvent<Announcement>).detail ?? {}
    if (typeof info?.rdns !== 'string' || typeof info.name !== 'string' || !provider) return
    options.delete(FALLBACK_ID)
    options.set(info.rdns, { id: info.rdns, name: info.name.slice(0, 40), provider })
    changed()
  })
  dispatchEvent(new Event('eip6963:requestProvider'))
  const injected = (window as { ethereum?: Provider }).ethereum
  if (options.size === 0 && injected) {
    options.set(FALLBACK_ID, { id: FALLBACK_ID, name: 'your wallet', provider: injected })
    changed()
  }
}

export const wallets = (): WalletOption[] => [...options.values()]
export const walletById = (id: string): WalletOption | undefined => options.get(id)

export const isAddress = (text: unknown): text is string => typeof text === 'string' && /^0x[0-9a-f]{40}$/i.test(text)

/** A wallet window can be closed without an answer. After this long the page stops waiting for one. */
const ANSWER_LIMIT = 90_000
const QUIET_LIMIT = 8000

function ask({ provider }: WalletOption, method: string, limit: number, params?: unknown[]): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${method}: no answer`)), limit)
    provider
      .request(params ? { method, params } : { method })
      .then(resolve, reject)
      .finally(() => clearTimeout(timer))
  })
}

const firstAddress = (accounts: unknown): string | null => {
  const first: unknown = Array.isArray(accounts) ? accounts[0] : null
  return isAddress(first) ? first.toLowerCase() : null
}

export const connect = async (option: WalletOption): Promise<string | null> => firstAddress(await ask(option, 'eth_requestAccounts', ANSWER_LIMIT))

/** The address the wallet already shares with this page, without opening the wallet. */
export const sharedAddress = async (option: WalletOption): Promise<string | null> => firstAddress(await ask(option, 'eth_accounts', QUIET_LIMIT))

/** The wallet asks its own node, so no other service sees the address. */
export async function describeAccount(option: WalletOption, address: string): Promise<Account> {
  const chain = Number(await ask(option, 'eth_chainId', QUIET_LIMIT))
  if (chain !== BNB_CHAIN) return { address, network: 'Another network', balance: null }
  const wei = await ask(option, 'eth_getBalance', QUIET_LIMIT, [address, 'latest']).catch(() => null)
  const balance = typeof wei === 'string' && /^0x[0-9a-f]+$/i.test(wei) ? `${(Number(BigInt(wei)) / 1e18).toFixed(4)} BNB` : null
  return { address, network: 'BNB Chain', balance }
}

/** Follows account and network changes. Returns a function that stops following. */
export function follow({ provider }: WalletOption, accountChanged: (address: string | null) => void, networkChanged: () => void): () => void {
  const accounts = (value: unknown): void => accountChanged(firstAddress(value))
  provider.on?.('accountsChanged', accounts)
  provider.on?.('chainChanged', networkChanged)
  return () => {
    provider.removeListener?.('accountsChanged', accounts)
    provider.removeListener?.('chainChanged', networkChanged)
  }
}
