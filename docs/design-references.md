# Design references

## Current direction (26 December 2026): the crossing at night

Chosen by the owner after a preview. Grey umbrellas on a dark crossing, and one accent: yellow marks the amount being checked and nothing else. The upper half is near black, the lower half white with thin frame lines.

| Reference | What was borrowed |
|---|---|
| [T3 Code](https://t3.codes/) | Large tight headlines with a stepped second line, a statement that lights up word by word, a form written as a sentence |
| [Better Stack](https://betterstack.com/) | Frame lines, hatched dividers, tabs cut into a panel's corner, feature cards that show the real interface |

Their colours, typefaces and copy were not used. Type is Host Grotesk with JetBrains Mono for figures, both self-hosted. The crowd is Three.js, loaded after the check already works. The two still pictures (`src/ui/crossing-*.jpg`) are renders of that same scene. Movement is GSAP, Motion and Lenis, and all of it stops for reduced motion.

## Earlier direction (20 December 2026): a crossing seen from above

One umbrella per public transfer, coloured by amount. Self-hosted Big Shoulders and Hanken Grotesk, Phosphor bold icons, native controls. References: aerial photos of busy zebra crossings in rain, transit tickets, road signs and departure boards. Nothing was copied from a specific product. The mark is one of the umbrellas (`brand-src/`). This replaced the dot-field look below. Both are kept as history.

### What each object stands for

| Object | The real thing | What its movement or change means |
|---|---|---|
| Umbrella | One wallet's payment into or out of AnomaPay | Same colour, same amount. White is always you |
| AnomaPay's logo on a cream sign | The shop front of the pool | The mark is red, grey and black, so it sits on a light board and is never recoloured |
| BNB Chain's logo on the road | The public chain itself | Marks the two ends anyone can read |
| "Paid in" and "Taken out" lanes | The two public transfers anyone can read | Umbrellas land when you check an amount, one per wallet that paid it in |
| Green cover marked AnomaPay | The shielded pool | Hides what is under it. Lifts only in the "You" view |
| Small umbrellas behind the first screen | Every wallet transfer of the chosen token | Payments in walk right, payments out walk left. Kept faint because their place means nothing |
| Moving light in the line-up | An outsider picking a wallet | Wanders when several wallets fit, stays when one does |
| Road with "you" on it (timing) | Deposits of the last two weeks, oldest on the left | Move yourself: umbrellas to your right paid in after you and count as cover |
| Umbrellas on the kerb (split) | Shared amounts that make up yours | Drag the amount and the set changes. Grey is the rest, left inside |
| Tag with a string | A payment request | None |
| Road signs | Habits and limits | None |

### Cold reads of the first screen (23 December 2026)

Readers were fresh AI reviewers given only a desktop and a phone screenshot, not outside users.

| Read | Product | User | Umbrella | Wrong or unclear, and what changed |
|---|---|---|---|---|
| 1, full | Right | Right | Right, from the caption | "9 of 14" read as a result, "When you paid in" unclear, "The giveaway" sounded like an airdrop, no direction between in and out. All reworded, arrows added |
| 1, headline covered | Right | Right | Right | Same points, and the form sat below the fold on a phone. The intro is shorter there now |
| 2, full | Right | Right | Right, from the caption | "Does taking this out point back to one deposit?" read as a second question, now a statement that also says nothing is sent. "Who shares it" and "Split it" in the menu got plain names |
| 2, headline covered | Right | Right | Right | "Pause other payments" sounded like real money, now "Pause animation". "Put money in" did not name AnomaPay, now the question above it does |

Still open: readers who do not know AnomaPay get one line about it, and the street itself is read as decoration.

## Earlier round

Principles only. No layout, asset, copy or brand was taken. All were viewed on 20 December 2026.

| Reference | What we took | What we changed |
|---|---|---|
| [Have I Been Pwned](https://haveibeenpwned.com/) | One question, one input, and a hard number close to it | Amount and token are one control. The number is a sentence about this pool, not a row of big totals. No centred hero or glow |
| [Cover Your Tracks](https://coveryourtracks.eff.org/) (EFF) | A plain verdict about how much you stand out, one tap to try | Example figures replace a test button. No mascot or colour blocks |
| [The Pudding](https://pudding.cool/) | Explain with real data and one mark per thing counted | One dot per wallet, with a key. No scroll story or illustration |
| [Am I Unique](https://amiunique.org/) | Counter-example | Nothing sits above the tool: no banner, no notice |
| [Aztec](https://aztec.network/) | A full-bleed hero that shows the idea: what is hidden is literally blocked out | No art, photo or type style taken. Our field is drawn from the pool's own transfers, and the hidden part is a hatched column |
