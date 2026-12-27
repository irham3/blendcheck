import { afterEach, describe, expect, it, vi } from 'vitest'
import { calendarFile } from '../src/core/calendar.ts'
import { ERC20_FORWARDER, PAID_IN_TOPIC } from '../src/core/chain.ts'
import { continues, isSnapshot, readNewer } from '../src/core/live.ts'
import { pieceState, readDeposit, schedule, takeOut } from '../src/core/plan.ts'
import { movedTo, readScreen } from '../src/core/routes.ts'
import type { Flow, Snapshot } from '../src/core/types.ts'

const TOKEN = '0x55d398326f99059ff775485246999027b3197955'
const DAY = 86_400
const NOW = 100 * DAY
const paid = (wallet: string, amount: number, daysAgo: number): Flow => ({
  tx: `0x${wallet}`, block: 1, time: NOW - daysAgo * DAY, token: TOKEN, direction: 'deposit', amount: String(amount), wallet, kind: 'wallet',
})
/** Six wallets that paid in 10, the last four within three days. */
const crowd = [paid('a', 10, 9), paid('b', 10, 8), paid('c', 10, 3), paid('d', 10, 3), paid('e', 10, 2), paid('f', 10, 1)]

describe('deposit advice', () => {
  const advice = (own: Flow): string => readDeposit([...crowd, own], own, NOW).advice

  it('needs both a shared amount and wallets that came after', () => {
    expect(advice(paid('me', 10, 5))).toBe('ready')
    expect(advice(paid('me', 10, 0))).toBe('wait')
  })

  it('splits an odd amount into shared ones, and holds when nothing smaller is shared', () => {
    const odd = readDeposit([...crowd, paid('me', 34, 5)], paid('me', 34, 5), NOW)
    expect(odd.advice).toBe('split')
    expect(odd.split.parts.map((part) => part.amount)).toEqual([10n, 10n, 10n])
    expect(odd.split.rest).toBe(4n)
    expect(advice(paid('me', 7, 5))).toBe('hold')
  })

  it('notices that the wallet already took the same amount out', () => {
    const own = paid('me', 10, 5)
    expect(readDeposit([...crowd, own, { ...own, direction: 'withdraw', time: NOW }], own, NOW).advice).toBe('out')
  })
})

describe('plan', () => {
  it('spaces the pieces by two to five days and starts when there is company', () => {
    const own = paid('me', 34, 0)
    const dates = schedule([...crowd, own], own, [10n, 10n], NOW, () => 0.99).map((piece) => (piece.date - NOW) / DAY)
    expect(dates).toEqual([3, 8])
  })

  it('opens one piece at a time', () => {
    const pieces = [{ amount: '10', date: NOW + DAY }, { amount: '10', date: NOW + 4 * DAY }]
    const enough = { joined: 4, expected: NOW }
    expect(pieceState(pieces, 0, enough, NOW)).toBe('ready')
    expect(pieceState(pieces, 0, { joined: 1, expected: null }, NOW)).toBe('scheduled')
    expect(pieceState(pieces, 0, { joined: 1, expected: null }, NOW + 2 * DAY)).toBe('waiting')
    expect(pieceState(pieces, 1, enough, NOW + 9 * DAY)).toBe('later')
    expect(pieceState([{ ...pieces[0]!, takenAt: NOW }, pieces[1]!], 1, enough, NOW)).toBe('scheduled')
  })
})

describe('a late withdrawal', () => {
  it('pushes the next ones back, so two never leave on the same day', () => {
    const pieces = [{ amount: '10', date: NOW }, { amount: '10', date: NOW + 2 * DAY }, { amount: '10', date: NOW + 5 * DAY }]
    const late = takeOut(pieces, 0, NOW + 4 * DAY)
    expect(late.slice(1).map((piece) => (piece.date - NOW) / DAY)).toEqual([6, 9])
    expect(pieceState(late, 1, { joined: 9, expected: NOW }, NOW + 4 * DAY)).toBe('scheduled')
    expect(takeOut(pieces, 0, NOW).slice(1)).toEqual(pieces.slice(1))
  })
})

describe('links', () => {
  it('sends moved sections to the app and leaves the rest alone', () => {
    expect(movedTo('#split')).toBe('./app')
    expect(movedTo('#request')).toBe('./app#pay-in')
    expect(movedTo('#limits')).toBeNull()
    expect(movedTo('#token=USDT&direction=withdraw&amount=7.42')).toBeNull()
  })

  it('opens the right screen from a fragment', () => {
    const tx = `0x${'ab'.repeat(32)}`
    expect(readScreen(`#plan=${tx}`)).toEqual({ name: 'plan', tx })
    expect(readScreen('#token=USDT&direction=deposit&amount=3')).toEqual({ name: 'pay-in', token: 'USDT', amount: '3' })
    expect(readScreen('#plan=broken')).toEqual({ name: 'start' })
  })
})

it('keeps amounts and wallets out of the calendar file', () => {
  const file = calendarFile([NOW, NOW + DAY], 'https://example.test/app', NOW)
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(file).not.toMatch(/USDT|0x/)
})

it('refuses a record that is shorter or ahead of the chain', () => {
  const known: Snapshot = { updatedAt: 1000, lastBlock: 100, flows: [] }
  expect(continues(known, { ...known, updatedAt: 1100, lastBlock: 300 })).toBe(true)
  expect(continues(known, { ...known, updatedAt: 1100, lastBlock: 9_000_000 })).toBe(false)
  expect(continues({ ...known, flows: [{} as Flow] }, { ...known, updatedAt: 1100, lastBlock: 300 })).toBe(false)
})

describe('live read', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('appends newer events and survives a node that refuses a call', async () => {
    const topic = (address: string): string => `0x${address.slice(2).padStart(64, '0')}`
    const wallet = `0x${'1'.repeat(40)}`
    const log = {
      address: ERC20_FORWARDER, topics: [PAID_IN_TOPIC, topic(TOKEN), topic(wallet)], data: '0xa',
      transactionHash: `0x${'2'.repeat(64)}`, blockNumber: '0x65', blockTimestamp: '0x10',
    }
    const answers: Record<string, unknown> = { eth_blockNumber: '0x12c', eth_getLogs: [log], eth_getBlockByNumber: { timestamp: '0x20' } }
    let calls = 0
    vi.stubGlobal('fetch', async (_node: string, init: { body: string }) => {
      const { method } = JSON.parse(init.body) as { method: string }
      return Response.json(calls++ === 1 ? { error: { message: 'range' } } : { result: answers[method] })
    })
    const saved: Snapshot[] = []
    await readNewer({ updatedAt: 1, lastBlock: 100, flows: [] }, new Set([TOKEN]), (snapshot) => saved.push(snapshot))
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ updatedAt: 32, lastBlock: 200, flows: [{ wallet, amount: '10', direction: 'deposit', block: 101 }] })
    expect(isSnapshot(saved[0])).toBe(true)
    expect(isSnapshot({ ...saved[0], flows: [{ amount: '<b>' }] })).toBe(false)
  })
})
