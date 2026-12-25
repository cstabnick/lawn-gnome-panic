// Site script contract (E9). Data only: scripts are tables of beats, the engine in scripts.ts runs them.
import type { SiteId } from '../game/types';
import type { ItemId } from '../game/inventory';

/** A circle in tiles, centred (dx, dy) tiles from the site's centre (PlacedSite.tileX/tileY). Not rotated by `rot`. */
export interface Area { dx: number; dy: number; r: number }

/** Every trigger of a beat's `when` list must hold at the same time. */
export type Trigger =
  | { kind: 'enter'; area: Area }
  /** Player stands in the area for `seconds` of game time without leaving. */
  | { kind: 'hold'; area: Area; seconds: number }
  /** Player is in the area, presses Use (E / the Use button), and has `n` (default 1) of `item` if given; the engine takes them when `take`. */
  | { kind: 'use'; area: Area; label: string; item?: ItemId; n?: number; take?: boolean }
  /** `who: 'player'` = the site is owned by the player's faction; 'any' = owned by some faction. */
  | { kind: 'owns'; who: 'player' | 'any' }
  /** World hour window [fromHour, toHour) (wraps midnight if from > to), optionally only inside an area. */
  | { kind: 'time'; fromHour: number; toHour: number; area?: Area }
  /** A flag set by an earlier beat's `flag` effect (see Effect). */
  | { kind: 'flag'; key: string };

export type Effect =
  | { do: 'say'; text: string; ms?: number }
  | { do: 'note'; title: string; body: string }
  | { do: 'give'; item: ItemId; n: number }
  | { do: 'take'; item: ItemId; n: number }
  /** Sets a site flag (persisted in ScriptState.flags); other beats trigger on it with { kind: 'flag' }. */
  | { do: 'flag'; key: string }
  /** The site's lit feature (boiler, hearth, still, lamp) glows or not. */
  | { do: 'lit'; on: boolean }
  /** The player hears a rumour of this site: shrinks its circle on the map. quality 0..1. */
  | { do: 'rumour'; quality: number };

export interface Beat {
  /** Unique within its script. */
  id: string;
  when: Trigger[];
  then: Effect[];
  /** Default true: the beat fires once per world. false: it can fire again after `cooldownS` seconds (default 5). */
  once?: boolean;
  cooldownS?: number;
}

export interface SiteScript { id: string /* = SitePack.script */; beats: Beat[] }

/** Serialisable progress of one site's script. */
export interface ScriptState { flags: string[]; done: string[] }

/** What the engine needs from the game; main3d implements it. All positions are WORLD tiles. */
export interface SiteHost {
  playerTile(): { x: number; y: number };
  /** False while driving or dead: no beats run. */
  playerActive(): boolean;
  /** True for one frame when the Use key or button was pressed (the engine asks once per frame; see SiteScripts.step). */
  usePressed(): boolean;
  /** Kernel faction slot owning the site, or -1. */
  owner(site: SiteId): number;
  /** The player's faction slot, or -1. */
  playerFaction(): number;
  hour(): number;
  count(item: ItemId): number;
  take(item: ItemId, n: number): boolean;
  /** False when the bag is full. */
  give(item: ItemId, n: number): boolean;
  say(text: string, ms?: number): void;
  note(title: string, body: string): void;
  hearRumour(site: SiteId, quality: number): void;
  setLit(site: SiteId, on: boolean): void;
}
