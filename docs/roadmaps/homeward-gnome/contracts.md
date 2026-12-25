# Homeward Gnome: contracts

The shared shapes every issue codes against. Sections are referenced from the issues as "contracts §N". Code blocks
marked **verbatim** are copied into the named file by E0 exactly as written. Signature blocks (§6, §8-§11) are the
exports each module must keep; E0 writes them as stubs with the trivial bodies given, and the E1 owner fills them in.

Design source: `docs/design/homeward-gnome/` (README, mechanics, world, walk-and-animation, content, slice-plan-notes).
Where this file and the design disagree, this file wins (decisions are listed in `docs/roadmaps/homeward-gnome.md`).

## §1 File map

| File | What | Written by | Filled by |
|---|---|---|---|
| `src/types.ts` | All shared types (§2) | E0.2 verbatim | |
| `src/config.ts` | Every tuning constant and data table (§3) | E0.2 verbatim | |
| `src/events.ts` | Typed event bus (§4) | E0.2 verbatim | |
| `src/world/locations.ts` | Places, settlements, spawns, zones (§5) | E0.2 verbatim | |
| `src/rules/rng.ts` | `rand(sim)` (§5) | E0.2 verbatim | |
| `src/data/far-beds-1.level.json` | Level document: bounds, paths, creek, ditch, Post Path, stamps (§5) | E0.3 skeleton | E1 W1 (stamps) |
| `src/data/far-beds-1.paint.json` | Ground paint, cover, pits, puddles, props (§5) | E0.3 skeleton | E1 W3 |
| `src/world/index.ts` | `createTerrain` (§5) | E0.3 verbatim | |
| `src/world/terrain.ts` | Heights, normals, slopes | E0.3 stub | E1 W1 |
| `src/world/water.ts` | Creek depth, current, puddles | E0.3 stub | E1 W2 |
| `src/world/ground.ts` | Ground type grid, cover, pits | E0.3 stub | E1 W3 |
| `src/rules/*.ts` | Pure rules (§6) | E0.3 stubs | E1 R1-R19 |
| `src/rules/world.ts` | `stepWorld` (§7) | E0.3 verbatim | |
| `src/rules/seed.ts` | Shared seed pieces | E0.3 stub | E2.1 |
| `src/walk/layer.ts` | The `carry-walk` layer (§8) | E0.4 verbatim | |
| `src/walk/signals.ts`, `gait.ts`, `upper.ts`, `armClear.ts`, `special.ts` | Walk solver (§8) | E0.4 stubs | E1 A1-A4 |
| `src/view/types.ts` | View contracts (§9) | E0.4 verbatim | |
| `src/view/pick.ts` | Ray to ground (§9) | E0.4 verbatim | |
| `src/view/pieces.ts` | Piece list sync and dispatch (§9) | E0.4 verbatim | |
| `src/view/*.ts` (others) | Meshes (§9) | E0.4 stubs | E1 V1-V12 |
| `src/ui/types.ts` | UI contracts (§10) | E0.4 verbatim | |
| `src/ui/*.ts` (others) | HUD and panels (§10) | E0.4 stubs | E1 U1-U9 |
| `src/audio/context.ts` | Shared AudioContext (§11) | E0.4 verbatim | |
| `src/audio/sfx.ts`, `ambience.ts`, `music.ts`, `src/fx/*.ts` | Sound and effects (§11) | E0.4 stubs | E1 S1-S3, F1-F3 |
| `src/settings.ts`, `src/dev.ts` | Settings and dev params (§12) | E0.4 | E2.4 (dev job param) |
| `src/achievements.ts`, `src/cloud.ts` | Achievements and cloud slot (§12) | E0.4 stubs | E2.3, E2.2 |
| `src/data/lines.ts` | Dialogue lines (§10) | E0.4 stub | E1 L3 |
| `src/ctx.ts`, `src/input.ts`, `src/main.ts` | App context, input, main loop (§12) | E0.5 | E1 U3 (`input.ts`) |

## §2 `src/types.ts` (verbatim)

