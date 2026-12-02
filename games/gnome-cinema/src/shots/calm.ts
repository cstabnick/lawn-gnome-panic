// Act three: the calm moments, plus the end-card backdrop. STUB: issue 1D fills this file in.
import type { CalmShotId, ShotFactory } from '../config';

const placeholder: ShotFactory = (ctx) => ({ update() { ctx.camera.position.set(0, 0, 5); } });

export const CALM_SHOTS: Record<CalmShotId, ShotFactory> = {
  'calm-sunset': placeholder,
  'calm-meadow': placeholder,
  'end-card': placeholder,
};
