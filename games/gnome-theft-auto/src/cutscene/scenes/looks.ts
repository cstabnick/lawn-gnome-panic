import type { Vec2 } from '../script';

/** Yaw (radians) that turns a body at a towards b, in the scene scripts' x/z plane. */
export const towards = (a: Vec2, b: Vec2): number => Math.atan2(b[0] - a[0], b[1] - a[1]);

/** The HOA look: black cap, tan shirt (HOA enforcers, inspectors, drivers). */
export const HOA_LOOK = { hat: 0x18181e, shirt: 0xc9b99b };

/** The Porcelain Guard look: white glaze from hat to boot (ch2b, ch2c). */
export const PORCELAIN_GUARD_LOOK = { hat: 0xf4f4f8, shirt: 0xe6e8f0, skin: 0xfafafa };
