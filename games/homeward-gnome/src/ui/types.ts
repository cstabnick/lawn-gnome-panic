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
