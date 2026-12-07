// Shared types and constants for GnomeZ 3. Contract: docs/roadmaps/gnomez-3.md "TS contracts".
// The numeric constants mirror the AssemblyScript kernel (assembly/*.ts); change both together.

/** Control byte (AG_CTRL): who steers an agent. */
export const CTRL_KERNEL = 0, CTRL_NEAR = 1, CTRL_PLAYER = 2;
export const FOLK_GNOME = 0, FOLK_GOBLIN = 1;
export const RANK_MEMBER = 0, RANK_TRUSTED = 1, RANK_OFFICER = 2, RANK_COUNCIL = 3, RANK_LEADER = 4;
export const DEED_GIVE = 1, DEED_TAKE = 2, DEED_PUT_DOWN = 3, DEED_ORDER_DONE = 4, DEED_ORDER_FAILED = 5, DEED_RECRUIT = 6,
  DEED_DESERTED = 7, DEED_DEFEND = 8, DEED_SAVE = 9, DEED_DEFECT_MEMBER = 10, DEED_ATTACK_MEMBER = 11;
export const ORDER_NONE = 0, ORDER_TAKE_SITE = 1, ORDER_ESCORT = 2, ORDER_CLEAR = 3, ORDER_SCOUT = 4, ORDER_GUARD = 5, ORDER_RAID = 6;
export const SITE_GLASSHOUSE = 0, SITE_SHED = 1, SITE_WATER_BUTT = 2, SITE_KILN = 3, SITE_MAST = 4, SITE_FENCE_GATE = 5, SITE_GREY_GARDEN = 6;
export const BONUS_FOOD = 1, BONUS_METAL = 2, BONUS_WATER = 3, BONUS_BIRTHS = 4, BONUS_REVEAL = 5, BONUS_TRADE = 6, BONUS_CITRONELLA = 7;
/** Base kind of a key site (BASE_KIND_SITE in the kernel; the plane BASE_SITE holds its site def). */
export const BASE_KIND_SITE = 4;

export type Rank = 0 | 1 | 2 | 3 | 4;
export type SiteId = 'glasshouse' | 'shed' | 'water-butt' | 'kiln' | 'mast' | 'fence-gate' | 'grey-garden';
export type ShapePreset = 'peninsula' | 'fenced-basin' | 'island' | 'coast-and-fence';
export type BonusKind = 'food' | 'metal' | 'water' | 'births' | 'reveal' | 'trade' | 'citronella';

export interface Vec3 { x: number; y: number; z: number }

export interface SitePlacementRules {
  footprint: { w: number; h: number };          // tiles
  maxSlope: number;                              // elevation units per tile
  nearWaterTiles?: number;                       // within this many tiles of fresh water
  band?: { x0: number; y0: number; x1: number; y1: number }; // fraction of world, 0..1
  minSpawnDistTiles: number;
  minSiteDistTiles: number;
  road: 'highway' | 'arterial' | 'street';
}
export interface SitePack {
  id: SiteId;
  name: string;
  loreId: string;                                // docs/lore entry id
  required: boolean;
  rules: SitePlacementRules;
  fixedCore: string[];                           // prefab ids placed in the core, in order
  variableParts: { pool: string; pick: number }[]; // room / wing pools, picks per world
  bonus: { kind: BonusKind; perDay: number };
  warWeight: number;                             // 0..255
  hatlessPull: number;                           // 0..255 (grey-garden: 0, Hatless avoid it)
  rumours: string[];                             // short lines; rumours.ts picks from them
  script: string;                                // id of the script in src/sites/scripts/
}
export interface PlacedSite { id: SiteId; tileX: number; tileY: number; rot: 0 | 1 | 2 | 3; seed: number; faction: number /* -1 none */ }

export interface FactionPolicy {
  auto: number; popCap: number; recruitMode: 0 | 1 | 2; archetypeMask: number; skillMask: number; folkMask: number;
  recruiter: 0 | 1 | 2; rationing: 0 | 1 | 2; serumPolicy: 0 | 1 | 2; warStance: 0 | 1 | 2; expansion: 0 | 1 | 2;
  targetSite: number; work: number[] /* 7 */; buildQueue: number[] /* 8 */;
}
export interface Order { slot: number; kind: number; faction: number; status: number; members: number; targetX: number; targetY: number; targetUid: number; expiresTick: number }

export interface WorldClock { tick: number; day: number; hour: number; season: number }

export interface AgentSnap {
  uid: number; kind: number; sub: number; folk: number; x: number; y: number; vx: number; vy: number;
  hp: number; state: number; infection: number; faction: number; ctrl: number;
}
export interface PlayerState {
  uid: number; pos: Vec3; vel: Vec3; yaw: number; stance: 'walk' | 'jog' | 'sprint' | 'crouch';
  loadKg: number; inVehicle: number; /* -1 or vehicle id */
}
export interface InputFrame {
  moveX: number; moveY: number; lookX: number; lookY: number;
  sprint: boolean; crouch: boolean; jumpVault: boolean; use: boolean; attack: boolean; aim: boolean;
  map: boolean; board: boolean; enterExit: boolean;
  steer: number; throttle: number; brake: number; handbrake: boolean; source: 'keyboard' | 'touch' | 'gamepad';
}
