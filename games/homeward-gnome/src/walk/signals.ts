// Walk signals: the numbers the walk layer reads, packed from the sim (docs/roadmaps/homeward-gnome/E1-areas.md A1).
import { MODE_CODE, type Sim, type Terrain } from '../types';
import { HAUL_T, STUMBLE_T, WALK_SPEED } from '../config';
import { loadRatio, stackHeight } from '../rules/load';
import { surfaceAt } from '../rules/surface';
import { windAt } from '../rules/weather';

// Everything a plain number or number array (the @lawn/procedural contract).
export interface WalkSignals {
  [k: string]: number | number[];
  speed: number; fwd: number; yawRate: number; load: number; loadHigh: number; front: number; handsFree: number;
  tilt: number[];          // [pitch, roll]
  stumble: number;         // 0..1 progress of the stumble window, 0 when not stumbling
  groundL: number[];       // ground height relative to the feet at along -0.3, 0, +0.3 m, left foot line (+0.1 m side)
  groundR: number[];       // same, right foot line (-0.1 m side)
  slope: number[];         // [along, side] rad
  terrain: number;         // GroundType code
  depth: number; bump: number; slip: number; sink: number;
  brace: number; hurry: number;
  climb: number;           // 0 none, 1 ladder, 2 rope up, 3 rope down, 4 zip, 5 haul
  climbPhase: number;      // 0..1
  wind: number[];          // [side, ahead] in the gnome's frame
  stamina: number;         // 0..1
  mode: number;            // MODE_CODE
  modeT: number;           // seconds in the mode
  fallDir: number[];       // [pitch sign, roll sign]
  stepUp: number;          // metres of the current step-up (0 none)
  pos: number[];           // [x, y, z] world feet position
  vel: number[];           // [x, z] world
  facing: number;
  bridgeRoll: number;      // roll of a rope-bridge deck under the feet (0 elsewhere)
}

const STAMINA_MAX = 100;
const LADDER_STEP = 0.3;   // metres per rung
const SAMPLE_ALONG = [-0.3, 0, 0.3];
const FOOT_SIDE = 0.1;

export function toSignals(sim: Sim, t: Terrain): WalkSignals {
  const c = sim.carrier;
  const [x, y, z] = c.pos;
  const f: [number, number] = [Math.sin(c.facing), Math.cos(c.facing)];    // forward
  const left: [number, number] = [Math.cos(c.facing), -Math.sin(c.facing)];
  const right: [number, number] = [-left[0], -left[1]];
  const vx = c.vel[0];
  const vz = c.vel[2];
  const dotF = vx * f[0] + vz * f[1];

  // ground under each predicted foot landing, relative to the feet
  const sampleGround = (side: number, sx: [number, number]): number[] => SAMPLE_ALONG.map((along) => {
    const gx = x + f[0] * along + sx[0] * side;
    const gz = z + f[1] * along + sx[1] * side;
    return surfaceAt(t, sim, gx, gz).height - y;
  });

  const here = surfaceAt(t, sim, x, z);
  const deckPiece = here.pieceId ? sim.world.pieces.find((p) => p.id === here.pieceId) ?? null : null;
  const env = sim.env;

  const climbing = c.mode === 'climb' && c.climb ? c.climb : null;
  let climbKind = 0;
  let climbPhase = 0;
  if (climbing) {
    climbKind = climbing.kind;
    const [fx, fy, fz] = climbing.from;
    const [tx, ty, tz] = climbing.to;
    const len = Math.hypot(tx - fx, ty - fy, tz - fz);
    climbPhase = (climbing.t * len / LADDER_STEP) % 1;
  } else if (c.mode === 'zip') {
    climbKind = 4;
  } else if (c.mode === 'haul') {
    climbKind = 5;
    climbPhase = (c.modeT / HAUL_T * 8) % 1;
  }

  const exposed = x > 80 && y > 12;
  const w = windAt(env, y, exposed);
  const wind = [w[0] * right[0] + w[1] * right[1], w[0] * f[0] + w[1] * f[1]];

  const bridgeRoll = deckPiece && deckPiece.kind === 'ropeBridge' ? env.wind[0] * 0.05 + c.tilt[1] * 0.3 : 0;

  return {
    speed: Math.hypot(vx, vz),
    fwd: Math.max(-1, Math.min(1, dotF / WALK_SPEED)),
    yawRate: c.yawRate,
    load: c.hodOn ? loadRatio(c.hod, c.oilcloth) : 0,
    loadHigh: stackHeight(c.hod),
    front: c.hod.hands ? 1 : 0,
    handsFree: c.hod.hands ? 0 : 1,
    tilt: [c.tilt[0], c.tilt[1]],
    stumble: c.mode === 'stumble' ? Math.min(1, c.stumbleT / STUMBLE_T) : 0,
    groundL: sampleGround(FOOT_SIDE, left),
    groundR: sampleGround(FOOT_SIDE, right),
    slope: t.slopeAt(x, z, c.facing),
    terrain: here.type,
    depth: here.depth,
    bump: here.bump,
    slip: here.slip,
    sink: c.sink,
    brace: c.brace ? 1 : 0,
    hurry: c.hurry ? 1 : 0,
    climb: climbKind,
    climbPhase,
    wind,
    stamina: c.stamina / STAMINA_MAX,
    mode: MODE_CODE[c.mode],
    modeT: c.modeT,
    fallDir: [c.fallDir[0], c.fallDir[1]],
    stepUp: c.stepUp ? c.stepUp.to - c.stepUp.from : 0,
    pos: [x, y, z],
    vel: [vx, vz],
    facing: c.facing,
    bridgeRoll,
  };
}
