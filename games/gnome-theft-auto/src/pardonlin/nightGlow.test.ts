import { describe, expect, it } from 'vitest';
import { pardonlinPlans } from './plans';
import { allLitWindows, buildPardonlinNight, litWindows, panesOf, WINDOW_LIFT, type NightBuilding } from './nightGlow';

const buildings = (): NightBuilding[] =>
  pardonlinPlans().flatMap((p) => p.buildings.map((b) => ({ id: b.id, x: b.x, z: b.z, yaw: b.yaw, scale: b.scale, y: 0 })));

describe('pardonlin night glow', () => {
  it('picks the same windows every time', () => {
    const b = buildings().filter((x) => panesOf(x.id).length > 0).slice(0, 20);
    for (const one of b) expect(litWindows(one)).toEqual(litWindows(one));
  });

  it('lights 30-45% of the town windows', () => {
    const all = buildings();
    const panes = all.reduce((n, b) => n + panesOf(b.id).length, 0);
    const lit = allLitWindows(all).length;
    expect(panes).toBeGreaterThan(50);
    expect(lit / panes).toBeGreaterThan(0.28);
    expect(lit / panes).toBeLessThan(0.5);
  });

  it('puts every quad in front of its pane, not behind', () => {
    const b: NightBuilding = { id: 'euro-townhouse-mansard', x: 10, z: 20, yaw: 0, scale: 1, y: 0 };
    const panes = panesOf(b.id);
    expect(panes.length).toBeGreaterThan(0);
    for (const w of litWindows(b)) {
      // yaw 0: the front is +z, so a lit front window sits at pane face + lift.
      const face = panes.filter((p) => p.side === 1).map((p) => p.z + WINDOW_LIFT);
      if (w.yaw === 0) expect(face.some((f) => Math.abs(b.z + f - w.z) < 1e-6)).toBe(true);
    }
  });

  it('gives every merged window quad uvs', () => {
    const g = buildPardonlinNight(buildings(), [], []);
    let windows: { geometry: { attributes: Record<string, unknown> } } | undefined;
    g.traverse((o) => {
      if (o.name === 'pardonlin-windows') windows = o as unknown as typeof windows;
    });
    expect(windows).toBeDefined();
    expect(windows!.geometry.attributes.uv).toBeDefined();
  });

  it('makes one pool per lamp', () => {
    const lamps = [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 400, z: 300 }];
    const g = buildPardonlinNight([], lamps, []);
    let quads = 0;
    g.traverse((o) => {
      if (o.name === 'pardonlin-lamp-pools') quads += ((o as unknown as { geometry: { index: { count: number } } }).geometry.index.count) / 6;
    });
    expect(quads).toBe(lamps.length);
  });
});
