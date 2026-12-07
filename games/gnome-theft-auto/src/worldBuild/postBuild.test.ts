// Epic 6J: the post-build regions run in POST_BUILD_STEPS order, and addSolids records who added which colliders.
import { describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import type { Box, World } from '../types';

const box = (x: number): Box => ({ minX: x, maxX: x + 1, minZ: 0, maxZ: 1, h: 1 });
vi.mock('../highways/install', () => ({ installSkyways: (_s: unknown, w: World) => { w.boxes.push(box(1)); } }));
vi.mock('../lockup/marking', () => ({ buildLockupMarking: () => [box(2), box(3)] }));
vi.mock('../lockup/estates', () => ({ buildLockupEstates: () => ({ boxes: [box(4)] }) }));
vi.mock('../cityScenery/install', () => ({ installCityDressing: (_s: unknown, w: World) => { w.boxes.push(box(5)); return { update() {} }; } }));
vi.mock('../homes/saucerCourt', () => ({ buildSaucerCourt: () => [box(6)] }));
vi.mock('../homes/townHomes', () => ({ buildTownHomes: () => [box(7)] }));
vi.mock('../homes/outerHomes', () => ({ buildOuterHomes: () => [box(8)] }));

const { CITY_DRESSING, HOMES, LOCKUP_ESTATES, LOCKUP_MARKING, POST_BUILD_STEPS, SKYWAYS, runBuildStep } = await import('./postBuild');
const { addSolids, solidsLog } = await import('./solids');

const fakeWorld = (): World => ({ boxes: [] as Box[] }) as unknown as World;
const scene = {} as THREE.Scene;

describe('post-build regions (6J)', () => {
  it('lists every region once, in the order the game builds them', () => {
    expect(POST_BUILD_STEPS.map((s) => s.id)).toEqual(['skyways', 'lockup-marking', 'lockup-estates', 'city-dressing', 'homes']);
  });

  it('runs in order and adds the colliders in that order', () => {
    const world = fakeWorld();
    for (const s of [SKYWAYS, LOCKUP_MARKING, LOCKUP_ESTATES, CITY_DRESSING, HOMES]) runBuildStep(s, { scene, world });
    expect(world.boxes.map((b) => b.minX)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(solidsLog(world)).toEqual([
      { owner: 'lockup-marking', count: 2 },
      { owner: 'lockup-estates', count: 1 },
      { owner: 'homes', count: 3 },
    ]);
  });

  it('may skip a step (?dressing=0) but never run one out of order or twice', () => {
    const world = fakeWorld();
    runBuildStep(LOCKUP_MARKING, { scene, world });
    expect(() => runBuildStep(SKYWAYS, { scene, world })).toThrow(/out of order/);
    runBuildStep(HOMES, { scene, world });
    expect(() => runBuildStep(HOMES, { scene, world })).toThrow(/out of order/);
    expect(() => runBuildStep({ id: 'stray', run: () => undefined }, { scene, world: fakeWorld() })).toThrow(/not in POST_BUILD_STEPS/);
  });

  it('addSolids pushes into the same array and logs per world', () => {
    const world = fakeWorld();
    const before = world.boxes;
    addSolids(world, 'gun-store', [box(9)]);
    addSolids(world, 'hunting', []);
    expect(world.boxes).toBe(before);
    expect(solidsLog(world)).toEqual([{ owner: 'gun-store', count: 1 }, { owner: 'hunting', count: 0 }]);
    expect(solidsLog(fakeWorld())).toEqual([]);
  });
});
