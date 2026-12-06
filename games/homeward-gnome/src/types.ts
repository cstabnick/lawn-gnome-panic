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
