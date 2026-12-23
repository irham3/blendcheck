import { createUserKeyring, getPayAddressFromKeyring } from '@anomaorg/anoma-app-sdk'
import bs58 from 'bs58'
import { describe, expect, it } from 'vitest'
import { parseAmount } from '../src/core/amount.ts'
import { CALL_FORWARDER, ERC20_FORWARDER, LEGACY_FORWARDER, TRANSFER_TOPIC } from '../src/core/chain.ts'
import { crowdFor, groupByAmount, nearestDeposit, levelFor, splitIntoPopular, exposedPair } from '../src/core/crowd.ts'
import { decodeFlow } from '../src/core/decode.ts'
import { APP_REQUEST_URL, requestLink } from '../src/core/link.ts'
import { actionLink } from '../src/core/app.ts'
import { ownDeposit, transactionHash } from '../src/core/own.ts'
import { hoursForCompany, joinedSince, rushedWithdrawals } from '../src/core/timing.ts'
import type { Flow } from '../src/core/types.ts'

const TOKEN = '0x55d398326f99059ff775485246999027b3197955'
const flow = (wallet: string, amount: string, extra: Partial<Flow> = {}): Flow => ({
  tx: '0x1', block: 1, time: 1, token: TOKEN, direction: 'deposit', amount, wallet, kind: 'wallet', ...extra,
})

describe('crowd', () => {
  const groups = groupByAmount(
    [
      flow('a', '10'),
      flow('a', '10'),
      flow('b', '10'),
      flow('c', '3'),
      flow('d', '3'),
      flow('e', '10', { direction: 'withdraw' }),
      flow('f', '10', { kind: 'swap' }),
      flow('g', '10', { token: '0xother' }),
    ],
    TOKEN,
  )

  it('counts wallets, not transfers, and ignores swaps and other tokens', () => {
    expect(crowdFor(groups, 10n)).toMatchObject({ depositors: 2, deposits: 3, withdrawals: 1 })
    expect(crowdFor(groups, 7n).depositors).toBe(0)
  })

  it('grades an amount by who could be behind it', () => {
    expect(levelFor('deposit', 0)).toBe('alone')
    expect(levelFor('withdraw', 0)).toBe('unmatched')
    expect(levelFor('withdraw', 1)).toBe('one')
    expect(levelFor('withdraw', 4)).toBe('thin')
    expect(levelFor('withdraw', 5)).toBe('crowd')
  })

  it('splits into shared amounts and keeps the rest shielded', () => {
    const split = splitIntoPopular(groups, 24n)
    expect(split.parts.map((part) => part.amount)).toEqual([10n, 10n, 3n])
    expect(split.rest).toBe(1n)
  })
})

describe('input', () => {
  it('accepts amounts and rejects everything else', () => {
    expect(parseAmount(' 1,5 ', 18)).toBe(1_500_000_000_000_000_000n)
    for (const bad of ['', '0', '-1', '1e3', 'abc', '1.0000001']) expect(parseAmount(bad, 6)).toBeNull()
  })
})

describe('decode', () => {
  const topic = (address: string) => `0x${address.slice(2).padStart(64, '0')}`
  const user = '0x1111111111111111111111111111111111111111'
  const log = (from: string, to: string) => ({
    address: TOKEN, topics: [TRANSFER_TOPIC, topic(from), topic(to)], data: '0x0a', transactionHash: '0x2',
  })

  it('reads direction and marks swap legs', () => {
    const tokens = new Set([TOKEN])
    expect(decodeFlow(log(user, ERC20_FORWARDER), 1, 2, tokens)).toMatchObject({ direction: 'deposit', wallet: user, amount: '10', kind: 'wallet' })
    expect(decodeFlow(log(ERC20_FORWARDER, CALL_FORWARDER), 1, 2, tokens)).toMatchObject({ direction: 'withdraw', kind: 'swap' })
    expect(decodeFlow(log(user, user), 1, 2, tokens)).toBeNull()
  })
})

describe('chain constants', () => {
  it('are well-formed addresses', () => {
    for (const address of [ERC20_FORWARDER, CALL_FORWARDER, LEGACY_FORWARDER]) expect(address).toMatch(/^0x[0-9a-f]{40}$/)
  })
})

