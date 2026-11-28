// Shared contracts for Metal Gnome. Every module imports its types from here.
// The simulation (src/sim) is pure: plain data in, plain data out, no three.js and no DOM.

export type StageId = 'drain' | 'patio' | 'shed' | 'greenhouse' | 'pit';

/**
 * Stage grid legend (one character per cell; row 0 is the far/top edge of the screen, +z goes down the screen):
 *   '.' grass floor   ',' paving floor   '_' concrete floor (shed, greenhouse)
 *   '#' wall (blocks movement and sight)   'h' hedge (blocks movement and sight)
 *   'c' crate (blocks movement and sight)  'p' flower pot (blocks movement and sight)
 *   '~' water (blocks movement, not sight) 'b' bench / table (blocks movement, not sight)
 *   'D' locked door (blocks movement and sight until the player has the key; then opens to floor)
 *   'g' tall grass (blocks nothing; a crawling player inside it is hidden beyond GUARD.grassCrawlRange, a standing one
 *       is seen at GUARD.grassFactor of the range)
 *   'u' upturned flower pot, a hide spot (blocks nothing; press act within reach to duck under it)
 *   Markers (the cell is floor underneath; the floor kind is taken from the stage theme's default floor):
 *   '@' player start   'X' exit   'K' keycard   'P' pebble pickup   'G' glaze ration
 */
export type Theme = 'drain' | 'patio' | 'shed' | 'greenhouse' | 'pit';

/** A grid cell as [col, row]. */
export type Cell = [number, number];

export interface GuardDef {
  id: string;
  /** 'guard' walks its route; 'camera' is a fixed security camera at route[0] that sweeps. */
  kind: 'guard' | 'camera';
  /** Patrol waypoints as cells, walked in order and looped. A camera uses route[0] as its position. */
  route: Cell[];
  /** Starting facing (yaw, radians; 0 faces +z / down the screen). Cameras sweep around this. */
  facing?: number;
  /** Camera sweep half-width in radians (default 0.9). */
  sweep?: number;
  /** Seconds to stand at each waypoint (index-matched to route; missing entries use GUARD.waypointPause). */
  pauses?: number[];
  /** Yaw to turn and look at while standing at each waypoint (index-matched; null or missing = keep facing). */
  looks?: (number | null)[];
}

/** What the act button would do right now (for its label): open a door, hide under a pot, leave the pot, or bonk. */
export type ActContext = 'bonk' | 'open' | 'hide' | 'leave';

export interface RadioTrigger {
  /** Cell the trigger is centred on. */
  at: Cell;
  /** Radius in world units. */
  radius: number;
  /** Radio call id (a key of RADIO in src/radio/calls.ts). Fires once per stage. */
  call: string;
}

export interface StageDef {
  id: StageId;
  /** Short title shown on the stage card, e.g. 'The Culvert'. */
  title: string;
  /** One line under the title, e.g. 'Neighbours' yard, east drain'. */
  subtitle: string;
  theme: Theme;
  /** Rows of the grid, all the same length. */
  grid: string[];
  guards: GuardDef[];
  radio: RadioTrigger[];
  /** Named spots used by cutscenes ('mark:<name>'), as cells. Required names are listed per stage in the roadmap. */
  marks: Record<string, Cell>;
  /** Cutscene id played before the stage starts (a key of SCENES in src/cutscene/scenes.ts). */
  introScene?: string;
  /** Radio call played when play starts. */
  startCall?: string;
  /** True on the boss stage: the Metal Gnome is spawned at marks.mower. */
  boss?: boolean;
}

export type AlertPhase = 'sneaking' | 'alert' | 'evasion';
export type GuardMode = 'patrol' | 'suspicious' | 'investigate' | 'chase' | 'search' | 'stunned';

export interface Vec2 { x: number; z: number }

export interface Guard {
  id: string;
  kind: 'guard' | 'camera';
  x: number;
  z: number;
  /** Yaw in radians; 0 faces +z. Direction vector is (sin(facing), cos(facing)). */
  facing: number;
  mode: GuardMode;
  /** Route waypoints in world units (cell centres). */
  route: Vec2[];
  routeIndex: number;
  /** Seconds left waiting (at a waypoint, at a noise, or before the next search point). */
  wait: number;
  /** 0..1; reaching 1 raises the alert. */
  suspicion: number;
  /** Where the guard is heading when investigating, chasing or searching. */
  target: Vec2 | null;
  /** Seconds left stunned. */
  stun: number;
  hitCooldown: number;
  /** True this frame if the guard can see the player (for the view: cone colour). */
  seesPlayer: boolean;
  /** Camera only: base facing and sweep half-width, and sweep time accumulator. */
  baseFacing: number;
  sweep: number;
  sweepT: number;
  /** Per-waypoint pause seconds and look yaw, copied from the GuardDef (filled with defaults to route length). */
  pauses: number[];
  looks: (number | null)[];
  /** True when this guard saw the player duck under a pot: it walks to the pot and pulls them out. */
  sawHide: boolean;
}

