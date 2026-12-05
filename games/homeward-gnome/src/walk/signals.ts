// Walk signals: the numbers the walk layer reads, packed from the sim. Stub until A1 (docs/roadmaps/homeward-gnome/E1-areas.md): toSignals returns zeros.
import { MODE_CODE, type Sim, type Terrain } from '../types';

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

export function toSignals(sim: Sim, t: Terrain): WalkSignals {
  return {
    speed: 0, fwd: 0, yawRate: 0, load: 0, loadHigh: 0, front: 0, handsFree: 0,
    tilt: [0, 0], stumble: 0, groundL: [0, 0, 0], groundR: [0, 0, 0], slope: [0, 0],
    terrain: 0, depth: 0, bump: 0, slip: 0, sink: 0, brace: 0, hurry: 0,
    climb: 0, climbPhase: 0, wind: [0, 0], stamina: 1, mode: MODE_CODE[sim.carrier.mode], modeT: 0,
    fallDir: [0, 0], stepUp: 0, pos: sim.carrier.pos, vel: [0, 0], facing: sim.carrier.facing, bridgeRoll: 0,
  };
}
