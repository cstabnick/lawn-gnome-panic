import { describe, expect, it } from 'vitest';
import { bakeGnomeCrowd } from './crowd';
import { bakeryQueueOpen, hourOfPhase } from './clock';

describe('bakeGnomeCrowd', () => {
  it('merges posed gnomes into one coloured mesh where they stand', () => {
    const mesh = bakeGnomeCrowd([
      { x: -1500, z: -200, yaw: 0, idle: 'read' },
      { x: -1501, z: -200, yaw: Math.PI, idle: 'check-watch', t: 1.3 },
      { x: -1502, z: -200, yaw: 1, sit: true, idle: 'sit-ground' },
    ]);
    expect(mesh).not.toBeNull();
    const g = mesh!.geometry;
    expect(g.getAttribute('color')).toBeTruthy();
    expect(g.getAttribute('position').count).toBeGreaterThan(1000);
    const box = g.boundingBox!;
    expect(box.min.x).toBeGreaterThan(-1504);
    expect(box.max.x).toBeLessThan(-1499);
    expect(box.max.y - box.min.y).toBeGreaterThan(0.8);
  });

  it('returns null for nobody', () => {
    expect(bakeGnomeCrowd([])).toBeNull();
  });
});

describe('Pardonlin clock', () => {
  it('maps the phase to hours', () => {
    expect(hourOfPhase(0)).toBeCloseTo(6);
    expect(hourOfPhase(0.25)).toBeCloseTo(12);
    expect(hourOfPhase(0.75)).toBeCloseTo(0);
    expect(hourOfPhase(1.25)).toBeCloseTo(12);
  });
  it('opens the bakery queue in the morning only', () => {
    expect(bakeryQueueOpen(0.0)).toBe(true);
    expect(bakeryQueueOpen(0.25)).toBe(true);
    expect(bakeryQueueOpen(0.5)).toBe(false);
    expect(bakeryQueueOpen(0.8)).toBe(false);
  });
});
