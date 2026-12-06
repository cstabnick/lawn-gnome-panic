// Dev URL flags (?loc, ?job, ?day, ?clock, ?rain, ?god, ?nosave, ?touch, ?seed, ?quality, ?pieces, ?hod) and how they set the sim.
import { DAY_LEN, JOBS, PIECES } from './config';
import { PLACES, SPAWN } from './world/locations';
import { createBus } from './events';
import { onJobTaken } from './rules/story';
import { takeJob, trustAfter } from './rules/jobs';
import { JOB_IDS, PIECE_KINDS, type JobId, type LocationId, type PieceKind, type Piece, type Sim, type Terrain, type Vec3 } from './types';
import type { Quality } from './view/types';

export interface DevFlags {
  loc: LocationId | null; job: JobId | null; day: number | null; clock: number | null;
  rain: boolean; god: boolean; nosave: boolean; touch: boolean; seed: number | null; quality: Quality | null;
  pieces: boolean; hod: boolean;
}

const LOCS: readonly LocationId[] = ['soaks', 'spillford', 'cobblestair'];

function num(p: URLSearchParams, key: string): number | null {
  const v = p.get(key);
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function parseDevFlags(search: string): DevFlags {
  const p = new URLSearchParams(search);
  const loc = p.get('loc');
  const job = p.get('job');
  const q = num(p, 'quality');
  return {
    loc: LOCS.find((l) => l === loc) ?? null,
    job: JOB_IDS.find((j) => j === job) ?? null,
    day: num(p, 'day'),
    clock: num(p, 'clock'),
    rain: p.get('rain') === '1',
    god: p.has('god'),
    nosave: p.has('nosave'),
    touch: p.has('touch'),
    seed: num(p, 'seed'),
    quality: q === 0 || q === 1 || q === 2 ? q : null,
    pieces: p.has('pieces'),
    hod: p.has('hod'),
  };
}

/** Span end positions (b) for each kind, from its anchor a. Kinds not listed here have no b. */
function devPieceSpan(kind: PieceKind, x: number, y: number, z: number): { a: Vec3; b?: Vec3 } {
  switch (kind) {
    case 'waypost':
    case 'shelter':
      return { a: [x, y, z] };
    case 'stones':
      return { a: [x, y, z], b: [x + 3, y, z] };
    case 'rope':
    case 'ladder':
      return { a: [x, y + 1.5, z], b: [x + 0.6, y, z] };
    case 'ropeBridge':
      return { a: [x, y, z], b: [x + 6, y, z] };
    case 'zip':
      return { a: [x, y + 3, z], b: [x + 20, y, z] };
    default:
      return { a: [x, y, z], b: [x + 2, y, z] };
  }
}

export function applyDevFlags(sim: Sim, t: Terrain, f: DevFlags): void {
  if (f.loc) {
    const s = SPAWN[f.loc];
    sim.carrier.pos = [s.at[0], t.heightAt(s.at[0], s.at[1]), s.at[1]];
    sim.carrier.facing = s.facing;
  }
  if (f.day !== null) sim.world.day = f.day;
  if (f.clock !== null) sim.world.clock = f.clock;
  if (f.rain) sim.world.weather.spells = [{ kind: 'rain', start: 0, end: DAY_LEN }];
  if (f.god) sim.god = true;
  if (f.job !== null) {
    // Every earlier job counts as 'hatOff' delivered, with its trust applied; Comfrey follows via stepNpcs.
    const w = sim.world;
    for (const id of JOB_IDS) {
      if (id === f.job) break;
      w.jobs.done[id] = 'hatOff';
      const to = JOBS[id].to;
      w.trust[to] = trustAfter(w.trust[to] ?? 0, 'hatOff');
    }
    const at = PLACES[JOBS[f.job].giverAt];
    sim.carrier.pos = [at[0], t.heightAt(at[0], at[1]), at[1]];
    takeJob(sim, t, f.job);
    if (f.job === 'd5') onJobTaken(sim, 'd5', createBus());
  }

  if (f.pieces) {
    PIECE_KINDS.forEach((kind, i) => {
      const x = -100 + 5 * i, z = 60, y = t.heightAt(x, z);
      const { a, b } = devPieceSpan(kind, x, y, z);
      const piece: Piece = {
        id: `dev-${kind}`, kind, loc: 'soaks', a, rot: 0,
        wear: kind === 'plank' ? 10 : kind === 'ladder' ? 0 : PIECES[kind].wear,
        builtDay: 1, by: { id: 'dev', name: 'Dev Carrier' },
        origin: i % 2 === 0 ? 'shared' : 'mine', tips: 0,
      };
      if (b) piece.b = b;
      if (kind === 'waypost') piece.msg = 3;
      if (kind === 'path') piece.variant = 'flags';
      sim.world.pieces.push(piece);
    });
  }

  if (f.hod) {
    const h = sim.carrier.hod;
    h.low = { kind: 'seedSack', count: 3, condition: 1, soak: 0 };
    h.mid = { kind: 'plank', count: 2, condition: 1, soak: 0 };
    h.high = { kind: 'letter', count: 1, condition: 1, soak: 0 };
    h.hookL = { kind: 'rope', count: 1, condition: 1, soak: 0 };
    h.hookR = null;
    h.hands = null;
  }
}
