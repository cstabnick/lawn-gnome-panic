// Gnomeplex Cinema: every shared type, the trailer's timeline, the fake reviews and the music cues.
// Every other module codes against the interfaces here; tweak the trailer by editing TIMELINE.
import type * as THREE from 'three';
import type { GnomeLook } from '@lawn/gnome';

// ---------------------------------------------------------------- shots

/** Every shot the trailer can cut to. sky.ts, chase.ts and calm.ts each provide a group. */
export type SkyShotId = 'sky-plane' | 'sky-jump' | 'sky-chute' | 'sky-explode';
export type ChaseShotId = 'chase-road' | 'chase-gun' | 'chase-jump' | 'chase-hero';
export type CalmShotId = 'calm-sunset' | 'calm-meadow' | 'end-card';
export type ShotId = SkyShotId | ChaseShotId | CalmShotId;

/** Short sound effects the score can play (synthesised, no files). */
export type SfxName = 'boom' | 'shot' | 'whoosh' | 'chute' | 'screech' | 'hit';

/** What a shot gets when the director cuts to it. The scene is brand new and empty for every beat. */
export interface ShotCtx {
  scene: THREE.Scene;
  /** Reset to fov 50, near 0.1, far 2000, at the origin, before the factory runs. The shot moves it every frame. */
  camera: THREE.PerspectiveCamera;
  /** The player's own gnome look (or the default hero look): build the hero with createGnomeModel(look). */
  look: GnomeLook;
  fx: Fx;
  /** Play a sound effect now. */
  sfx(name: SfxName): void;
  /** This beat's length in seconds. Shots must look right at any length from 0.8 s to 8 s (montage re-uses them short). */
  dur: number;
  /** 0 = the main framing; 1, 2 = alternative camera angles for montage re-use. Unknown values fall back to 0. */
  variant: number;
}

export interface Shot {
  /** t = seconds since the cut (0..dur), dt = frame seconds. Animate the set and place the camera. */
  update(t: number, dt: number): void;
}

export type ShotFactory = (ctx: ShotCtx) => Shot;

// ---------------------------------------------------------------- effects (fx.ts)

export interface Fx {
  /** A fireball: bright core, expanding orange then grey smoke puffs, flying debris chunks. Lasts about 2.5 s. */
  explosion(scene: THREE.Scene, at: THREE.Vector3, size: number): void;
  /** A muzzle flash at `from` plus a short bright tracer along `dir` (normalised). The flash lasts about 0.08 s. */
  muzzle(scene: THREE.Scene, from: THREE.Vector3, dir: THREE.Vector3): void;
  /** A burst of small yellow sparks (a round hitting metal). */
  sparks(scene: THREE.Scene, at: THREE.Vector3, count?: number): void;
  /** A soft grey puff (tyre smoke, a landing, dust). */
  puff(scene: THREE.Scene, at: THREE.Vector3, size: number): void;
  /** Thin white streaks rushing past the camera for `seconds` (speed and freefall). */
  speedLines(scene: THREE.Scene, camera: THREE.Camera, seconds: number): void;
  /** Advance every live effect. The director calls it once per frame. */
  update(dt: number): void;
  /** Drop every effect (called on each cut; the old scene is thrown away). */
  clear(): void;
}

// ---------------------------------------------------------------- overlay (overlay.ts)

export interface Review {
  quote: string;
  source: string;
  /** 0-5, drawn as ★ characters. */
  stars: number;
  /** Seconds on screen. */
  hold: number;
}

export interface TitleCard {
  text: string;
  sub?: string;
  /** Seconds on screen. */
  hold: number;
}

export interface Overlay {
  /** Black cinema bars top and bottom (2.39:1 look). */
  setLetterbox(on: boolean): void;
  /** Slam a review onto the screen; it leaves by itself after r.hold seconds. A newer review replaces an older one. */
  review(r: Review): void;
  /** A big centred title card; leaves after t.hold. */
  title(t: TitleCard): void;
  /** A one-frame-ish full-screen flash that fades out in about 0.25 s. */
  flash(kind: 'white' | 'black'): void;
  /** The final card: END_CARD below, held until clear(). */
  endCard(): void;
  /** Remove every text, flash and the end card at once (letterbox state is unchanged). */
  clear(): void;
}

// ---------------------------------------------------------------- score (score.ts)

/** A Gnome Theft Auto radio station (games/gnome-theft-auto/src/radio/music/songs/index.ts RADIO_SONGS keys). */
export type RadioStation = 'blade' | 'fpr' | 'beats' | 'adagio';

