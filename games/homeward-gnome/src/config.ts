// Homeward Gnome tuning. Every number the design names is here (mechanics §10, walk-and-animation "Tuning").
import type { GnomeLook } from '@lawn/gnome';
import type { GroundName, HodSlotId, ItemDef, ItemKind, JobDef, JobId, PieceDef, PieceKind, SettlementId, Vec3 } from './types';

// ---- body and load ----
export const HIP_H = 0.30;            // hip pivot height (packages/gnome model.ts leg pivot y)
export const GNOME_MASS = 10;
export const GNOME_COM = 0.40;
export const CAP_COMFORT = 15;        // kg at r = 1
export const CAP_MAX_R = 2.0;         // above this the gnome cannot stand up
export const OVERLOAD_SLOW = 0.5;
export const WALK_SPEED = 1.6;
export const HURRY_MUL = 1.4;
export const HURRY_DRAIN = 2.0;
export const BRACE_MUL = 0.5;
export const BRACE_K = 2.0;
export const OILCLOTH_MASS = 0.5;
/** Slot positions are measured from the hip (add HIP_H for height above the feet). max = kg. */
export const HOD_SLOTS: Record<HodSlotId, { pos: Vec3; max: number }> = {
  low: { pos: [0, 0.05, 0.22], max: 12 },
  mid: { pos: [0, 0.30, 0.24], max: 10 },
  high: { pos: [0, 0.55, 0.26], max: 6 },
  hookL: { pos: [0.22, 0.20, 0.12], max: 4 },
  hookR: { pos: [-0.22, 0.20, 0.12], max: 4 },
  hands: { pos: [0, 0.20, -0.30], max: 10 },
};
export const FRAGILE = 0.8;           // fragility at or over this never goes on a hook

// ---- balance (mechanics §2; LOAD_A raised from 0.9 and POSTURE_TRIM added, see the roadmap's decisions) ----
export const A0 = 6.0;
export const LOAD_A = 1.1;
export const K0 = 20.0;
export const DAMP = 4.0;              // the design's D
export const LEAN_U = 5.0;
export const POSTURE_TRIM = 0.85;     // share of the static fore-aft offset the gnome cancels by leaning into the straps
export const SLOPE_D = 3.0;
export const TURN_D = 0.8;
export const ACC_D = 0.6;
export const WIND_D = 2.5;
export const CURRENT_D = 6.0;
export const SLIP_SLOPE = 12;         // degrees
export const WOBBLE = 0.22;
export const STUMBLE = 0.42;
export const FALL = 0.65;
export const STUMBLE_T = 0.6;
export const FALL_T = 0.5;            // the tumble
export const GETUP_T = 1.6;
export const FALL_DMG = 0.40;         // condition lost x fragility (condition is 0..1)
export const ROLL_SLOPE = 10;         // degrees
export const PIT_JOLT = 0.3;          // tilt kick x max(r, 0.3)
export const DROP_JOLT_H = 0.5;
export const DROP_FALL_H = 1.2;
export const DROP_BIG_H = 3.0;

// ---- stamina ----
export const S_MOVE = 1.2;
export const S_LOAD = 1.5;
export const S_UPHILL = 3.0;
export const S_CLIMB = 6.0;
export const S_LEAN = 1.0;
export const S_REST = 12;
export const S_STAND = 6;
export const S_AMBLE = 3;
export const W_HOUR = 4;              // weariness per in-game hour on the move
export const HOUR_S = 60;             // one in-game hour = 60 s of clock (DAY_LEN / 24)
export const W_CHIP = 10;
export const W_MAX = 60;
export const FOOD_STAMINA = 40;

