# Threat model

## Who Blendcheck helps against

A watcher who reads public BNB Chain data and pairs an AnomaPay withdrawal with a deposit by its amount or by how soon it follows. The watcher sees token, amount, wallet, block and time on the way in and out, and nothing about holdings inside the pool.

## What it does about it

It counts the wallets that paid in exactly your amount and the other wallets that paid in at least that much since you did. From those two counts it says take it out, wait, split or keep it inside, and spreads a split over days.

## What it does not cover

- Several withdrawals that add up to a deposit, gas funding, address reuse and anything off chain.
- A watcher who also runs infrastructure you connect to (RPC, indexer, network).
- Payments after the last read. The page reads again every five minutes while it is open and shows the time it read up to. No answer is given from a half finished read, unless you choose to go on with the older list, which then carries a warning.
- A public plan. The rules are open, so a watcher can look for amounts that this tool suggests, a few days apart. Shared amounts are chosen because other wallets use them too.

## The tool itself

- Static site with a content security policy that allows requests only to itself, the published record on GitHub Pages and three public BNB Chain nodes. No server, no analytics.
- Your address is never in a request. The page asks for all payments of AnomaPay's forwarder and filters them in the browser. The nodes and GitHub still see your IP address and that you opened such a page.
- Connecting a wallet reads the address, network and balance. There is no request to sign or send. The wallet's own node sees the balance request, as it does for any site.
- The address, plans and the last record are kept in this browser's storage, unencrypted. Anyone who can use the browser can read them. "Disconnect" or "Forget it" removes the address, "Delete this plan" removes a plan. Saved plans stay after a disconnect, so they are there when you come back.
- The calendar file holds days only, no amount and no wallet, because calendars are often synced.
- A copied amount stays on the clipboard until something else replaces it.
- The first page keeps the amount in the URL fragment. A shared link reveals the figure to whoever gets it, and it stays in browser history.
- Cloudflare serves the files and can log visits like any web host.
- A wrong or tampered node or data file would give wrong counts, for example by leaving payments out. The next published record, at most a few hours later, replaces what this browser stored. The page refuses a record that is shorter than the last one or ahead of what the chain can have produced, but it does not check the truth of each row; `npm run data:verify` compares every stored row with receipts from another node.
- A request link is not signed. Send it over a channel the payer trusts.
