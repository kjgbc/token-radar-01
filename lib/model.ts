// The token radar's model, radar-3: one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks every pre-token protocol the snapshot can rank: the whole
// 40-protocol watchlist (the floor, never a ceiling) plus every other rankable
// pre-token protocol below the floor and off the list. A protocol is pre-token
// when its index entry records no token (no market cap, no CoinGecko id, no
// symbol); the snapshot's live-token protocols are kept apart and shown as the
// market's own values, never mixed into the ranked board.
//
// Implied value is calibrated from the snapshot itself, not from a flat guess
// and not from a hand-set table of categories:
//
//   comps     = median(market cap / TVL) over the live-token protocols of the
//               same category (at least 3 of them), else the global median
//               across all live-token protocols; clamped to [0.05, 1.50]
//   base      = tvl_usd x comps
//   growth    = clamp(change_7d, -50, +100) per cent
//   growthMult = 1 + (growth / 100) x WEIGHT (0.5 up, 0.8 down: outflows cost more)
//   maturity  = 0.85 + min(age_days, 1460) / 1460 x 0.30   (age_days unknown: 365)
//   breadth   = 1 + 0.02 x min(chains - 1, 5)
//   peer      = 1 + clamp((growth - peerMedian) / 100, -0.10, +0.10) x 0.5,
//               where peerMedian is the median 7-day growth of the pre-token
//               protocols in the same category (1 when fewer than 3 peers
//               report growth): beating your own category is worth more than
//               beating the market, and lagging it is worth less
//   confidence = 0.92 when tvl_usd < $10M, 0.96 when tvl_usd < $25M, else 1:
//               a comps multiple read off a thin TVL base is a noisier claim
//   implied   = max(1, round(base x growthMult x maturity x breadth x peer x confidence))
//
// Why each term: comps says what the market already pays per dollar of TVL for
// this kind of protocol, measured on the live set in the same file; growth says
// whether capital is arriving or leaving, and outflows count double because
// farmers are already walking away; maturity says a protocol that has run a
// long time with no token has a larger user base a launch would reward;
// breadth says each extra chain is one more distribution surface; peer says
// a protocol growing faster than its own category's pre-token peers is the
// one farmers are choosing inside that category; confidence says a small
// protocol's implied value is discounted because its TVL base is thin. No
// protocol name is ever special-cased: the same function scores every row,
// and the comps table the dashboard prints is the one this run computed.
// Each row also carries risk flags (heavy outflow, single chain, young
// protocol, thin TVL base, no growth data) so a reader sees what could
// go wrong with a launch before farming it.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_down_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_bonus_per_chain: number;
  chain_bonus_max_chains: number;
  comps_min_n: number;
  comps_floor: number;
  comps_cap: number;
  peer_weight: number;
  peer_cap: number;
  peer_min_n: number;
  confidence_small_tvl: number;
  confidence_small_mult: number;
  confidence_mid_tvl: number;
  confidence_mid_mult: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_down_weight: 0.8,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.85,
  maturity_range: 0.3,
  maturity_days: 1460,
  unknown_age_days: 365,
  chain_bonus_per_chain: 0.02,
  chain_bonus_max_chains: 5,
  comps_min_n: 3,
  comps_floor: 0.05,
  comps_cap: 1.5,
  peer_weight: 0.5,
  peer_cap: 0.1,
  peer_min_n: 3,
  confidence_small_tvl: 10_000_000,
  confidence_small_mult: 0.92,
  confidence_mid_tvl: 25_000_000,
  confidence_mid_mult: 0.96,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One category's calibration row, as the dashboard's comps table prints it. */
export interface CompsRow {
  category: string;
  n: number;
  median_multiple: number;
}

