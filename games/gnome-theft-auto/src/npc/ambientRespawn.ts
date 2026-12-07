// When a killed talking gnome (ambientGnomes.ts, killable) may stand at its spot again. Pure: no three.js.

/** Seconds of game time a killed talker stays gone (4+ minutes), counted by the ambient gnome loop, not saved. */
export const TALKER_RESPAWN_DELAY = 300;
/** A talker never reappears within this many metres of the player. */
export const TALKER_RESPAWN_MIN_DIST = 30;

export interface RespawnCheck {
  /** Loop clock now, and when the gnome was killed. */
  now: number;
  diedAt: number;
  /** The gnome's own talk spot and the player. */
  spot: { x: number; z: number };
  player: { x: number; z: number };
  /** True while the spot is inside the camera's view (an unknown view counts as not in view). */
  inView: boolean;
}

/** True once the delay has passed, the spot is at least TALKER_RESPAWN_MIN_DIST from the player and out of view. */
export function canRespawn(c: RespawnCheck): boolean {
  if (c.now - c.diedAt < TALKER_RESPAWN_DELAY) return false;
  if (Math.hypot(c.spot.x - c.player.x, c.spot.z - c.player.z) < TALKER_RESPAWN_MIN_DIST) return false;
  return !c.inView;
}

/** A shot at (x, y, z) hits a standing gnome at (gx, gz) with feet at feetY: the column npcs.ts uses (0.5 m, 1.2 m). */
export function hitsStanding(x: number, y: number, z: number, gx: number, gz: number, feetY: number): boolean {
  const rise = y - feetY;
  return rise >= 0 && rise <= 1.2 && Math.hypot(gx - x, gz - z) < 0.5;
}
