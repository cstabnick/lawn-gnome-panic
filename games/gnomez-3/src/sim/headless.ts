// Headless balance run (E12.3): builds the play world's kernel window (open world, fenced-basin, the play params), steps N days
// at kernel speed with no streamer and no rendering, samples the stats and the faction table, and returns a HeadlessReport.
// Deterministic per seed (same kernel, same chunking, no Math.random). Scoring lives in targets.ts.
import { createSim, DEFAULT_PARAMS, type SimParams } from './bridge';
import { createPlayerPolitics } from '../game/politicsPlayer';
import { CLOCK } from '../config';
import { foundFactionWith } from '../game/society';
import {
  DANGER_ZOMBIES, SETTLE_DAYS, TARGETS, meanValues, metricValues, scoreValues,
  type HeadlessReport, type HeadlessSample, type MetricValues,
} from './targets';

export type { HeadlessReport, HeadlessSample } from './targets';

export interface HeadlessOpts {
  seed: number;
  days: number;
  regions?: 8 | 16;
  /** Ticks between report samples (default 360, a quarter day). */
  sampleEveryTicks?: number;
  /** Start humans (default: the play value, DEFAULT_PARAMS.initialHumans). */
  humans?: number;
  /** Run player politics so succession, reckoning and coup events are counted (default true). */
  politics?: boolean;
  /** Called once per finished day. */
  onProgress?(day: number): void;
}

const MAX_FACTIONS = 32;
const MAX_BASES = 512;
const BASE_KIND_SITE = 4;
const WAR_NONE = 255;
/** Faction, war and site tracking granularity: the politics hour (60 ticks). */
const CHUNK = 60;
const CELL = 32;
const CELLS = 2048 / CELL;

