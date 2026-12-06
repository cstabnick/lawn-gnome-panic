import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Box } from '../types';
import { rooftopById, rooftopSurfaceBelow } from '../interiors/rooftops';
import { buildReedmere, distToBoardwalk, hideSpur, planHerons, planLilyPads, planReeds } from './marsh';
import { waterAt } from '../terrain/terrain';

describe('Reedmere', () => {
  it('builds without throwing and registers the walkable decks', () => {
    const boxes: Box[] = [];
    expect(() => buildReedmere(new THREE.Scene(), boxes)).not.toThrow();
    expect(() => buildReedmere(new THREE.Scene(), [])).not.toThrow();
    const ids = ['reedmere-walk-1', 'reedmere-walk-2', 'reedmere-walk-3', 'reedmere-platform'];
    const roofs = ids.map((id) => rooftopById(id));
    for (const r of roofs) expect(r).toBeDefined();
    const y = roofs[0]!.y;
    for (const r of roofs.slice(0, 3)) expect(r!.y).toBe(y);
    expect(roofs[3]!.y).toBe(y);
    expect(rooftopSurfaceBelow(-1100, -1600, 50)).toBe(y);
    expect(boxes.length).toBeGreaterThan(0);
  });

  it('keeps reeds off the boardwalk', () => {
    const reeds = planReeds();
    expect(reeds.length).toBeGreaterThanOrEqual(400);
    expect(reeds.length).toBeLessThanOrEqual(700);
    for (const r of reeds) expect(distToBoardwalk(r.x, r.z)).toBeGreaterThanOrEqual(3);
    expect(planReeds()).toEqual(reeds);
  });

  it('keeps the hide view open and has lilies and herons', () => {
    const hx = -1070, hz = -1597, ux = -90 / Math.hypot(90, 68), uz = -68 / Math.hypot(90, 68);
    for (const r of planReeds()) {
      const px = r.x - hx, pz = r.z - hz;
      const along = px * ux + pz * uz, across = px * uz - pz * ux;
      expect(along > -2 && along < 25 && Math.abs(across) < 5).toBe(false);
    }
    expect(planLilyPads().length).toBeGreaterThan(40);
    expect(planHerons().length).toBe(2);
    for (const h of planHerons()) expect(waterAt(h.x, h.z)).not.toBeNull();
    expect(hideSpur().length).toBeGreaterThanOrEqual(3);
  });
});
