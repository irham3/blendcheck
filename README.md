![Blendcheck: can your amount be traced?](public/og.png)

# <img src="docs/brand/mark.svg" width="28" alt="" /> Blendcheck

Bring your wallet address. Leave knowing which amount to take out of AnomaPay on BNB Chain, on which day, and with AnomaPay open to do it.

[![Build and deploy](https://github.com/irham3/blendcheck/actions/workflows/pages.yml/badge.svg)](https://github.com/irham3/blendcheck/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Built on <a href="https://www.bnbchain.org/"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/partners/bnb-chain-logo.svg" /><img src="public/brand/partners/bnb-chain-logo-black.svg" height="22" alt="BNB Chain" align="center" /></picture></a> &nbsp; Uses <a href="https://anomapay.app/"><img src="docs/brand/anomapay-plate.svg" height="30" alt="" align="center" /> AnomaPay</a>

App: **https://blendcheck.pages.dev/app** (an address is enough, no signature, no account). What it is: https://blendcheck.pages.dev/. Demo video, 2:04: https://youtu.be/sIR0B9Z73QE.

![A plan for 3 USDT: three amounts of 1 USDT, each with its own day](docs/plan.png)

## The problem

AnomaPay hides what happens inside its pool. The token, amount and wallet on the way in and on the way out stay public. Deposit 137.42 USDT, withdraw 137.42 USDT later, and anyone can pair the two.

```mermaid
pie showData title USDT figures by wallets that used them
  "One wallet only" : 14
  "Two or more wallets" : 8
```

Counted on 27 December 2026 from the payments into and out of AnomaPay's current forwarder on BNB Chain ([data/flows.json](data/flows.json)). The site counts again from live data each time it opens. In the app, an answer waits until every block has been read, and a failed read says how old the numbers are.

## Try it in a minute

1. Open [the app](https://blendcheck.pages.dev/app). Connect a wallet, or paste an address or the transaction hash of a deposit. Without one, press "Open the example": a real public wallet, labelled as not yours.
2. Each deposit says how many wallets share its amount and what to do: take it out now, wait for more wallets, with an estimated day, split it first, or keep it inside.
3. Press "Plan this one". You get the amounts, a day for each and what stays inside. "Save this plan" keeps it in this browser, and a calendar file holds the days.
4. "Copy 1 and open AnomaPay" copies the amount and opens AnomaPay's screen for that token. If you are signed out, AnomaPay shows its sign-up page first: sign in, then press the button again.

Not paid in yet? [Choose an amount to pay in](https://blendcheck.pages.dev/app#pay-in) from the ones other wallets use, or make a request link for someone who is paying you.

New to AnomaPay? [How it works](https://blendcheck.pages.dev/how-it-works) explains who does what and what each answer means.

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
  participant G as flows.json (GitHub Pages)
  participant N as Public BNB Chain nodes
  participant B as Blendcheck (your browser)
  W->>F: payment in (public)
  Note over F: shielded pool (private)
  F->>W: payment out (public)
  G->>B: every payment up to the last scheduled read
  N->>B: the payments since then
  Note over B: finds your address in the list
  Note over B: counts wallets per amount, and wallets that came after you
```

A scheduled job reads the forwarder's `Wrapped` and `Unwrapped` events every three hours and publishes `flows.json`. When the page opens it takes that file and asks public nodes for the blocks after it, then checks again every five minutes while it is on screen. The time it read up to is always shown. If the nodes do not answer, the page keeps the record it has, says so, and offers "Try again".

The answer for a payment comes from two counts:

1. Amount: how many wallets have paid in exactly this amount. Under five, the plan splits it into amounts that more wallets share, and leaves the rest inside.
2. Time: how many other wallets have paid in this much or more since you did. Under four, the plan waits. The date is an estimate from how fast such wallets arrived lately.

The amounts in a plan are two to five days apart, chosen at random, because amounts that leave together can be added back up. Each one waits until the one before it is marked as taken out.

In the data of 27 December 2026, 20 withdrawals came within an hour of a payment in that was large enough to cover them. For 18 of those, only one wallet had made such a payment in that hour.

## What leaves your browser

| What | Where it goes |
|---|---|
| Your address, the hash you paste, your plan | Nowhere. The page downloads the whole public list and looks for you in it. This browser keeps the address until you press "Forget it" or "Disconnect", and a saved plan until you press "Delete this plan" |
| The request for the public list | GitHub Pages, then one of three public BNB Chain nodes: PublicNode, Fastnode, Pocket. They see your IP address and that you asked for AnomaPay's payments |
| Connecting a wallet | The page asks the wallet for your address, network and BNB balance. The wallet reads the balance through its own node. Nothing is signed |
| The amount in a check on the first page | In the link, after `#`. Browsers do not send that part to servers |

## Real and not real

| Part | Status |
|---|---|
| Payments | Real BNB Chain mainnet events, read live. `npm run data:verify` compares every stored row with its receipt from another node |
| Your deposits | Found by address in that list. Payments made through a swap or moved from the older forwarder are left out, because their amounts say nothing about you |
| Answers and plans | Computed from that data in your browser. The waiting date is an estimate |
| "I took this out" | You press it. The page cannot see which withdrawal was yours |
| Example wallet | A real public address from the list, labelled as not yours |
| "Copy … and open AnomaPay" | Copies the amount and opens AnomaPay's own screen. The address, with the token in it, was read from the app's code. On 27 December 2026 it led a signed-out visitor to the sign-up page; the screen behind the login has not been tried |
| Request link | Built in the browser. On 23 December 2026 the live AnomaPay app opened one as "Pay the requested amount", 3 USDT on BNB Chain, without a login. Nobody has paid one yet |
| Umbrellas behind the first screen | One per wallet and amount paid in, for the chosen token. Yellow ones paid in the amount you are checking. Where each one stands is decorative |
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

Blendcheck deploys no contract and sends no transaction. Each row of [data/flows.json](data/flows.json) carries its transaction hash. The example in the app is one public wallet from that list.

```sh
npm run data:update   # append the payments since the last stored block, from public nodes
npm run data:verify   # compare every stored row with its receipt from another node
```

Public nodes limit how much they answer. The updater saves after each slice, so rerun it if it stops. `BSC_RPC_URL` sets the node that `data:verify` uses ([.env.example](.env.example)).

## How AnomaPay is used

Every plan ends in an AnomaPay action: its withdraw or deposit screen, or a payment request for an amount other wallets share. The counts come from AnomaPay's own pool. Forwarder addresses and the token list come from the live AnomaPay configuration. `@anomaorg/anoma-app-sdk` validates the pay address for request links. The link format (`/personal/pay/<base58>`) was read from the anomapay.app bundle and is not a documented API.

## Privacy limits

- A matching amount is a hint, not proof. Funds can move privately inside the pool before they leave.
- Sums are not checked. The amounts of a plan still add up to what you paid in, minus what stays inside. Days between them make that harder to see, not impossible.
- Sending to a wallet that has paid in before links the two, whatever the amount. The app says so next to every plan.
- The timing check treats every large enough deposit as possible cover. It does not know who has already taken their money out.
- History before the move to the current forwarder (November 2026) is not counted.
- Swap legs and the migration from the older forwarder are excluded.
- One wallet, under five, five or more is a rule of thumb, not a privacy guarantee.
- AnomaPay has no testnet, so the data is mainnet data.

More: [threat model](THREAT-MODEL.md), [track requirements](docs/submission.md), [security](SECURITY.md).

## License

[MIT](LICENSE)

The BNB Chain and AnomaPay logos belong to their owners, who do not endorse this project. Sources: [public/brand/partners/SOURCES.md](public/brand/partners/SOURCES.md).
