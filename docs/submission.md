# AnomaPay track: criteria and where each is met

<img src="brand/anomapay-plate.svg" height="26" alt="" align="center" /> Uses [AnomaPay](https://anomapay.app/) &nbsp; <picture><source media="(prefers-color-scheme: dark)" srcset="../public/brand/partners/bnb-chain-logo.svg" /><img src="../public/brand/partners/bnb-chain-logo-black.svg" height="20" alt="Built on BNB Chain" align="center" /></picture>

Read again on the [hackathon page](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) on 23 December 2026. The criteria are marked provisional and carry no weights.

| Criterion | Where it is met | State |
|---|---|---|
| AnomaPay integration or use: show how the entry puts AnomaPay to use or helps users adopt it | Reads every transfer of AnomaPay's forwarder ([src/core](../src/core)). A check ends in AnomaPay's withdraw or deposit screen ([app.ts](../src/core/app.ts)) or in a payment request built with the AnomaPay SDK ([link.ts](../src/core/link.ts)). A deposit already made can be looked up by its hash ([own.ts](../src/core/own.ts)) | Met, with a limit. The live app opened a request as "Pay the requested amount", 3 USDT, on 23 December 2026. The withdraw and deposit screens sit behind a login and were not tried. The tool sends no transaction, and no payment has been made through it |
| Real user value: identify the audience and demonstrate the value | People about to deposit to or withdraw from AnomaPay, and people paid through it ([README](../README.md#the-problem)) | Partly met. The counts are real; no outside user has tested it |
| Ease of use: make privacy easier to use or understand | The first screen shows a real pair of payments, what is hidden between them and what an outsider concludes. One amount field with the answer and the next step under it; a scroll scene that switches between a watcher's view and yours ([screenshot](watcher.png)) | Met |
| Quality of the result: coherent, practical, technical depth a plus | [Live site](https://blendcheck.vercel.app/), tests in [test/](../test), [build workflow](../.github/workflows/pages.yml), every row checkable with `npm run data:verify` | Met. Checks the exact amount, deposits up to 1% larger, and the time since the deposit ([timing.ts](../src/core/timing.ts)). Sums are not checked |

| Required link | State |
|---|---|
| Codebase | https://github.com/irham3/blendcheck |
| App website | https://blendcheck.vercel.app/ |
| X post | Not posted yet |
| Video pitch | Recorded, not uploaded yet |
