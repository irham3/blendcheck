import { formatUnits, parseUnits } from 'viem'

/** Parses what a person typed into base units. Returns null for anything that is not a positive amount. */
export function parseAmount(text: string, decimals: number): bigint | null {
  const value = text.trim().replace(',', '.')
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(value)) return null
  if ((value.split('.')[1]?.length ?? 0) > decimals) return null
  const units = parseUnits(value, decimals)
  return units > 0n ? units : null
}

export const formatAmount = (units: bigint, decimals: number): string => formatUnits(units, decimals)
