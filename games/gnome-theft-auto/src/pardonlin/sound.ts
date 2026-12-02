// Pardonlin's own sounds (E30): the steeple bell on the hour, an accordion on the quay, café cups and chatter, pigeons,
// the boules' clack, the baker's door bell. Positional one-shots on the ambience bus (sound/bus.ts playAt), fired on
// timers near their spots while the player is in town. app.ts updates it every frame.
import { playAt } from '../sound/bus';
import { hourOfPhase } from './clock';
import { registerPardonlinSounds } from './sounds.recipes';

export interface PardonlinSound {
  /** px, pz: the listener. night: 0 day .. 1 night. inside: the player is in an interior (no street sounds). */
  update(dt: number, px: number, pz: number, night: number, inside: boolean): void;
}

export type SpotKind =
  | 'bell' | 'accordion' | 'cafe' | 'pigeons' | 'boules' | 'bakery'
  | 'market' | 'cello' | 'leftcafe' | 'shears' | 'fountain' | 'allotment' | 'quay' | 'bicycle';

export interface SoundSpot {
  id: string;
  kind: SpotKind;
  x: number;
  z: number;
  /** Seconds between plays: a random gap in [min, max]. The bell is set by the clock instead (bellTolls). */
  every: [number, number];
}

/** Audible range in metres per kind. */
export const RANGE: Record<SpotKind, number> = {
  bell: 260, accordion: 45, cafe: 30, pigeons: 30, boules: 30, bakery: 30,
  market: 40, cello: 30, leftcafe: 30, shears: 25, fountain: 30, allotment: 35, quay: 45, bicycle: 30,
};
/** Per-kind gain on the ambience bus. */
export const GAIN: Record<SpotKind, number> = {
  bell: 0.9, accordion: 0.8, cafe: 0.7, pigeons: 0.6, boules: 0.7, bakery: 0.8,
  market: 0.7, cello: 0.8, leftcafe: 0.7, shears: 0.7, fountain: 0.6, allotment: 0.7, quay: 0.7, bicycle: 0.8,
};
/** Nothing at all plays farther than this from the town centre. */
const HUB = { x: -1600, z: 100 };
const HUB_RANGE = 700;
/** Seconds between tolls of the bell, and how late the joke toll is after the last counted one. */
const TOLL_GAP = 1.1;
const LATE_GAP = 3;
/** Beyond this the bell is softer, so it never sounds like an alarm. */
const BELL_SOFT_FROM = 120;
const BELL_SOFT_GAIN = 0.55;
/** At night (night > this) most spots go quiet; the fountain and the rigging keep going. */
const NIGHT = 0.6;
const MURMUR_AT_NIGHT = 0.3;
const NIGHT_KINDS: ReadonlySet<SpotKind> = new Set<SpotKind>(['fountain', 'quay']);
const SEED = 0x9a7d1f;

/** The steeple of the Church of the Second Helping. */
const STEEPLE = { x: -1537, z: 335 };

export const SOUND_SPOTS: readonly SoundSpot[] = [
  { id: 'bell', kind: 'bell', x: STEEPLE.x, z: STEEPLE.z, every: [3600, 3600] },
  { id: 'accordion', kind: 'accordion', x: -1586, z: 180, every: [14, 26] },
  { id: 'cafe-1', kind: 'cafe', x: -1522, z: 160, every: [3, 7] },
  { id: 'cafe-2', kind: 'cafe', x: -1522, z: 200, every: [3, 7] },
  { id: 'cafe-3', kind: 'cafe', x: -1530, z: -215, every: [3, 7] },
  { id: 'pigeons-1', kind: 'pigeons', x: -1510, z: -240, every: [5, 11] },
  { id: 'pigeons-2', kind: 'pigeons', x: -1733, z: 150, every: [5, 11] },
  { id: 'pigeons-3', kind: 'pigeons', x: -1520, z: -340, every: [5, 11] },
  { id: 'boules', kind: 'boules', x: -1545, z: -250, every: [6, 14] },
  { id: 'bakery', kind: 'bakery', x: -1522, z: 140, every: [10, 20] },
  // The Left Bank.
  { id: 'market-1', kind: 'market', x: -1745, z: 140, every: [5, 11] },
  { id: 'market-2', kind: 'market', x: -1720, z: 215, every: [6, 13] },
  { id: 'cello', kind: 'cello', x: -1668, z: -108, every: [14, 28] },
  { id: 'leftcafe', kind: 'leftcafe', x: -1712, z: 20, every: [3, 7] },
  // The Gardens.
  { id: 'shears', kind: 'shears', x: -1508, z: -757, every: [4, 9] },
  { id: 'fountain', kind: 'fountain', x: -1510, z: -720, every: [1.5, 2.5] },
  { id: 'allotment-1', kind: 'allotment', x: -1470, z: 600, every: [10, 20] },
  { id: 'allotment-2', kind: 'allotment', x: -1430, z: 790, every: [12, 24] },
  { id: 'quay', kind: 'quay', x: -1500, z: 1030, every: [3, 8] },
  // The streets.
  { id: 'bike-1', kind: 'bicycle', x: -1462, z: -300, every: [8, 20] },
  { id: 'bike-2', kind: 'bicycle', x: -1462, z: 0, every: [8, 20] },
  { id: 'bike-3', kind: 'bicycle', x: -1462, z: 300, every: [8, 20] },
  { id: 'bike-hatwheel', kind: 'bicycle', x: -1555, z: -30, every: [8, 20] },
];

/**
 * The steeple's schedule (pure): non-null when an in-game hour or half hour was crossed between two clock phases
 * (phase wraps 1 -> 0). On the hour: the 12-hour count of tolls, plus one late toll as a joke. On the half hour: one
 * toll. Quiet from 21:30 to 07:00: the bell is on strike at night.
 */
