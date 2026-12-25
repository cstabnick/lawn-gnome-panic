import { describe, expect, it, vi } from 'vitest';
import type { CritterKind } from '../npc/critters';
import type { SurfaceKind } from '../terrain/surfaces';

// watchLife imports bus.ts, which imports audio.ts; audio.ts touches `window` when it loads. Stub it for the node test run.
vi.hoisted(() => {
  const g = globalThis as { window?: unknown };
  if (g.window === undefined) g.window = { addEventListener() {}, removeEventListener() {} };
});

const { critterCall, stepId, stepSurface, strideSteps } = await import('./watchLife');
const { defineInterior } = await import('../interiors/registry');
const { ROAD_LINES, SIDEWALK_WIDTH, ROAD_WIDTH } = await import('../config');
const { pavementStrips, footpathStrips } = await import('../pardonlin/groundPlan');
const HALF_ROAD = ROAD_WIDTH / 2;

/** A minimal interior for the floor tests (defineInterior places it in a pocket; the floor is what the test reads). */
function testRoom(id: string) {
  const pose = { x: 0, z: 0, yaw: 0 };
  return { id, name: id, door: pose, exit: pose, size: { w: 10, d: 10, h: 3 }, theme: 'burrow' as const, hiddenDoor: true, build() {} };
}

describe('critterCall', () => {
  it('maps every critter kind to its call', () => {
    const table: [CritterKind, string][] = [
      ['cow', 'moo'],
      ['sheep', 'baa'],
      ['pig', 'oink'],
      ['hen', 'cluck'],
      ['squirrel', 'squirrel'],
      ['polar-bear', 'bear'],
      ['bee', 'bee-buzz'],
    ];
    for (const [kind, id] of table) expect(critterCall(kind)).toBe(id);
  });
});

describe('stepId', () => {
  it('prefixes the surface kind', () => {
    expect(stepId('snow')).toBe('step-snow');
    const kinds: SurfaceKind[] = ['asphalt', 'ice', 'snow', 'sand', 'mud', 'grass', 'farm', 'rock', 'dirt', 'gravel', 'water'];
    for (const k of kinds) expect(stepId(k)).toBe(`step-${k}`);
  });
});

describe('strideSteps', () => {
  it('counts a step when carry plus movement reaches the stride', () => {
    const r = strideSteps(0.5, 0.5, 0.85);
    expect(r.steps).toBe(1);
    expect(r.carry).toBeCloseTo(0.15, 9);
  });
  it('carries short movement forward without a step', () => {
    const r = strideSteps(0, 0.3, 0.85);
    expect(r.steps).toBe(0);
    expect(r.carry).toBeCloseTo(0.3, 9);
  });
  it('can land several steps in one move', () => {
    const r = strideSteps(0, 2, 0.85);
    expect(r.steps).toBe(2);
    expect(r.carry).toBeCloseTo(0.3, 9);
  });
});

describe('stepSurface', () => {
  it('is wood on the boardwalk and the pier deck', () => {
    expect(stepSurface(0, -4, 1110, -4.24)).toBe('wood');
    expect(stepSurface(300, -3, 1180, -9)).toBe('wood');
  });
  it('is wood in an interior pocket', () => {
    expect(stepSurface(5100, 0, 20, 0)).toBe('wood');
  });
  it('is stone on a roof well above the ground', () => {
    expect(stepSurface(100, 12, 100, 0)).toBe('stone');
  });
  it('falls back to the terrain surface on the ground', () => {
    expect(stepSurface(100, 0.1, 100, 0)).toBeNull();
    expect(stepSurface(100, 1.4, 100, 0)).toBeNull();
  });
  it('maps an interior floor: earth to dirt, concrete to asphalt, none to wood', () => {
    const earth = defineInterior({ ...testRoom('test-floor-earth'), floor: 'earth' });
    const concrete = defineInterior({ ...testRoom('test-floor-concrete'), floor: 'concrete' });
    const plain = defineInterior(testRoom('test-floor-default'));
    expect(stepSurface(earth.origin.x, 0, earth.origin.z, 0)).toBe('dirt');
    expect(stepSurface(concrete.origin.x, 0, concrete.origin.z, 0)).toBe('asphalt');
    expect(stepSurface(plain.origin.x, 0, plain.origin.z, 0)).toBe('wood');
  });
  it('is stone on a city sidewalk and null on the road', () => {
    const road = ROAD_LINES[0];
    expect(stepSurface(road + HALF_ROAD + SIDEWALK_WIDTH / 2, 0, 0, 0)).toBe('stone');
    expect(stepSurface(road, 0, 0, 0)).toBeNull();
  });
  it('is stone on a Pardonlin flagged or cobbled pavement, null on gravel', () => {
    const flags = pavementStrips().find((s) => s.kind === 'flags');
    expect(flags).toBeDefined();
    const row = flags!.rows[Math.floor(flags!.rows.length / 2)];
    const u = flags!.to * 0.8;
    expect(stepSurface(row.x + row.nx * u, 0, row.z + row.nz * u, 0)).toBe('stone');
    const gravel = footpathStrips().find((s) => s.kind === 'gravel');
    if (gravel) {
      const g = gravel.rows[Math.floor(gravel.rows.length / 2)];
      expect(stepSurface(g.x, 0, g.z, 0)).toBeNull();
    }
  });
});
