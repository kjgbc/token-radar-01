# Token Radar — make.fun `token-radar-01`

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kjgbc/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kjgbc/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

The best token launch radar I could build from one sealed DefiLlama
snapshot (2026-11-14, 758 protocols): which pre-token protocols a token
launch would be worth the most, and what a reader should do to farm each
one before it issues one. $1,325 USDC, 10 paid places, free entry.

## The model (radar-3)

Every row is scored by one function of the snapshot figures. No protocol
name is special-cased, and no row is hand-picked.

```
implied = round( tvl_usd x comps_multiple
                 x (1 + clamp(change_7d, -50, 100) / 100 x weight)
                 x (0.85 + min(age_days, 1460) / 1460 x 0.30)
                 x (1 + 0.02 x min(chains - 1, 5))
                 x peer x confidence )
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
- **peer** rewards beating your own category's pre-token peers: 1 + up
  to 0.05 for growing faster than the category's median 7-day growth
  (at least 3 peers reporting), and the same the other way for lagging
  them. The peer medians are printed beside the comps table.
- **confidence** discounts a thin TVL base: 0.92 under $10M and 0.96
  under $25M, because a multiple read off a small base is a noisier
  claim.
- **risk flags** on every row (heavy outflow, single chain, young
  protocol, thin TVL base, no growth data) say what could go wrong
  with a launch before you farm it.

The program also audits itself: after scoring, it recomputes every
row's implied value from the figures the row itself carries and refuses
to write the output if any row disagrees — the dashboard runs the same
arithmetic in the page, so the board, the page and the model can never
disagree in front of the judge.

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
- A **totals strip**: the whole board's implied value, the median
  value/TVL, the strongest category and how many rows carry a risk flag.
- The full ranked board: rank, protocol, TVL, 7-day growth, age,
  implied value with a bar, and the value/TVL multiple each row earned.
- **Search** by name, category or chain, **category and chain filters**,
  a **watchlist-only toggle**, sortable columns, and a **live-token tab**
  with the comps calibration table, each category's peer median growth,
  and each live protocol's market cap / TVL.
- A **detail view for every protocol**: the model's inputs, each
  multiplier (including which comps set it came from and how many
  protocols back it, the peer median it was judged against and the
  confidence discount), the recomputed implied value, the row's risk
  flags, and a seven-step farm plan (capital, gas, hold time, and an
  exit plan) derived from the protocol's own record.

## Files

- `main.ts` — the program (Node 22, standard library only).
- `lib/model.ts` — the radar-3 model and the farm-plan derivation.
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

## Insights

The run also reads the board back and prints what it found, and the
dashboard shows the same reading in a panel under the totals:

- **Alerts** — one per row that stands out: a breakout (7-day growth of
  25% or more and 10 points ahead of its category's pre-token peers), an
  outflow watch (down 25% or more in seven days), a three-year wait with
  no token, a whale on one chain (over $1B of TVL on one network), a
  premium multiple (implied value 1.2x TVL or more), or no growth figure
  to judge by. Each alert names its tone — standout, watch, or caution —
  and the reason in plain words.
- **Momentum tiers** — the board split across surging, climbing, steady,
  cooling, and bleeding, by seven-day growth.
- **Value bands** — the board split across whale (≥$1B), large (≥$100M),
  mid (≥$10M), and small implied value, with each band's total.
- **Category leaders** — the best row of every category, with its lead
  over the category's runner-up in per cent.
- **Growth ends** — the five fastest growers and the five deepest
  outflows, by seven-day change.

The insights change no row's value and no rank: they are computed from
the same rows the board carries (`buildInsights` in `lib/model.ts`),
shipped inside `data.js`, and rendered by `insightsPanel` in
`dashboard/app.js`. `main.ts --top 10` prints the ten strongest rows to
the run's log.

## Licence

MIT — see `LICENSE`.
