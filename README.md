# LaunchScope — a token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/haihaiyuchi-code/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/haihaiyuchi-code/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

LaunchScope answers one question: **which pre-token protocol is worth farming next, and what do I do about it?**

It reads the sealed DefiLlama snapshot (758 protocols, fetched 2026-11-14), scores every protocol that records no token, and ranks them by **implied value** — what the protocol would be worth if it issued a token and the market priced it the way it prices the tokens it already prices.

## The board

- **197 pre-token protocols, ranked.** The watchlist is the floor: all 40 of its protocols, every one with at least $50M of TVL and no token on record. The board adds 19 more above the floor and 138 below it — every pre-token protocol the rule keeps, because the rules say the watchlist is a floor, never a ceiling.
- **Top pick: Steakhouse Financial, $622.9M implied.** Then Sentora Curator ($594.7M), Gauntlet ($371.0M), Veda ($348.1M) and USDD ($172.7M).
- **Search, filter, sort.** By name, category or chain; watchlist-only; sortable by rank, TVL, 7-day change, age or implied value. Every row opens a detail view.
- **A detail view for every protocol.** The model broken down factor by factor, the verdict and its reason, a 7-step farm plan with a cost and a time on every step, and the live protocols in the same category the multiple comes from.
- **The model, in the open.** A page of its own: the formula, the market multiples per category, and the exclusions, with the reason for each.
- **Live tokens, set aside.** The 24 largest protocols that already trade, so their market cap is a fact, not a model — and the source of every multiple.

## How implied value is worked out

One function scores every row, from the snapshot figures alone. No name is ever special-cased.

```
implied = round( tvl_usd
  × multiple
  × (1 + clamp(change_7d, -50, +100) / 100 × 0.5)
  × (0.7 + 0.3 × (1 - exp(-age_days / 365)))
  × (1 + 0.02 × min(chains - 1, 5)) )
```

- **Multiple** — the market's own: the median mcap / TVL of the live protocols in the category (global median 0.22x where a category has fewer than 3 live protocols), clamped to 0.05x–1.00x. Lending 0.13x, Dexs 0.34x, Yield 0.19x, RWA 0.28x, Basis Trading 0.65x.
- **Growth** — the 7-day TVL change, clamped to −50%…+100%, half-weighted.
- **Maturity** — how long the protocol has run with no token, 0.70 for a newborn rising to 1.00; unknown age scored as 365 days.
- **Breadth** — one more chain, 2% more reach, up to five extra chains.

## What the board leaves out, and why

A radar that ranks a wrapped token or an exchange as a launch would mislead its reader, so one rule leaves them out — the watchlist's own rule, applied to the whole board: exchanges (CEX), bridges of any name, liquid staking and restaking, restaked BTC, names carrying a whole word *wrapped*, *staked* or *staking*, names beginning with an exchange, and versioned names. That is also why Circle Gateway, a bridge of a token that already trades, is not on the board even though its category reads "Cross Chain Bridge": the watchlist kept it out on its parent record, which the snapshot does not carry, so the category name is what the rule can see.

## The farm plan

Seven steps per protocol, derived from its own record — category, chains, TVL and age:

1. A fresh wallet, seed phrase offline.
2. The category action, with capital sized to TVL ($50–$250).
3. A second chain, or a second feature, so the wallet shows more than one activity.
4. One qualifying action a week.
5. The points or rewards page, claimed only from links the protocol itself publishes.
6. A hold of 30–60 days, so the activity counts in more than one snapshot.
7. A farm log, checked before anything is unwound.

Gas is priced per chain (Ethereum about $8, Solana under $0.10, Binance about $0.30, L2s about $1). Nothing here is financial advice, and an implied value is a model, not a price and not a promise.

## Data

All data comes from the sealed snapshot in the competition kit: DefiLlama's public protocol index, `https://api.llama.fi/protocols`, fetched 2026-11-14T01:18:33.201Z. Nothing is fetched live, nothing is invented, and no protocol is scored on anything the snapshot does not carry. The dashboard makes zero network requests.

## Run it

```sh
# Build the board from the sealed snapshot (needs Node 22, standard library only)
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path to snapshot.json>
# Serve the output and open out/dashboard/
python3 -m http.server 8123 --directory out
```

`main.ts` writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` to the output directory. Running it twice on the same snapshot produces byte-identical `board.json` and `data.js`.

## Layout

```
main.ts                  the entry point: reads the snapshot, writes the board
lib/model.ts             the model: multiples, implied value, verdicts, farm plans
dashboard/index.html     the page shell
dashboard/app.css        the dark radar theme
dashboard/app.js         the board, detail, model and live views (no network)
vendor/makefun-board.ts  the kit's dossier library, byte for byte
screenshots/             four real screenshots, 1440×900
shots.json               where each screenshot was taken
```

## License

MIT — see `LICENSE`.