// ---- terrain ----
export const SLOPE_SLOW = 0.025;
export const STEEP_DEG = 20;
export const TOO_STEEP_DEG = 32;
export const WET_STEEP_DEG = 20;
export const WET_TOO_STEEP_DEG = 25;
export const STEP_UP_MIN = 0.12;
export const STEP_UP_MAX = 0.5;
export const STEP_UP_HANDS_MAX = 0.35;
export const STEP_UP_T = 0.6;
export const MUD_WET = 0.4;
export const MUD_SINK = 0.05;
export const MUD_SINK_MAX = 0.12;
export const SHALLOW_MAX = 0.15;      // water depth: < 0.15 shallow, 0.15-0.35 wade, > 0.35 deep
export const WADE_MAX = 0.35;
export const TERRAIN_PROPS: Record<GroundName, { speed: number; drain: number; bump: number; slip: number }> = {
  grass: { speed: 1.0, drain: 1.0, bump: 0.10, slip: 0.10 },
  longgrass: { speed: 0.8, drain: 1.2, bump: 0.20, slip: 0.20 },
  soil: { speed: 0.9, drain: 1.1, bump: 0.15, slip: 0.15 },
  mud: { speed: 0.5, drain: 1.8, bump: 0.35, slip: 0.30 },
  gravel: { speed: 0.9, drain: 1.1, bump: 0.30, slip: 0.10 },
  rock: { speed: 0.85, drain: 1.2, bump: 0.15, slip: 0.15 },
  moss: { speed: 0.8, drain: 1.1, bump: 0.10, slip: 0.45 },
  shallow: { speed: 0.6, drain: 2.0, bump: 0.30, slip: 0.25 },
  wade: { speed: 0.35, drain: 2.5, bump: 0.40, slip: 0.35 },
  deep: { speed: 0, drain: 3.0, bump: 0.50, slip: 0.50 },
  built: { speed: 1.15, drain: 0.8, bump: 0.0, slip: 0.05 },
};
export const ROCK_SLIP_WET = 0.5;

// ---- day, weather, water ----
export const DAY_LEN = 1440;          // 24 real minutes = 24 in-game hours
export const DAWN_END = 120;
export const DUSK_START = 1140;
export const NIGHT_START = 1320;
export const RAIN_WET = 0.02;
export const DRY_RATE = 0.003;
export const WET_CELL = 4;
export const WET_W = 75;              // 300 m / 4
export const WET_D = 55;              // 220 m / 4
export const CREEK_RISE = 0.18;
export const RAIN_AVG_S = 60;
export const WIND_HEIGHT = 6;
export const WIND_MUL_MAX = 2.0;      // height factor cap (see decisions)
export const WIND_EXPOSED = 1.3;      // the Saddle and Cobble Top
export const GUST_GAP: [number, number] = [6, 20];
export const GUST_LEN: [number, number] = [1, 3];
export const GUST_GAIN = 0.8;
export const GUST_WARN = 1.0;
export const SOAK_RATE = 0.01;
export const SPRINKLER = { x: -60, z: 10, r: 12, period: 40, on: 20, wet: 0.08, push: 2.0, arc: Math.PI * 0.75 };

// ---- building and pieces ----
export const PIECES: Record<PieceKind, PieceDef> = {
  waypost: { label: 'Waypost', cost: { twig: 1 }, wear: 20, weathering: 1, buildT: 1.0 },
  plank: { label: 'Plank', cost: { plank: 1 }, wear: 40, weathering: 2, buildT: 1.5 },
  plankBridge: { label: 'Plank bridge', cost: { plank: 3, peg: 2 }, wear: 80, weathering: 2, buildT: 3.0 },
  stones: { label: 'Stepping stones', cost: { stone: 3 }, wear: 120, weathering: 0, buildT: 2.0 },
  rope: { label: 'Rope line', cost: { rope: 1, peg: 1 }, wear: 50, weathering: 2, buildT: 1.5 },
  ladder: { label: 'Ladder', cost: { plank: 2 }, wear: 60, weathering: 1, buildT: 2.0 },
  ropeBridge: { label: 'Rope bridge', cost: { rope: 2, plank: 2, peg: 4 }, wear: 70, weathering: 3, buildT: 3.0 },
  path: { label: 'Path', cost: { plank: 2 }, alt: { stone: 2 }, wear: 100, weathering: 1, buildT: 2.0 },
  shelter: { label: 'Shelter', cost: { plank: 4, rope: 2, twig: 1 }, wear: 150, weathering: 1, buildT: 3.0 },
  zip: { label: 'Zip line', cost: { rope: 3, peg: 2 }, wear: 60, weathering: 2, buildT: 3.0 },
};
export const PLACE = {
  plankSpan: 2.2, plankDh: 0.5, bridgeSpan: 5, bridgeDh: 1, stonesLen: 4, stonesDepth: 0.3,
  ropeLen: 8, ropeSlopeDeg: 70, ladderMin: 0.5, ladderMax: 3, ropeBridgeSpan: 12, ropeBridgeDh: 2,
  pathLen: 2, pathSlopeDeg: 20, shelterSize: 3, shelterDh: 0.3, zipMin: 8, zipMax: 40, zipDropMin: 0.05, zipDropMax: 0.30,
  waySlopeDeg: 20, grid: 0.5, rotStep: Math.PI / 4, chainSnap: 1.0, ahead: 2.0,
};
export const WAYPOST_MSGS = ['Mud', 'Good path', 'Rest here', 'Slippery', 'Deep water', 'Go left', 'Go right', 'Keep going'];
export const WEAR_USE0 = 0.1;
export const WEAR_USE_R = 0.2;
export const REPAIR_FRAC = 0.5;
export const SALVAGE_FRAC = 0.5;
export const TIP_WELL_LOVED = 5;
export const LADDER_MAX_R = 1.2;
export const CLIMB_SPEED = 0.6;       // m/s along a ladder or rope line
export const ZIP_SPEED0 = 4;          // terminal speed on a zip = ZIP_SPEED0 + ZIP_SPEED_R * r
export const ZIP_SPEED_R = 3;
export const ZIP_ACCEL = 3;
export const HAUL_T = 4;
export const HAUL_STAMINA = 15;
export const PATH_REPAIR_PER = 0.5;   // a path segment on a broken stretch restores this much of it

