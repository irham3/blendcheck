import type { Flow } from './types.ts'

/** Finds a transaction hash in pasted text, such as a bare hash or a BscScan address. */
export const transactionHash = (text: string): string | null => /(?:^|\/)(0x[0-9a-f]{64})(?![0-9a-f])/i.exec(text.trim())?.[1]?.toLowerCase() ?? null

export interface OwnDeposit {
  deposit: Flow
  /** Other wallets that put in the same figure after this deposit. */
  joinedSince: number
  /** Withdrawals of the same figure after this deposit. */
  takenSince: number
}

/** What has happened around one deposit since it was made. Null when the transaction is not a wallet deposit in the data. */
export function ownDeposit(flows: readonly Flow[], hash: string): OwnDeposit | null {
  const deposit = flows.find((flow) => flow.tx === hash && flow.kind === 'wallet' && flow.direction === 'deposit')
  if (!deposit) return null
  const later = flows.filter((flow) => flow.kind === 'wallet' && flow.token === deposit.token && flow.amount === deposit.amount && flow.time > deposit.time)
  return {
    deposit,
    joinedSince: new Set(later.filter((flow) => flow.direction === 'deposit' && flow.wallet !== deposit.wallet).map((flow) => flow.wallet)).size,
    takenSince: later.filter((flow) => flow.direction === 'withdraw').length,
  }
}
