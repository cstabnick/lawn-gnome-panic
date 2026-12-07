// The state of one playing scene (Playing) and the types the director's parts share. Moved verbatim from director.ts (epic 9).
import * as THREE from 'three';
import type { Mutter } from '@lawn/mutter';
import type { Vehicle } from '../../types';
import type { MountSeq } from '../../vehicle/mount';
import type { DirectorHooks } from '../director';
import type { ResolvedCast } from '../cast';
import type { StageActor } from '../actors';
import type { Subtitles } from '../subtitles';
import type { CueAudio, EngineVoice } from '../cueAudio';
import type { BuiltRoom } from '../rooms';
import type { ScriptActor, SceneScript, StageEnv, Timeline, SceneFrame } from '../script';
import type { LiveWorld } from '../liveArea';
import type { SceneOverlay } from './overlay';

export type Phase = 'off' | 'in' | 'play' | 'out' | 'after';

export interface ActorRec { a: StageActor; cast: ResolvedCast; def: ScriptActor }
export interface VehicleRec { v: Vehicle; spawned: boolean; keep: boolean; driverBefore: Vehicle['driver']; ownedBefore: boolean | undefined; engine: EngineVoice }
export interface Mount { seq: MountSeq; done: boolean; end: number }

/** Everything one playing scene owns; dropped when it ends. */
export interface Playing {
  script: SceneScript;
  tl: Timeline;
  env: StageEnv;
  room: boolean;
  skippable: boolean;
  onDone: () => void;
  onTrigger?: (name: string, arg?: unknown) => void;
  /** The stage: the room's group, or a fresh group at the origin for the world. */
  stage: THREE.Group;
  built: BuiltRoom | null;
  actors: Map<string, ActorRec>;
  vehicles: Map<string, VehicleRec>;
  props: Map<string, THREE.Object3D>;
  mounts: Map<string, Mount>;
  fired: Set<number>;
  lastSayOrder: number;
  lastFrame: SceneFrame;
  clock: number;
  lastFired: number;
  pendingJump: number | null;
  /** Seconds of first-shot hold left while the sky time-lapses (the clock does not run). */
  holdT: number;
  subtitles: Subtitles;
  subShown: boolean;
  savedBg: THREE.Scene['background'];
  savedFog: THREE.Scene['fog'];
  lightsSaved: { l: THREE.Light; i: number }[];
  savedFov: number | null;
  camStep: number;
  camPos: THREE.Vector3;
  live: LiveWorld | null;
  /** GR6: the scene's key lights (SceneScript.keyLights) and the camera-side face fill, in the stage group. */
  keys: { def: NonNullable<SceneScript['keyLights']>[number]; light: THREE.PointLight; base: number }[];
  fill: THREE.PointLight | null;
  /** The weather was pinned for this scene (hooks.setWeather). */
  weatherPinned: boolean;
  /** World objects hidden for the scene (SceneScript.hideWorld) and whether each was visible before. */
  hidden: { obj: THREE.Object3D; was: boolean }[];
}

/** What the stage helpers need from the director: the scene, the hooks, the voice, the cue player and the overlay. */
export interface SceneDeps {
  scene: THREE.Scene;
  hooks: DirectorHooks;
  voice: Mutter;
  cue: CueAudio;
  ov: SceneOverlay;
}
