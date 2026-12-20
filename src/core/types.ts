export type Direction = 'deposit' | 'withdraw'
export type FlowKind = 'wallet' | 'swap' | 'migration'

export interface Flow {
  tx: string
  block: number
  /** Unix seconds. */
  time: number
  token: string
  direction: Direction
  /** Token base units as a decimal string. */
  amount: string
  /** The public address on the other side of the transfer. */
  wallet: string
  kind: FlowKind
}

export interface Snapshot {
  updatedAt: number
  lastBlock: number
  flows: Flow[]
}

export interface Token {
  symbol: string
  decimals: number
  address: string
}
