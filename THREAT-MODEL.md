# Threat model

## Who Blendcheck helps against

A watcher who reads public BNB Chain data and pairs an AnomaPay withdrawal with a deposit by its amount or by how soon it follows. The watcher sees token, amount, wallet, block and time on the way in and out, and nothing about holdings inside the pool.

## What it does about it

It counts the wallets that deposited exactly your figure, warns when that is none or one, and suggests shared figures. For a withdrawal it also counts the other wallets that deposited at least that much since you did, and warns when there are none.

## What it does not cover

- Several withdrawals that add up to a deposit, gas funding, address reuse and anything off chain.
- A watcher who also runs infrastructure you connect to (RPC, indexer, network).
- Changes after the data was read. The page shows the block it was read to.

## The tool itself

- Static site with a content security policy. No server, no wallet connection, no analytics.
- The amount stays in the URL fragment. A shared link reveals the figure to whoever gets it, and it stays in browser history.
- Cloudflare serves the files and can log visits like any web host.
- The data file is built by a scheduled job from public sources. A wrong or tampered source would give wrong counts; `npm run data:verify` re-reads every row from an RPC.
- A request link is not signed. Send it over a channel the payer trusts.