```ts
// Homeward Gnome: shared types. Units: metres, seconds, kilograms, radians. +x east, +z south, y up.
// Yaw f faces (sin f, 0, cos f); the gnome model faces +z at yaw 0 and its LEFT is +x.
// Gnome frame (hod slots, centre of mass): +x = the gnome's left, +y up, +z = BACK (the hod side).
// Tilt [pitch, roll]: pitch > 0 tips forward, roll > 0 tips to the gnome's right.

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export const GROUND = {
  grass: 0, longgrass: 1, soil: 2, mud: 3, gravel: 4, rock: 5, moss: 6, shallow: 7, wade: 8, deep: 9, built: 10,
} as const;
export type GroundName = keyof typeof GROUND;
export type GroundType = (typeof GROUND)[GroundName];
export const GROUND_NAMES: readonly GroundName[] = [
  'grass', 'longgrass', 'soil', 'mud', 'gravel', 'rock', 'moss', 'shallow', 'wade', 'deep', 'built',
];

export type ItemKind =
  | 'seedSack' | 'plank' | 'letter' | 'mailBundle' | 'clayJar' | 'vaneCasting' | 'weatherNotes'
  | 'postSack' | 'rope' | 'peg' | 'stone' | 'twig' | 'seedCake' | 'lantern';
export type JobId = 'd1' | 'd2' | 'd3' | 'd4' | 'd5';
export const JOB_IDS: readonly JobId[] = ['d1', 'd2', 'd3', 'd4', 'd5'];
/** condition 0..1 (1 = perfect); soak 0.. (over 1 ruins paper's grade). jobId marks delivery cargo. */
export interface ItemStack { kind: ItemKind; count: number; condition: number; soak: number; jobId?: JobId }
export type HodSlotId = 'low' | 'mid' | 'high' | 'hookL' | 'hookR' | 'hands';
export const HOD_SLOT_IDS: readonly HodSlotId[] = ['low', 'mid', 'high', 'hookL', 'hookR', 'hands'];
export type HodSlots = Record<HodSlotId, ItemStack | null>;

export type PieceKind =
  | 'waypost' | 'plank' | 'plankBridge' | 'stones' | 'rope' | 'ladder' | 'ropeBridge' | 'path' | 'shelter' | 'zip';
export const PIECE_KINDS: readonly PieceKind[] = [
  'waypost', 'plank', 'plankBridge', 'stones', 'rope', 'ladder', 'ropeBridge', 'path', 'shelter', 'zip',
];
export type LocationId = 'soaks' | 'spillford' | 'cobblestair';
export type SettlementId = 'pothouse' | 'sodbrush' | 'spillford' | 'cobblestair';
export type GnomeId = 'burnet' | 'nettle' | 'plantain' | 'sorrel' | 'cress' | 'pip' | 'comfrey' | 'yarrow'; // yarrow: heard over the fence, never shown
export type Grade = 'hatOff' | 'manyThanks' | 'thanks';
export type SpellKind = 'clear' | 'overcast' | 'drizzle' | 'rain';
/** start/end: clock seconds into the day. */
export interface Spell { kind: SpellKind; start: number; end: number }
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type PathStretchId = 'bank1' | 'bank2' | 'bank3';
export interface Builder { id: string; name: string; look?: string }

/** A built piece. Spans (plank, plankBridge, stones, rope, ladder, ropeBridge, path, zip) use a and b;
 *  rope/ladder/zip: a = top anchor (rope, ladder) or start anchor (zip, the high end); b = foot / far end. */
export interface Piece {
  id: string;
  kind: PieceKind;
  loc: LocationId;
  a: Vec3;
  b?: Vec3;
  rot: number;
  msg?: number;                          // waypost message 0..7 (WAYPOST_MSGS)
  variant?: 'boardwalk' | 'flags';       // path only
  wear: number;                          // current durability, 0 = broken, max PIECES[kind].wear
  builtDay: number;
  by: Builder;
  origin: 'mine' | 'shared';
  tips: number;                          // hat-tips received
  tippedDay?: number;                    // the day I last tipped it
  npcTippedDay?: number;                 // the day an NPC last tipped it
  locker?: ItemStack[];                  // shelters only
}

/** Spilled or set-down cargo lying in the world. lost = washed away in deep water (shown downstream later). */
export interface LooseItem { id: string; stack: ItemStack; pos: Vec3; vel: Vec2; lost: boolean }

export interface WorldState {
  v: 1;
  seed: number;
  day: number;                           // 1-based
  clock: number;                         // seconds into the day, 0..DAY_LEN
  weather: { spells: Spell[]; wind: Vec2 };   // wind: [direction it blows toward (yaw), strength 0..1]
  wetness: number[];                     // WET_W x WET_D cells of 4 m, row-major (index = cz * WET_W + cx), 0..1
  pieces: Piece[];
  loose: LooseItem[];
  jobs: { active: JobId | null; takenAt: number; takenDay: number; done: Partial<Record<JobId, Grade>> };
  trust: Record<SettlementId, number>;
  carrier: { pos: Vec3; stamina: number; weariness: number; chips: number; hod: HodSlots; oilcloth: boolean };
  pathRepair: Record<PathStretchId, number>;  // 0..1 restored
  rationDay: number;                     // last day the Pothouse ration was claimed (0 = never)
  story: Record<string, number>;         // story flags (rules/story.ts)
  stats: { built: number; tipsGot: number; falls: number; acorns: number; delivered: number };
}

export interface ItemDef {
  label: string; mass: number; stack: number; fragility: number; paper: boolean;
  prefab: string; tint?: number; food?: number;
}
export interface PieceDef {
  label: string; cost: Partial<Record<ItemKind, number>>; alt?: Partial<Record<ItemKind, number>>;
  wear: number; weathering: number; buildT: number;
}
export type PlaceId =
  | 'burnet' | 'nettle' | 'jobBoard' | 'ration' | 'pothouseRest' | 'pothouseDoor' | 'ditchCrossing'
  | 'plantain' | 'sodbrushCan' | 'sorrel' | 'cress' | 'pip' | 'postBox' | 'spillfordStall'
  | 'comfreyCamp' | 'd4Crate' | 'campStall' | 'comfreyTop' | 'topShelter' | 'zipTop' | 'zipFoot'
  | 'ford' | 'narrows' | 'spillHead' | 'saddle' | 'scree' | 'stair' | 'moleRidge' | 'puddles' | 'sprinkler' | 'soaksBank';
export interface JobDef {
  id: JobId; title: string;
  giver: GnomeId | null; giverAt: PlaceId; receiver: GnomeId; receiverAt: PlaceId;
  from: SettlementId; to: SettlementId;
  cargo: { kind: ItemKind; count: number }[];
  par: number | 'dusk';                  // seconds of clock from pickup, or 'dusk' = deliver by DUSK_START
  base: number;                          // acorns
  flags: ('fragile' | 'keepDry' | 'heavy')[];
  requires: JobId | null;
}

// ---- terrain ----
export interface WaterSample { depth: number; surfaceY: number; current: Vec2 }
export interface Terrain {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number): Vec3;
  /** [along, side] radians in the gnome's frame: along > 0 = uphill ahead; side > 0 = ground rising to the right. */
  slopeAt(x: number, z: number, facing: number): Vec2;
  slopeDeg(x: number, z: number): number;
  /** The painted base type (never shallow/wade/deep/built/mud: surface.ts derives those). */
  groundAt(x: number, z: number): GroundType;
  coverAt(x: number, z: number): number;       // 0..1 tree/hedge cover
  pitAt(x: number, z: number): boolean;        // inside a hidden sprinkler pit
  waterAt(x: number, z: number, creekLevel: number): WaterSample;
  zoneAt(x: number, z: number): LocationId;
}
/** What the carrier stands on right now (rules/surface.ts). */
export interface Surface {
  type: GroundType; height: number; depth: number; current: Vec2; wetness: number;
  speed: number; drain: number; bump: number; slip: number;
  pieceId: string | null;                // a walkable piece deck under the feet
}

// ---- runtime (not saved) ----
export type CarrierMode = 'walk' | 'stepup' | 'stumble' | 'fall' | 'getup' | 'climb' | 'zip' | 'haul' | 'sit' | 'rest';
export const MODE_CODE: Record<CarrierMode, number> = {
  walk: 0, stepup: 1, stumble: 2, fall: 3, getup: 4, climb: 5, zip: 6, haul: 7, sit: 8, rest: 9,
};
export type BalanceZone = 'steady' | 'wobble' | 'stumble' | 'fall';
/** kind: 1 ladder, 2 rope up, 3 rope down, 4 zip. t 0..1 from `from` to `to`. */
export interface ClimbInfo { pieceId: string; kind: 1 | 2 | 3 | 4; t: number; from: Vec3; to: Vec3; speed: number }
export interface CarrierState {
  pos: Vec3; vel: Vec3; facing: number; yawRate: number; accel: number;
  tilt: Vec2; tiltVel: Vec2; zone: BalanceZone;
  stamina: number; weariness: number; chips: number;
  hod: HodSlots; oilcloth: boolean; hodOn: boolean;   // hodOn false = hod set down beside the gnome (mode 'sit')
  mode: CarrierMode; modeT: number; stumbleT: number;
  climb: ClimbInfo | null;
  sink: number;                          // metres sunk in mud
  stepUp: { from: number; to: number } | null;
  fallDir: Vec2;                         // sign of [pitch, roll] when the fall started
  fallFrom: number;                      // height of the current fall
  lastSafe: Vec3;                        // last position on dry walkable ground
  respawn: Vec3 | null;                  // last waypost passed (respawn after deep water)
  lean: number; brace: boolean; hurry: boolean;
  movingS: number;                       // seconds on the move since the last weariness tick
}
export interface EnvState {
  phase: DayPhase; spell: Spell;
  rainNow: number;                       // 0..1 (clear/overcast 0, drizzle 0.5, rain 1)
  rain60: number;                        // 60 s moving average of rainNow
  creekLevel: number;                    // metres above base, CREEK_RISE * rain60
  wind: Vec2;                            // world [x, z] wind vector at ground level, gust included (strength units)
  gust: number;                          // 0..1 current gust
  nextGust: number;                      // seconds until the next gust starts
  gustLeft: number;                      // seconds left in the current gust
  warned: boolean;                       // gustWarn already emitted for the next gust
}
export interface Ghost {
  kind: PieceKind; a: Vec3; b?: Vec3; rot: number; ok: boolean; reason: string;
  cost: Partial<Record<ItemKind, number>>;
}
export interface BuildState {
  open: boolean; kind: PieceKind | null; ghost: Ghost | null;
  progress: number;                      // seconds into the current build, -1 when idle
  ack: { open: number; rotate: number; confirm: number; cancel: number };
  rot: number;
}
export interface NpcState {
  id: GnomeId; pos: Vec3; facing: number; speed: number;
  route: Vec2[]; leg: number; waitS: number; visible: boolean;
}
export type PromptAction =
  | 'deliver' | 'takeJob' | 'pickUp' | 'zip' | 'climb' | 'haul' | 'rest' | 'tip' | 'repair' | 'salvage'
  | 'ration' | 'stall' | 'talk';
export interface Prompt { action: PromptAction; label: string; target: string | null }
export interface Sim {
  world: WorldState; carrier: CarrierState; env: EnvState; build: BuildState; npcs: NpcState[];
  prompt: Prompt | null;
  onPiece: string | null;                // the piece deck under the feet last step
  ack: { interact: number; setDown: number; eat: number };
  paused: boolean; god: boolean;
  rng: number;                           // mulberry32 state (rules/rng.ts)
  t: number;                             // sim seconds since load
  me: Builder;
}

export interface InputState {
  move: Vec2;                            // world [x, z], length 0..1 (camera-relative already applied)
  lean: number;                          // -1 lean left .. +1 lean right
  brace: boolean; hurry: boolean;
  interact: number; setDown: number; eat: number;   // counters: +1 per press
  build: {
    open: number; rotate: number; confirm: number; cancel: number;   // counters
    kind: PieceKind | null; msg: number;  // selected piece; waypost message 0..7
    aim: Vec3 | null;                     // ground point for anchor a (null = 2 m ahead of the gnome)
    aimB: Vec3 | null;                    // far end for spans (null = auto)
  };
}
```

## §3 `src/config.ts` (verbatim)

```ts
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
```

## §4 `src/events.ts` (verbatim)

```ts
// A tiny typed event bus. The slice notes' names are final; the ones marked "added" are extra and owned as noted.
import type { DayPhase, GnomeId, Grade, GroundType, JobId, Piece, SettlementId, Spell } from './types';

export interface DeliveryReport {
  jobId: JobId; grade: Grade; condition: number; soakMax: number; ms: number;
  acorns: number; trust: number; delivered: number; expected: number; late: boolean; lostReturn: boolean;
}
export interface GameEvents {
  delivered: DeliveryReport;
  fell: { fromHeight: number; spilled: number };
  stumbled: Record<string, never>;
  chipped: { chips: number };
  built: { piece: Piece };
  pieceUsed: { pieceId: string; by: 'me' | 'npc' };
  tipped: { pieceId: string; by: 'me' | 'npc' };
  zipArrived: { mass: number };
  rested: { day: number };
  dayPhase: { phase: DayPhase };
  weather: { spell: Spell };
  jobTaken: { jobId: JobId };
  // added
  footstep: { foot: 0 | 1; ground: GroundType; load: number; speed: number; x: number; y: number; z: number }; // view/carrier.ts
  gustWarn: { strength: number };                         // rules/world.ts, 1 s before a gust
  say: { who: GnomeId; key: string };                     // a line key in data/lines.ts (rules/interact.ts, rules/story.ts)
  openPanel: { panel: 'jobs' | 'stall'; at: SettlementId }; // rules/interact.ts
  pickedUp: { stack: number };                            // rules/interact.ts (count picked up)
  splash: { x: number; z: number; size: number };         // rules/world.ts
  hammer: { on: boolean };                                // rules/build.ts: a build started (true) or ended (false)
}
export type EventName = keyof GameEvents;
export interface Bus {
  on<K extends EventName>(name: K, fn: (p: GameEvents[K]) => void): () => void;
  emit<K extends EventName>(name: K, p: GameEvents[K]): void;
}

export function createBus(): Bus {
  const subs = new Map<EventName, Set<(p: unknown) => void>>();
  return {
    on(name, fn) {
      let set = subs.get(name);
      if (!set) subs.set(name, (set = new Set()));
      set.add(fn as (p: unknown) => void);
      return () => set!.delete(fn as (p: unknown) => void);
    },
    emit(name, p) {
      for (const fn of subs.get(name) ?? []) fn(p);
    },
  };
}
```

