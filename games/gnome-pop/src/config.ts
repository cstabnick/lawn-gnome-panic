// Gnome Pop: every tuning number and shared contract lives here.
// Gnomes (towers) pop Drifters (balloons) drifting along the Garden Path to the Seed Shed.

export const MAP_W = 720;
export const MAP_H = 720;

export const SCENES = { boot: 'Boot', game: 'Game' } as const;

/** Waypoints of the Garden Path, in map pixels. Drifters enter at the first point and leak at the last. */
export const PATH_POINTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -30, y: 110 },
  { x: 560, y: 110 },
  { x: 560, y: 260 },
  { x: 150, y: 260 },
  { x: 150, y: 430 },
  { x: 610, y: 430 },
  { x: 610, y: 600 },
  { x: 250, y: 600 },
  { x: 250, y: 750 },
];
/** Width of the drawn path; towers may not stand on it. */
export const PATH_WIDTH = 46;
/** Radius of a tower's footprint; towers may not overlap each other or the path. */
export const TOWER_RADIUS = 20;

export const ECONOMY = {
  startAcorns: 500,
  startLives: 100,          // Seed Packets
  acornsPerPop: 1,          // per layer popped
  waveBonusBase: 50,       // acorns at the end of wave n: waveBonusBase + n
  sellRefund: 0.7,          // fraction of everything spent on the tower
} as const;

export const WAVE_COUNT = 20;
/** Simulation sub-step: step(world, dtMs) advances in chunks no longer than this. */
export const SIM_STEP_MS = 20;

// ---------- Drifters (balloons) ----------

export type DrifterTier = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DrifterDef {
  tier: DrifterTier;
  name: string;
  color: number;
  /** px/s along the path. */
  speed: number;
  /** Hits (damage) to pop this layer. */
  hp: number;
  /** Radius in px, for hit tests and drawing. */
  radius: number;
  /** What appears when this layer pops. */
  children: { tier: DrifterTier; count: number } | null;
  /** How much a sprinkler slow applies: effective multiplier = 1 - (1 - slow) * slowable. 1 = full, 0 = immune. */
  slowable: number;
}

export const DRIFTERS: Record<DrifterTier, DrifterDef> = {
  0: { tier: 0, name: 'Red Drifter', color: 0xe53935, speed: 85, hp: 1, radius: 13, children: null, slowable: 1 },
  1: { tier: 1, name: 'Blue Drifter', color: 0x1e88e5, speed: 115, hp: 1, radius: 14, children: { tier: 0, count: 1 }, slowable: 1 },
  2: { tier: 2, name: 'Green Drifter', color: 0x43a047, speed: 145, hp: 1, radius: 15, children: { tier: 1, count: 1 }, slowable: 1 },
  3: { tier: 3, name: 'Yellow Drifter', color: 0xfdd835, speed: 190, hp: 1, radius: 15, children: { tier: 2, count: 1 }, slowable: 1 },
  4: { tier: 4, name: 'Pink Drifter', color: 0xf06292, speed: 220, hp: 1, radius: 16, children: { tier: 3, count: 1 }, slowable: 1 },
  5: { tier: 5, name: 'Drifter Bunch', color: 0xab47bc, speed: 70, hp: 10, radius: 24, children: { tier: 4, count: 4 }, slowable: 0.6 },
  6: { tier: 6, name: 'The Big Float', color: 0xb0bec5, speed: 35, hp: 250, radius: 42, children: { tier: 5, count: 4 }, slowable: 0.25 },
};

/** Total hits needed to clear a drifter and everything inside it; also the Seed Packets lost when it leaks. */
export function layerTotal(tier: DrifterTier): number {
  const d = DRIFTERS[tier];
  return d.hp + (d.children ? d.children.count * layerTotal(d.children.tier) : 0);
}

// ---------- Towers (gnomes) ----------

export type TowerKind = 'flicker' | 'thorn' | 'lobber' | 'sprinkler';
export const TOWER_KINDS: readonly TowerKind[] = ['flicker', 'thorn', 'lobber', 'sprinkler'];

export type ProjectileKind = 'pebble' | 'thorn' | 'acorn';