export async function runHeadless(opts: HeadlessOpts): Promise<HeadlessReport> {
  const t0 = Date.now();
  const regions = opts.regions ?? 16;
  const sampleEvery = Math.max(CHUNK, Math.round((opts.sampleEveryTicks ?? 360) / CHUNK) * CHUNK);
  const withPolitics = opts.politics !== false;
  const params: SimParams = {
    ...DEFAULT_PARAMS, worldMode: 'open', worldRegions: regions, worldShape: 'fenced-basin',
    ...(opts.humans !== undefined ? { initialHumans: opts.humans } : {}),
  };
  const sim = await createSim(opts.seed, params);
  if (!sim.openWorld) throw new Error('runHeadless: the sim did not load an open world');
  const views = sim.stream.views;
  // Coups and breakaways split the faction the way play does (societyAdapter): the loyalists found a rival through foundFactionWith.
  const events: Record<string, number> = { 'war-start': 0, 'site-change': 0 };
  const politics = withPolitics ? createPlayerPolitics({
    foundRival: (spec) => {
      const st = sim.readStats();
      const n = Math.min(st.activeAgents, views.agUid.length);
      let idx = -1;
      for (let i = 0; i < n; i++) if (views.agUid[i] === spec.leaderUid) { idx = i; break; }
      if (idx < 0) { events['rival-lost'] = (events['rival-lost'] ?? 0) + 1; return { ok: false, slot: -1 }; }
      const r = foundFactionWith(
        { views, kernel: sim.stream, originX: 0, originY: 0, tick: st.tick, activeAgents: st.activeAgents },
        {
          leaderUid: spec.leaderUid, memberUids: [spec.leaderUid, ...spec.memberUids.filter((u) => u !== spec.leaderUid)],
          x: Math.floor(views.agX[idx]), y: Math.floor(views.agY[idx]), stores: { mats: 2, food: 6, water: 6 }, hostileTo: spec.hostileTo,
        },
      );
      events[r.ok ? 'rival-founded' : 'rival-failed'] = (events[r.ok ? 'rival-founded' : 'rival-failed'] ?? 0) + 1;
      return { ok: r.ok, slot: r.slot };
    },
  }) : null;

  const st0 = sim.readStats();
  const start = { humans: st0.humans, zombies: st0.zombies, animals: st0.animals };
  const lifetimes: number[] = [];
  const bornAt = new Int32Array(MAX_FACTIONS).fill(-1);
  const foundedSeen = new Uint32Array(MAX_FACTIONS);
  const prevWar = new Uint8Array(MAX_FACTIONS).fill(WAR_NONE);
  const siteOwner = new Int32Array(MAX_BASES).fill(-2);
  const siteSeen = new Set<number>();
  const counts = new Uint16Array(CELLS * CELLS);

  const dangerous = (): number => {
    counts.fill(0);
    const n = sim.readStats().activeAgents;
    for (let i = 0; i < n; i++) {
      if (views.agKind[i] !== 2) continue;
      const cx = Math.min(CELLS - 1, Math.max(0, Math.floor(views.agX[i] / CELL)));
      const cy = Math.min(CELLS - 1, Math.max(0, Math.floor(views.agY[i] / CELL)));
      counts[cy * CELLS + cx]++;
    }
    let hot = 0;
    for (let i = 0; i < counts.length; i++) if (counts[i] >= DANGER_ZOMBIES) hot++;
    return hot / counts.length;
  };

  const track = (tick: number): void => {
    for (let f = 0; f < MAX_FACTIONS; f++) {
      const active = views.facActive[f] !== 0;
      if (active && bornAt[f] >= 0 && foundedSeen[f] !== views.facFounded[f]) {
        // The slot was freed and re-founded between two looks.
        lifetimes.push((tick - bornAt[f]) / CLOCK.dayTicks);
        bornAt[f] = -1;
      }
      if (active) {
        if (bornAt[f] < 0) { bornAt[f] = views.facFounded[f] > 0 ? Math.min(tick, views.facFounded[f]) : tick; foundedSeen[f] = views.facFounded[f]; }
        const w = views.facWarTarget[f];
        // The kernel sets the target on both sides of a war: count it once, from the lower slot.
        if (w !== WAR_NONE && prevWar[f] === WAR_NONE && f < w) events['war-start']++;
        prevWar[f] = w;
      } else {
        if (bornAt[f] >= 0) { lifetimes.push((tick - bornAt[f]) / CLOCK.dayTicks); bornAt[f] = -1; }
        prevWar[f] = WAR_NONE;
      }
    }
    for (let b = 0; b < MAX_BASES; b++) {
      if (views.baseKind[b] !== BASE_KIND_SITE || views.baseSite[b] === 0) continue;
      siteSeen.add(b);
      const o = views.baseOwner[b];
      if (siteOwner[b] !== -2 && siteOwner[b] !== o) events['site-change']++;
      siteOwner[b] = o;
    }
  };

  const samples: HeadlessSample[] = [];
  const sample = (): void => {
    const s = sim.readStats();
    let factions = 0;
    for (let f = 0; f < MAX_FACTIONS; f++) if (views.facActive[f] !== 0) factions++;
    samples.push({
      tick: s.tick, day: s.day, humans: s.humans, zombies: s.zombies, animals: s.animals, factions, wars: s.warsActive,
      republics: s.republics, settlements: s.settlements, children: s.children,
      warStarts: events['war-start'], siteChanges: events['site-change'], dangerous: dangerous(),
    });
  };

  const end = Math.round(opts.days * CLOCK.dayTicks);
  track(0);
  sample();
  let tick = 0;
  let lastDay = 0;
  while (tick < end) {
    const step = Math.min(CHUNK, end - tick);
    sim.step(step);
    tick = sim.readStats().tick;
    track(tick);
    if (politics) {
      for (const ev of politics.step(views, tick)) {
        // A first leader for a fresh faction (other = 0) is the founding, not a succession.
        let kind: string = ev.kind === 'succession' && !ev.other ? 'first-leader' : ev.kind;
        // The first days are the die-off: leader changes then are counted apart so the leaders metric reads the settled world.
        if (tick < SETTLE_DAYS * CLOCK.dayTicks && (kind === 'succession' || kind === 'coup' || kind === 'reckoning-won')) kind += '-early';
        events[kind] = (events[kind] ?? 0) + 1;
      }
    }
    if (tick % sampleEvery === 0 || tick >= end) sample();
    const day = Math.floor(tick / CLOCK.dayTicks);
    if (day > lastDay) { lastDay = day; opts.onProgress?.(day); }
  }
  for (let f = 0; f < MAX_FACTIONS; f++) if (bornAt[f] >= 0) lifetimes.push((tick - bornAt[f]) / CLOCK.dayTicks);

  return {
    seed: opts.seed, days: opts.days, regions, politics: withPolitics, start, samples, events,
    factionLifetimes: lifetimes, dangerousShare: samples[samples.length - 1].dangerous, siteCount: siteSeen.size,
    wallSeconds: (Date.now() - t0) / 1000,
  };
}

