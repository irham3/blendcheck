# AnomaPay track: criteria and where each is met

The criteria are the provisional ones shown on the hackathon page on 20 December 2026. No weights are given.

| Criterion | Where it is met | Gap |
|---|---|---|
| AnomaPay integration or use: how the entry puts AnomaPay to use or helps users adopt it | Reads AnomaPay's forwarder ([src/core](../src/core)); builds a pay request link ([src/core/link.ts](../src/core/link.ts)); "Ask to be paid that amount" on the site | No AnomaPay transaction is made by the tool. The request link is untried with a signed-in account |
| Real user value: audience and value | Anyone about to deposit to or withdraw from AnomaPay ([README](../README.md#the-problem)) | No outside user has tested it |
| Ease of use: makes privacy easier to use or understand | One amount field with the answer under it; a scroll scene that switches between a watcher's view and yours ([screenshot](watcher.png)) | None known |
| Quality of the result: coherent and practical | [Live site](https://irham3.github.io/blendcheck/), tests in [test/](../test), [build workflow](../.github/workflows/pages.yml) | Exact figures only |

| Required link | Status |
|---|---|
| Codebase | https://github.com/irham3/blendcheck |
| App site | https://irham3.github.io/blendcheck/ |
| X post | Not posted yet |
| Video pitch | Not recorded yet |
