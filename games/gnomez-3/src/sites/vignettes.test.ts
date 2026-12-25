import { describe, it, expect, vi } from 'vitest';
import type { PlacedSite, SitePack } from '../game/types';

vi.mock('./layout', () => ({
  siteLayout: vi.fn(() => ({
    core: [], parts: [],
    vignettes: [
      { pool: 'gz3-kiln-vignettes', index: 2, prefab: 'gz3-kiln-vignettes-2', dx: 3, dy: -4, rotY: 0 },
      { pool: 'unknown-pool', index: 1, prefab: 'x', dx: 0, dy: 0, rotY: 0 },
    ],
  })),
}));

import { VIGNETTE_TEXT, vignetteBeats } from './vignettes';
import { siteLayout } from './layout';

const site = {} as PlacedSite;
const pack = {} as SitePack;
const pools = ['gz3-glasshouse-vignettes', 'gz3-shed-vignettes', 'gz3-kiln-vignettes', 'gz3-grey-garden-vignettes'];

describe('VIGNETTE_TEXT', () => {
  it('has 4 notes per pool within length limits and no emoji', () => {
    for (const p of pools) {
      expect(VIGNETTE_TEXT[p]).toHaveLength(4);
      for (const t of VIGNETTE_TEXT[p]) {
        expect(t.title.length).toBeLessThanOrEqual(40);
        expect(t.body.length).toBeGreaterThanOrEqual(80);
        expect(t.body.length).toBeLessThanOrEqual(320);
        expect(/\p{Extended_Pictographic}/u.test(t.title + t.body)).toBe(false);
      }
    }
  });
  it('has unique titles', () => {
    const all = pools.flatMap((p) => VIGNETTE_TEXT[p].map((t) => t.title));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('vignetteBeats', () => {
  it('makes a repeatable use beat per slot with text', () => {
    const beats = vignetteBeats(site, pack);
    expect(beats).toHaveLength(1);
    const b = beats[0];
    expect(b.id).toBe('note-gz3-kiln-vignettes-2');
    expect(b.once).toBe(false);
    expect(b.when[0]).toMatchObject({ kind: 'use', area: { dx: 3, dy: -4, r: 2.5 } });
    expect(b.then[0]).toEqual({ do: 'note', ...VIGNETTE_TEXT['gz3-kiln-vignettes'][1] });
  });
  it('returns nothing without slots', () => {
    vi.mocked(siteLayout).mockReturnValueOnce({ core: [], parts: [], vignettes: [] });
    expect(vignetteBeats(site, pack)).toEqual([]);
  });
});