## §5 World data

### `src/world/locations.ts` (verbatim)

```ts
// Named places of the slice map (world.md). [x, z] in metres.
import type { GnomeId, LocationId, PlaceId, SettlementId, Vec2 } from '../types';

export const PLACES: Record<PlaceId, Vec2> = {
  burnet: [-104, 66], nettle: [-102, 63], jobBoard: [-103, 70], ration: [-104, 75], pothouseRest: [-112, 63],
  pothouseDoor: [-108, 67], ditchCrossing: [-107, 52],
  plantain: [-71, -65], sodbrushCan: [-75, -70],
  sorrel: [25, 1], cress: [35, 9], pip: [31, 3], postBox: [27, 10], spillfordStall: [29, 8],
  comfreyCamp: [72, -3], d4Crate: [67, -7], campStall: [73, -8], comfreyTop: [93, -67], topShelter: [98, -73],
  zipTop: [90, -55], zipFoot: [55, -40],
  ford: [0, 0], narrows: [5, -45], spillHead: [5, -90], saddle: [85, -62], scree: [70, -25], stair: [82, -48],
  moleRidge: [-55, -40], puddles: [-85, -10], sprinkler: [-60, 10], soaksBank: [-25, 0],
};

export const SETTLEMENTS: Record<SettlementId, { name: string; at: Vec2; r: number; stall: PlaceId; rest: PlaceId | null }> = {
  pothouse: { name: 'Pothouse Post', at: [-110, 70], r: 16, stall: 'ration', rest: 'pothouseRest' },
  sodbrush: { name: "Sodbrush's Can", at: [-75, -70], r: 12, stall: 'plantain', rest: null },
  spillford: { name: 'Spillford', at: [30, 5], r: 18, stall: 'spillfordStall', rest: null },
  cobblestair: { name: 'Cobblestair', at: [82, -40], r: 45, stall: 'campStall', rest: null },
};

export const SPAWN: Record<LocationId, { at: Vec2; facing: number }> = {
  soaks: { at: [-106, 68], facing: Math.PI },        // at the Pothouse, facing north
  spillford: { at: [24, 4], facing: Math.PI / 2 },
  cobblestair: { at: [68, -6], facing: Math.PI },
};

/** Where each gnome stands by default (Comfrey moves to comfreyTop once d3 is delivered: rules/npcs.ts). */
export const NPC_HOME: Record<GnomeId, PlaceId> = {
  burnet: 'burnet', nettle: 'nettle', plantain: 'plantain', sorrel: 'sorrel', cress: 'cress', pip: 'pip', comfrey: 'comfreyCamp',
  yarrow: 'pothouseRest',
};
export const GNOME_NAMES: Record<GnomeId, string> = {
  burnet: 'Burnet Inkpot', nettle: 'Nettle Haybale', plantain: 'Plantain Sodbrush', sorrel: 'Sorrel Dipjug',
  cress: 'Cress Wadebucket', pip: 'Pip', comfrey: 'Comfrey Flintpail', yarrow: 'Foreman Yarrow Teacup',
};

export function zoneAt(x: number, _z: number): LocationId {
  return x < -20 ? 'soaks' : x < 60 ? 'spillford' : 'cobblestair';
}

export function settlementAt(x: number, z: number): SettlementId | null {
  for (const id of Object.keys(SETTLEMENTS) as SettlementId[]) {
    const s = SETTLEMENTS[id];
    if (Math.hypot(x - s.at[0], z - s.at[1]) <= s.r) return id;
  }
  return null;
}
```

### `src/rules/rng.ts` (verbatim)

```ts
// Deterministic randomness for the rules: mulberry32 on sim.rng. Never Math.random in src/rules.
export function nextRandom(state: { rng: number }): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rand = (sim: { rng: number }): number => nextRandom(sim);
/** Symmetric noise in -1..1. */
export const noise = (sim: { rng: number }): number => nextRandom(sim) * 2 - 1;
```

### `src/data/far-beds-1.level.json` (E0 skeleton, verbatim; W1 adds `stamps` and may extend `data`)

`data.creek` rows are `[x, z, halfWidth, depth0]` along the Spill, north to south; depth0 is the centre depth at
creek level 0. `data.postPath` are the three broken switchbacks of the old Post Path on the Soaks bank.

```json
{
  "format": "lawn-level",
  "version": 1,
  "game": "homeward-gnome",
  "id": "far-beds-1",
  "name": "The Far Beds",
  "bounds": { "w": 300, "d": 220 },
  "stamps": [],
  "paths": [
    { "id": "spill", "kind": "water", "points": [[5, -90], [4, -70], [5, -45], [3, -20], [0, 0], [-1, 8], [-3, 30], [-8, 60], [-10, 110]], "width": 7 },
    { "id": "bare-patch-fence", "kind": "fence", "points": [[-146, -110], [-146, 110]] }
  ],
  "props": [],
  "markers": [
    { "id": "spawn-soaks", "kind": "spawn", "x": -106, "z": 68 },
    { "id": "spawn-spillford", "kind": "spawn", "x": 24, "z": 4 },
    { "id": "spawn-cobblestair", "kind": "spawn", "x": 68, "z": -6 }
  ],
  "data": {
    "creek": [[5, -90, 3.0, 0.6], [4, -70, 2.5, 0.12], [5, -45, 3.0, 0.8], [3, -20, 3.0, 0.2], [0, 0, 3.5, 0.10],
      [-1, 8, 2.2, 0.25], [-3, 30, 3.0, 0.22], [-8, 60, 4.0, 0.3], [-10, 110, 4.0, 0.3]],
    "ditch": { "points": [[-124, 52], [-94, 52]], "width": 1.8, "depth": 0.6 },
    "postPath": [
      { "id": "bank1", "points": [[-31, 24], [-22, 19]] },
      { "id": "bank2", "points": [[-22, 19], [-30, 13]] },
      { "id": "bank3", "points": [[-30, 13], [-19, 7]] }
    ]
  }
}
```

### `src/data/far-beds-1.paint.json` (E0 skeleton; W3 fills it)

```json
{ "ground": [], "cover": [], "pits": [], "puddles": [], "props": [] }
```

### `src/world/index.ts` (verbatim)

```ts
// Builds the one Terrain every module reads, from the level document and the paint file.
import type { LevelDoc, PropDef } from '@lawn/level';
import type { GroundName, PathStretchId, Terrain, Vec2 } from '../types';
import { MAP } from '../config';
import { createHeights } from './terrain';
import { createGround } from './ground';
import { createWater } from './water';
import { zoneAt } from './locations';

export interface FarBedsData {
  creek: [number, number, number, number][];                 // [x, z, halfWidth, depth0]
  ditch: { points: [number, number][]; width: number; depth: number };
  postPath: { id: PathStretchId; points: [number, number][] }[];
}
export interface GroundPaint {
  type: GroundName;
  rect?: [number, number, number, number];                    // [minX, minZ, maxX, maxZ]
  circle?: [number, number, number];                          // [x, z, r]
  line?: { points: [number, number][]; width: number };
}
export interface PaintDoc {
  ground: GroundPaint[];                                       // applied in order over a default of 'grass'
  cover: { rect: [number, number, number, number]; amount: number }[];
  pits: Vec2[];                                                // hidden sprinkler pits, 0.4 m radius
  puddles: [number, number, number, number][];                 // [x, z, r, depth]
  props: PropDef[];                                            // @lawn/level PropDef: prefab, x, z, rot?, scale?, tint?
}
export type FarBedsLevel = LevelDoc<FarBedsData>;

export function createTerrain(level: FarBedsLevel, paint: PaintDoc): Terrain {
  const h = createHeights(level);
  const g = createGround(paint);
  const w = createWater(level, paint, h.heightAt);
  return {
    bounds: { minX: MAP.minX, maxX: MAP.maxX, minZ: MAP.minZ, maxZ: MAP.maxZ },
    heightAt: h.heightAt, normalAt: h.normalAt, slopeAt: h.slopeAt, slopeDeg: h.slopeDeg,
    groundAt: g.groundAt, coverAt: g.coverAt, pitAt: g.pitAt,
    waterAt: w.waterAt, zoneAt,
  };
}
```

