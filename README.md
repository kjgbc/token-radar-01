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
implied = round( tvl_usd x comps_multiple
                 x (1 + clamp(change_7d, -50, 100) / 100 x weight)
                 x (0.85 + min(age_days, 1460) / 1460 x 0.30)
                 x (1 + 0.02 x min(chains - 1, 5)) )
```

- **comps_multiple** is computed from the snapshot, not typed in: the
  median market cap / TVL of the live-token protocols in the same
  category (at least 3 of them; anything else takes the global median,
  0.25x over the live set, clamped to 0.05–1.50). A launch is worth what
  the market already pays per dollar of TVL for that kind of protocol.
  The dashboard prints the whole calibration table on the Live tab.
- **weight** is 0.5 on growth and 0.8 on outflows: TVL leaving is the
  stronger signal, because farmers are already walking away.
- **maturity** rewards time run with no token; an unlisted age uses
  365 days.
- **chain bonus**: a protocol live on more chains reaches more farmers.

The board covers all 40 watchlist protocols (the floor: at least $50M
TVL, no token on record, not a wrapped/staked product of one that
trades) plus every other rankable pre-token protocol in the snapshot —
158 more, 198 rows in all, with the watchlist's own rule applied to
every row: a wrapped, staked or bridged product of a token that already
trades is never ranked as a launch, whatever its TVL. Live-token
protocols are set aside with their market caps shown, never mixed into
the ranking. The dashboard recomputes every row from the same arithmetic
and says so in each detail view.

## The dashboard

A static page, no network, no framework:

- A **Top 3 spotlight** so the board's answer is visible before the table.
- The full ranked board: rank, protocol, TVL, 7-day growth, age,
  implied value with a bar, and the value/TVL multiple each row earned.
- **Search** by name, category or chain, **category and chain filters**,
  sortable columns, and a **live-token tab** with the comps calibration
  table and each live protocol's market cap / TVL.
- A **detail view for every protocol**: the model's inputs, each
  multiplier (including which comps set it came from and how many
  protocols back it), the recomputed implied value, and a six-step farm plan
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
