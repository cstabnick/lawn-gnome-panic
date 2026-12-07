// Needs bars, hat icon, compass and clock for the 3D play view. E1 stub; E5.6 fills it.
import type { Needs } from '../game/playerAgent';
import type { WorldClock } from '../game/types';

export function createHud(ui: HTMLElement): { update(n: Needs, clock: WorldClock, compassYaw: number): void } {
  void ui;
  return { update() {} };
}
