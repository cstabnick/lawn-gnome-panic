// Tuning numbers. Every speed, range and timer lives here so it can be tweaked without reading gameplay code.

/** World units per grid cell. Cell (col, row) has its centre at x = col + 0.5, z = row + 0.5. */
export const TILE = 1;

export const PLAYER = {
  walkSpeed: 3.2,
  crawlSpeed: 1.4,
  radius: 0.3,
  maxHp: 6,
  /** Reach of a bonk (knock-out) in world units. */
  bonkRange: 0.95,
  /** How far a thrown pebble flies. */
  throwRange: 6,
  /** Pebble flight time in seconds. */
  throwTime: 0.6,
  startPebbles: 4,
  /** Pebbles from one pebble pickup. */
  pebblePickup: 3,
  /** HP restored by a glaze ration. */
  rationHeal: 3,
  /** Seconds of invulnerability after being hurt. */
  hurtInvuln: 1.2,
  /** Reach for picking things up and opening doors. */
  reach: 0.8,
} as const;

export const GUARD = {
  walkSpeed: 1.6,
  chaseSpeed: 3.3,
  /** Speed while walking to a noise or searching. */
  investigateSpeed: 2.2,
  radius: 0.3,
  viewRange: 6,
  /** Half-angle of the vision cone, radians. */
  viewHalfAngle: 0.62,
  /** View range multiplier when the player crawls. */
  crawlFactor: 0.6,
  /** View range multiplier when the player stands still as a lawn ornament. */
  ornamentFactor: 0.3,
  /** Suspicion gained per second while seeing the player (1 = alert). Faster when close. */
  suspicionRate: 0.9,
  /** Suspicion lost per second while not seeing the player. */
  suspicionDecay: 0.5,
  /** How far a guard hears a landed pebble. */
  hearRange: 6,
  /** Seconds a bonked guard stays down. */
  stunTime: 9,
  /** Distance at which a chasing guard hits the player. */
  catchRange: 0.75,
  hitDamage: 1,
  hitCooldown: 1.0,
  /** Seconds a guard waits at each patrol waypoint. */
  waypointPause: 1.2,
  /** Seconds a guard looks around at a noise before returning to patrol. */
  investigateTime: 3,
} as const;

export const SECURITY_CAM = {
  viewRange: 5,
  viewHalfAngle: 0.45,
  /** Radians per second of sweep. */
  sweepSpeed: 0.5,
} as const;

export const ALERT = {
  /** Seconds of alert after the player was last seen, before evasion. */
  alertTime: 10,
  /** Seconds of evasion before guards go back to patrol. */
  evasionTime: 12,
} as const;

/** Fixed high-angle follow camera (top-down at a tilt). */
export const CAMERA = {
  fov: 42,
  /** Height above the player. */
  height: 12,
  /** Distance towards +z (towards the viewer) from the player. */
  back: 6.5,
  /** Follow smoothing, per second. */
  lerp: 6,
  /** Extra height on a portrait (tall) screen so the play area fits. */
  portraitExtra: 6,
} as const;

export const BOSS = {
  maxHp: 12,
  walkSpeed: 1.4,
  chargeSpeed: 6,
  radius: 1.4,
  /** Stomp shockwave radius. */
  stompRadius: 2.6,
  stompDamage: 2,
  /** Blade sweep: radius and half-angle in front of the mower. */
  sweepRadius: 3.2,
  sweepHalfAngle: 1.0,
  sweepDamage: 2,
  chargeDamage: 3,
  /** Seconds of telegraph before each attack lands. */
  windup: 0.9,
  /** Seconds the exhaust vent stays open after an attack (the only time pebbles hurt it). */
  ventTime: 2.6,
  /** Damage per pebble that lands within ventHitRadius of the mower while the vent is open. */
  pebbleDamage: 1,
  ventHitRadius: 1.8,
  /** Phase 2 at this HP or less, phase 3 at phase3Hp or less. */
  phase2Hp: 8,
  phase3Hp: 4,
} as const;

/** localStorage key for progress. */
export const SAVE_KEY = 'hedge-protocol.v1';
