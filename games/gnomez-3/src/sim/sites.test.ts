import { describe, expect, it } from 'vitest';
import { instantiate, TILE_GRASS } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// GnomeZ 3 E2: key sites (BASE_KIND_SITE bases with a site def).
interface SiteKernel extends Kernel {
  getStagingPtr(): number;
  getBaseKindPtr(): number;
  getBaseXPtr(): number;
  getBaseYPtr(): number;
  getBaseOwnerPtr(): number;
  getFactionClaimPtr(): number;
  getFacFoodPtr(): number;
  getScentHeatPtr(): number;
  importBases(n: number, ox: number, oy: number): number;
  setSiteDef(s: number, siteId: number, bonusKind: number, bonusPerDay: number, warWeight: number, hatlessPull: number): void;
  markSiteBase(b: number, siteDef: number): void;
  siteOwner(b: number): number;
  siteWarWeight(attacker: number, defender: number): number;
}

const N = 512;
const BASE_KIND_SITE = 4;
const BONUS_FOOD = 1;
const ST_TICK = 0;
const ST_GRID_W = 23;
const DAY = 1440;
const PER_DAY = 200;
const WAR_WEIGHT = 120;
const OWNER = 2;

async function kernel(): Promise<SiteKernel> {
  return (await instantiate()) as unknown as SiteKernel;
}

function stat(ex: SiteKernel, idx: number): number {
  return new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64)[idx];
}

// Puts one site base on the first grass tile near the middle of the map. Returns its base index and tile.
function placeSite(ex: SiteKernel): { b: number; x: number; y: number } {
  const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
  let x = -1;
  let y = -1;
  for (let i = 0; i < N * N && x < 0; i++) {
    const tx = 200 + (i % 100);
    const ty = 200 + Math.floor(i / 100);
    if (tiles[ty * N + tx] === TILE_GRASS) { x = tx; y = ty; }
  }
  expect(x).toBeGreaterThanOrEqual(0);

  // One base record (24 B) at staging: kind 4, hp 255, x, y, supplies, pop 0, no owner, site def 0 + 1.
  const rec = new DataView(ex.memory.buffer, ex.getStagingPtr(), 24);
  rec.setUint8(0, BASE_KIND_SITE);
  rec.setUint8(1, 255);
  rec.setUint16(2, x, true);
  rec.setUint16(4, y, true);
  rec.setUint16(6, 0, true);
  rec.setUint16(8, 0, true);
  rec.setUint16(10, 0, true);
  rec.setUint16(12, 0, true);
  rec.setUint16(14, 0, true);
  rec.setUint8(16, 0);
  rec.setUint8(17, 1);
  rec.setUint32(20, 0, true);
  expect(ex.importBases(1, 0, 0)).toBe(1);

  const kind = new Uint8Array(ex.memory.buffer, ex.getBaseKindPtr(), 512);
  const bx = new Uint16Array(ex.memory.buffer, ex.getBaseXPtr(), 512);
  const by = new Uint16Array(ex.memory.buffer, ex.getBaseYPtr(), 512);
  let b = -1;
  for (let i = 0; i < 512; i++) {
    if (kind[i] === BASE_KIND_SITE && bx[i] === x && by[i] === y) { b = i; break; }
  }
  expect(b).toBeGreaterThanOrEqual(0);
  ex.markSiteBase(b, 0);
  return { b, x, y };
}

// Claims the site tile for faction `OWNER` (claim byte = faction + 1).
function claim(ex: SiteKernel, x: number, y: number, faction: number): void {
  const w = stat(ex, ST_GRID_W);
  new Uint8Array(ex.memory.buffer, ex.getFactionClaimPtr(), N * N)[y * w + x] = faction + 1;
}

describe('Key sites in the kernel', () => {
  it('a site under a faction claim reports that owner', async () => {
    const ex = await kernel();
    ex.generateWorld(1234, N, 0);
    ex.setSiteDef(0, 1, BONUS_FOOD, PER_DAY, WAR_WEIGHT, 0);
    const { b, x, y } = placeSite(ex);

    expect(ex.siteOwner(b)).toBe(-1);
    claim(ex, x, y, OWNER);
    ex.stepTicks(8);
    expect(ex.siteOwner(b)).toBe(OWNER);
    const owners = new Int32Array(ex.memory.buffer, ex.getBaseOwnerPtr(), 512);
    expect(owners[b]).toBe(-(OWNER + 2));
  });

  it('a day later the owner food rose by perDay', async () => {
    const ex = await kernel();
    ex.generateWorld(1234, N, 0);
    ex.setSiteDef(0, 1, BONUS_FOOD, PER_DAY, WAR_WEIGHT, 0);
    const { x, y } = placeSite(ex);

    // Step to the tick just before the next day boundary, then cross it in one tick.
    const t = stat(ex, ST_TICK);
    const boundary = t - (t % DAY) + DAY;
    claim(ex, x, y, OWNER);
    ex.stepTicks(boundary - 1 - t);
    claim(ex, x, y, OWNER);
    const food = new Float32Array(ex.memory.buffer, ex.getFacFoodPtr(), 32);
    const before = food[OWNER];
    ex.stepTicks(1);
    expect(stat(ex, ST_TICK)).toBe(boundary);
    // Ordinary food drain over one tick is tiny next to the 200 bonus.
    expect(food[OWNER] - before).toBeGreaterThan(PER_DAY * 0.75);
  });

  it('a site base survives destroyBase (never destroyed, only changes owner)', async () => {
    const ex = await kernel();
    ex.generateWorld(1234, N, 0);
    ex.setSiteDef(0, 1, BONUS_FOOD, PER_DAY, WAR_WEIGHT, 0);
    const { b, x, y } = placeSite(ex);

    // Make the site tile impassable, the condition that destroys ordinary bases.
    new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N)[y * N + x] = 0;
    ex.stepTicks(16);
    const kind = new Uint8Array(ex.memory.buffer, ex.getBaseKindPtr(), 512);
    expect(kind[b]).toBe(BASE_KIND_SITE);
  });

  it('siteWarWeight is higher for a defender holding a site', async () => {
    const ex = await kernel();
    ex.generateWorld(1234, N, 0);
    ex.setSiteDef(0, 1, BONUS_FOOD, PER_DAY, WAR_WEIGHT, 0);
    const { x, y } = placeSite(ex);
    // Zeroed policy memory reads as "targets site def 0"; the host writes 255 (none) into byte 11.
    new Uint8Array(ex.memory.buffer, 0x5AE0000 + 11, 1)[0] = 255;
    expect(ex.siteWarWeight(0, OWNER)).toBe(0);

    claim(ex, x, y, OWNER);
    ex.stepTicks(8);
    expect(ex.siteWarWeight(0, OWNER)).toBeGreaterThan(ex.siteWarWeight(0, 5));
    expect(ex.siteWarWeight(0, OWNER)).toBe(WAR_WEIGHT);
    expect(ex.siteWarWeight(0, 5)).toBe(0);
  });
});
