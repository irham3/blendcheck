import { readDeposit, schedule, type DepositReading } from '../core/plan.ts'
import { snapshot, tokenOf, walletFlows, withSymbol } from './data.ts'
import { crowdFor, groupByAmount } from '../core/crowd.ts'
import { build, byId, element } from './dom.ts'
import { crowdOf, dayName, sharedBy } from '../app/words.ts'

const FEW_DAYS = 0.5
const fewest = ({ split }: DepositReading): number => Math.min(...split.parts.map((part) => part.depositors))

/** The plan the app would give for a real public deposit, so the visitor sees what they leave with. */
export function showSample(): void {
  const now = Math.floor(Date.now() / 1000)
  const best = walletFlows
    .filter((flow) => flow.direction === 'deposit' && tokenOf(flow))
    .map((flow) => readDeposit(snapshot.flows, flow, now))
    .filter(({ advice, split }) => advice === 'split' && split.rest === 0n)
    .sort((a, b) => fewest(b) - fewest(a) || b.split.parts.length - a.split.parts.length || b.deposit.time - a.deposit.time)[0]
  byId('sample').hidden = !best
  if (!best) return
  const token = tokenOf(best.deposit)!
  const groups = groupByAmount(snapshot.flows, best.deposit.token)
  const pieces = schedule(snapshot.flows, best.deposit, best.split.parts.map((part) => part.amount), now, () => FEW_DAYS)
  const rows = pieces.map((piece) => {
    const wallets = crowdFor(groups, BigInt(piece.amount)).depositors
    const date = dayName(piece.date)
    return build('li', '', element('b', withSymbol(BigInt(piece.amount), token)), build('span', 'w', crowdOf(wallets), sharedBy(wallets)), element('time', date === 'today' ? 'Today' : date))
  })
  byId('sample').replaceChildren(build('h3', '', `Plan for a ${withSymbol(BigInt(best.deposit.amount), token)} deposit`), build('ol', '', ...rows), element('p', "Example from a stranger's public deposit"))
}