## §6 Rule modules (signatures; stub bodies in comments)

All pure. Imports of types from `../types`, constants from `../config`. Every file has a `*.test.ts` beside it written by
its E1 owner.

```ts
// src/world/terrain.ts (W1)
export interface Heights {
  heightAt(x: number, z: number): number; normalAt(x: number, z: number): Vec3;
  slopeAt(x: number, z: number, facing: number): Vec2; slopeDeg(x: number, z: number): number;
}
export function createHeights(level: FarBedsLevel): Heights;            // stub: flat 0, normal [0,1,0], slope [0,0], 0

// src/world/ground.ts (W3)
export function createGround(paint: PaintDoc): { groundAt(x: number, z: number): GroundType; coverAt(x: number, z: number): number; pitAt(x: number, z: number): boolean };
                                                                        // stub: GROUND.grass, 0, false
// src/world/water.ts (W2)
export function createWater(level: FarBedsLevel, paint: PaintDoc, heightAt: (x: number, z: number) => number):
  { waterAt(x: number, z: number, creekLevel: number): WaterSample };   // stub: { depth: 0, surfaceY: heightAt(x,z), current: [0,0] }

// src/rules/load.ts (R1)
export function emptyHod(): HodSlots;                                   // stub: all six null (real in stub)
export function stackMass(s: ItemStack | null): number;                 // stub: 0
export function hodMass(h: HodSlots, oilcloth?: boolean): number;       // stub: 0
export function loadRatio(h: HodSlots, oilcloth?: boolean): number;     // stub: 0
export function allStacks(h: HodSlots): ItemStack[];                    // stub: []
export function canPut(h: HodSlots, slot: HodSlotId, s: ItemStack): string | null;  // null = ok, else reason. stub: null
export function putItem(h: HodSlots, slot: HodSlotId, s: ItemStack): boolean;      // merges same kind+jobId. stub: false
export function putFirstFit(h: HodSlots, s: ItemStack): boolean;        // heaviest-first slot order. stub: false
export function takeItem(h: HodSlots, slot: HodSlotId, count?: number): ItemStack | null;  // stub: null
export function autoPack(items: ItemStack[]): { hod: HodSlots; left: ItemStack[]; reason: string | null }; // stub: empty hod, left = items
export function centreOfMass(h: HodSlots, oilcloth?: boolean): { side: number; height: number; fore: number }; // feet frame. stub: {0, GNOME_COM, 0}
export function stackHeight(h: HodSlots): number;                       // top of the back stack above the hip. stub: 0
export function loadFactor(r: number): number;                          // stub: 1

// src/rules/balance.ts (R2)
export interface Disturb { pitch: number; roll: number }
export function tippingA(r: number, comHeight: number): number;         // stub: A0
export function rightingK(stamina: number, brace: boolean): number;     // stub: K0
export function staticOffset(com: { side: number; height: number; fore: number }): Vec2;  // [pitch, roll]. stub: [0,0]
export function integrateAxis(theta: number, vel: number, a: number, k: number, offset: number, disturb: number, input: number, dt: number): [number, number]; // stub: [theta, vel]
export function zoneOf(tilt: Vec2): BalanceZone;                        // stub: 'steady'
export interface DisturbIn {             // everything already in the gnome's frame; n1..n4 are noise values in -1..1
  slope: Vec2; accel: number; speed: number; yawRate: number; windSide: number; windAhead: number; stackH: number;
  currentSide: number; depth: number; pushSide: number; pushAhead: number; bump: number; slip: number; slopeDeg: number;
  comFore: number; n1: number; n2: number; n3: number; n4: number;
}
export function disturbValues(d: DisturbIn): Disturb;                   // pure numbers (the party slice uses it). stub: {0,0}
export function disturbances(sim: Sim, m: MoveResult, dt: number): Disturb;  // builds a DisturbIn from the sim, calls disturbValues. stub: {0,0}
export function stepBalance(sim: Sim, m: MoveResult, input: InputState, dt: number): 'none' | 'stumbled' | 'recovered' | 'fell'; // stub: 'none'

// src/rules/stamina.ts (R3)
export function staminaMax(c: CarrierState): number;                    // stub: 100 - c.weariness
export function stepStamina(sim: Sim, m: MoveResult | null, dt: number): void;  // stub: no-op
export function addChip(c: CarrierState): void;                         // stub: c.chips++
export function eatFood(c: CarrierState): boolean;                      // stub: false
export function restCarrier(c: CarrierState): void;                     // stub: no-op

// src/rules/surface.ts (R4)
export function surfaceAt(t: Terrain, sim: Sim, x: number, z: number): Surface;  // stub: grass props, height t.heightAt, depth 0, wetness 0, pieceId null

// src/rules/wet.ts (R5)
export function wetIndex(x: number, z: number): number;                 // cell index, -1 outside. stub: -1
export function wetnessAt(world: WorldState, x: number, z: number): number;  // stub: 0
export function sprinklerAt(simT: number, x: number, z: number): { wet: number; push: Vec2 };  // stub: {0, [0,0]}
export function stepWetness(world: WorldState, env: EnvState, t: Terrain, simT: number, dt: number): void;  // stub: no-op
export function stepSoak(c: CarrierState, env: EnvState, depth: number, dt: number): void;  // stub: no-op
export function emptyWetness(): number[];                               // WET_W*WET_D zeros (real in stub)

// src/rules/move.ts (R6)
export interface MoveResult {
  speed: number; accel: number; surface: Surface; slope: Vec2; grade: number;
  drop: number;            // metres stepped down this step (0 when none)
  enteredDeep: boolean;    // stepped into deep water this step
  slid: boolean;           // slid back off a too-steep slope
  pit: boolean;            // stepped into a sprinkler pit this step
}
export function slopeClass(deg: number, wet: boolean): 'ok' | 'slow' | 'steep' | 'tooSteep';  // stub: 'ok'
export function slopeFactor(deg: number, wet: boolean): number;         // stub: 1
export function speedFor(surface: Surface, slopeDeg: number, r: number, mode: 'walk' | 'hurry' | 'brace', tired: boolean, wobble: boolean): number; // stub: WALK_SPEED
export function approachVelocity(vel: Vec2, target: Vec2, dt: number): { vel: Vec2; accel: number }; // 4 m/s^2 up, 6 down. stub: { vel: target, accel: 0 }
export function turnToward(facing: number, dir: Vec2, dt: number, r: number): { facing: number; yawRate: number }; // 4 rad/s (2.5 when r > 1). stub: { facing, yawRate: 0 }
export function stepMove(sim: Sim, t: Terrain, input: InputState, dt: number): MoveResult;  // stub: zero move, surfaceAt at pos

// src/rules/fall.ts (R7)
export function spillSlots(fromHeight: number): HodSlotId[];            // stub: []
export function startFall(sim: Sim, t: Terrain, fromHeight: number): number;   // items spilled. stub: 0
export function fallIntoWater(sim: Sim, t: Terrain): number;            // stub: 0
export function stepFallModes(c: CarrierState, dt: number): void;       // fall -> getup -> walk timers. stub: c.mode = 'walk'
export function stepLoose(sim: Sim, t: Terrain, dt: number): void;      // stub: no-op
export function looseNear(sim: Sim, x: number, z: number, r: number): LooseItem | null;  // stub: null
export function pickUpLoose(sim: Sim, id: string): boolean;             // stub: false
export function dropLoose(sim: Sim, s: ItemStack, x: number, z: number, y: number): void; // adds a LooseItem. stub: no-op

// src/rules/weather.ts (R8)
export interface EnvChange { phase: DayPhase | null; spell: Spell | null; gustWarn: boolean }
export function spellsForDay(seed: number, day: number): Spell[];       // stub: [{clear, 0, DAY_LEN}]
export function windForDay(seed: number, day: number): Vec2;            // stub: [0, 0.2]
export function spellAt(spells: Spell[], clock: number): Spell;         // stub: spells[0] ?? clear
export function rainOf(kind: SpellKind): number;                        // stub: 0
export function dayPhase(clock: number): DayPhase;                      // stub: 'day'
export function initEnv(world: WorldState): EnvState;                   // stub: all zero/clear, phase 'day'
export function stepEnv(sim: Sim, t: Terrain, dt: number): EnvChange;   // stub: {null, null, false}
export function windAt(env: EnvState, y: number, exposed: boolean): Vec2;  // stub: env.wind
export function scriptSpell(world: WorldState, kind: SpellKind, from: number, dur: number): void;  // stub: no-op

// src/rules/place.ts (R9) and src/rules/placeLines.ts (R10)
export interface PlaceQuery {
  heightAt(x: number, z: number): number; slopeDeg(x: number, z: number): number;
  depthAt(x: number, z: number): number; inBounds(x: number, z: number): boolean;
}
export interface PlaceResult { ok: boolean; reason: string; a: Vec3; b?: Vec3 }
export function placeQuery(t: Terrain, creekLevel: number): PlaceQuery;  // (place.ts) stub: from t, depth via t.waterAt
export function validatePlacement(kind: PieceKind, a: Vec3, b: Vec3 | undefined, rot: number, q: PlaceQuery): PlaceResult; // (place.ts) stub: ok, reason ''
export function defaultSpanEnd(kind: PieceKind, a: Vec3, rot: number, q: PlaceQuery): Vec3 | undefined; // (place.ts) stub: undefined
export function validateLine(kind: 'rope' | 'ladder' | 'ropeBridge' | 'zip', a: Vec3, b: Vec3, q: PlaceQuery): PlaceResult; // (placeLines.ts) stub: ok

// src/rules/build.ts (R11)
export function costOf(kind: PieceKind, h: HodSlots): Partial<Record<ItemKind, number>>;   // stub: PIECES[kind].cost
export function missingFor(kind: PieceKind, h: HodSlots): string | null;  // "Need 1 more plank". stub: null
export function payCost(h: HodSlots, cost: Partial<Record<ItemKind, number>>): boolean;   // stub: true
export function makePiece(sim: Sim, kind: PieceKind, g: Ghost): Piece;  // stub: a Piece from g with wear max
export function stepBuild(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void;  // stub: no-op

// src/rules/pieces.ts (R12)
export function pieceDeckAt(pieces: Piece[], x: number, z: number, creekLevel: number): { y: number; piece: Piece } | null; // stub: null
export function wearOnUse(p: Piece, r: number): void;                   // stub: no-op
export function wearStage(p: Piece): 0 | 1 | 2;                         // 0 fine, 1 worn (<= 50 %), 2 broken. stub: 0
export function isBroken(p: Piece): boolean;                            // stub: false
export function weatherDay(world: WorldState, rainyDay: boolean): void; // stub: no-op
export function tipPiece(world: WorldState, id: string, by: 'me' | 'npc'): boolean;  // stub: false
export function nearestPiece(pieces: Piece[], x: number, z: number, r: number, f?: (p: Piece) => boolean): Piece | null; // stub: null
export function repairPiece(sim: Sim, id: string): boolean;             // stub: false
export function salvagePiece(sim: Sim, t: Terrain, id: string): boolean;  // stub: false
export function newPieceId(sim: Sim): string;                           // stub: 'p' + sim.t
export function piecePath(p: Piece): Vec3[];                            // walkable centre line a..b (sag for ropeBridge). stub: [p.a]

// src/rules/climb.ts (R13)
export function canClimb(sim: Sim, p: Piece): string | null;            // null = ok, else reason. stub: 'Not yet'
export function startClimb(sim: Sim, p: Piece): boolean;                // ladder or rope line. stub: false
export function startZip(sim: Sim, p: Piece): boolean;                  // stub: false
export function startHaul(sim: Sim, p: Piece): boolean;                 // stub: false
export function stepClimb(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void; // climb, zip, haul. stub: c.mode = 'walk'
export function zipSpeed(r: number): number;                            // stub: ZIP_SPEED0

// src/rules/jobs.ts (R14)
export function availableJobs(world: WorldState): JobId[];              // stub: []
export function jobAtGiver(world: WorldState, x: number, z: number): JobId | null;  // stub: null
export function takeJob(sim: Sim, t: Terrain, id: JobId): string | null;            // null = ok, else reason. stub: 'Not yet'
export function canDeliverHere(sim: Sim, x: number, z: number): JobId | null;       // stub: null
export function gradeFor(condition: number, onTime: boolean, short: boolean, anyRuined: boolean): Grade;  // stub: 'thanks'
export function deliver(sim: Sim, id: JobId): DeliveryReport | null;    // stub: null
export function trustAfter(trust: number, grade: Grade): number;        // stub: trust

// src/rules/economy.ts (R15)
export function priceOf(kind: ItemKind | 'oilcloth'): number;           // stub: 0
export function canBuy(sim: Sim, at: SettlementId, kind: ItemKind | 'oilcloth', acorns: number): string | null; // stub: 'Closed'
export function buy(sim: Sim, kind: ItemKind | 'oilcloth'): boolean;    // adds the goods (the caller spends acorns). stub: false
export function claimRation(sim: Sim, t: Terrain): ItemStack[] | null;  // stub: null
export function stallKinds(world: WorldState, at: SettlementId): (ItemKind | 'oilcloth')[];  // stub: []

// src/rules/interact.ts (R16)
export function promptFor(sim: Sim, t: Terrain): Prompt | null;         // stub: null
export function doInteract(sim: Sim, t: Terrain, bus: Bus): void;       // stub: no-op
export function doSetDown(sim: Sim, t: Terrain, bus: Bus): void;        // stub: no-op

// src/rules/npcs.ts (R17)
export function initNpcs(world: WorldState): NpcState[];                // stub: []
export function stepNpcs(sim: Sim, t: Terrain, dt: number, bus: Bus): void;  // stub: no-op

// src/rules/save.ts (R18)
export function newWorld(seed: number): WorldState;                     // stub: a valid fresh world (real in stub, see below)
export function newSim(world: WorldState, t: Terrain, me: Builder): Sim; // stub: real minimal (see below)
export function saveWorld(sim: Sim): string;                            // stub: JSON.stringify(sim.world)
export function loadWorld(text: string | null, t: Terrain): WorldState | null;  // stub: null
export function mergeWorlds(local: WorldState, remote: WorldState): WorldState; // stub: local

// src/rules/story.ts (R19)
export function onJobTaken(sim: Sim, id: JobId, bus: Bus): void;        // stub: no-op
export function onDelivered(sim: Sim, r: DeliveryReport, bus: Bus): void;  // stub: no-op
export function restAndNewDay(sim: Sim, t: Terrain, bus: Bus): void;    // stub: no-op
export function slicePieces(world: WorldState): Piece[];                // story pieces due now (Spillford's bridge). stub: []

// src/rules/seed.ts (E2.1)
export function seedShared(world: WorldState, t: Terrain): number;      // pieces added. stub: 0
```

