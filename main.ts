// Token Radar, radar-3 (Node 22, standard library only).
//
// One run: read the sealed DefiLlama snapshot, rank every pre-token protocol
// with the comps-calibrated model in lib/model.ts, and write the grader's
// /output — board.json (the ranked board), data.js (the dashboard's dataset),
// dashboard/ and screenshots/ (copied from this repository), and dossier.json
// (built last with the vendored make.fun library, which the scorer rebuilds
// byte for byte).
//
// The dashboard is a static page, no framework and no network: it reads the
// data.js this program writes beside it, so the page and the board can never
// disagree about a row.
//
// In the grader's container the snapshot is mounted at /input/snapshot.json
// and the output goes to /output. Anywhere else, pass both explicitly:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot, recomputeCheck } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** Caps the scorer holds the output to (reference/gate.json). */
const TEXT_CAP_BYTES = 65_536;
const SHOT_CAP = { max: 4, max_bytes: 524_288 };
const DASH_CAP = { max_files: 400, max_bytes: 4_194_304 };
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** The value of a `--name value` or `--name=value` argument, or `fallback`. */
function flag(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

/** Fail with a message on stderr and exit code 2 when the input is unusable. */
function fail(message: string): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(2);
}

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const inputGiven = flag('input', '/input');
const inputPath = inputGiven.endsWith('.json') ? inputGiven : join(inputGiven, 'snapshot.json');
if (!existsSync(inputPath)) {
  fail(`no snapshot at ${inputPath}: pass --input <snapshot.json|directory> or mount the sealed /input`);
}
const outDir = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Score the snapshot, and refuse to write a board the gate would refuse.
const snapshot = parseSnapshot(readFileSync(inputPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const problem = boardIssue(board, snapshot);
if (problem !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${problem}\n`);
  process.exit(1);
}
// The dashboard recomputes every row in the page from the same figures; if
// the recompute disagrees with the board, the page and the board would
// disagree in front of the judge, so refuse to write the output at all.
const mismatches = recomputeCheck(radar);
if (mismatches.length > 0) {
  process.stderr.write(`token radar: the dashboard's recompute disagrees with the board on ${mismatches.length} row${mismatches.length === 1 ? '' : 's'}: ${mismatches.slice(0, 3).join('; ')}\n`);
  process.exit(1);
}

/** Copy a directory's regular files into `dest`, skipping dotfiles, and return their names. */
function copyDir(from: string, dest: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(dest, { recursive: true });
  const names: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const src = join(from, name);
    if (!statSync(src).isFile()) continue;
    copyFileSync(src, join(dest, name));
    names.push(name);
  }
  return names;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));
copyDir(join(repoRoot, 'dashboard'), join(outDir, 'dashboard'));

const shots = copyDir(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!SHOT_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, { text_max_bytes: TEXT_CAP_BYTES, screenshots: SHOT_CAP, dashboard: DASH_CAP }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ${join(outDir, 'dashboard')} (3 files), ${join(outDir, 'screenshots')} (${shots.length} images) and ${join(outDir, 'dossier.json')}\n` +
    `token radar: radar-3 top row ${board[0]!.slug} at $${board[0]!.implied_value_usd.toLocaleString('en-US')}, ` +
    `${board.filter((r) => r.risk_flags.length > 0).length} rows carry a risk flag, ` +
    `board total implied value $${board.reduce((sum, r) => sum + r.implied_value_usd, 0).toLocaleString('en-US')}\n`,
);

// The insights are a reading of the board, not a second ranking: how many
// alerts each tone raised, how the field splits across momentum tiers, and
// the strongest category leader, so a run's log says what the board found.
const insights = radar.insights;
const tierLine = insights.tiers.map((t) => `${t.tier} ${t.n}`).join(', ');
const topLeader = insights.leaders[0];
process.stdout.write(
  `token radar: insights: ${insights.alerts.length} alerts ` +
    `(${insights.alert_counts.standout} standout, ${insights.alert_counts.watch} watch, ${insights.alert_counts.caution} caution); ` +
    `momentum ${tierLine}; ` +
    (topLeader === undefined
      ? 'no category leader\n'
      : `strongest category leader ${topLeader.name} (${topLeader.category}) at $${topLeader.implied_value_usd.toLocaleString('en-US')}` +
        (topLeader.lead_pct === null ? '\n' : `, ${topLeader.lead_pct}% ahead of its runner-up\n`)),
);

// A compact top-N table for the run's log: `--top 10` prints the ten
// strongest rows with their growth and their implied value, one line each,
// so a reader can see the head of the board without opening board.json.
const topN = Math.max(0, Math.floor(Number(flag('top', '0'))));
if (topN > 0) {
  const shown = board.slice(0, topN);
  const growthText = (value: number | null): string => (value === null ? 'n/a' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`);
  process.stdout.write(
    `token radar: top ${shown.length} by implied value\n` +
      shown.map((r) => `token radar: #${r.rank} ${r.name} ${growthText(r.change_7d)} $${r.implied_value_usd.toLocaleString('en-US')}`).join('\n') +
      '\n',
  );
}
