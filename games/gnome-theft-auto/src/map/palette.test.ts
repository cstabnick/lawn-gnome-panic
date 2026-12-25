// The map's region colours match the ground the 3D world shows, stay apart from the map's markers, and are defined
// only in src/map/palette.ts. (Replaces colourProbe: set MAP_PROBE=1 to print the table.)
import { describe, expect, it } from 'vitest';
import { REGION_IDS, REGIONS, regionAt, type RegionBiome } from '../worldBuild/levels';
import { WORLD_HALF } from '../config';
import { paintedGroundAt } from '../terrain/terrainPaint';
import { GROUND_KIND } from '../terrain/terrainMesh';
import { GROUND_AVERAGE } from './groundAverages';
import { colourDistance, REGION_MAP, SAMPLED_GROUND } from './palette';

// @ts-ignore import.meta.glob is vite's; this project has no vite/client types
const SOURCES = import.meta.glob(['../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** Largest allowed distance between a region's map colour and its ground colour (the lift is worth about 25). */
const MAX_FROM_GROUND = 40;
/** Smallest allowed distance between a region colour and a marker colour. */
const MIN_FROM_MARKER = 55;
/** Largest allowed drift between the stored SAMPLED_GROUND and a fresh sample of the world. */
const MAX_DRIFT = 8;

/** Marker colours drawn straight on the ground without a badge: pins, taxi, side quests, objectives, the route, other players, your vehicles. */
const MARKERS: Record<string, number> = {
  pin: 0xffd23f, taxi: 0xf2c230, side: 0x3ad1c4, objective: 0xff7a00, route: 0xffd23f, player: 0x7cf0ff, vehicle: 0xffb347,
};

function sample(): Map<RegionBiome, number> {
  const STEP = 24;
  const out = new Map<RegionBiome, number>();
  for (const id of REGION_IDS) {
    const sum = [0, 0, 0];
    let n = 0;
    for (let x = -WORLD_HALF + STEP / 2; x < WORLD_HALF; x += STEP) {
      for (let z = -WORLD_HALF + STEP / 2; z < WORLD_HALF; z += STEP) {
        if (regionAt(x, z) !== id) continue;
        const c = GROUND_AVERAGE[paintedGroundAt(x, z) ?? GROUND_KIND[REGIONS[id].data.region]];
        sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
        n++;
      }
    }
    out.set(REGIONS[id].data.region, (Math.round(sum[0] / n) << 16) | (Math.round(sum[1] / n) << 8) | Math.round(sum[2] / n));
  }
  return out;
}

describe('map palette', () => {
  const fresh = sample();
  const biomes = [...fresh.keys()];
  if ((globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env.MAP_PROBE) {
    console.log('\n' + biomes.map((b) => `${b.padEnd(12)} ground=${hex(fresh.get(b)!)} map=${hex(REGION_MAP[b])} d=${Math.round(colourDistance(fresh.get(b)!, REGION_MAP[b]))}`).join('\n'));
  }

  it('has a colour for every region biome', () => {
    for (const b of biomes) expect(REGION_MAP[b]).toBeTypeOf('number');
  });
  it('stored sampled ground matches a fresh sample of the world', () => {
    for (const b of biomes) expect(colourDistance(SAMPLED_GROUND[b], fresh.get(b)!), b).toBeLessThanOrEqual(MAX_DRIFT);
  });
  it('each region map colour is near its ground colour', () => {
    for (const b of biomes) expect(colourDistance(REGION_MAP[b], fresh.get(b)!), b).toBeLessThanOrEqual(MAX_FROM_GROUND);
  });
  it('no region colour is close to a marker colour', () => {
    for (const b of biomes) for (const [name, m] of Object.entries(MARKERS)) {
      expect(colourDistance(REGION_MAP[b], m), `${b} vs ${name}`).toBeGreaterThanOrEqual(MIN_FROM_MARKER);
    }
  });
  it('src/map/palette.ts is the only place region colours are defined', () => {
    const old = ['4a5560', 'e9bd62', '1d5a33', 'd3e9f5', '9ccb3c', '3f7f6a', 'b6e05a', '8fa77a', 'eedc9e', '7fbf5e', '5e9e4a', 'c9b48a', '6f8f3a'];
    for (const [f, text] of Object.entries(SOURCES)) {
      if (f === './palette.ts') continue; // paths are relative to this folder
      expect(/\bMAP\s*\[/.test(text) && /data\.region/.test(text), `${f} indexes a region table`).toBe(false);
      // The old hand-picked colours lived in hud.ts; (an unrelated file may use the same number for something else).
      if (f.endsWith('hud.ts')) for (const c of old) expect(text.toLowerCase().includes(`0x${c}`), `${f} hardcodes 0x${c}`).toBe(false);
      // Any `<biome>: 0xRRGGBB` entry is a region colour (other biome-keyed tables hold ground kinds, not colours).
      for (const b of biomes) expect(new RegExp(`\\b${b}\\s*:\\s*0x[0-9a-fA-F]{6}`).test(text), `${f} defines ${b}`).toBe(false);
    }
  });
});
