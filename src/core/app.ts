import type { Direction } from './types.ts'

export const APP_URL = 'https://anomapay.app/personal/'

/**
 * AnomaPay's own withdraw or deposit screen with the token chosen. The app takes no amount in the address.
 * Read from the anomapay.app bundle on 2026-12-23. The screen needs a login.
 */
export const actionLink = (direction: Direction, symbol: string): string => `${APP_URL}${direction}?token=${encodeURIComponent(`bsc:${symbol.toLowerCase()}`)}`