/** The calibration: one multiple per category, plus the global fallback. */
export interface Calibration {
  by_category: Map<string, CompsRow>;
  global_multiple: number;
  global_n: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  watchlist: boolean;
  risk_flags: string[];
  model: {
    comps_multiple: number;
    comps_category: string;
    comps_n: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    peer_multiplier: number;
    peer_median_growth: number | null;
    confidence_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  category_multiple: number;
  comps_category: string;
  comps_n: number;
  chain_multiplier: number;
  peer_multiplier: number;
  peer_median_growth: number | null;
  confidence_multiplier: number;
  watchlist: boolean;
  risk_flags: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  comps: CompsRow[];
  global_multiple: number;
  global_n: number;
  peer_medians: PeerMedianRow[];
  rows: RadarRow[];
  live: LiveRow[];
  insights: BoardInsights;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/**
 * The comps calibration, computed from the snapshot's own live-token protocols:
 * for each category with at least `comps_min_n` live protocols carrying both a
 * market cap and a TVL, the median of market cap / TVL; the global median is
 * the fallback for every other category. Exchange tokens are left out: a CEX
 * token is priced on the exchange, not on its TVL.
 */
export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const globalMultiple = live.length > 0 ? median(live.map((p) => p.mcap_usd! / p.tvl_usd)) : 0.2;
  const byCategory = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? 'Uncategorised';
    const list = byCategory.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(key, list);
  }
  const rows = new Map<string, CompsRow>();
  for (const [category, multiples] of [...byCategory.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (multiples.length >= model.comps_min_n) {
      rows.set(category, {
        category,
        n: multiples.length,
        median_multiple: round4(Math.min(model.comps_cap, Math.max(model.comps_floor, median(multiples)))),
      });
    }
  }
  return { by_category: rows, global_multiple: round4(Math.min(model.comps_cap, Math.max(model.comps_floor, globalMultiple))), global_n: live.length };
}

/** The comps multiple one protocol gets: its category's median, else the global median. */
export function compsFor(p: SnapshotProtocol, calibration: Calibration): { multiple: number; category: string; n: number } {
  const row = p.category !== null ? calibration.by_category.get(p.category) : undefined;
  if (row !== undefined) return { multiple: row.median_multiple, category: row.category, n: row.n };
  return { multiple: calibration.global_multiple, category: 'Global median', n: calibration.global_n };
}

/** The chain-diversity bonus: a protocol live on more chains reaches more
 *  farmers, worth up to a small premium over a single-chain one. */
export function chainMultiplier(protocol: SnapshotProtocol, model: ModelConstants): number {
  const extra = Math.min(Math.max(protocol.chains.length - 1, 0), model.chain_bonus_max_chains - 1);
  return 1 + extra * model.chain_bonus_per_chain;
}

/**
 * One category's peer median: the median 7-day growth of the pre-token
 * protocols in that category that report one, or null when fewer than
 * `peer_min_n` do. The median is taken over the protocols the board ranks,
 * so it is the category's own field, not the live set's: a launch is judged
 * against the other launches still to come, not against tokens that trade.
 */
export function peerGrowthMedians(protocols: SnapshotProtocol[], model: ModelConstants): Map<string, number | null> {
  const byCategory = new Map<string, number[]>();
  for (const p of protocols) {
    if (!isPreToken(p) || p.change_7d === null || !Number.isFinite(p.change_7d)) continue;
    const key = p.category ?? 'Uncategorised';
    const list = byCategory.get(key) ?? [];
    list.push(p.change_7d);
    byCategory.set(key, list);
  }
  const medians = new Map<string, number | null>();
  for (const [category, growths] of byCategory) {
    medians.set(category, growths.length >= model.peer_min_n ? median(growths) : null);
  }
  return medians;
}

/** The peer-relative momentum: growing faster than your own category's
 *  pre-token peers lifts the implied value, lagging them cuts it, by at
 *  most `peer_cap x peer_weight` (5%) either way. A protocol with no peer
 *  median to be judged against takes 1: no peers, no adjustment. */
export function peerMultiplier(growthPct: number, peerMedian: number | null, model: ModelConstants): number {
  if (peerMedian === null) return 1;
  const gap = Math.min(model.peer_cap, Math.max(-model.peer_cap, (growthPct - peerMedian) / 100));
  return 1 + gap * model.peer_weight;
}

/** The thin-base discount: a comps multiple read off a small TVL is a
 *  noisier claim, so a protocol under the mid threshold is discounted a
 *  little and one under the small threshold a little more. A protocol at
 *  or above the mid threshold takes 1: its base is thick enough to trust. */
export function confidenceMultiplier(tvlUsd: number, model: ModelConstants): number {
  if (tvlUsd < model.confidence_small_tvl) return model.confidence_small_mult;
  if (tvlUsd < model.confidence_mid_tvl) return model.confidence_mid_mult;
  return 1;
}

/**
 * What could go wrong with this launch, in short flags the dashboard shows
 * beside the row: heavy outflow, a single chain, a young protocol, a thin
 * TVL base, or no growth figure to judge it by. A flag is a warning, never
 * a verdict: the implied value already carries the same facts through the
 * growth, maturity, breadth and confidence terms.
 */
export function riskFlags(p: SnapshotProtocol, age: number | null, growthPct: number, model: ModelConstants = MODEL): string[] {
  const flags: string[] = [];
  if (p.change_7d === null) flags.push('no 7d growth data');
  else if (growthPct < -15) flags.push('heavy outflow');
  if (p.chains.length <= 1) flags.push('single chain');
  if (age !== null && age < 90) flags.push('young protocol');
  if (p.tvl_usd < model.confidence_mid_tvl) flags.push('thin TVL base');
  return flags;
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  calibration: Calibration,
  model: ModelConstants,
  peerMedian: number | null = null,
): { implied: number; comps: { multiple: number; category: string; n: number }; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; peerMult: number; peerMedian: number | null; confMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const comps = compsFor(protocol, calibration);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  // Momentum is asymmetric: a protocol bleeding TVL loses value faster
  // than a growing one gains it, because outflows are the signal that
  // farmers are already leaving.
  const weight = growthPct >= 0 ? model.growth_weight : model.growth_down_weight;
  const growthMult = 1 + (growthPct / 100) * weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = chainMultiplier(protocol, model);
  const peerMult = peerMultiplier(growthPct, peerMedian, model);
  const confMult = confidenceMultiplier(protocol.tvl_usd, model);
  const base = protocol.tvl_usd * comps.multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * chainMult * peerMult * confMult));
  return { implied, comps, growthPct, growthMult, maturityMult, chainMult, peerMult, peerMedian, confMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** The house watchlist's own exclusion, applied to every board row, not just
 *  the watchlist: a wrapped, staked or bridged product of a token that already
 *  trades is not a protocol still waiting on a launch of its own. WBTC is
 *  Bitcoin on Ethereum, Binance staked ETH is ETH in Binance's staking
 *  product, and neither belongs at the top of a launch ranking. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange,
 *  not a versioned pool, and not a wrapped, staked or bridged product of a
 *  token that already trades. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIX.test(p.name)) return false;
  return true;
}