`newWorld` and `newSim` are needed by E0's main loop, so E0.3 writes them for real (R18 may rewrite them, keeping the
signatures):

```ts
export function newWorld(seed: number): WorldState {
  return {
    v: 1, seed, day: 1, clock: 0, weather: { spells: [{ kind: 'clear', start: 0, end: DAY_LEN }], wind: [0, 0.2] },
    wetness: emptyWetness(), pieces: [], loose: [],
    jobs: { active: null, takenAt: 0, takenDay: 0, done: {} },
    trust: { pothouse: 1, sodbrush: 0, spillford: 0, cobblestair: 0 },
    carrier: { pos: [SPAWN.soaks.at[0], 0, SPAWN.soaks.at[1]], stamina: 100, weariness: 0, chips: 0, hod: emptyHod(), oilcloth: false },
    pathRepair: { bank1: 0, bank2: 0, bank3: 0 }, rationDay: 0, story: {},
    stats: { built: 0, tipsGot: 0, falls: 0, acorns: 0, delivered: 0 },
  };
}
export function newSim(world: WorldState, t: Terrain, me: Builder): Sim {
  const w = world.carrier;
  const pos: Vec3 = [w.pos[0], t.heightAt(w.pos[0], w.pos[2]), w.pos[2]];
  return {
    world,
    carrier: {
      pos, vel: [0, 0, 0], facing: SPAWN.soaks.facing, yawRate: 0, accel: 0, tilt: [0, 0], tiltVel: [0, 0], zone: 'steady',
      stamina: w.stamina, weariness: w.weariness, chips: w.chips, hod: w.hod, oilcloth: w.oilcloth, hodOn: true,
      mode: 'walk', modeT: 0, stumbleT: 0, climb: null, sink: 0, stepUp: null, fallDir: [0, 0], fallFrom: 0,
      lastSafe: [...pos], respawn: null, lean: 0, brace: false, hurry: false, movingS: 0,
    },
    env: initEnv(world), build: { open: false, kind: null, ghost: null, progress: -1, ack: { open: 0, rotate: 0, confirm: 0, cancel: 0 }, rot: 0 },
    npcs: initNpcs(world), prompt: null, onPiece: null, ack: { interact: 0, setDown: 0, eat: 0 },
    paused: false, god: false, rng: (world.seed ^ 0x9e3779b9) | 0, t: 0, me,
  };
}
```

## §7 `src/rules/world.ts` (verbatim)

