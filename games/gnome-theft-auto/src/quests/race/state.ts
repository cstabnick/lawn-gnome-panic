// The shared state of one race run (raceRun in quests/objectivesRace.ts): the race-mode types, the tuning constants and
// the one state object every race module reads and writes. moved verbatim from objectivesRace.ts (epic 8).
import type * as THREE from 'three';
import type { Vehicle } from '../../types';
import type { Track } from '../../raceTrack/trackDef';
import type { Rival } from '../../raceTrack/raceAi';
import type { ObjectiveDef, QuestDeps } from '../types';

export const MARK_COLOR = '#ff7a00';
/** Seconds of red lamps before GO (the lamps step every LAMP_STEP). */
export const COUNT_GO = 3.5;
export const LAMP_STEP = 0.7;
/** Seconds the start gantry shows green after GO. */
export const LIGHTS_GREEN = 3;
/** Seconds the GO! text stays up after GO. */
export const GO_TEXT = 1;
/** Seconds the player may be out of the race vehicle before the race is abandoned. */
export const OUT_LIMIT = 8;
/** Minimum seconds between two taunts. */
export const TAUNT_GAP = 6;
/** Seconds a failed run shows its result before everyone goes back to the grid. */
export const RESULT_HOLD = 3;
/** Seconds after a win before the podium scene starts. */
export const PODIUM_AFTER = 2.5;

export type RaceObj = Extract<ObjectiveDef, { kind: 'race' }>;

export type Phase = 'travel' | 'countdown' | 'racing' | 'finished' | 'won' | 'done';

/** What a race run reports to a race mode (E26 streetRace/session.ts). Times are seconds since GO. */
export type RaceEvent =
  | { type: 'go' }
  | { type: 'gate'; passed: number; t: number }
  | { type: 'finish'; t: number; place: number; of: number }
  | { type: 'abandon'; why: string };

/** One frame of the player's race, for a race mode (ghost recorder, online progress). */
export interface RaceTick {
  phase: 'countdown' | 'racing' | 'finished';
  /** Seconds since GO (0 in the countdown). */
  t: number;
  /** The player's race distance (m from the start line; negative on the grid). */
  dist: number;
  x: number; y: number; z: number; yaw: number;
  place: number;
}

/** Another racer to rank against (an online player): race distance and finish time (s since their own GO). */
export interface RaceOther { id: string; name: string; dist: number; finishedAt: number | null }

/**
 * Hooks for race modes (E26): quests pass none and the race plays exactly as before. Contract:
 * docs/roadmaps/gta-batch-3/E26/contracts.md.
 */
export interface RaceRunOpts {
  /** Seat the player in the race vehicle at once (no travel to the grid). Called once, at the start and on a restart. */
  seat?: (v: Vehicle) => void;
  /** The player's grid slot (default: behind the rivals, slot rivals.length). */
  slot?: number;
  /** Hold the countdown until this is true (online: the lobby host said go). Default: start as soon as seated. */
  canStart?: () => boolean;
  /** Other racers (online players) ranked with the player and the rivals. */
  others?: () => readonly RaceOther[];
  /** Any finish completes the run (no podium needed, no "back to the grid"): time trials, pickup and online races. */
  anyPlace?: boolean;
  /** Never play the podium scene. */
  noPodium?: boolean;
  /** An abandoned race (car wrecked, left too long) ends the run ('abandon' event, done) instead of going back to the grid. */
  endOnAbandon?: boolean;
  onEvent?: (e: RaceEvent) => void;
  onTick?: (s: RaceTick) => void;
  /** HUD pill text (trusted HTML, short) shown in place of `POS p/n`; null keeps the position. Time trials show best and ghost gap. */
  pill?: () => string | null;
}

export type RaceTracker = ReturnType<Track['tracker']>;
export type RaceGrid = { x: number; z: number; yaw: number };

/**
 * Everything one race run keeps. The fixed inputs come first; the live state and the placed objects follow. Built once
 * by raceRun and passed to every race module.
 */
export interface RaceRunState {
  obj: RaceObj;
  deps: QuestDeps;
  opts: RaceRunOpts;
  say: (t: string) => void;
  changed: () => void;
  track: Track;
  isSpeedway: boolean;
  closed: boolean;
  L: number;
  /** Race distance is measured from the start line (closed: a lap behind it on the grid, open: from startS()). */
  base: number;
  /** Race distance at which a rival has finished. */
  raceLen: number;
  n: number;
  playerSlot: number;
  myGrid: RaceGrid;
  vehicles: NonNullable<QuestDeps['vehicles']>;
  cpTotal: number;

  phase: Phase;
  wonAt: number;
  podiumPlaying: boolean;
  cdT: number;
  raceTime: number;
  outT: number;
  failAt: number;
  lightsHeld: boolean;
  lastTaunt: number;
  prevAhead: boolean[];
  t: number;
  /** The player's lap and checkpoint tracker. */
  tracker: RaceTracker;
  /** The player's running race distance. */
  pDist: number;
  lastS: number;
  pHint: number;
  pFinishedAt: number | null;
  /** Open tracks: the finish line was crossed (the tracker's 'lap' event). */
  crossedFinish: boolean;

  rivals: Rival[];
  mine: Vehicle;
  ring: THREE.Mesh;
  hud: HTMLDivElement;
  hudKey: string;
  cones: THREE.Object3D[];
  gateMark: THREE.Mesh | null;
  /** The atmosphere mode before a night race (restored on cleanup). */
  oldMode: ReturnType<NonNullable<QuestDeps['atmosphere']>['getMode']> | undefined;
}
