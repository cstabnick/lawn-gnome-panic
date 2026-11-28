// The cutscene format: a scene is plain data. The director (director.ts) plays it; scenes.ts holds the scripts.
import type { CastId } from '../cast';
import type { MusicName, SfxName, StageId } from '../types';

/** A position: [x, z] in world units, or 'mark:<name>' (a StageDef mark on the scene's set, at the cell centre). */
export type Pos = [number, number] | `mark:${string}`;

/** What a shot points at: an actor id, or a Pos. */
export type Subject = string | Pos;

export type Shot =
  /** Camera at subject + offset, looking at the subject (lookHeight above its feet, default 0.6). */
  | { kind: 'cut'; at: Subject; offset: [number, number, number]; lookHeight?: number }
  /** Camera moves from subject + from to subject + to over s seconds (ease in-out), looking at the subject. */
  | { kind: 'dolly'; at: Subject; from: [number, number, number]; to: [number, number, number]; s: number; lookHeight?: number }
  /** Camera circles the subject at radius / height from yaw fromYaw to toYaw over s seconds. */
  | { kind: 'orbit'; at: Subject; radius: number; height: number; fromYaw: number; toYaw: number; s: number; lookHeight?: number }
  /** The gameplay camera (high angle over the player actor). */
  | { kind: 'game' };

export interface SceneActor {
  /** Actor id used by steps. */
  id: string;
  /** Who it is: look, name and voice come from CAST. 'mower' is the Metal Gnome (built with createBossView). */
  cast: CastId | 'mower';
  at: Pos;
  /** Yaw in radians (0 faces +z). */
  yaw?: number;
  /** Starts invisible until a 'spawn' step. */
  hidden?: boolean;
  /** Wears the infiltration mask (prefab 'hp-balaclava' on the head, hat hidden) until an 'unmask' step. */
  masked?: boolean;
}

export type Step =
  | { do: 'cam'; shot: Shot }
  /** A subtitle line. Waits for the line to be read (or advance pressed). who = an actor id whose cast speaks. radio = phone voice + radio frame. */
  | { do: 'say'; who: string; text: string; radio?: boolean }
  /** Walk along a path at speed (default 2.2 units/s). async: the next step starts at once. */
  | { do: 'walk'; who: string; path: Pos[]; speed?: number; async?: boolean }
  | { do: 'face'; who: string; yaw: number }
  /** Turn to face another actor or position. */
  | { do: 'look'; who: string; at: Subject }
  | { do: 'spawn'; who: string }
  | { do: 'hide'; who: string }
  /** Mask-off: the hand rises, the mask lifts away, the hat springs back up (about 1.6 s). */
  | { do: 'unmask'; who: string }
  /** Rises out of water at its position (y from -1 to 0 over s seconds) with a splash. */
  | { do: 'emerge'; who: string; s: number }
  /** A short gesture on the gnome's arms: 'nod', 'shrug', 'point', 'salute', 'wave'. async allowed. */
  | { do: 'gesture'; who: string; name: 'nod' | 'shrug' | 'point' | 'salute' | 'wave'; async?: boolean }
  /** The mower actor: 'stomp' (one big step with shake), 'rev' (blade spin-up), 'rise' (stands up from crouch). */
  | { do: 'mower'; who: string; action: 'stomp' | 'rev' | 'rise' }
  | { do: 'wait'; s: number }
  /** Big centred title card (fades in, holds s seconds, fades out). */
  | { do: 'title'; text: string; sub?: string; s: number }
  | { do: 'fade'; to: 'black' | 'clear'; s: number }
  | { do: 'sfx'; name: SfxName }
  | { do: 'music'; name: MusicName | null }
  | { do: 'shake'; s: number; amp: number }
  /** Exclamation / question mark over an actor's head for 1 s. */
  | { do: 'mark'; who: string; symbol: '!' | '?' };

export interface SceneScript {
  id: string;
  /** Which stage's set the scene is staged on (the app builds it), or 'none' for a black void. */
  set: StageId | 'none';
  /** Letterbox bars (default true). */
  letterbox?: boolean;
  actors: SceneActor[];
  steps: Step[];
}