```ts
// The one fixed step (1/60 s). Pure: no three.js, no DOM. Order matters; each rule module owns its part.
import type { Bus } from '../events';
import type { InputState, Sim, Terrain } from '../types';
import { DROP_FALL_H } from '../config';
import { stepEnv } from './weather';
import { stepSoak, stepWetness } from './wet';
import { stepMove } from './move';
import { stepBalance } from './balance';
import { fallIntoWater, startFall, stepFallModes, stepLoose } from './fall';
import { eatFood, stepStamina } from './stamina';
import { stepClimb } from './climb';
import { stepBuild } from './build';
import { doInteract, doSetDown, promptFor } from './interact';
import { stepNpcs } from './npcs';
import { wearOnUse } from './pieces';
import { loadRatio } from './load';

export function stepWorld(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void {
  if (sim.paused) return;
  sim.t += dt;
  const c = sim.carrier;
  const chips0 = c.chips;

  const ch = stepEnv(sim, t, dt);
  if (ch.phase) bus.emit('dayPhase', { phase: ch.phase });
  if (ch.spell) bus.emit('weather', { spell: ch.spell });
  if (ch.gustWarn) bus.emit('gustWarn', { strength: sim.world.weather.wind[1] });
  stepWetness(sim.world, sim.env, t, sim.t, dt);

  c.lean = input.lean;
  c.brace = input.brace;
  c.hurry = input.hurry;
  c.modeT += dt;

  if (c.mode === 'fall' || c.mode === 'getup') {
    stepFallModes(c, dt);
    stepStamina(sim, null, dt);
  } else if (c.mode === 'climb' || c.mode === 'zip' || c.mode === 'haul') {
    stepClimb(sim, t, input, dt, bus);
    stepStamina(sim, null, dt);
  } else if (c.mode === 'walk' || c.mode === 'stepup' || c.mode === 'stumble') {
    const frozen = sim.build.progress >= 0;
    const m = stepMove(sim, t, frozen ? { ...input, move: [0, 0] } : input, dt);
    if (m.enteredDeep) {
      const spilled = fallIntoWater(sim, t);
      bus.emit('splash', { x: c.pos[0], z: c.pos[2], size: 1 });
      bus.emit('fell', { fromHeight: 0, spilled });
    } else if (m.drop >= DROP_FALL_H) {
      const spilled = startFall(sim, t, m.drop);
      bus.emit('fell', { fromHeight: m.drop, spilled });
    } else {
      const out = stepBalance(sim, m, input, dt);
      if (out === 'stumbled') bus.emit('stumbled', {});
      if (out === 'fell') {
        const spilled = startFall(sim, t, 0);
        bus.emit('fell', { fromHeight: 0, spilled });
      }
    }
    const pid = m.surface.pieceId;
    if (pid !== sim.onPiece) {
      sim.onPiece = pid;
      const p = pid ? sim.world.pieces.find((q) => q.id === pid) : undefined;
      if (p) {
        wearOnUse(p, loadRatio(c.hod, c.oilcloth));
        bus.emit('pieceUsed', { pieceId: p.id, by: 'me' });
      }
    }
    stepStamina(sim, m, dt);
    stepSoak(c, sim.env, m.surface.depth, dt);
  } else {
    stepStamina(sim, null, dt); // sit, rest
  }
  if (c.chips > chips0) bus.emit('chipped', { chips: c.chips });

  stepLoose(sim, t, dt);
  stepBuild(sim, t, input, dt, bus);
  if (input.interact > sim.ack.interact) {
    sim.ack.interact = input.interact;
    doInteract(sim, t, bus);
  }
  if (input.setDown > sim.ack.setDown) {
    sim.ack.setDown = input.setDown;
    doSetDown(sim, t, bus);
  }
  if (input.eat > sim.ack.eat) {
    sim.ack.eat = input.eat;
    eatFood(c);
  }
  stepNpcs(sim, t, dt, bus);
  sim.prompt = promptFor(sim, t);
}
```

## §8 Walk

```ts
// src/walk/signals.ts (A1). The type is written verbatim by E0; toSignals is a stub until A1.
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
export function toSignals(sim: Sim, t: Terrain): WalkSignals;   // stub: all zeros, tilt [0,0] etc, stamina 1, pos from sim

// src/walk/gait.ts (A2)
export interface GaitOut {
  legL: Vec3; legR: Vec3; lift: number;
  hike: number;            // body roll added by the hip hike (rad)
  alpha: number;           // current leg swing amplitude
  phase: number;           // gait phase 0..1
  landed: 0 | 1 | 2;       // 1 left foot, 2 right foot landed this frame
}
export function solveGait(dt: number, s: WalkSignals, st: Record<string, number>): GaitOut;  // stub: zero legs, lift 0

// src/walk/upper.ts (A3)
export interface UpperOut { body: Vec3; armL: Vec3; armR: Vec3 }
export function solveUpper(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut): UpperOut;  // stub: zeros
// src/walk/armClear.ts (A3)
export function armPenetration(left: boolean, rx: number, ry: number, rz: number): number;  // stub: -1
export function clampArmZ(left: boolean, rx: number, ry: number, rz: number): number;       // stub: rz

// src/walk/special.ts (A4)
export function solveSpecial(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut, u: UpperOut): Pose<Part>;
  // stub: { legL: g.legL, legR: g.legR, armL: u.armL, armR: u.armR, body: u.body, lift: g.lift }
```

State keys: each file prefixes its keys in `st` (`g_` gait, `u_` upper, `s_` special). The gait also writes
`st.landed` (0/1/2) each frame, which `view/carrier.ts` reads to emit `footstep`.

`src/walk/layer.ts` (verbatim):

```ts
// The one procedural layer that owns locomotion (walk-and-animation.md "The layer").
import { createProceduralLayer, type ProceduralLayer } from '@lawn/procedural';
import type { WalkSignals } from './signals';
import { solveGait } from './gait';
import { solveUpper } from './upper';
import { solveSpecial } from './special';

export type Part = 'legL' | 'legR' | 'armL' | 'armR' | 'body';
export const PARTS: readonly Part[] = ['legL', 'legR', 'armL', 'armR', 'body'];
export interface CarryWalk { layer: ProceduralLayer<Part, WalkSignals>; state: Record<string, number> }

export function createCarryWalk(): CarryWalk {
  const state: Record<string, number> = {};
  const layer = createProceduralLayer<Part, WalkSignals>({
    id: 'carry-walk',
    parts: PARTS,
    update(dt, s) {
      const g = solveGait(dt, s, state);
      const u = solveUpper(dt, s, state, g);
      return solveSpecial(dt, s, state, g, u);
    },
  });
  return { layer, state };
}
```

Pose binding (view/carrier.ts): `legL` → `model.legs.left.rotation` (x, y, z), `legR` → `model.legs.right`, `armL` →
`model.arms.left` (z clamped by `clampArmZ(true, ...)`), `armR` → `model.arms.right` (`clampArmZ(false, ...)`), `body` →
`model.rig.rotation`, `lift` → `model.rig.position.y += lift`, all after `model.update(stateWithZeroVelocity, dt)`.
`model.update` with zero velocity writes legs/arms 0 and `rig.position.y` 0 and settles its sway to 0, so the pose
applied afterwards wins; no package change is needed.

## §9 View

`src/view/types.ts` (verbatim):

```ts
import type * as THREE from 'three';
import type { GnomeModel } from '@lawn/gnome';
import type { Bus } from '../events';
import type { Settings } from '../settings';
import type { Sim, Terrain } from '../types';
import type { CarryWalk } from '../walk/layer';

export type Quality = 0 | 1 | 2;
export interface ViewCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  terrain: Terrain; sim: Sim; bus: Bus; quality: Quality; settings: Settings;
}
export interface ViewSystem { update(dt: number): void }
export interface CarrierView extends ViewSystem {
  root: THREE.Object3D;                  // the gnome model's object
  model: GnomeModel;
  hod: THREE.Object3D | null;            // the carrier-hod prefab root (named pivots slot-low, slot-mid, slot-high, hook-l, hook-r)
  hands: THREE.Object3D;                 // an empty between the hands for the front carry
  walk: CarryWalk;
}
/** Camera orbit input: input.ts adds to it, camera.ts consumes and zeroes it every frame. */
export interface CameraInput { dx: number; dy: number; zoom: number }
export interface CameraRig extends ViewSystem { yaw(): number }
```

Module signatures (each file exports exactly this; the stub returns `{ update() {} }` and builds nothing):

