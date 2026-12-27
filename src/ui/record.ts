import { continues, isSnapshot, readNewer } from '../core/live.ts'
import type { Snapshot } from '../core/types.ts'
import { moment, plural, snapshot, tokenAddresses, useSnapshot } from './data.ts'

/** A copy of the record that a scheduled job refreshes several times a day. */
const PUBLISHED = 'https://irham3.github.io/blendcheck/flows.json'
const STORED = 'blendcheck:record'
/** How often an open page looks for newer payments. */
const EVERY = 5 * 60_000
/** Up to this age, in seconds, a record answers at once while newer blocks are read behind it. */
const FRESH = 15 * 60
const DAY = 86_400

export type RecordState = 'reading' | 'current' | 'behind'
type Listener = (state: RecordState) => void

const listeners = new Set<Listener>()
let state: RecordState = 'reading'
let running: Promise<void> | null = null
let lastRead = 0
/** How far the read under way has come. The record itself changes only when the read ends, so no count is ever half done. */
let readUpTo = snapshot.updatedAt

function adopt(candidate: unknown): boolean {
  if (!isSnapshot(candidate) || !continues(snapshot, candidate)) return false
  useSnapshot(candidate)
  return true
}

function keep(next: Snapshot): void {
  try {
    localStorage.setItem(STORED, JSON.stringify(next))
  } catch {
    // Storage is full or blocked. The next visit then reads a little more.
  }
}

function adoptStored(): void {
  try {
    adopt(JSON.parse(localStorage.getItem(STORED) ?? 'null'))
  } catch {
    // Unreadable or blocked storage: the record that came with the page is used.
  }
}

async function adoptPublished(): Promise<boolean> {
  try {
    const response = await fetch(PUBLISHED, { signal: AbortSignal.timeout(8000), cache: 'no-cache' })
    return response.ok && adopt(await response.json())
  } catch {
    // The nodes can still fill the gap.
    return false
  }
}

function tell(next: RecordState): void {
  state = next
  for (const listener of listeners) listener(next)
}

async function read(): Promise<void> {
  readUpTo = snapshot.updatedAt
  tell('reading')
  if (await adoptPublished()) {
    readUpTo = snapshot.updatedAt
    tell('reading')
  }
  let furthest = snapshot
  let ended: RecordState = 'current'
  try {
    await readNewer(snapshot, tokenAddresses, (next) => {
      furthest = next
      keep(next)
      readUpTo = next.updatedAt
      tell('reading')
    })
    lastRead = Date.now()
  } catch (error) {
    console.warn('The newest blocks could not be read', error)
    ended = 'behind'
  }
  if (furthest !== snapshot) useSnapshot(furthest)
  // Nodes can agree on a head that is hours old. That read ended, but it is not current.
  if (!isFresh()) ended = 'behind'
  tell(ended)
}

const age = (): number => Date.now() / 1000 - snapshot.updatedAt
/** False while an answer would rest on a record that misses more than a few minutes. */
export const isFresh = (): boolean => age() <= FRESH

export const isCurrent = (): boolean => state === 'current'

/** What to know before relying on an answer, or null when the record is current. */
export function staleWarning(): string | null {
  if (isFresh()) return null
  const days = Math.floor(age() / DAY)
  const old = days > 0 ? `${plural(days, 'day')} old` : `from ${moment(snapshot.updatedAt)} UTC`
  return `The newest deposits and withdrawals are missing, so these answers are ${old}. ${days > 0 ? 'Do not take money out on them. Try again first' : 'Try again before you take money out'}`
}

/** Brings the record up to the newest blocks. Asking again while it reads joins the same read. */
export const refresh = (): Promise<void> => (running ??= read().finally(() => (running = null)))

/** Calls `listener` whenever more has been read or a read ended, and keeps the record fresh while the page is open. */
export function followRecord(listener: Listener): void {
  listeners.add(listener)
  if (listeners.size > 1) {
    listener(state)
    return
  }
  adoptStored()
  void refresh()
  const refreshIfOld = (): void => {
    if (!document.hidden && Date.now() - lastRead >= EVERY) void refresh()
  }
  setInterval(refreshIfOld, 60_000)
  document.addEventListener('visibilitychange', refreshIfOld)
}

export function describeRecord(now: RecordState): string {
  const until = `${moment(now === 'reading' ? readUpTo : snapshot.updatedAt)} UTC`
  if (now === 'reading') return `Reading the newest deposits. So far up to ${until}`
  return now === 'current' ? `Public record read up to ${until}` : `The newest deposits could not be read. This is the record up to ${until}`
}