export interface MusicCue {
  station: RadioStation;
  /** Exact song title as in RADIO_SONGS[station][i].title. */
  title: string;
  /** Start this many seconds into the song (skip a slow intro). */
  offset?: number;
}

export interface Score {
  /** Stop what plays and start this song. Unknown titles fall back to the station's first song. */
  play(cue: MusicCue): void;
  sfx(name: SfxName): void;
  stop(): void;
  setMuted(muted: boolean): void;
  readonly muted: boolean;
}

// ---------------------------------------------------------------- the trailer

export interface Beat {
  shot: ShotId;
  /** Seconds. */
  dur: number;
  variant?: number;
  /** Shown at the start of the beat. */
  review?: Review;
  title?: TitleCard;
  /** Started at the start of the beat. */
  music?: MusicCue;
  flash?: 'white' | 'black';
}

export const TRAILER_NAME = 'GNOME THEFT AUTO';

/** The whole trailer, in order. About 62 seconds. */
export const TIMELINE: readonly Beat[] = [
  // Act one: the sky.
  { shot: 'sky-plane', dur: 4, music: { station: 'blade', title: 'Thatch Attack' }, title: { text: 'THIS SUMMER', hold: 2.6 } },
  { shot: 'sky-jump', dur: 3.5, title: { text: 'ONE GNOME', hold: 2.2 } },
  {
    shot: 'sky-chute', dur: 4.5,
    review: { quote: 'I dropped my watering can. Twice.', source: 'The Turfton Trowel', stars: 5, hold: 3.6 },
  },
  { shot: 'sky-explode', dur: 3, flash: 'white' },
  // Act two: the chase.
  { shot: 'chase-road', dur: 4, flash: 'black', title: { text: 'NO BRAKES', hold: 2 } },
  {
    shot: 'chase-gun', dur: 3.5,
    review: { quote: 'The most explosive thing to happen to a lawn since the mower.', source: 'Hedgerow Weekly', stars: 5, hold: 3.4 },
  },
  { shot: 'chase-road', dur: 2, variant: 1 },
  { shot: 'chase-gun', dur: 2, variant: 1 },
  {
    shot: 'chase-jump', dur: 4,
    review: { quote: 'A triumph of fired clay.', source: 'Gnomes & Gardens Monthly', stars: 5, hold: 3.4 },
  },
  // Act three: the calm.
  {
    shot: 'calm-sunset', dur: 5.5, flash: 'black', music: { station: 'fpr', title: 'Cloverfield at Dusk' },
    review: { quote: 'Quietly the loudest film of the year.', source: 'Mulch Magazine', stars: 4, hold: 4 },
  },
  { shot: 'calm-meadow', dur: 5, title: { text: 'EVERY GNOME NEEDS A DAY OFF', hold: 3.5 } },
  { shot: 'calm-sunset', dur: 3, variant: 1, title: { text: 'TODAY IS NOT THAT DAY', hold: 2.6 } },
  // Act four: the montage.
  { shot: 'sky-chute', dur: 1.2, variant: 1, flash: 'white', music: { station: 'blade', title: 'Born to Be Mowed' } },
  { shot: 'chase-gun', dur: 1, variant: 2 },
  {
    shot: 'sky-explode', dur: 1, variant: 1,
    review: { quote: 'I laughed. I chipped. I glued myself back together and watched it again.', source: 'The Daily Dibber', stars: 5, hold: 3.2 },
  },
  { shot: 'chase-jump', dur: 1.2, variant: 1 },
  { shot: 'chase-road', dur: 1, variant: 2 },
  {
    shot: 'chase-hero', dur: 5, flash: 'white',
    review: { quote: 'Ten out of ten hats.', source: 'Fescue Public Radio', stars: 5, hold: 3.6 },
  },
  { shot: 'end-card', dur: 7, flash: 'black' },
];

/** Total running time in seconds. */
export const TRAILER_SECONDS = TIMELINE.reduce((s, b) => s + b.dur, 0);

/** The text on the final card (overlay.ts endCard). */
export const END_CARD = {
  title: TRAILER_NAME,
  tagline: 'IN A YARD NEAR YOU',
  rating: 'RATED G FOR GNOME. CONTAINS MILD CHIPPING.',
  poweredBy: 'Powered by gnomeAI',
} as const;

// ---------------------------------------------------------------- achievements (ids in packages/achievements)

export const ACH = {
  /** Watched the trailer to the end. */
  premiere: 'cinema-opening-night',
  /** Watched it to the end three times (counted). */
  encore: 'cinema-encore',
  /** Skipped it. */
  skip: 'cinema-walkout',
} as const;