describe('request link', () => {
  it('encodes address plus token and amount, and refuses a bad address', () => {
    const address = getPayAddressFromKeyring(createUserKeyring(new Uint8Array(32).fill(7)))
    const link = requestLink(address, 'USDT', '10')!
    const bytes = bs58.decode(link.slice(APP_REQUEST_URL.length))
    expect(bs58.encode(bytes.slice(0, 135))).toBe(address)
    expect(new TextDecoder().decode(bytes.slice(135))).toBe('bsc:usdt|10')
    expect(requestLink(`${address}1`, 'USDT', '10')).toBeNull()
  })
})

describe('own deposit', () => {
  const hash = `0x${'ab'.repeat(32)}`
  it('reads a hash from a BscScan address and finds the deposit', () => {
    expect(transactionHash(`https://bscscan.com/tx/${hash.toUpperCase().replace('0X', '0x')}`)).toBe(hash)
    expect(transactionHash(`${hash}00`)).toBeNull()
    const flows = [
      flow('z', '5', { time: 0 }),
      flow('a', '5', { tx: hash }),
      flow('a', '5', { time: 2 }),
      flow('b', '5', { time: 3 }),
      flow('c', '5', { time: 4, direction: 'withdraw' }),
    ]
    expect(ownDeposit(flows, hash)?.wallet).toBe('a')
    expect(ownDeposit([flow('a', '5', { tx: hash, direction: 'withdraw' })], hash)).toBeNull()
  })

  it('opens the AnomaPay screen for the chosen direction', () => {
    expect(actionLink('withdraw', 'USDT')).toBe('https://anomapay.app/personal/withdraw?token=bsc%3Ausdt')
  })
})

describe('nearestDeposit', () => {
  const groups = groupByAmount([flow('a', '200'), flow('b', '201'), flow('c', '300', { direction: 'withdraw' })], TOKEN)

  it('pairs a withdrawal with the closest deposit up to 1% larger, and nothing else', () => {
    expect(nearestDeposit(groups, 199n)?.amount).toBe(200n)
    expect(nearestDeposit(groups, 198n)?.amount).toBe(200n)
    expect(nearestDeposit(groups, 197n)).toBeNull()
    expect(nearestDeposit(groups, 299n)).toBeNull()
    expect(nearestDeposit(groups, 202n)).toBeNull()
  })
})

describe('timing', () => {
  const HOUR = 3600
  const flows = [
    flow('a', '5', { time: 10 * HOUR }),
    flow('b', '9', { time: 11 * HOUR }),
    flow('b', '9', { time: 12 * HOUR }),
    flow('c', '4', { time: 12 * HOUR }),
    flow('d', '5', { time: 13 * HOUR, kind: 'swap' }),
    flow('x', '5', { time: 10.5 * HOUR, direction: 'withdraw' }),
    flow('y', '3', { time: 12.5 * HOUR, direction: 'withdraw' }),
    flow('z', '3', { time: 20 * HOUR, direction: 'withdraw' }),
  ]

  it('counts other wallets that later paid in enough, once each', () => {
    expect(joinedSince(flows, TOKEN, 5n, 10 * HOUR)).toBe(1)
    expect(joinedSince(flows, TOKEN, 4n, 10 * HOUR, 'c')).toBe(1)
    expect(joinedSince(flows, TOKEN, 5n, 12 * HOUR)).toBe(0)
  })

  it('finds how far back company reaches, and the withdrawals time alone gives away', () => {
    expect(hoursForCompany(flows, TOKEN, 5n, 14 * HOUR, 2)).toBe(4)
    expect(hoursForCompany(flows, TOKEN, 5n, 14 * HOUR, 3)).toBeNull()
    expect(rushedWithdrawals(flows)).toEqual({ rushed: 2, single: 1 })
  })
})

describe('exposedPair', () => {
  const flow = (direction: 'deposit' | 'withdraw', wallet: string, time: number) => ({ tx: `${time}`, block: time, time, token: 't', direction, amount: '7', wallet, kind: 'wallet' as const })

  it('pairs a lone deposit with a later withdrawal only', () => {
    expect(exposedPair([flow('deposit', 'a', 1), flow('withdraw', 'b', 2)], 't')).not.toBeNull()
    expect(exposedPair([flow('deposit', 'a', 1), flow('deposit', 'c', 2), flow('withdraw', 'b', 3)], 't')).toBeNull()
  })
})
