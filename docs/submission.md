# AnomaPay track: criteria and where each is met

<img src="brand/anomapay-plate.svg" height="26" alt="" align="center" /> Uses [AnomaPay](https://anomapay.app/) &nbsp; <picture><source media="(prefers-color-scheme: dark)" srcset="../public/brand/partners/bnb-chain-logo.svg" /><img src="../public/brand/partners/bnb-chain-logo-black.svg" height="20" alt="Built on BNB Chain" align="center" /></picture>

Read again on the [hackathon page](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) on 23 December 2026. The criteria are marked provisional and carry no weights.

| Criterion | Where it is met | State |
|---|---|---|
| AnomaPay integration or use: show how the entry puts AnomaPay to use or helps users adopt it | [The app](https://blendcheck.pages.dev/app) finds a wallet's own payments into AnomaPay from its forwarder's live events ([live.ts](../src/core/live.ts)), plans how each comes out ([plan.ts](../src/core/plan.ts)) and opens AnomaPay's withdraw or deposit screen for each amount ([anomapay.ts](../src/app/anomapay.ts)). Payment requests are built with the AnomaPay SDK ([link.ts](../src/core/link.ts)) | Met, with a limit. The live app opened a request as "Pay the requested amount", 3 USDT, on 23 December 2026. The withdraw and deposit screens sit behind a login and were not tried. The tool sends no transaction, and no payment has been made through it |
| Real user value: identify the audience and demonstrate the value | People who have money in AnomaPay or are about to pay in, and people paid through it. They leave with amounts, days and a calendar file ([README](../README.md#the-problem)) | Partly met. The counts are real; no outside user has tested it |
| Ease of use: make privacy easier to use or understand | One field: an address or a transaction hash, or a connected wallet with no signature. Each deposit gets one plain answer: take it out, wait, split it or keep it inside ([screenshot](payments.png)). The landing page lets anyone try an amount and see what an outsider concludes | Met |
| Quality of the result: coherent, practical, technical depth a plus | [Live site](https://blendcheck.pages.dev/), tests in [test/](../test), [build workflow](../.github/workflows/pages.yml). The page reads new blocks itself and shows how far it got. Every stored row is checkable with `npm run data:verify` | Met. Checks the exact amount and who paid in since ([timing.ts](../src/core/timing.ts)). Sums are not checked |

| Required link | State |
|---|---|
| Codebase | https://github.com/irham3/blendcheck |
| App website | https://blendcheck.pages.dev/, the app at https://blendcheck.pages.dev/app |
| X post | https://x.com/irhamtria/status/2137082486794658119 |
| Video pitch | https://youtu.be/sIR0B9Z73QE |