const f1 = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(2));

function targetLines(values: MetricValues): string[] {
  const score = scoreValues(values);
  const lines = ['target                               value      range            ok   score'];
  for (const t of TARGETS) {
    const v = values[t.id];
    const row = score.rows.find((r) => r.id === t.id);
    const range = `${f1(t.min)}..${f1(t.max)}${t.unit}`;
    lines.push(
      `${t.label.padEnd(36)} ${(v == null ? 'n/a' : f1(v)).padStart(7)}  ${range.padEnd(15)}  ${row ? (row.ok ? 'ok  ' : 'MISS') : '--  '} ${row ? row.score01.toFixed(2) : ''}`,
    );
  }
  lines.push(`total01 ${score.total01.toFixed(3)}  (${score.rows.filter((r) => r.ok).length}/${score.rows.length} in range)`);
  return lines;
}

/** Compact text: header, one line per day for the populations, event counts, then the TARGETS rows. */
export function formatReport(r: HeadlessReport): string {
  const out: string[] = [];
  out.push(`seed ${r.seed}  days ${r.days}  regions ${r.regions}  politics ${r.politics ? 'on' : 'off'}  wall ${r.wallSeconds.toFixed(1)}s`);
  out.push(`start humans ${r.start.humans} zombies ${r.start.zombies} animals ${r.start.animals}`);
  out.push('day  humans zombies animals fac wars rep set kids  danger');
  let lastDay = -1;
  for (const s of r.samples) {
    const d = Math.floor(s.tick / CLOCK.dayTicks);
    if (d === lastDay || s.tick % CLOCK.dayTicks !== 0) continue;
    lastDay = d;
    out.push(
      `${String(d).padStart(3)} ${String(s.humans).padStart(7)} ${String(s.zombies).padStart(7)} ${String(s.animals).padStart(7)} ` +
      `${String(s.factions).padStart(3)} ${String(s.wars).padStart(4)} ${String(s.republics).padStart(3)} ${String(s.settlements).padStart(3)} ` +
      `${String(s.children).padStart(4)}  ${s.dangerous.toFixed(2)}`,
    );
  }
  out.push(`events ${Object.entries(r.events).map(([k, v]) => `${k}=${v}`).join(' ')}  sites ${r.siteCount}`);
  out.push(...targetLines(metricValues(r)));
  return out.join('\n');
}

/** Summary over several seeds: the mean of every metric against the same ranges. */
export function formatMeans(reports: HeadlessReport[]): string {
  const days = reports[0]?.days ?? 0;
  const wall = reports.reduce((a, r) => a + r.wallSeconds, 0);
  return [
    `MEAN over ${reports.length} seeds (${reports.map((r) => r.seed).join(',')})  days ${days}  wall ${wall.toFixed(1)}s`,
    ...targetLines(meanValues(reports)),
  ].join('\n');
}
