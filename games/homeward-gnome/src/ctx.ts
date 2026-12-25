// The app context main.ts builds once and hands to the input and UI modules (contracts §12).
import type * as THREE from 'three';
import type { Bus } from './events';
import type { DevFlags } from './dev';
import type { Settings } from './settings';
import type { Sim, Terrain } from './types';
import type { Quality, ViewCtx } from './view/types';
import type { BuildUiState, Panels, TouchState, UiActions } from './ui/types';
import type { CameraInput } from './view/types';

export interface Ctx {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: HTMLElement;
  terrain: Terrain;
  sim: Sim;
  bus: Bus;
  settings: Settings;
  quality: Quality;
  isTouch: boolean;
  dev: DevFlags;
  touch: TouchState;
  buildUi: BuildUiState;
  cam: CameraInput;
  panels: Panels;
  actions: UiActions;
}

/** The view context subset of Ctx (what every view module takes). */
export type { ViewCtx };
