import type { Flow } from './types.ts'

/** Finds a transaction hash in pasted text, such as a bare hash or a BscScan address. */
export const transactionHash = (text: string): string | null => /(?:^|\/)(0x[0-9a-f]{64})(?![0-9a-f])/i.exec(text.trim())?.[1]?.toLowerCase() ?? null

/** The wallet deposit made in a transaction. Null when the data has none, for example for a swap or a withdrawal. */
export const ownDeposit = (flows: readonly Flow[], hash: string): Flow | null => flows.find((flow) => flow.tx === hash && flow.kind === 'wallet' && flow.direction === 'deposit') ?? null
