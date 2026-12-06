// STUB (filled by the HUD issue). Signatures are final.
import type { TowerKind } from './config';
import type { World } from './sim/types';

export interface HudCallbacks {
  /** Shop button: start placing this kind (null = cancel placing). */
  selectBuild(kind: TowerKind | null): void;
  startWave(): void;
  toggleSpeed(): void;
  upgradeSelected(): void;
  sellSelected(): void;
  deselect(): void;
  restart(): void;
}

export interface HudView {
  world: World;
  /** Tower kind being placed, or null. */
  buildKind: TowerKind | null;
  /** Selected placed tower, or null. */
  selectedTowerId: number | null;
  /** 2x speed on. */
  fast: boolean;
}

export interface Hud {
  /** Called every frame; only touch the DOM when something shown has changed. */
  update(view: HudView): void;
  destroy(): void;
}

export function createHud(parent: HTMLElement, cb: HudCallbacks): Hud {
  void parent; void cb;
  return { update() {}, destroy() {} };
}
