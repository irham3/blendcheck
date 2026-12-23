![Blendcheck: does your amount give you away?](public/og.png)

# <img src="docs/brand/mark.svg" width="28" alt="" /> Blendcheck

Check whether an amount stands out before you move it in or out of AnomaPay on BNB Chain.

[![Build and deploy](https://github.com/irham3/blendcheck/actions/workflows/pages.yml/badge.svg)](https://github.com/irham3/blendcheck/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Live: **https://irham3.github.io/blendcheck/** (no wallet, no account). Demo video: not recorded yet.

![7.42 USDT split into figures other wallets have deposited, with the rest left inside](docs/result.png)

## The problem

AnomaPay hides what happens inside its pool. The token, amount and wallet on the way in and on the way out stay public. Deposit 137.42 USDT, withdraw 137.42 USDT later, and anyone can pair the two.

```mermaid
pie showData title USDT figures deposited, by how many wallets used them (23 Dec 2026)
  "One wallet only" : 9
  "Two or more wallets" : 5
```

Source: transfers of AnomaPay's forwarder on BNB Chain since the current forwarder went live, stored in [data/flows.json](data/flows.json). The live site recomputes this as data arrives.

## Try it in a minute

- [Deposit 3 USDT](https://irham3.github.io/blendcheck/#token=USDT&direction=deposit&amount=3): other wallets have used this figure.
- [Withdraw 7.42 USDT](https://irham3.github.io/blendcheck/#token=USDT&direction=withdraw&amount=7.42): nobody deposited it, and the page suggests shared figures that cover it.
- Paste the transaction hash of your own AnomaPay deposit as the amount: the page reads its figure and says how many wallets have joined it since.
- Scroll to "Follow one figure through the pool" and switch between "A watcher" and "You".

Counts move as the pool is used.

## What a watcher sees, and what you know

| Step | A watcher reading BNB Chain | You |
|---|---|---|
| Deposit | Your wallet, the token, the amount | The same |
| Inside the pool | Nothing about who holds what | Your shielded balance |
| Withdraw | The receiving wallet, the token, the amount | Which deposit it came from |
| Matching | How many wallets deposited that figure | Which of them is you |

Blendcheck adds the last row before you act.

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
```

The amount you type is compared in your browser. It is kept in the URL fragment so you can share a check, and browsers do not send fragments to servers. The pay address is not stored.

## Real and not real

| Part | Status |
|---|---|
| Pool data | Real BNB Chain mainnet transfers, checkable with `npm run data:verify` |
| Amount grading | Computed from that data, exact figures only |
| Umbrellas on the crossing | One per real transfer, coloured by amount. Where each one walks is decorative |
| "Follow one figure through the pool" | An illustration of the steps. The figure and wallet count in it are real |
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
- Sums and timing are not scored.
- History before the move to the current forwarder (November 2026) is not counted.
- Swap legs and the migration from the older forwarder are excluded.
- One wallet, under five, five or more is a rule of thumb, not a privacy guarantee.
- AnomaPay has no testnet, so the data is mainnet data.

More: [threat model](THREAT-MODEL.md), [track requirements](docs/submission.md), [security](SECURITY.md).

## License

[MIT](LICENSE)
