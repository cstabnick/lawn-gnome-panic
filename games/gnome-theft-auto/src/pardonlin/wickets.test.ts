import { describe, expect, it } from 'vitest';
import { PANEL_MAX, fencePanels, fenceTopiary } from './wickets';

describe('R3-G2: the Wickets town-edge fence is not a blank slab', () => {
  for (const [a, b] of [[-900, -507], [-493, -37], [-23, 993], [1007, 1100]] as const) {
    it(`run ${a}..${b} has no unbroken plank run over 6 m`, () => {
      const panels = fencePanels(a, b);
      expect(panels.length).toBeGreaterThan(1);
      for (const p of panels) expect(p.z1 - p.z0).toBeLessThanOrEqual(Math.max(6, PANEL_MAX));
      // Neighbouring panels are separated by a gap, and the heights are not all one.
      for (let i = 0; i + 1 < panels.length; i++) expect(panels[i + 1].z0).toBeGreaterThan(panels[i].z1);
      expect(new Set(panels.map((p) => p.h)).size).toBeGreaterThan(1);
    });
    it(`run ${a}..${b} has planting along its foot`, () => {
      expect(fenceTopiary(a, b).length).toBeGreaterThan(0);
    });
  }
});
