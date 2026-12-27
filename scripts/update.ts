// Reads AnomaPay forwarder events from public BNB Chain nodes and appends them to data/flows.json.
// No API key. Run: npm run data:update
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { FIRST_BLOCK } from '../src/core/chain.ts'
import { readNewer } from '../src/core/live.ts'
import type { Snapshot, Token } from '../src/core/types.ts'

const FILE = new URL('../data/flows.json', import.meta.url)
const read = <T>(file: URL): T => JSON.parse(readFileSync(file, 'utf8')) as T
const tokens = new Set(read<Token[]>(new URL('../data/tokens.json', import.meta.url)).map((token) => token.address))
const previous: Snapshot = existsSync(FILE) ? read<Snapshot>(FILE) : { updatedAt: 0, lastBlock: FIRST_BLOCK - 1, flows: [] }

// Saved after every step, so a run that is cut short resumes where it stopped.
await readNewer(previous, tokens, (snapshot) => {
  const temporary = new URL('../data/flows.tmp', import.meta.url)
  writeFileSync(temporary, `${JSON.stringify(snapshot)}\n`)
  renameSync(temporary, FILE)
  console.log(`${snapshot.flows.length} flows up to block ${snapshot.lastBlock}, ${new Date(snapshot.updatedAt * 1000).toISOString()}`)
})
