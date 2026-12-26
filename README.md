![Blendcheck: can your amount be traced?](public/og.png)

# <img src="docs/brand/mark.svg" width="28" alt="" /> Blendcheck

Check whether an amount, or the moment you move it, gives you away before you pay into or take money out of AnomaPay on BNB Chain.

[![Build and deploy](https://github.com/irham3/blendcheck/actions/workflows/pages.yml/badge.svg)](https://github.com/irham3/blendcheck/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Built on <a href="https://www.bnbchain.org/"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/partners/bnb-chain-logo.svg" /><img src="public/brand/partners/bnb-chain-logo-black.svg" height="22" alt="BNB Chain" align="center" /></picture></a> &nbsp; Uses <a href="https://anomapay.app/"><img src="docs/brand/anomapay-plate.svg" height="30" alt="" align="center" /> AnomaPay</a>

Live: **https://blendcheck.pages.dev/** (no wallet, no account). Demo video: recorded, not uploaded yet.

![7.4 USDT split into amounts other wallets have paid in, with the rest left inside](docs/result.png)

## The problem

AnomaPay hides what happens inside its pool. The token, amount and wallet on the way in and on the way out stay public. Deposit 137.42 USDT, withdraw 137.42 USDT later, and anyone can pair the two.

```mermaid
pie showData title USDT figures by wallets that used them
  "One wallet only" : 9
  "Two or more wallets" : 5
```

Counted on 23 December 2026. Source: transfers of AnomaPay's forwarder on BNB Chain since the current forwarder went live, stored in [data/flows.json](data/flows.json). The live site recomputes this as data arrives.

## Try it in a minute

- [Deposit 3 USDT](https://blendcheck.pages.dev/#token=USDT&direction=deposit&amount=3): other wallets have used this figure.
- [Withdraw 7.42 USDT](https://blendcheck.pages.dev/#token=USDT&direction=withdraw&amount=7.42): nobody deposited it, and the page suggests shared figures that cover it.
- Paste the transaction hash of your own AnomaPay deposit as the amount: the page reads its amount and time, and counts the wallets that have paid in enough since then.
- [Withdraw 3 USDT an hour after paying in](https://blendcheck.pages.dev/#token=USDT&direction=withdraw&amount=3&paid=5): the timing check answers even though three wallets share the amount.
- Scroll to "How an amount gets traced" and switch between 0.1 and 1 USDT.
- New to AnomaPay? [How it works](https://blendcheck.pages.dev/how-it-works) explains who does what, the words used and what each answer means.

Counts move as the pool is used.

## What a watcher sees, and what you know

| Step | A watcher reading BNB Chain | You |
|---|---|---|
| Deposit | Your wallet, the token, the amount | The same |
| Inside the pool | Nothing about who holds what | Your shielded balance |
| Withdraw | The receiving wallet, the token, the amount | Which deposit it came from |
| Matching | How many wallets deposited that figure | Which of them is you |
| Timing | Which wallets paid in shortly before a withdrawal | When you paid in |

Blendcheck shows you the watcher's side of the last two rows before you act.

## How it works

```mermaid
sequenceDiagram
  participant W as Your wallet
  participant F as AnomaPay forwarder (BNB Chain)
  participant J as data/flows.json
  participant B as Blendcheck (your browser)
  W->>F: deposit (public)
  Note over F: shielded pool (private)
  F->>W: withdrawal (public)
  J->>J: daily job reads new forwarder transfers
  B->>J: ships with the site
  Note over B: groups deposits by exact figure and counts wallets
  Note over B: counts wallets that paid in enough since your deposit
```

It checks two things, both against the full history of the current forwarder:

1. Amount: how many wallets have deposited exactly this figure. If nobody has, a withdrawal is also compared with deposits up to 1% larger, because a fee or rounding leaves that gap.
2. Time: how many other wallets have deposited this much or more since you did. A deposit smaller than your withdrawal cannot have paid for it in one go, so it gives no cover. With none, the page says it is too soon, and how long the last five such wallets took to arrive.

In the data of 23 December 2026, 12 withdrawals came within an hour of a deposit large enough to cover them. For 11 of those, only one wallet had made such a deposit in that hour.

The amount you type is compared in your browser. It is kept in the URL fragment so you can share a check, and browsers do not send fragments to servers. The pay address is not stored.

![Timing check: paid in three days ago, six other wallets have paid in since](docs/timing.png)

## Real and not real

| Part | Status |
|---|---|
| Pool data | Real BNB Chain mainnet transfers, checkable with `npm run data:verify` |
| Amount check | Computed from that data: exact figures, and for a withdrawal also the closest deposit up to 1% larger |
| Timing check | Computed from that data. Uses the block time of your deposit when you paste its hash, otherwise the time you choose, counted back from when the data was last read |
| Umbrellas behind the first screen | One per wallet and amount paid in, for the chosen token. Yellow ones paid in the amount you are checking. Where each one stands is decorative |
| Example on the first screen | 0.1 USDT, a real amount from the data, until you change it |
| "How an amount gets traced" | An illustration of the steps. The amount and wallet count in it are real |
| Request link | Built in the browser. On 23 December 2026 the live AnomaPay app opened one as "Pay the requested amount", 3 USDT on BNB Chain, without a login. Nobody has paid one yet |
| "Take USDT out" and "Put USDT into" buttons | Open AnomaPay's own screen with the token chosen and copy the amount. The address was read from the app's code; the screen behind the login has not been tried |
| Looking up your deposit by hash | Searches the stored transfers in your browser. Nothing is sent |
| Shielded transfers | Not read. They are private |

## Run it

Needs Node 22 or later.

```sh
npm install
npm run dev
npm test && npm run lint && npm run build
```

## Data and addresses

| What | BNB Smart Chain mainnet |
|---|---|
| AnomaPay ERC-20 forwarder | [`0x4902fdf89caa9f5957892367fe6ef2fa65daa607`](https://bscscan.com/address/0x4902fdf89caa9f5957892367fe6ef2fa65daa607) |
| Swap forwarder | [`0xd6809e7fee86a353986ddda268d081559b722bcc`](https://bscscan.com/address/0xd6809e7fee86a353986ddda268d081559b722bcc) |
| Older forwarder | [`0xde6a308ed57af26bff059e6c550bd4908ac1840e`](https://bscscan.com/address/0xde6a308ed57af26bff059e6c550bd4908ac1840e) |

Blendcheck deploys no contract and sends no transaction. Each row of [data/flows.json](data/flows.json) carries its transaction hash. None is highlighted here, to avoid pointing at one person.

```sh
npm run data:verify   # re-read every stored row from a public RPC and compare
npm run data:update   # append newer blocks from the SQD public portal
```

The portal rate-limits. The updater saves after each slice, so rerun it if it stops. `BSC_RPC_URL` overrides the RPC ([.env.example](.env.example)).

## How AnomaPay is used

Every check ends in an AnomaPay action: the app's withdraw or deposit screen with the token chosen, or a payment request for a figure other wallets share. The counts come from AnomaPay's own pool. Forwarder addresses and the token list come from the live AnomaPay configuration. `@anomaorg/anoma-app-sdk` validates the pay address for request links. The link format (`/personal/pay/<base58>`) was read from the anomapay.app bundle and is not a documented API.

## Privacy limits

- A matching amount is a hint, not proof. Funds can move privately inside the pool before they leave.
- Sums are not checked: several withdrawals that add up to one deposit can still link you.
- The timing check treats every large enough deposit as possible cover. It does not know who has already taken their money out.
- History before the move to the current forwarder (November 2026) is not counted.
- Swap legs and the migration from the older forwarder are excluded.
- One wallet, under five, five or more is a rule of thumb, not a privacy guarantee.
- AnomaPay has no testnet, so the data is mainnet data.

More: [threat model](THREAT-MODEL.md), [track requirements](docs/submission.md), [security](SECURITY.md).

## License

[MIT](LICENSE)

The BNB Chain and AnomaPay logos belong to their owners, who do not endorse this project. Sources: [public/brand/partners/SOURCES.md](public/brand/partners/SOURCES.md).
