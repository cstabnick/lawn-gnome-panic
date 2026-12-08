// Shared audio types (E7 foundation). The forked DayG modules and the director agree on these.

/** Region traits that colour the music and the bed (from DayG's zone traits). */
export type Trait = 'HUSH' | 'SACRED' | 'MOSSY' | 'FLOODS' | 'HIGH' | 'DARK' | 'DEEP' | 'OPEN' | 'CHOKE';

/** What the player is standing in, for the wind bed. 'town' = inside a settlement, 'site' = inside a key site footprint. */
export type BiomeId = 'water' | 'grass' | 'forest' | 'hills' | 'mountain' | 'swamp' | 'town' | 'site';

export type Weather = 'clear' | 'fog' | 'rain';

/** Footstep surface (surfaces.ts). */
export type Surface = 'grass' | 'gravel' | 'stone' | 'moss' | 'mud';

/** One-shot sounds the game asks for through `audio.event(kind, arg?)`. */
export type AudioEventKind =
  | 'step' | 'swing' | 'hit' | 'bite' | 'hurt' | 'gunshot'
  | 'dusk' | 'dawn' | 'infection' | 'death' | 'respawn'
  | 'eat' | 'drink' | 'loot' | 'achievement' | 'tap' | 'torch' | 'brazier' | 'candle'
  | 'hit-heavy' | 'swing-heavy' | 'finisher' | 'hurt-hit';

/** Sampled by the play loop (or built by the director) about 4 times a second. */
export interface AudioState {
  /** 0..1, the director's mood number (the music has its own level logic on top). */
  tension: number;
  night: boolean;
  /** 0..1 fog density. */
  fog: number;
  weather: Weather;
  /** Metres to the nearest Hatless (Infinity = none). */
  hordeNearM: number;
  /** Hatless within 30 m (15 DayG metres). */
  hatlessNear: number;
  /** 0..100, 100 = fine (hp, infection and being hunted pull it down). */
  calm: number;
  biome: BiomeId;
  /** Free text region name (for radio stations and logs). */
  region: string;
  traits: readonly Trait[];
  /** A panel (bag, talk, board) is open: the music ducks. */
  panelOpen: boolean;
  /** A menu (spawn, death) is open: the Lantern Hymn plays. */
  menu: boolean;
  /** Vehicle engine: 0 or undefined = off, 0.02..1 = how fast the vehicle goes as a fraction of its top speed. */
  engine?: number;
}

export const QUIET_STATE: AudioState = {
  tension: 0, night: false, fog: 0, weather: 'clear', hordeNearM: Infinity, hatlessNear: 0, calm: 100,
  biome: 'grass', region: '', traits: [], panelOpen: false, menu: false,
};
