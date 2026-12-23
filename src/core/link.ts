import { isValidPayAddress } from '@anomaorg/anoma-app-sdk'
import bs58 from 'bs58'
import { APP_URL } from './app.ts'

export const APP_REQUEST_URL = `${APP_URL}pay/`

/**
 * AnomaPay request link: base58 of the pay address bytes followed by "bsc:<symbol>|<amount>".
 * Format read from the anomapay.app bundle; it is unsigned. On 2026-12-23 the live app opened one as "Pay the requested amount".
 */
export function requestLink(payAddress: string, symbol: string, amount: string): string | null {
  const address = payAddress.trim()
  if (!isValidPayAddress(address)) return null
  const bytes = bs58.decode(address)
  const tail = new TextEncoder().encode(`bsc:${symbol.toLowerCase()}|${amount}`)
  return APP_REQUEST_URL + bs58.encode(new Uint8Array([...bytes, ...tail]))
}