export type Pose = 'stand' | 'crawl' | 'ornament' | 'hidden';

export interface Player {
  x: number;
  z: number;
  facing: number;
  /** Velocity this frame, world units per second (for the view's walk animation). */
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  pose: Pose;
  pebbles: number;
  hasKey: boolean;
  /** The 'u' cell the player is hiding under (pose 'hidden'), or null. */
  hideCell: Cell | null;
  /** Seconds of invulnerability left. */
  invuln: number;
  dead: boolean;
}

/** A pebble in flight. Lands at (tx, tz) when t reaches dur. */
export interface Pebble { x0: number; z0: number; tx: number; tz: number; t: number; dur: number }

/** A noise ring (a landed pebble). Guards within radius investigate. t counts up; removed after 1 s. */
export interface Noise { x: number; z: number; radius: number; t: number }

export interface Pickup { kind: 'key' | 'pebbles' | 'ration'; x: number; z: number; taken: boolean; cell: Cell }

export type BossAction = 'walk' | 'windup' | 'stomp' | 'sweep' | 'charge' | 'vent' | 'down';

export interface BossState {
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  action: BossAction;
  /** Seconds spent in the current action. */
  t: number;
  /** Which attack the windup leads into. */
  next: 'stomp' | 'sweep' | 'charge';
  /** Charge/stomp destination. */
  target: Vec2;
  ventOpen: boolean;
  /** Walk cycle accumulator for the legs (radians). */
  gait: number;
}

export interface World {
  stage: StageDef;
  cols: number;
  rows: number;
  /** tiles[row][col], a mutable copy of the grid with markers replaced by floor ('.', ',' or '_'). Doors become floor when opened. */
  tiles: string[][];
  time: number;
  player: Player;
  guards: Guard[];
  pebbles: Pebble[];
  noises: Noise[];
  pickups: Pickup[];
  exit: Vec2;
  phase: AlertPhase;
  /** Seconds left in alert or evasion. */
  phaseTimer: number;
  /** Last place the player was seen (for search). */
  lastSeen: Vec2 | null;
  /** Stats for the stage-clear card and achievements. */
  stats: { alerts: number; bonks: number; ornamentDodges: number; hurt: number; time: number };
  boss: BossState | null;
  /** Radio calls already fired this stage. */
  firedRadio: string[];
  done: boolean;
}

/** One frame of input. Move is screen-relative: moveZ -1 is up the screen (-z). Edge flags are true for one read. */
export interface InputState {
  moveX: number;
  moveZ: number;
  /** Crawl is a toggle in the input module; this is the current state. */
  crawl: boolean;
  /** Held: stand still as a lawn ornament. */
  ornament: boolean;
  actPressed: boolean;
  throwPressed: boolean;
  radioPressed: boolean;
  pausePressed: boolean;
  /** Advance / skip in cutscenes and radio calls. */
  advancePressed: boolean;
  skipPressed: boolean;
}

export type GameEvent =
  | { type: 'suspicious'; guardId: string }
  | { type: 'alert'; guardId: string }
  | { type: 'evasion' }
  | { type: 'sneaking' }
  | { type: 'bonk'; guardId: string }
  | { type: 'hurt'; hp: number }
  | { type: 'dead' }
  | { type: 'pickup'; kind: Pickup['kind'] }
  | { type: 'door'; cell: Cell }
  | { type: 'locked'; cell: Cell }
  | { type: 'throw' }
  | { type: 'noise'; x: number; z: number }
  | { type: 'radio'; call: string }
  | { type: 'exit' }
  | { type: 'ornamentDodge'; guardId: string }
  /** The player ducked under a pot / came out / was pulled out by a guard who saw them hide. */
  | { type: 'hide' }
  | { type: 'unhide' }
  | { type: 'found'; guardId: string }
  | { type: 'bossWindup'; next: 'stomp' | 'sweep' | 'charge' }
  | { type: 'bossStomp'; x: number; z: number }
  | { type: 'bossSweep' }
  | { type: 'bossCharge' }
  | { type: 'bossVent' }
  | { type: 'bossHit'; hp: number }
  | { type: 'bossPhase'; phase: 2 | 3 }
  | { type: 'bossDown' };

export type MusicName = 'title' | 'sneak' | 'alert' | 'evasion' | 'boss' | 'cutscene' | 'tension' | 'ending';
export type SfxName =
  | 'suspicious' | 'alert' | 'bonk' | 'pickup' | 'door' | 'locked' | 'throw' | 'land' | 'hurt' | 'radio'
  | 'radioEnd' | 'stomp' | 'sweep' | 'charge' | 'vent' | 'bossHit' | 'unmask' | 'splash' | 'step' | 'rev' | 'fail'
  | 'clear' | 'select';