| File | Export | Owner |
|---|---|---|
| `view/sky.ts` | `createSky(v: ViewCtx): ViewSystem` (lights, sky, fog, dusk, night) | V1 |
| `view/ground.ts` | `createGroundView(v: ViewCtx): ViewSystem` | V2 |
| `view/grass.ts` | `createGrass(v: ViewCtx): ViewSystem` | V3 |
| `view/water.ts` | `createWaterView(v: ViewCtx): ViewSystem` | V4 |
| `view/props.ts` | `createProps(v: ViewCtx, props: PropDef[]): ViewSystem` | V5 |
| `view/pieceMeshes.ts` | `buildFixedPiece(p: Piece, t: Terrain): THREE.Object3D` (waypost, plank, plankBridge, stones, ladder, path, shelter) and `setFixedWear(obj: THREE.Object3D, p: Piece): void` | V6 |
| `view/pieceLines.ts` | `buildLinePiece(p: Piece, t: Terrain, windRoll: number): THREE.Object3D` (rope, ropeBridge, zip) and `updateLinePiece(obj: THREE.Object3D, p: Piece, windRoll: number, dt: number): void` | V7 |
| `view/pieces.ts` | `createPiecesView(v: ViewCtx): ViewSystem` (verbatim below) | E0.4 |
| `view/ghost.ts` | `createGhost(v: ViewCtx): ViewSystem` (ghost + builder tags) | V8 |
| `view/cargo.ts` | `createCargoView(v: ViewCtx, cv: CarrierView): ViewSystem` | V9 |
| `view/carrier.ts` | `createCarrierView(v: ViewCtx): CarrierView` (stub: a plain `createGnomeModel` added to the scene, following `sim.carrier.pos`) and `applyCarryPose(model: GnomeModel, pose: Pose<Part>): void` (the §8 binding; stub: no-op; the party slice reuses it) | V10 |
| `view/npcs.ts` | `createNpcView(v: ViewCtx): ViewSystem` | V11 |
| `view/camera.ts` | `createCamera(v: ViewCtx, cv: CarrierView, cam: CameraInput): CameraRig` (stub: fixed follow 5 m behind, 2.2 m up, `yaw()` returns the camera yaw) | V12 |
| `view/pick.ts` | `pickGround(camera, terrain, ndcX, ndcY): Vec3 \| null` (verbatim below) | E0.4 |

`src/view/pick.ts` (verbatim):

```ts
import * as THREE from 'three';
import type { Terrain, Vec3 } from '../types';

const ray = new THREE.Raycaster();
/** March a ray from the camera through (ndcX, ndcY) to the terrain; null if it misses within 120 m. */
export function pickGround(camera: THREE.Camera, t: Terrain, ndcX: number, ndcY: number): Vec3 | null {
  ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let prev = 0;
  for (let s = 0.25; s < 120; s += 0.25) {
    const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
    if (y <= t.heightAt(x, z)) {
      let lo = prev, hi = s;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (o.y + d.y * m <= t.heightAt(o.x + d.x * m, o.z + d.z * m)) hi = m; else lo = m;
      }
      const px = o.x + d.x * hi, pz = o.z + d.z * hi;
      return [px, t.heightAt(px, pz), pz];
    }
    prev = s;
  }
  return null;
}
```

`src/view/pieces.ts` (verbatim):

```ts
// Keeps one Object3D per piece in sim.world.pieces; rebuilds a piece when its wear stage changes.
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from './types';
import type { PieceKind } from '../types';
import { buildFixedPiece, setFixedWear } from './pieceMeshes';
import { buildLinePiece, updateLinePiece } from './pieceLines';
import { wearStage } from '../rules/pieces';

const LINE: ReadonlySet<PieceKind> = new Set(['rope', 'ropeBridge', 'zip']);

export function createPiecesView(v: ViewCtx): ViewSystem {
  const group = new THREE.Group();
  group.name = 'pieces';
  v.scene.add(group);
  const live = new Map<string, { obj: THREE.Object3D; stage: number }>();
  return {
    update(dt) {
      const seen = new Set<string>();
      const roll = v.sim.env.wind[0] * 0.05;
      for (const p of v.sim.world.pieces) {
        seen.add(p.id);
        const stage = wearStage(p);
        let e = live.get(p.id);
        if (e && e.stage !== stage) {
          if (LINE.has(p.kind)) { group.remove(e.obj); e = undefined; } else { setFixedWear(e.obj, p); e.stage = stage; }
        }
        if (!e) {
          const obj = LINE.has(p.kind) ? buildLinePiece(p, v.terrain, roll) : buildFixedPiece(p, v.terrain);
          obj.userData.pieceId = p.id;
          group.add(obj);
          e = { obj, stage };
          live.set(p.id, e);
        }
        if (LINE.has(p.kind)) updateLinePiece(e.obj, p, roll, dt);
      }
      for (const [id, e] of live) if (!seen.has(id)) { group.remove(e.obj); live.delete(id); }
    },
  };
}
```

## §10 UI

`src/ui/types.ts` (verbatim):

```ts
import type * as THREE from 'three';
import type { Bus } from '../events';
import type { Settings } from '../settings';
import type { ItemKind, JobId, PieceKind, Sim, Terrain, Vec2, Vec3 } from '../types';
import type { CameraInput } from '../view/types';

export type PanelId = 'pack' | 'map' | 'jobs' | 'stall' | 'pause' | 'dialog' | 'end';
/** Written by ui/touch.ts, merged by input.ts. move is SCREEN space: [x right, y up/forward], length 0..1. */
export interface TouchState {
  active: boolean; move: Vec2; lean: number; brace: boolean; hurry: boolean; interact: number; setDown: number;
}
/** Written by ui/build.ts (touch and mouse UI), merged by input.ts into InputState.build. */
export interface BuildUiState {
  open: number; rotate: number; confirm: number; cancel: number;
  kind: PieceKind | null; msg: number; aim: Vec3 | null; aimB: Vec3 | null;
}
export interface Panels {
  open(p: PanelId, arg?: unknown): void;   // pauses the sim while any panel is open
  close(): void;
  current(): PanelId | null;
  arg(): unknown;
  onChange(fn: (p: PanelId | null, arg: unknown) => void): () => void;
}
export interface UiActions {
  acorns(): number;
  buy(kind: ItemKind | 'oilcloth'): string | null;   // null = bought, else the reason
  takeJob(id: JobId): string | null;
  claimRation(): string | null;
  save(): void;
  resetSave(): void;
}
export interface UiCtx {
  root: HTMLElement;                       // #hg-root (child of #ui): append your own container
  sim: Sim; terrain: Terrain; bus: Bus; settings: Settings;
  isTouch: boolean; touch: TouchState; buildUi: BuildUiState; cam: CameraInput;
  camera: THREE.PerspectiveCamera;
  panels: Panels; actions: UiActions;
}
export interface UiSystem { update(dt: number): void }
```

| File | Export (stub: `{ update() {} }`, no DOM) | Owner | Container id |
|---|---|---|---|
| `ui/hud.ts` | `createHud(u: UiCtx): UiSystem` | U1 | `hg-hud` (inside: `hg-topbar`, `hg-balance`, `hg-stamina`, `hg-load`, `hg-prompt`, `hg-clock`) |
| `ui/touch.ts` | `createTouch(u: UiCtx): UiSystem` | U2 | `hg-touch` (`hg-stick-zone`, `hg-lean-l`, `hg-lean-r`, `hg-brace`, `hg-interact`, `hg-build-btn`) |
| `ui/pack.ts` | `createPack(u: UiCtx): UiSystem` | U4 | `hg-pack` |
| `ui/build.ts` | `createBuildSheet(u: UiCtx): UiSystem` | U5 | `hg-build` |
| `ui/map.ts` | `createMap(u: UiCtx): UiSystem` | U6 | `hg-map` |
| `ui/jobs.ts` | `createJobsUi(u: UiCtx): UiSystem` (job board, stall, delivery and grade cards) | U7 | `hg-jobs`, `hg-stall`, `hg-grade` |
| `ui/dialog.ts` | `createDialog(u: UiCtx): UiSystem` | U8 | `hg-dialog` |
| `ui/pause.ts` | `createPause(u: UiCtx): UiSystem` (pause, settings, end card) | U9 | `hg-pause`, `hg-end` |
| `data/lines.ts` | `export const LINES: Record<string, { who: GnomeId; text: string }[]>` and `export function lineFor(key: string, n: number): { who: GnomeId; text: string } \| null` (stub: `{}` and null) | L3 | |

Screen regions (so the UI pieces never overlap). `S` = `env(safe-area-inset-*)` of that edge.

| Where | What | Owner |
|---|---|---|
| top bar, 44 px tall, top S+8 | left: clock/phase/weather chip and acorns; right: Hod, Map, Pause buttons (44 px) | hud.ts |
| top centre, under the bar (top S+60), 180 x 56 px | balance arc | hud.ts |
| bottom centre, above everything at the bottom (bottom S+150 on touch, S+24 desktop) | prompt line and load readout | hud.ts |
| desktop bottom-left (left S+16, bottom S+16), 64 px | stamina ring | hud.ts |
| touch: centred on the Interact button, 92 px | stamina ring | hud.ts |
| touch bottom-right: Interact 72 px at right S+16, bottom S+24; Brace 56 px above it (bottom S+108); Build 56 px above that (bottom S+176) | action column | touch.ts |
| touch portrait: lean pads 64 px at left S+8 / right S+8, bottom S+250; landscape: left 34 % / right S+120, bottom S+16 | lean pads | touch.ts |
| touch: left 45 % of the screen below the top bar | floating stick zone | touch.ts |
| bottom sheet, up to 42 % of the height | pack, build sheet, job board, stall, map (map full screen on portrait) | their modules |
| centre | dialogue box (bottom third), grade card, pause, end card | their modules |

