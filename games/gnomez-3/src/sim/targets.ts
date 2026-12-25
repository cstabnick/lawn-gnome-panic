// Balance lab targets (E12.3, retuned in E12.11). Pure: no kernel, no DOM. The design's "Keeping it full: the lab" section lists what a
// world must keep doing; each target below is a named metric with a range. Retune them here, in one place; the CLI and the optimizer
// read this table. Populations are ranges around the original Dead Grid kernel in the same config (see the comment on TARGETS).

export interface HeadlessSample {
  tick: number;
  day: number;
  humans: number;
  zombies: number;
  animals: number;
  /** Alive factions (facActive). */
  factions: number;
  /** warsActive from the kernel stats. */
  wars: number;
  republics: number;
  settlements: number;
  children: number;
  /** Cumulative war starts, site owner changes (so far). */
  warStarts: number;
  siteChanges: number;
  /** Share of 32x32 tile cells holding at least DANGER_ZOMBIES zombies. */
  dangerous: number;
}

export interface HeadlessReport {
  seed: number;
  days: number;
  regions: number;
  /** Whether player politics ran (succession and coup events are only counted then). */
  politics: boolean;
  /** Population at tick 0. */
  start: { humans: number; zombies: number; animals: number };
  samples: HeadlessSample[];
  /** Counts: war-start, site-change, plus every PoliticsEvent kind (succession, coup, reckoning-called, ...). */
  events: Record<string, number>;
  /** Days each faction lived (still-alive ones are cut at the end of the run). */
  factionLifetimes: number[];
  /** Share of cells that are still dangerous at the end of the run. */
  dangerousShare: number;
  /** Number of site bases seen (0 when the kernel window held none). */
  siteCount: number;
  wallSeconds: number;
}

export interface TargetDef {
  id: string;
  label: string;
  min: number;
  max: number;
  unit: string;
}

export const DAY_TICKS = 1440;
export const SEASON_DAYS = 7;
/** E12.11: the leaders metric skips the first days (the die-off kills a third of the leaders whatever the rules); headless.ts files those events under '<kind>-early'. */
export const SETTLE_DAYS = 3;
/** A cell (32x32 tiles) is dangerous when it holds at least this many zombies (the mean over the window is about 2.4). */
export const DANGER_ZOMBIES = 3;

// E12.11: ranges re-derived against the ORIGINAL Dead Grid kernel run in the same play-like config (open world, 2048 window, 16 regions,
// 3500 humans, 10000 zombies, 2500 animals, no streamer; seeds 1337 and 4242). Its numbers (share of the start population):
//   humans   d2 0.61/0.38  d5 0.76/0.44  d10 0.92/0.51      zombies d5 0.46/0.36  d10 0.43/0.30      animals d6 1.15/1.15
// (The old table came from the classic 512x512 grid with 4000 humans, 16x denser, so its 0.05..0.17 humans were wrong for this window.)
export const TARGETS: TargetDef[] = [
  // Humans: a real early die-off but survivable, both Dead Grid seeds sit inside 0.30..0.95 on every day.
  { id: 'humans.d2', label: 'humans / start, day 2', min: 0.3, max: 0.95, unit: 'x' },
  { id: 'humans.d5', label: 'humans / start, day 5', min: 0.3, max: 0.95, unit: 'x' },
  { id: 'humans.d10', label: 'humans / start, day 10', min: 0.3, max: 0.95, unit: 'x' },
  // Zombies thin out and keep thinning slowly: Dead Grid 0.36..0.46 at day 5 and 0.30..0.43 at day 10 (never the 0.45+ the old table asked).
  { id: 'zombies.d5', label: 'zombies / start, day 5', min: 0.25, max: 0.6, unit: 'x' },
  { id: 'zombies.d10', label: 'zombies / start, day 10', min: 0.2, max: 0.55, unit: 'x' },
  { id: 'zombies.d30', label: 'zombies / start, day 30', min: 0.15, max: 0.5, unit: 'x' },
  // Dead Grid animals reach 1.15 of the start (the herds regrow to a carrying capacity); exploding past 1.4 would be a bug.
  { id: 'animals.d6', label: 'animals / start, day 6', min: 0.7, max: 1.4, unit: 'x' },
  // The world should always hold several factions with free slots left (NPC_FACTION_CAP 20 of 32 plus rivals from coups).
  { id: 'factions.d5', label: 'factions alive, day 5', min: 8, max: 24, unit: '' },
  { id: 'factions.d10', label: 'factions alive, day 10', min: 8, max: 24, unit: '' },
  { id: 'factions.d30', label: 'factions alive, day 30', min: 6, max: 24, unit: '' },
  { id: 'lifetime', label: 'mean faction lifetime', min: 5, max: 60, unit: 'd' },
  // Wars occasional and watchable (the lab counts one war per faction pair, not one per side).
  { id: 'wars.season', label: 'wars started / 7-day season', min: 0.5, max: 4, unit: '' },
  // Leadership change per faction per 60 days after the die-off: succession (a leader who died or turned), NPC Reckoning and coup. Leaders
  // die like everyone else (about a quarter of the humans a week early on), so up to one change a week is the realistic ceiling; 0.1 keeps it from freezing.
  { id: 'leaders', label: 'leader changes / faction / 60d', min: 0.1, max: 8, unit: '' },
  // Hatless pressure: share of cells still dangerous after a month. Dead Grid: 0.07 and 0.02 at day 30 (0.14 and 0.10 at day 1).
  { id: 'danger.d30', label: 'dangerous cells, day 30', min: 0.02, max: 0.25, unit: 'x' },
  // The 7 sites should change hands now and then (only when the kernel holds the site bases).
  { id: 'sites', label: 'site owner changes / 30d', min: 0.5, max: 8, unit: '' },
];