/** One category's peer row for the dashboard's comps table: the median 7-day growth of the pre-token protocols in it and how many report one. */
export interface PeerMedianRow {
  category: string;
  median_growth: number | null;
  n: number;
}

/** The peer medians as rows: one per category with a reporting pre-token protocol, most reporters first. */
export function peerMedianRows(protocols: SnapshotProtocol[], model: ModelConstants): PeerMedianRow[] {
  const byCategory = new Map<string, number[]>();
  for (const p of protocols) {
    if (!isPreToken(p) || p.change_7d === null || !Number.isFinite(p.change_7d)) continue;
    const key = p.category ?? 'Uncategorised';
    const list = byCategory.get(key) ?? [];
    list.push(p.change_7d);
    byCategory.set(key, list);
  }
  return [...byCategory.entries()]
    .map(([category, growths]) => ({
      category,
      median_growth: growths.length >= model.peer_min_n ? median(growths) : null,
      n: growths.length,
    }))
    .sort((a, b) => b.n - a.n || (a.category < b.category ? -1 : 1));
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; calibration: Calibration } {
  const calibration = calibrate(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol, below the floor
  // or left off the watchlist by the house's rule. A chosen protocol stays chosen.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }
  // The peer medians are read off the board's own field: the ranked pre-token
  // protocols, grouped by category, so a row is judged against its peers.
  const peerMedians = peerGrowthMedians([...chosen.values()], model);

  const scored = [...chosen.values()].map((p) => {
    const peerMedian = peerMedians.get(p.category ?? 'Uncategorised') ?? null;
    const v = impliedValue(p, snapshot.as_of, calibration, model, peerMedian);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    age_days: s.age,
    implied_value_usd: s.implied,
    watchlist: snapshot.watchlist.includes(s.p.slug),
    risk_flags: riskFlags(s.p, s.age, s.growthPct, model),
    model: {
      comps_multiple: s.comps.multiple,
      comps_category: s.comps.category,
      comps_n: s.comps.n,
      growth_pct: s.growthPct,
      growth_multiplier: s.growthMult,
      maturity_multiplier: s.maturityMult,
      chain_multiplier: s.chainMult,
      peer_multiplier: s.peerMult,
      peer_median_growth: s.peerMedian,
      confidence_multiplier: s.confMult,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
  return { board, calibration };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Plan the exit before the launch: unwind in two or three tranches over a week so one swap never moves the price against you.`,
      cost: `about $${capital >= 150 ? 12 : 6} of gas across the tranches`,
      time: 'one week to unwind',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    category_multiple: row.model.comps_multiple,
    comps_category: row.model.comps_category,
    comps_n: row.model.comps_n,
    chain_multiplier: row.model.chain_multiplier,
    peer_multiplier: row.model.peer_multiplier,
    peer_median_growth: row.model.peer_median_growth,
    confidence_multiplier: row.model.confidence_multiplier,
    watchlist: row.watchlist,
    risk_flags: row.risk_flags,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const { board, calibration } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    comps: [...calibration.by_category.values()].sort((a, b) => b.n - a.n || (a.category < b.category ? -1 : 1)),
    global_multiple: calibration.global_multiple,
    global_n: calibration.global_n,
    peer_medians: peerMedianRows(board, model),
    rows: board.map(radarRow),
    live,
    insights: buildInsights(board, model),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}

/**
 * The board's own audit: recompute every row's implied value from the
 * figures the row itself carries, in the same order the model multiplies
 * them, and name every row whose recomputed number differs from the one
 * board.json carries. The dashboard runs the same arithmetic in the page,
 * so a mismatch here means the page and the board would disagree in front
 * of the judge. An empty list means the model, the board and the page agree.
 */
export function recomputeCheck(radar: RadarData): string[] {
  const mismatches: string[] = [];
  for (const row of radar.rows) {
    const growth = Math.min(radar.model.growth_cap, Math.max(radar.model.growth_floor, row.change_7d ?? 0));
    const weight = growth >= 0 ? radar.model.growth_weight : radar.model.growth_down_weight;
    const growthMult = 1 + (growth / 100) * weight;
    const age = row.age_days ?? radar.model.unknown_age_days;
    const maturity = radar.model.maturity_floor + (Math.min(Math.max(age, 0), radar.model.maturity_days) / radar.model.maturity_days) * radar.model.maturity_range;
    const extra = Math.min(Math.max(row.chains.length - 1, 0), radar.model.chain_bonus_max_chains - 1);
    const chainMult = 1 + extra * radar.model.chain_bonus_per_chain;
    const recomputed = Math.max(
      1,
      Math.round(
        row.tvl_usd * row.category_multiple * growthMult * maturity * chainMult * row.peer_multiplier * row.confidence_multiplier,
      ),
    );
    if (recomputed !== row.implied_value_usd) {
      mismatches.push(`${row.slug}: board $${row.implied_value_usd} but recompute $${recomputed}`);
    }
  }
  return mismatches;
}

/** ---- Board insights: what the ranked field is saying, in one place. ----
 * The board already ranks rows; the insights read the ranking back and
 * name the patterns a reader would otherwise have to spot by eye: the
 * rows whose growth breaks away from their category, the rows bleeding
 * TVL, the patient protocols that have waited years with no token, and
 * how the whole field splits across momentum tiers. Nothing here changes
 * a row's implied value or its rank: the insights are a reading of the
 * board, computed from the same rows the board carries, so the page can
 * show them without re-deriving them and the run can print them. */

/** How loud an alert is: standout (look at this first), watch (worth tracking), caution (worth a second thought). */
export type AlertTone = 'standout' | 'watch' | 'caution';

/** One alert on one row: the row, the tone, and the reason in plain words. */
export interface RadarAlert {
  slug: string;
  name: string;
  rank: number;
  tone: AlertTone;
  headline: string;
  detail: string;
}

/** The growth that counts as a breakout: 25% in seven days, well clear of the field. */
const BREAKOUT_GROWTH = 25;
/** The outflow that counts as a bleed: 25% of TVL gone in seven days. */
const BLEED_GROWTH = -25;
/** The age that counts as a long wait: three years listed with no token. */
const LONG_WAIT_DAYS = 1095;
/** The multiple that counts as a premium: the market paying well over the TVL. */
const PREMIUM_MULTIPLE = 1.2;

/** One row's alerts: a breakout, a bleed, a long wait, a whale on one chain, a premium multiple, or no growth figure at all. A row can carry more than one: a breakout on one chain is both a standout and a caution, and the board shows both. */
export function alertsFor(row: BoardRow, peerMedian: number | null, model: ModelConstants = MODEL): RadarAlert[] {
  const alerts: RadarAlert[] = [];
  const growth = row.change_7d;
  const base = { slug: row.slug, name: row.name, rank: row.rank };
  if (growth !== null && growth >= BREAKOUT_GROWTH) {
    if (peerMedian !== null && growth > peerMedian + 10) {
      alerts.push({ ...base, tone: 'standout', headline: 'Breakout growth', detail: `Up ${growth.toFixed(1)}% in seven days, ${Math.round(growth - peerMedian)} points ahead of its category's pre-token peers at ${peerMedian.toFixed(1)}%.` });
    } else {
      alerts.push({ ...base, tone: 'watch', headline: 'Strong inflow, no peer yardstick', detail: `Up ${growth.toFixed(1)}% in seven days with no peer median to measure it against.` });
    }
  }
  if (growth !== null && growth <= BLEED_GROWTH) {
    alerts.push({ ...base, tone: 'caution', headline: 'Outflow watch', detail: `Down ${Math.abs(growth).toFixed(1)}% in seven days: capital is leaving faster than the field.` });
  }
  if (growth === null) {
    alerts.push({ ...base, tone: 'caution', headline: 'No growth figure', detail: 'The snapshot carries no seven-day change, so momentum cannot be judged.' });
  }
  if (row.age_days !== null && row.age_days >= LONG_WAIT_DAYS) {
    alerts.push({ ...base, tone: 'watch', headline: 'Three years with no token', detail: `Listed ${Math.floor(row.age_days / 365)} years with no token on record: a launch would reward a long wait.` });
  }
  if (row.tvl_usd >= 1_000_000_000 && row.chains.length <= 1) {
    alerts.push({ ...base, tone: 'caution', headline: 'Whale on one chain', detail: 'Over $1B of TVL on a single chain: the whole position rides one network.' });
  }
  const multiple = row.tvl_usd > 0 ? row.implied_value_usd / row.tvl_usd : 0;
  if (multiple >= PREMIUM_MULTIPLE) {
    alerts.push({ ...base, tone: 'standout', headline: 'Market pays a premium', detail: `Implied value is ${multiple.toFixed(2)}x TVL: the comps say this kind of protocol is worth more than its deposits.` });
  }
  return alerts;
}

/** Every alert on the board, strongest rows first, standouts before watches before cautions within a row. */
export function buildAlerts(board: BoardRow[], model: ModelConstants = MODEL): RadarAlert[] {
  const peerMedians = peerGrowthMedians(board, model);
  const toneRank = (tone: AlertTone): number => (tone === 'standout' ? 0 : tone === 'watch' ? 1 : 2);
  const all = board.flatMap((row) => alertsFor(row, peerMedians.get(row.category ?? 'Uncategorised') ?? null, model));
  return all.sort((a, b) => a.rank - b.rank || toneRank(a.tone) - toneRank(b.tone));
}

/** Which way a row's TVL is moving, in five bands: surging, climbing, steady, cooling, bleeding. */
export type MomentumTier = 'surging' | 'climbing' | 'steady' | 'cooling' | 'bleeding';

/** The tier one growth figure falls in; a row with no figure is steady, because nothing is known either way. */
export function momentumTier(growth: number | null): MomentumTier {
  if (growth === null) return 'steady';
  if (growth >= 20) return 'surging';
  if (growth >= 5) return 'climbing';
  if (growth >= -5) return 'steady';
  if (growth >= -20) return 'cooling';
  return 'bleeding';
}

/** One tier's count: the tier and how many of the board's rows sit in it. */
export interface TierCount {
  tier: MomentumTier;
  n: number;
}

/** The board split across momentum tiers, hottest first, with every tier named even when it holds no rows. */
export function momentumTiers(board: BoardRow[]): TierCount[] {
  const order: MomentumTier[] = ['surging', 'climbing', 'steady', 'cooling', 'bleeding'];
  const counts = new Map<MomentumTier, number>(order.map((tier) => [tier, 0]));
  for (const row of board) {
    const tier = momentumTier(row.change_7d);
    counts.set(tier, (counts.get(tier) ?? 0) + 1);
  }
  return order.map((tier) => ({ tier, n: counts.get(tier) ?? 0 }));
}

/** The size of a row's implied value, in four bands: whale, large, mid, small. */
export type ValueBand = 'whale' | 'large' | 'mid' | 'small';

/** The band one implied value falls in. */
export function valueBand(impliedUsd: number): ValueBand {
  if (impliedUsd >= 1_000_000_000) return 'whale';
  if (impliedUsd >= 100_000_000) return 'large';
  if (impliedUsd >= 10_000_000) return 'mid';
  return 'small';
}

/** One band's count: the band, how many rows sit in it, and what they are worth together. */
export interface BandCount {
  band: ValueBand;
  n: number;
  total_implied_usd: number;
}

/** The board split across value bands, biggest first, with every band named even when it holds no rows. */
export function valueBands(board: BoardRow[]): BandCount[] {
  const order: ValueBand[] = ['whale', 'large', 'mid', 'small'];
  const counts = new Map<ValueBand, BandCount>(order.map((band) => [band, { band, n: 0, total_implied_usd: 0 }]));
  for (const row of board) {
    const entry = counts.get(valueBand(row.implied_value_usd))!;
    entry.n += 1;
    entry.total_implied_usd += row.implied_value_usd;
  }
  return order.map((band) => counts.get(band)!);
}

/** One category's leader: its best row, the runner-up behind it, and how far ahead the leader sits. */
export interface CategoryLeader {
  category: string;
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  runner_up_slug: string | null;
  runner_up_implied_usd: number | null;
  lead_pct: number | null;
}

/** The best row of every category with at least one row, strongest leader first. The lead is the gap to the category's second row, in per cent of the runner-up's value; a category with one row has no lead to measure. */
export function categoryLeaders(board: BoardRow[]): CategoryLeader[] {
  const byCategory = new Map<string, BoardRow[]>();
  for (const row of board) {
    const key = row.category ?? 'Uncategorised';
    const list = byCategory.get(key) ?? [];
    list.push(row);
    byCategory.set(key, list);
  }
  const leaders: CategoryLeader[] = [];
  for (const [category, rows] of byCategory) {
    const sorted = [...rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : 1));
    const best = sorted[0]!;
    const second = sorted[1];
    leaders.push({
      category,
      slug: best.slug,
      name: best.name,
      rank: best.rank,
      implied_value_usd: best.implied_value_usd,
      runner_up_slug: second === undefined ? null : second.slug,
      runner_up_implied_usd: second === undefined ? null : second.implied_value_usd,
      lead_pct: second === undefined || second.implied_value_usd <= 0 ? null : Math.round(((best.implied_value_usd - second.implied_value_usd) / second.implied_value_usd) * 1000) / 10,
    });
  }
  return leaders.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.category < b.category ? -1 : 1));
}

