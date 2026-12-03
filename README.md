# Token Radar — make.fun `token-radar-01`

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kjgbc/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kjgbc/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

The best token launch radar I could build from one sealed DefiLlama
snapshot (2026-11-14, 758 protocols): which pre-token protocols a token
launch would be worth the most, and what a reader should do to farm each
one before it issues one. $1,325 USDC, 10 paid places, free entry.

## The model (radar-2)

Every row is scored by one function of the snapshot figures. No protocol
name is special-cased, and no row is hand-picked.

```
implied = round( tvl_usd x category_multiple
                 x (1 + clamp(change_7d, -60, 120) / 100 x weight)
                 x (0.6 + min(age_days, 1095) / 1095 x 0.4)
                 x (1 + 0.02 x min(chains - 1, 4)) )
```

- **category_multiple** runs 0.22 for bridges to 0.50 for chains
  (0.25 default): a launch in a business that monetises a larger share
  of the value it secures is worth a larger fraction of its TVL.
- **weight** is 0.5 on growth and 0.8 on outflows: TVL leaving is the
  stronger signal, because farmers are already walking away.
- **maturity** rewards time run with no token; an unlisted age uses
  365 days.
- **chain bonus**: a protocol live on more chains reaches more farmers.

The board covers all 40 watchlist protocols (the floor: at least $50M
TVL, no token on record, not a wrapped/staked product of one that
trades) plus the 160 strongest pre-token protocols below the floor, by
TVL. Live-token protocols are set aside with their market caps shown,
never mixed into the ranking. The dashboard recomputes every row from
the same arithmetic and says so in each detail view.

## The dashboard

A static page, no network, no framework:

- A **Top 3 spotlight** so the board's answer is visible before the table.
- The full ranked board: rank, protocol, TVL, 7-day growth, age,
  implied value with a bar, and the value/TVL multiple each row earned.
- **Search** by name, category or chain, **category and chain filters**,
  sortable columns, and a **live-token tab**.
- A **detail view for every protocol**: the model's inputs, each
  multiplier, the recomputed implied value, and a six-step farm plan
  (capital, gas, hold time) derived from the protocol's own record.

## Files

- `main.ts` — the program (Node 22, standard library only).
- `lib/model.ts` — the radar-2 model and the farm-plan derivation.
- `dashboard/` — `index.html`, `app.css`, `app.js` (offline page).
- `screenshots/` — board, detail view, filtered view (real renders).
- `vendor/makefun-board.ts` — the kit's dossier builder, unchanged.
- `LICENSE` — MIT.
- `.makefun/owner.json` — the payout wallet claim file.

## Usage (local test)

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/kit/input/snapshot.json
```

Two runs produce byte-identical `board.json` and `dossier.json`.

## Licence

MIT — see `LICENSE`.
