import { isSnapshot, readNewer } from '../core/live.ts'
import type { Snapshot } from '../core/types.ts'
import { moment, snapshot, tokenAddresses, useSnapshot } from './data.ts'

/** A copy of the record that a scheduled job refreshes several times a day. */
const PUBLISHED = 'https://irham3.github.io/blendcheck/flows.json'
const STORED = 'blendcheck:record'
/** How often an open page looks for newer payments. */
const EVERY = 5 * 60_000

export type RecordState = 'reading' | 'current' | 'behind'
type Listener = (state: RecordState) => void

const listeners = new Set<Listener>()
let state: RecordState = 'reading'
let running: Promise<void> | null = null
let lastRead = 0

function adopt(candidate: unknown): boolean {
  if (!isSnapshot(candidate) || candidate.lastBlock <= snapshot.lastBlock) return false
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
  tell('reading')
  if (await adoptPublished()) tell('reading')
  try {
    await readNewer(snapshot, tokenAddresses, (next) => {
      useSnapshot(next)
      keep(next)
      tell('reading')
    })
    lastRead = Date.now()
    tell('current')
  } catch {
    tell('behind')
  }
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
  const until = `${moment(snapshot.updatedAt)} UTC`
  if (now === 'reading') return `Reading the newest payments. So far up to ${until}`
  return now === 'current' ? `Public record read up to ${until}` : `The newest payments could not be read. This is the record up to ${until}`
}