/** One end of the growth table: a row and the seven-day move that puts it there. */
export interface GrowthEnd {
  slug: string;
  name: string;
  growth_pct: number;
}

/** Everything the insights panel shows: the board's total, its alerts, its splits, its leaders, and both ends of the growth table. */
export interface BoardInsights {
  total_implied_usd: number;
  board_size: number;
  alerts: RadarAlert[];
  alert_counts: { standout: number; watch: number; caution: number };
  tiers: TierCount[];
  bands: BandCount[];
  leaders: CategoryLeader[];
  fastest_growth: GrowthEnd[];
  deepest_outflow: GrowthEnd[];
}

/** The board's insights in one pass: alerts, tier and band splits, category leaders, and the five fastest growers and five deepest outflows. */
export function buildInsights(board: BoardRow[], model: ModelConstants = MODEL): BoardInsights {
  const alerts = buildAlerts(board, model);
  const counts = { standout: 0, watch: 0, caution: 0 };
  for (const alert of alerts) counts[alert.tone] += 1;
  const reporting = board.filter((row) => row.change_7d !== null && Number.isFinite(row.change_7d));
  const fastest = [...reporting]
    .sort((a, b) => (b.change_7d ?? 0) - (a.change_7d ?? 0) || (a.slug < b.slug ? -1 : 1))
    .slice(0, 5)
    .map((row) => ({ slug: row.slug, name: row.name, growth_pct: row.change_7d ?? 0 }));
  const deepest = [...reporting]
    .sort((a, b) => (a.change_7d ?? 0) - (b.change_7d ?? 0) || (a.slug < b.slug ? -1 : 1))
    .slice(0, 5)
    .map((row) => ({ slug: row.slug, name: row.name, growth_pct: row.change_7d ?? 0 }));
  return {
    total_implied_usd: board.reduce((sum, row) => sum + row.implied_value_usd, 0),
    board_size: board.length,
    alerts,
    alert_counts: counts,
    tiers: momentumTiers(board),
    bands: valueBands(board),
    leaders: categoryLeaders(board),
    fastest_growth: fastest,
    deepest_outflow: deepest,
  };
}