export function bellTolls(prevPhase: number, phase: number): { tolls: number; late: boolean } | null {
  const h0 = hourOfPhase(prevPhase);
  let h1 = hourOfPhase(phase);
  if (h1 < h0) h1 += 24;
  if (h1 - h0 > 1) return null; // a jump in the clock (time flag, pause): no catching up
  const k0 = Math.floor(h0 * 2);
  const k1 = Math.floor(h1 * 2);
  if (k1 <= k0) return null;
  const mark = (k1 / 2) % 24;
  if (mark >= 21.5 || mark < 7) return null;
  if (Number.isInteger(mark)) return { tolls: mark % 12 || 12, late: true };
  return { tolls: 1, late: false };
}

/** Small seeded PRNG so the timers are the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PardonlinSoundOptions {
  /** The world clock's phase (atmosphere.ts; clock.ts hourOfPhase turns it into hours). Default: always noon. */
  phase?: () => number;
}

export function createPardonlinSound(opts: PardonlinSoundOptions = {}): PardonlinSound {
  const phaseNow = opts.phase ?? (() => 0.25);
  const rng = mulberry32(SEED);
  const next = SOUND_SPOTS.map((s) => rng() * s.every[1]);
  const toggle = SOUND_SPOTS.map(() => false);
  const bellIndex = SOUND_SPOTS.findIndex((s) => s.kind === 'bell');
  /** Tolls queued by the clock. */
  const pending: number[] = [];
  let clock = 0;
  let started = false;
  let prevPhase: number | null = null;

  const gap = (s: SoundSpot): number => s.every[0] + rng() * (s.every[1] - s.every[0]);

  function toll(px: number, pz: number, inside: boolean): void {
    const s = SOUND_SPOTS[bellIndex];
    const d = Math.hypot(s.x - px, s.z - pz);
    if (d > RANGE.bell) return;
    // The bell tolls indoors too, quieter; far away it is softer still.
    const gain = GAIN.bell * (inside ? 0.5 : 1) * (d > BELL_SOFT_FROM ? BELL_SOFT_GAIN : 1);
    playAt('pl-bell', s, { maxDist: RANGE.bell, bus: 'ambience', gain });
  }

  /** Play spot i if the listener is in its range. */
  function fire(i: number, px: number, pz: number, night: number, inside: boolean): void {
    const s = SOUND_SPOTS[i];
    const range = RANGE[s.kind];
    if (Math.hypot(s.x - px, s.z - pz) > range) return;
    if (inside) return;
    const o = { maxDist: range, bus: 'ambience' as const, gain: GAIN[s.kind] };

    if (night > NIGHT) {
      // Night: the fountain and the rigging go on; cafes murmur now and then; the rest sleep.
      if ((s.kind === 'cafe' || s.kind === 'leftcafe') && rng() < MURMUR_AT_NIGHT) playAt('pl-murmur', s, o);
      else if (s.kind === 'fountain') playAt('pl-fountain', s, o);
      else if (s.kind === 'quay') playAt('pl-rigging', s, o);
      return;
    }
    toggle[i] = !toggle[i];
    switch (s.kind) {
      case 'accordion': playAt('pl-accordion', s, o); break;
      case 'cafe':
      case 'leftcafe': playAt(toggle[i] ? 'pl-murmur' : 'pl-cup-clink', s, o); break;
      case 'pigeons': playAt('pl-coo', s, o); break;
      case 'boules': playAt('pl-boules-clack', s, o); break;
      case 'bakery': playAt('pl-shop-bell', s, o); break;
      case 'market': playAt(toggle[i] ? 'pl-haggle' : 'pl-stall-bell', s, o); break;
      case 'cello': playAt('pl-cello', s, o); break;
      case 'shears': playAt('pl-shears', s, o); break;
      case 'fountain': playAt('pl-fountain', s, o); break;
      case 'allotment': playAt(s.id.endsWith('1') ? 'pl-watering' : 'pl-radio', s, o); break;
      case 'quay': playAt(toggle[i] ? 'pl-rigging' : 'pl-gull', s, o); break;
      case 'bicycle': playAt('pl-bike-bell', s, o); break;
    }
  }

  return {
    update(dt, px, pz, night, inside) {
      if (!started) {
        started = true;
        registerPardonlinSounds();
      }
      clock += Math.max(0, dt);
      const phase = phaseNow();
      const crossed = prevPhase === null ? null : bellTolls(prevPhase, phase);
      prevPhase = phase;
      if (crossed) {
        for (let k = 0; k < crossed.tolls; k++) pending.push(clock + k * TOLL_GAP);
        if (crossed.late) pending.push(clock + (crossed.tolls - 1) * TOLL_GAP + LATE_GAP);
      }
      // Timers keep running out of town, but nothing plays there.
      if (Math.hypot(px - HUB.x, pz - HUB.z) > HUB_RANGE) {
        pending.length = 0;
        for (let i = 0; i < SOUND_SPOTS.length; i++) if (clock >= next[i]) next[i] = clock + gap(SOUND_SPOTS[i]);
        return;
      }
      for (let k = pending.length - 1; k >= 0; k--) {
        if (pending[k] <= clock) {
          toll(px, pz, inside);
          pending.splice(k, 1);
        }
      }
      for (let i = 0; i < SOUND_SPOTS.length; i++) {
        if (i === bellIndex) continue;
        if (clock >= next[i]) {
          next[i] = clock + gap(SOUND_SPOTS[i]);
          fire(i, px, pz, night, inside);
        }
      }
    },
  };
}
