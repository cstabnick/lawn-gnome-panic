// Act one: the skydive. STUB: issue 1B fills this file in.
import type { ShotFactory, SkyShotId } from '../config';

const placeholder: ShotFactory = (ctx) => ({ update() { ctx.camera.position.set(0, 0, 5); } });

export const SKY_SHOTS: Record<SkyShotId, ShotFactory> = {
  'sky-plane': placeholder,
  'sky-jump': placeholder,
  'sky-chute': placeholder,
  'sky-explode': placeholder,
};