// ---- interaction radii ----
export const INTERACT_R = 2.0;
export const DELIVER_R = 3.0;
export const PICKUP_R = 1.5;
export const CLIMB_R = 1.2;

// ---- cargo ----
export const ITEMS: Record<ItemKind, ItemDef> = {
  seedSack: { label: 'Seed sack', mass: 3, stack: 4, fragility: 0.2, paper: true, prefab: 'soil-sack', tint: 0xb89b6a },
  plank: { label: 'Plank', mass: 2, stack: 4, fragility: 0.1, paper: false, prefab: 'plank' },
  letter: { label: 'Letter', mass: 0.2, stack: 10, fragility: 0.1, paper: true, prefab: 'sealed-letter' },
  mailBundle: { label: 'Mail bundle', mass: 1, stack: 4, fragility: 0.2, paper: true, prefab: 'parcel-mail' },
  clayJar: { label: 'Clay tile jar', mass: 2, stack: 4, fragility: 1.0, paper: false, prefab: 'clay-jar' },
  vaneCasting: { label: 'Vane casting', mass: 12, stack: 1, fragility: 0.05, paper: false, prefab: 'parcel-heavy' },
  weatherNotes: { label: 'Weather notes', mass: 0.8, stack: 2, fragility: 0.1, paper: true, prefab: 'parcel-mail' },
  postSack: { label: 'Post sack', mass: 4, stack: 1, fragility: 0.2, paper: true, prefab: 'post-sack' },
  rope: { label: 'Rope', mass: 1, stack: 3, fragility: 0, paper: false, prefab: 'rope-coil' },
  peg: { label: 'Peg', mass: 0.3, stack: 8, fragility: 0, paper: false, prefab: 'tie-down-peg' },
  stone: { label: 'Stone', mass: 3, stack: 3, fragility: 0, paper: false, prefab: 'stone-chunk' },
  twig: { label: 'Twig bundle', mass: 0.5, stack: 6, fragility: 0.1, paper: false, prefab: 'twig-bundle' },
  seedCake: { label: 'Seed cake', mass: 0.3, stack: 4, fragility: 0.5, paper: false, prefab: 'seed-cake', food: 40 },
  lantern: { label: 'Lantern', mass: 0.8, stack: 1, fragility: 0.8, paper: false, prefab: 'night-shift-lantern' },
};