export interface TowerLevel {
  /** Short text for the upgrade button, e.g. "Sharper pebbles". Empty for level 0. */
  label: string;
  range: number;        // px
  fireMs: number;       // ms between shots
  damage: number;       // layers popped per hit
  pierce: number;       // drifters one projectile can hit (acorn: ignored, explodes on first)
  projectileSpeed: number; // px/s (sprinkler: unused)
  /** thorn: projectiles per volley, spread evenly over 360 degrees. Others: 1. */
  count: number;
  /** lobber: explosion radius in px. Others: 0. */
  splash: number;
  /** sprinkler: speed multiplier while wet (0.5 = half speed). Others: 1. */
  slow: number;
  /** sprinkler: how long the wet lasts. Others: 0. */
  slowMs: number;
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  blurb: string;
  cost: number;
  /** Cost of upgrading to level 1 and to level 2. */
  upgradeCosts: readonly [number, number];
  /** Projectile fired; null = sprinkler, which hits everything in range directly. */
  projectile: ProjectileKind | null;
  /** Hat colour when not using the player's gnome. */
  color: number;
  levels: readonly [TowerLevel, TowerLevel, TowerLevel];
}

const L = (l: Partial<TowerLevel> & Pick<TowerLevel, 'range' | 'fireMs'>): TowerLevel => ({
  label: '', damage: 1, pierce: 1, projectileSpeed: 600, count: 1, splash: 0, slow: 1, slowMs: 0, ...l,
});

export const TOWERS: Record<TowerKind, TowerDef> = {
  flicker: {
    kind: 'flicker', name: 'Pebble Flicker', blurb: 'You. Flicks a pebble at the lead Drifter.',
    cost: 200, upgradeCosts: [150, 300], projectile: 'pebble', color: 0xd93636,
    levels: [
      L({ range: 130, fireMs: 800, pierce: 2 }),
      L({ label: 'Sharp gravel', range: 145, fireMs: 650, pierce: 3 }),
      L({ label: 'Slingshot', range: 190, fireMs: 450, pierce: 4, damage: 2, projectileSpeed: 800 }),
    ],
  },
  thorn: {
    kind: 'thorn', name: 'Thorn Ring', blurb: 'Spins out a ring of rose thorns.',
    cost: 300, upgradeCosts: [200, 400], projectile: 'thorn', color: 0x6d4c41,
    levels: [
      L({ range: 95, fireMs: 1100, count: 8, projectileSpeed: 420 }),
      L({ label: 'More thorns', range: 100, fireMs: 900, count: 12, projectileSpeed: 420 }),
      L({ label: 'Bramble storm', range: 115, fireMs: 600, count: 16, pierce: 2, projectileSpeed: 480 }),
    ],
  },
  lobber: {
    kind: 'lobber', name: 'Acorn Lobber', blurb: 'Lobs an acorn that bursts on a crowd.',
    cost: 450, upgradeCosts: [300, 600], projectile: 'acorn', color: 0x8d6e63,
    levels: [
      L({ range: 160, fireMs: 1500, splash: 55, projectileSpeed: 380 }),
      L({ label: 'Bigger acorns', range: 170, fireMs: 1300, splash: 75, projectileSpeed: 380 }),
      L({ label: 'Golden-cap shells', range: 190, fireMs: 1000, splash: 90, damage: 2, projectileSpeed: 420 }),
    ],
  },
  sprinkler: {
    kind: 'sprinkler', name: 'Sprinkler Gnome', blurb: 'Soaks Drifters in range so they drift slower.',
    cost: 350, upgradeCosts: [250, 500], projectile: null, color: 0x29b6f6,
    levels: [
      L({ range: 90, fireMs: 1200, damage: 0, slow: 0.6, slowMs: 1500 }),
      L({ label: 'Wide spray', range: 115, fireMs: 1000, damage: 0, slow: 0.5, slowMs: 2000 }),
      L({ label: 'Hose blast', range: 130, fireMs: 900, damage: 1, slow: 0.4, slowMs: 2500 }),
    ],
  },
};

export const COLORS = {
  background: '#1d2b16',
  grassA: 0x5d9b3a,
  grassB: 0x67a843,
  path: 0xc8a165,
  pathEdge: 0x9c7a46,
  rangeOk: 0xffffff,
  rangeBad: 0xff5252,
  text: '#f3f0e0',
  accent: '#ffd54f',
} as const;

/** Texture keys generated in BootScene. */
export const TEX = {
  drifter: (tier: DrifterTier) => `drifter-${tier}`,
  tower: (kind: TowerKind) => `tower-${kind}`,
  pebble: 'proj-pebble',   // 8x8
  thorn: 'proj-thorn',     // 12x4, points along +x
  acorn: 'proj-acorn',     // 14x16
  spark: 'spark',          // 6x6, pop particles
  shed: 'seed-shed',       // 70x60, drawn at the path's end
} as const;