export type MetricValues = Record<string, number | null>;

/** The first sample at or after `day` (days 1-based: day 2 means tick >= 2 * dayTicks), else null. */
function sampleAt(r: HeadlessReport, day: number): HeadlessSample | null {
  for (const s of r.samples) if (s.tick >= day * DAY_TICKS) return s;
  return null;
}

export function metricValues(r: HeadlessReport): MetricValues {
  const v: MetricValues = {};
  const share = (n: number, start: number): number => (start > 0 ? n / start : 0);
  for (const d of [2, 5, 10]) {
    const s = sampleAt(r, d);
    v[`humans.d${d}`] = s ? share(s.humans, r.start.humans) : null;
  }
  for (const d of [5, 10, 30]) {
    const s = sampleAt(r, d);
    v[`zombies.d${d}`] = s ? share(s.zombies, r.start.zombies) : null;
  }
  const a6 = sampleAt(r, 6);
  v['animals.d6'] = a6 ? share(a6.animals, r.start.animals) : null;
  for (const d of [5, 10, 30]) {
    const s = sampleAt(r, d);
    v[`factions.d${d}`] = s ? s.factions : null;
  }
  v.lifetime = r.factionLifetimes.length > 0 ? r.factionLifetimes.reduce((a, b) => a + b, 0) / r.factionLifetimes.length : null;
  const weeks = r.days / SEASON_DAYS;
  v['wars.season'] = r.days >= SEASON_DAYS ? (r.events['war-start'] ?? 0) / weeks : null;
  const meanFac = r.samples.length > 0 ? r.samples.reduce((a, s) => a + s.factions, 0) / r.samples.length : 0;
  v.leaders = r.politics && meanFac > 0 && r.days >= SETTLE_DAYS + 4
    ? (((r.events.succession ?? 0) + (r.events.coup ?? 0) + (r.events['reckoning-won'] ?? 0)) / meanFac) * (60 / (r.days - SETTLE_DAYS))
    : null;
  v['danger.d30'] = r.days >= 30 ? r.dangerousShare : null;
  v.sites = r.siteCount > 0 && r.days >= 7 ? ((r.events['site-change'] ?? 0) * 30) / r.days : null;
  return v;
}

export interface TargetRow { id: string; value: number; min: number; max: number; ok: boolean; score01: number }
export interface TargetScore { total01: number; rows: TargetRow[] }

/** 1 inside the range, falling linearly to 0 one range width outside it. */
export function rangeScore(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value >= min && value <= max) return 1;
  const span = Math.max(1e-9, max - min);
  const dist = value < min ? min - value : value - max;
  return Math.max(0, 1 - dist / span);
}

export function scoreValues(values: MetricValues): TargetScore {
  const rows: TargetRow[] = [];
  for (const t of TARGETS) {
    const value = values[t.id];
    if (value === null || value === undefined) continue;
    const ok = value >= t.min && value <= t.max;
    rows.push({ id: t.id, value, min: t.min, max: t.max, ok, score01: rangeScore(value, t.min, t.max) });
  }
  const total01 = rows.length > 0 ? rows.reduce((a, r) => a + r.score01, 0) / rows.length : 0;
  return { total01, rows };
}

export function scoreTargets(report: HeadlessReport): TargetScore {
  return scoreValues(metricValues(report));
}

/** Mean of each metric over several runs (metrics missing in some runs average over the runs that have them). */
export function meanValues(reports: HeadlessReport[]): MetricValues {
  const out: MetricValues = {};
  const all = reports.map(metricValues);
  for (const t of TARGETS) {
    const xs = all.map((m) => m[t.id]).filter((x): x is number => typeof x === 'number');
    out[t.id] = xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  }
  return out;
}
