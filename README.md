# <img src="docs/brand/mark.svg" width="32" alt="" /> Blendcheck

Check whether an amount stands out before you move it in or out of AnomaPay on BNB Chain.

Live: https://irham3.github.io/blendcheck/

AnomaPay hides what happens inside its pool. The token, amount and wallet on the way in and on the way out stay public. Deposit 137.42 USDT, withdraw 137.42 USDT later, and anyone can pair the two.

![A lonely withdrawal of 7.42 USDT and the shared figures suggested instead](docs/result.png)

## Try it

Open the [live site](https://irham3.github.io/blendcheck/). No wallet or account is needed.

- [Depositing 3 USDT](https://irham3.github.io/blendcheck/#token=USDT&direction=deposit&amount=3): other wallets have used this figure.
- [Withdrawing 7.42 USDT](https://irham3.github.io/blendcheck/#token=USDT&direction=withdraw&amount=7.42): nobody deposited it, and you get shared figures that cover it.

The data moves, so the counts you see may differ from today's. At the first snapshot (20 December 2026), 9 of the 11 distinct USDT figures deposited since the current forwarder went live had come from a single wallet.

The page also lists figures used by more than one wallet and builds an AnomaPay request link for a figure from your pay address.

## How it works

```mermaid
flowchart LR
  A[Your wallet] -- deposit, public --> F[AnomaPay forwarder on BNB Chain]
  F --> P[(Shielded pool, private)]
  P --> F
  F -- withdrawal, public --> B[A wallet]
  F -. transfers read .-> D[data/flows.json]
  D --> C[Blendcheck in your browser]
```

The amount you type is compared in your browser. It is kept in the URL fragment so you can share a check, and browsers do not send fragments to servers. Your pay address is not stored anywhere.

## Run it

Needs Node 22 or later.

```sh
npm install
npm run dev
```

```sh
npm test
npm run lint
npm run build
```

## The data

The forwarder address is on [BscScan](https://bscscan.com/address/0x4902fdf89caa9f5957892367fe6ef2fa65daa607#tokentxns). `data/flows.json` holds every ERC-20 transfer into or out of AnomaPay's forwarder `0x4902fdf89caa9f5957892367fe6ef2fa65daa607` on BNB Chain: tx hash, block, time, token, direction, amount and the public counterparty.

```sh
npm run data:verify   # re-read every stored row from a public RPC and compare
npm run data:update   # append newer blocks from the SQD public portal
```

The public portal rate-limits. The updater saves after each slice, so rerun it if it stops. The first snapshot was built from the transaction list on BscScan (178 rows, the count BscScan showed), with each row read from RPC receipts.

## How AnomaPay is used

- The product is about AnomaPay's own pool: the forwarder address, token list and swap forwarder come from the live AnomaPay configuration.
- `@anomaorg/anoma-app-sdk` validates the pay address for request links. The link format (`/personal/pay/<base58>`) was read from the anomapay.app bundle and is not a documented API. It has not been tried with a signed-in account yet.
- Blendcheck does not create, sign or send AnomaPay transactions.

## What is real and what is not

| Part | Status |
|---|---|
| Pool data | Real BNB Chain mainnet transfers, re-checkable with `npm run data:verify` |
| Amount grading | Computed from that data, exact figures only |
| Request link | Built locally. Not yet tested against a live account |
| Shielded transfers | Not read. They are private and Blendcheck does not try to see them |

## Limits

- A matching amount is a hint, not proof. Funds can move privately inside the pool before they leave.
- Sums are not detected. Two withdrawals that add up to one deposit can still be linked.
- Timing is not scored.
- History before the move to the current forwarder (November 2026) is not counted.
- Swap legs and the migration from the older forwarder are excluded.
- The thresholds (one wallet, under five, five or more) are a plain rule of thumb, not a privacy guarantee.
- AnomaPay has no testnet, so all data is mainnet data.

## Licence

MIT
