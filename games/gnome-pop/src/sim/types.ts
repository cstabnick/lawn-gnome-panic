// Plain-data world state for Gnome Pop. No Phaser, no DOM: the sim runs in tests and could run on a host.
import type { DrifterTier, TowerKind, ProjectileKind } from '../config';

export interface Drifter {
  id: number;
  tier: DrifterTier;
  /** Hits left on the current layer. */
  hp: number;
  /** Distance travelled along the path, px. Position = pointAt(dist). */
  dist: number;
  /** Speed multiplier from the last soak (1 = dry). */
  slowFactor: number;
  /** world.timeMs when the soak wears off. */
  slowUntilMs: number;
}

export interface Tower {
  id: number;
  kind: TowerKind;
  x: number;
  y: number;
  level: 0 | 1 | 2;
  /** ms until it may fire again. */
  cooldownMs: number;
  /** Acorns spent on it (cost + upgrades), for the sell refund. */
  spent: number;
  /** Layers this tower has popped. */
  pops: number;
  /** Radians, direction of the last shot (for drawing). */
  angle: number;
}

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  towerId: number;
  x: number;
  y: number;
  vx: number; // px/s
  vy: number;
  /** ms left before it vanishes (acorn: explodes when this reaches 0). */
  ttlMs: number;
  pierceLeft: number;
  damage: number;
  /** Acorn only: explosion radius. */
  splash: number;
  /** Drifter ids already hit, so one projectile never hits the same drifter twice. */
  hitIds: number[];
}

/** One drifter to release, relative to the wave start. */
export interface SpawnEvent {
  atMs: number;
  tier: DrifterTier;
}

export type Phase = 'build' | 'wave' | 'won' | 'lost';

export interface World {
  timeMs: number;
  /** ms since the current wave started. */
  waveTimeMs: number;
  acorns: number;
  /** Seed Packets left. 0 = lost. */
  lives: number;
  /** Waves started so far (0 before the first). The current/last wave number. */
  wave: number;
  phase: Phase;
  drifters: Drifter[];
  towers: Tower[];
  projectiles: Projectile[];
  /** Not yet released spawns of the current wave, sorted by atMs. */
  spawnQueue: SpawnEvent[];
  nextId: number;
  /** Layers popped this game. */
  pops: number;
  /** Drifters leaked during the current wave. */
  leaksThisWave: number;
}

export type SimEvent =
  | { type: 'pop'; x: number; y: number; tier: DrifterTier; towerId: number }
  | { type: 'leak'; tier: DrifterTier; livesLost: number }
  | { type: 'fire'; towerId: number; kind: TowerKind }
  | { type: 'splash'; x: number; y: number; radius: number }
  | { type: 'soak'; towerId: number; x: number; y: number; radius: number }
  | { type: 'place'; towerId: number; kind: TowerKind }
  | { type: 'upgrade'; towerId: number; kind: TowerKind; level: 1 | 2 }
  | { type: 'sell'; towerId: number; refund: number }
  | { type: 'waveStart'; wave: number }
  | { type: 'waveEnd'; wave: number; bonus: number; leaks: number }
  | { type: 'won' }
  | { type: 'lost' };
