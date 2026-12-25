// Day weather, spells, wind and gusts (mechanics §5; contracts §6). Pure: no three.js, no DOM.
import type { DayPhase, EnvState, Sim, Spell, SpellKind, Terrain, Vec2, WorldState } from '../types';
import {
  CREEK_RISE, DAWN_END, DAY_LEN, DUSK_START, GUST_GAIN, GUST_GAP, GUST_LEN, GUST_WARN, NIGHT_START,
  RAIN_AVG_S, WIND_EXPOSED, WIND_HEIGHT, WIND_MUL_MAX,
} from '../config';
import { nextRandom, rand } from './rng';

export interface EnvChange { phase: DayPhase | null; spell: Spell | null; gustWarn: boolean }

// Local tuning (not in config): spell length, its weights, the wind salt and the gust threshold.
const SPELL_MIN_S = 180;
const SPELL_SPAN_S = 300;
const SPELL_WEIGHTS: [SpellKind, number][] = [['clear', 0.4], ['overcast', 0.25], ['drizzle', 0.2], ['rain', 0.15]];
const WIND_SALT = 1;                    // keeps the wind draw apart from the spell draws of the same day
const GUST_WIND_MIN = 0.3;              // gusts only blow above this wind strength

const DAY1_SPELLS: Spell[] = [
  { kind: 'clear', start: 0, end: 420 },
  { kind: 'overcast', start: 420, end: 540 },
  { kind: 'drizzle', start: 540, end: 780 },
  { kind: 'overcast', start: 780, end: 900 },
  { kind: 'clear', start: 900, end: DAY_LEN },
];

const gustTotal = new WeakMap<EnvState, number>();   // length of the current gust, for its sine

function dayRng(seed: number, day: number, salt = 0): { rng: number } {
  return { rng: seed * 7919 + day * 104729 + salt };
}

function pickKind(r: number): SpellKind {
  let acc = 0;
  for (const [kind, w] of SPELL_WEIGHTS) {
    acc += w;
    if (r < acc) return kind;
  }
  return 'rain';
}

function windVec(dir: number, s: number): Vec2 {
  return [Math.sin(dir) * s, Math.cos(dir) * s];
}

export function spellsForDay(seed: number, day: number): Spell[] {
  if (day === 1) return DAY1_SPELLS.map((s) => ({ ...s }));
  const state = dayRng(seed, day);
  const out: Spell[] = [];
  let t = 0;
  while (t < DAY_LEN) {
    const len = SPELL_MIN_S + SPELL_SPAN_S * nextRandom(state);
    const kind = pickKind(nextRandom(state));
    const end = Math.min(DAY_LEN, t + len);
    out.push({ kind, start: t, end });
    t = end;
  }
  return out;
}

export function windForDay(seed: number, day: number): Vec2 {
  if (day === 1) return [0.6 * Math.PI, 0.3];
  const r = nextRandom(dayRng(seed, day, WIND_SALT));
  return [r * 2 * Math.PI, 0.15 + 0.6 * r];
}

export function spellAt(spells: Spell[], clock: number): Spell {
  for (const s of spells) if (s.start <= clock && clock < s.end) return s;
  return spells[spells.length - 1] ?? { kind: 'clear', start: 0, end: DAY_LEN };
}

export function rainOf(kind: SpellKind): number {
  if (kind === 'drizzle') return 0.5;
  if (kind === 'rain') return 1;
  return 0;
}

export function dayPhase(clock: number): DayPhase {
  if (clock < DAWN_END) return 'dawn';
  if (clock < DUSK_START) return 'day';
  if (clock < NIGHT_START) return 'dusk';
  return 'night';
}

export function initEnv(world: WorldState): EnvState {
  const spell = spellAt(world.weather.spells, world.clock);
  const rainNow = rainOf(spell.kind);
  const [dir, s] = world.weather.wind;
  return {
    phase: dayPhase(world.clock), spell, rainNow, rain60: rainNow, creekLevel: CREEK_RISE * rainNow,
    wind: windVec(dir, s), gust: 0, nextGust: 10, gustLeft: 0, warned: false,
  };
}

export function stepEnv(sim: Sim, _t: Terrain, dt: number): EnvChange {
  const { world, env } = sim;
  world.clock = Math.min(DAY_LEN, world.clock + dt);

  const phase = dayPhase(world.clock);
  const spell = spellAt(world.weather.spells, world.clock);
  const change: EnvChange = {
    phase: phase !== env.phase ? phase : null,
    spell: spell.start !== env.spell.start || spell.kind !== env.spell.kind ? spell : null,
    gustWarn: false,
  };
  env.phase = phase;
  env.spell = spell;
  env.rainNow = rainOf(spell.kind);
  env.rain60 += ((env.rainNow - env.rain60) * dt) / RAIN_AVG_S;
  env.creekLevel = CREEK_RISE * env.rain60;

  const [dir, s] = world.weather.wind;
  if (s > GUST_WIND_MIN) {
    if (env.gustLeft > 0) {
      env.gustLeft = Math.max(0, env.gustLeft - dt);
      const total = gustTotal.get(env) ?? GUST_LEN[1];
      env.gust = env.gustLeft > 0 ? Math.sin(Math.PI * Math.min(1, 1 - env.gustLeft / total)) : 0;
    } else {
      env.gust = 0;
    }
    env.nextGust -= dt;
    if (env.nextGust <= GUST_WARN && !env.warned) {
      env.warned = true;
      change.gustWarn = true;
    }
    if (env.nextGust <= 0) {
      const len = GUST_LEN[0] + (GUST_LEN[1] - GUST_LEN[0]) * rand(sim);
      gustTotal.set(env, len);
      env.gustLeft = len;
      env.gust = 0;
      env.nextGust = GUST_GAP[0] + (GUST_GAP[1] - GUST_GAP[0]) * rand(sim);
      env.warned = false;
    }
  } else {
    env.gust = 0;
    env.gustLeft = 0;
  }

  const m = 1 + GUST_GAIN * env.gust;
  const [wx, wz] = windVec(dir, s);
  env.wind = [wx * m, wz * m];
  return change;
}

export function windAt(env: EnvState, y: number, exposed: boolean): Vec2 {
  const k = Math.min(WIND_MUL_MAX, 1 + Math.max(0, y - 0.5) / WIND_HEIGHT) * (exposed ? WIND_EXPOSED : 1);
  return [env.wind[0] * k, env.wind[1] * k];
}

/** Replaces [from, from + dur) (clamped to the day) with one spell, trimming or splitting the others. */
export function scriptSpell(world: WorldState, kind: SpellKind, from: number, dur: number): void {
  const a = Math.max(0, from);
  const b = Math.min(DAY_LEN, from + dur);
  if (b <= a) return;
  const out: Spell[] = [];
  for (const s of world.weather.spells) {
    if (s.end <= a || s.start >= b) {
      out.push(s);
      continue;
    }
    if (s.start < a) out.push({ kind: s.kind, start: s.start, end: a });
    if (s.end > b) out.push({ kind: s.kind, start: b, end: s.end });
  }
  out.push({ kind, start: a, end: b });
  out.sort((x, y) => x.start - y.start);
  world.weather.spells = out;
}
