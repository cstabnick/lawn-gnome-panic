// Act two: the high-speed gun chase, plus the walk-away hero shot. STUB: issue 1C fills this file in.
import type { ChaseShotId, ShotFactory } from '../config';

const placeholder: ShotFactory = (ctx) => ({ update() { ctx.camera.position.set(0, 0, 5); } });

export const CHASE_SHOTS: Record<ChaseShotId, ShotFactory> = {
  'chase-road': placeholder,
  'chase-gun': placeholder,
  'chase-jump': placeholder,
  'chase-hero': placeholder,
};