## §11 Audio and effects

`src/audio/context.ts` (verbatim):

```ts
// One AudioContext for the game, started on the first user gesture.
import type { Settings } from '../settings';
let ctx: AudioContext | null = null;
const buses: Partial<Record<'sfx' | 'amb' | 'music', GainNode>> = {};
export function startAudio(): void {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    for (const k of ['sfx', 'amb', 'music'] as const) { const g = ctx.createGain(); g.connect(ctx.destination); buses[k] = g; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
export function audioCtx(): AudioContext | null { return ctx; }
export function bus(kind: 'sfx' | 'amb' | 'music'): GainNode | null { return buses[kind] ?? null; }
export function applyVolumes(s: Settings): void {
  if (buses.sfx) buses.sfx.gain.value = s.sfx;
  if (buses.amb) buses.amb.gain.value = s.sfx * 0.8;
  if (buses.music) buses.music.gain.value = s.music;
}
```

| File | Export (stub: `{ update() {} }`) | Owner |
|---|---|---|
| `audio/sfx.ts` | `createSfx(bus: Bus, sim: Sim): { update(dt: number): void }` | S1 |
| `audio/ambience.ts` | `createAmbience(sim: Sim, t: Terrain): { update(dt: number): void }` | S2 |
| `audio/music.ts` | `createMusic(sim: Sim, t: Terrain): { update(dt: number): void }` | S3 |
| `fx/footprints.ts` | `createFootprints(v: ViewCtx): ViewSystem` | F1 |
| `fx/splashes.ts` | `createSplashes(v: ViewCtx): ViewSystem` | F2 |
| `fx/rain.ts` | `createRain(v: ViewCtx): ViewSystem` | F3 |

## §12 App: settings, dev, ctx, input, main

`src/settings.ts` (E0.4, verbatim):

```ts
import { SETTINGS_KEY } from './config';
export interface Settings { tiltLean: boolean; grass: 0 | 1 | 2; camSens: number; music: number; sfx: number }
export const DEFAULT_SETTINGS: Settings = { tiltLean: false, grass: 1, camSens: 1, music: 0.5, sfx: 0.8 };
export function loadSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}
```

`src/dev.ts` (E0.4 writes parse and the simple flags; E2.4 adds `job`):

```ts
export interface DevFlags {
  loc: LocationId | null; job: JobId | null; day: number | null; clock: number | null;
  rain: boolean; god: boolean; nosave: boolean; touch: boolean; seed: number | null; quality: Quality | null;
  pieces: boolean; hod: boolean;
}
export function parseDevFlags(search: string): DevFlags;
export function applyDevFlags(sim: Sim, t: Terrain, f: DevFlags): void;
// loc: carrier to SPAWN[loc] (y = heightAt), facing SPAWN[loc].facing; day/clock: world.day/clock;
// rain: world.weather.spells = [{ kind: 'rain', start: 0, end: DAY_LEN }]; god: sim.god = true;
// pieces (view check): push one piece of each of the 10 kinds in a row east of the Pothouse (see E0.4);
// hod (view check): fill the hod directly: low seedSack x3, mid plank x2, high letter x1, hookL rope x1;
// job (E2.4): mark every earlier job done ('hatOff'), teleport to the job's giverAt, takeJob(sim, t, job).
```

Other app-level stubs (E0.4): `src/achievements.ts` `export function createAchievements(bus: Bus, sim: Sim, ui: HTMLElement): void`
(stub: no-op; E2.3) and `src/cloud.ts` `export async function syncCloud(): Promise<void>` (stub: resolves) and
`export function pushCloud(): void` (stub: no-op) (E2.2).

`src/input.ts` (E0.5 basic keyboard; U3 completes):

```ts
export interface InputCtx {
  canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; rig: CameraRig; terrain: Terrain; sim: Sim;
  touch: TouchState; buildUi: BuildUiState; cam: CameraInput; settings: Settings; panels: Panels;
}
export function createInput(c: InputCtx): { read(dt: number): InputState };
```

Keyboard map (final; U3 implements it all, E0.5 implements the first five rows):

| Action | Key | Pad (`firstPad()`, standard mapping) |
|---|---|---|
| Move (camera-relative) | WASD / arrows | left stick |
| Lean left / right (hold) | Q / E | LT (6) / RT (7) |
| Brace (hold) | Shift | LB (4) |
| Hurry (hold) | Space, or double-tap W | left stick click (10) |
| Interact | F | A (0) |
| Set down / pick up | G | X (2) |
| Eat a seed cake | C | D-pad down (13) |
| Pack screen | Tab (preventDefault) | View (8) |
| Build menu | B; mouse aims, R or wheel-click rotates, left click places, right click or Esc cancels | Y (3) opens; right stick aims; A places; B (1) cancels |
| Map | M | D-pad up (12) |
| Pause | Esc / P | Menu (9) |
| Camera | right-drag (or any drag with no panel), wheel zooms | right stick |

Ctrl is not used: Ctrl+W closes the browser tab.

`src/ctx.ts` (E0.5): `export interface Ctx { canvas; renderer; scene; camera; root; terrain; sim; bus; settings; quality;
isTouch; dev; touch: TouchState; buildUi: BuildUiState; cam: CameraInput; panels: Panels; actions: UiActions }`.

`src/main.ts` (E0.5), in order:

1. `await loadMyGnome()`; `await loadOakcount()`; `await syncCloud()`.
2. `dev = parseDevFlags(location.search)`; `settings = loadSettings()`; `quality = dev.quality ?? (isTouch ? 0 : 1)`
   where `isTouch = dev.touch || matchMedia('(pointer: coarse)').matches`.
3. Renderer on `#game` (antialias on desktop only, `setPixelRatio(min(devicePixelRatio, isTouch ? 1.5 : 2))`, shadows
   on), `THREE.Scene`, `PerspectiveCamera(55, aspect, 0.05, 600)`.
4. `terrain = createTerrain(levelJson, paintJson)` (JSON imported with `import level from './data/far-beds-1.level.json'`).
5. `world = (!dev.nosave && loadWorld(localStorage.getItem(SAVE_KEY), terrain)) || newWorld(dev.seed ?? 1)`;
   `seedShared(world, terrain)`; `me = { id: getMyGnome()?.code ?? 'carrier', name: getMyGnome()?.name ?? 'Carrier', look: getMyGnome()?.code }`;
   `sim = newSim(world, terrain, me)`; `applyDevFlags(sim, terrain, dev)`.
6. `bus = createBus()`; `root` = a new `div#hg-root` (`position:absolute; inset:0; pointer-events:none`) appended to `#ui`.
7. Panels: a small manager in main.ts (`open` sets `sim.paused = true`, `close` sets it false, `onChange` listeners).
8. Actions: `acorns: getAcorns`; `buy(kind)`: `canBuy` (settlement from `settlementAt(carrier pos)`) then `spendAcorns(priceOf(kind))`
   and `buy(sim, kind)`; `takeJob(id)`: `takeJob(sim, terrain, id)`, on null `bus.emit('jobTaken', { jobId: id })`;
   `claimRation`; `save`: `localStorage.setItem(SAVE_KEY, saveWorld(sim))` unless nosave, then `pushCloud()`; `resetSave`:
   remove the key and reload.
9. Views, in this order: `createSky`, `createGroundView`, `createGrass`, `createWaterView`, `createProps(v, paint.props)`,
   `createPiecesView`, `createGhost`, `cv = createCarrierView`, `createCargoView(v, cv)`, `createNpcView`,
   `rig = createCamera(v, cv, cam)`, `createRain`, `createFootprints`, `createSplashes`.
10. UI: `createHud`, `createTouch`, `createPack`, `createBuildSheet`, `createMap`, `createJobsUi`, `createDialog`, `createPause`.
11. Audio: `createSfx(bus, sim)`, `createAmbience(sim, terrain)`, `createMusic(sim, terrain)`; `startAudio()` +
    `applyVolumes(settings)` on the first `pointerdown` or `keydown`.
12. `input = createInput({...})`; `createAchievements(bus, sim, root)`.
13. Bus wiring: `delivered` → `earnAcorns(r.acorns)`, `onDelivered(sim, r, bus)`, save; `jobTaken` → `onJobTaken(sim, id, bus)`;
    `rested` → save; `visibilitychange` hidden → save.
14. Loop (`requestAnimationFrame`): `dt = min(0.1, elapsed)`; `inputState = input.read(dt)`; `acc += dt`; while
    `acc >= STEP`: `stepWorld(sim, terrain, inputState, STEP, bus)`, `acc -= STEP`; then every view, UI and audio
    `update(dt)`; `renderer.render(scene, camera)`. Resize keeps the camera aspect and renderer size.
15. `window.__hg = { sim, terrain, bus }`.