// ---- deliveries and economy ----
export const JOBS: Record<JobId, JobDef> = {
  d1: { id: 'd1', title: 'Seed for the Shed', giver: 'burnet', giverAt: 'burnet', receiver: 'plantain', receiverAt: 'plantain',
    from: 'pothouse', to: 'sodbrush', cargo: [{ kind: 'seedSack', count: 3 }], par: 300, base: 10, flags: ['keepDry'], requires: null },
  d2: { id: 'd2', title: 'Planks for the Ford', giver: 'plantain', giverAt: 'plantain', receiver: 'sorrel', receiverAt: 'sorrel',
    from: 'sodbrush', to: 'spillford', cargo: [{ kind: 'plank', count: 4 }, { kind: 'letter', count: 1 }], par: 420, base: 15,
    flags: [], requires: 'd1' },
  d3: { id: 'd3', title: 'Clay for the Hill', giver: 'sorrel', giverAt: 'sorrel', receiver: 'comfrey', receiverAt: 'comfreyCamp',
    from: 'spillford', to: 'cobblestair', cargo: [{ kind: 'clayJar', count: 4 }], par: 480, base: 20, flags: ['fragile'], requires: 'd2' },
  d4: { id: 'd4', title: 'A Vane for the Lookout', giver: null, giverAt: 'd4Crate', receiver: 'comfrey', receiverAt: 'comfreyTop',
    from: 'cobblestair', to: 'cobblestair', cargo: [{ kind: 'vaneCasting', count: 1 }], par: 540, base: 25, flags: ['heavy'], requires: 'd3' },
  d5: { id: 'd5', title: 'Weather for the Post', giver: 'comfrey', giverAt: 'comfreyTop', receiver: 'burnet', receiverAt: 'burnet',
    from: 'cobblestair', to: 'pothouse', cargo: [{ kind: 'weatherNotes', count: 1 }, { kind: 'letter', count: 1 }], par: 'dusk',
    base: 30, flags: ['keepDry'], requires: 'd4' },
};
export const HAT_OFF_COND = 0.9;
export const MANY_THANKS_COND = 0.7;
export const GRADE_MUL = { hatOff: 1.0, manyThanks: 0.7, thanks: 0.4 } as const;
export const TRUST_GAIN = { hatOff: 2, manyThanks: 1, thanks: 0 } as const;
export const TRUST = { lit: 1, stall: 2, shelter: 3, gift: 4, pieces: 5, max: 5 };
export const LOST_MUL = 0.7;          // returning a lost parcel pays as "Many thanks"
export const PRICES: Partial<Record<ItemKind, { price: number; count: number }>> = {
  plank: { price: 3, count: 1 }, rope: { price: 4, count: 1 }, peg: { price: 2, count: 4 },
  stone: { price: 2, count: 1 }, twig: { price: 1, count: 1 }, seedCake: { price: 2, count: 1 },
};
export const OILCLOTH_PRICE = 10;
export const RATION: Partial<Record<ItemKind, number>> = { plank: 2, rope: 1, peg: 4, twig: 2 };
/** What each settlement sells. The Pothouse depot needs no Trust; the others need TRUST.stall. */
export const STALLS: Record<SettlementId, (ItemKind | 'oilcloth')[]> = {
  pothouse: ['plank', 'rope', 'peg', 'twig', 'seedCake', 'oilcloth'],
  sodbrush: ['twig', 'seedCake'],
  spillford: ['plank', 'stone', 'seedCake'],
  cobblestair: ['rope', 'peg', 'stone', 'seedCake'],
};

// ---- walk animation (walk-and-animation.md "Tuning") ----
export const STEP_F0 = 1.4;
export const STEP_FK = 1.1;
export const STEP_F_MIN = 1.6;
export const STEP_F_MAX = 3.4;
export const STEP_F_LOAD = 0.15;
export const STANCE = 0.60;
export const STANCE_LOADED = 0.65;
export const ALPHA_SIN_MAX = 0.85;
export const SETTLE_SPEED = 0.15;
export const BOB_FLATTEN = 0.6;
export const BOB_FLATTEN_LOAD = 0.2;
export const KNEE_MAX = 0.9;
export const HIP_HIKE = 0.05;
export const HIP_HIKE_LOAD = 0.03;
export const SWING_SPLAY = 0.06;
export const LEAN_LOAD = 0.12;
export const LEAN_UP = 0.6;
export const LEAN_DOWN = 0.35;
export const LEAN_SPEED = 0.04;
export const ARM_SWING = 0.45;
export const ARM_SWING_LOAD = 0.8;
export const STRAP_X = -0.35;
export const STRAP_Z = 0.25;
export const FRONT_X = -1.25;
export const FRONT_Z = 0.35;
export const MUD_STRIDE = 0.6;
export const MUD_STICK = 0.08;
export const CAM_TILT = 0.1;
export const CAM = { back: 5, up: 2.2, min: 2.5, max: 9, open: 6.5, ledge: 3.5 };

// ---- look, quality, storage ----
export const CARRIER_LOOK: GnomeLook = {
  hat: 0x3f7d3a, shirt: 0x7a5a3a, pants: 0x5b4a3a, skin: 0xf1c7a1, boots: 0x3b2a1e, beard: 0xe8e2d4,
  hair: null, freckles: false, dress: false, glasses: false, bowlCut: null,
};
export const GRASS_PER_M2 = 4;
export const QUALITY_GRASS = [0.25, 0.6, 1.0];
export const SAVE_KEY = 'homeward.world.v1';
export const SETTINGS_KEY = 'homeward.settings.v1';
export const MAP = { w: 300, d: 220, minX: -150, maxX: 150, minZ: -110, maxZ: 110 };
export const STEP = 1 / 60;
