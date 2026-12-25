import { describe, expect, it } from 'vitest';
import { SITE_PACKS } from './packs';
import { POOL_SIZE, pieceSize, siteLayout, TILES_PER_UNIT, type LayoutPiece } from './layout';
import type { PlacedSite } from '../game/types';

const mk = (id: string, seed: number, rot: 0 | 1 | 2 | 3): PlacedSite => ({ id: id as PlacedSite['id'], tileX: 500, tileY: 500, rot, seed, faction: -1 });
function rectOf(p: LayoutPiece): { x0: number; x1: number; z0: number; z1: number } {
  const s = pieceSize(p.prefab)!;
  const odd = Math.round(p.rotY / 90) % 2 !== 0;
  const hw = (odd ? s.d : s.w) * TILES_PER_UNIT / 2;
  const hd = (odd ? s.w : s.d) * TILES_PER_UNIT / 2;
  return { x0: p.dx - hw, x1: p.dx + hw, z0: p.dy - hd, z1: p.dy + hd };
}
const hit = (a: ReturnType<typeof rectOf>, b: ReturnType<typeof rectOf>): boolean =>
  a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;

describe('siteLayout', () => {
  it('is deterministic and seed dependent', () => {
    const pack = SITE_PACKS[0];
    expect(siteLayout(mk(pack.id, 7, 2), pack)).toEqual(siteLayout(mk(pack.id, 7, 2), pack));
    expect(siteLayout(mk(pack.id, 7, 2), pack)).not.toEqual(siteLayout(mk(pack.id, 8, 2), pack));
  });
  it('front faces the entrance', () => {
    const pack = SITE_PACKS.find((p) => p.id === 'shed')!;
    const pad = (rot: 0 | 1 | 2 | 3) => siteLayout(mk('shed', 1, rot), pack).core[3];
    expect(pad(2).dy).toBeGreaterThan(5); expect(pad(0).dy).toBeLessThan(-5);
    expect(pad(1).dx).toBeGreaterThan(5); expect(pad(3).dx).toBeLessThan(-5);
  });
  it('all packs: ids, inside footprint, no overlaps, counts', () => {
    for (const pack of SITE_PACKS) {
      for (let seed = 1; seed <= 200; seed++) {
        const rot = (seed % 4) as 0 | 1 | 2 | 3;
        const lay = siteLayout(mk(pack.id, seed * 7919, rot), pack);
        expect(lay.core.map((c) => c.prefab)).toEqual(pack.fixedCore);
        const odd = rot % 2 === 1;
        const hw = (odd ? pack.rules.footprint.h : pack.rules.footprint.w) / 2;
        const hh = (odd ? pack.rules.footprint.w : pack.rules.footprint.h) / 2;
        const others: LayoutPiece[] = [...lay.parts, ...lay.vignettes];
        for (const p of [...lay.core, ...others]) {
          const r = rectOf(p);
          expect(r.x0 >= -hw && r.x1 <= hw && r.z0 >= -hh && r.z1 <= hh, `${pack.id} ${seed} ${p.prefab}`).toBe(true);
        }
        const cr = lay.core.map(rectOf);
        const cu = { x0: Math.min(...cr.map((r) => r.x0)), x1: Math.max(...cr.map((r) => r.x1)), z0: Math.min(...cr.map((r) => r.z0)), z1: Math.max(...cr.map((r) => r.z1)) };
        for (let i = 0; i < others.length; i++) {
          expect(hit(rectOf(others[i]), cu), `${pack.id} ${seed} core ${others[i].prefab}`).toBe(false);
          for (let j = i + 1; j < others.length; j++) expect(hit(rectOf(others[i]), rectOf(others[j])), `${pack.id} ${seed} ${others[i].prefab}/${others[j].prefab}`).toBe(false);
        }
        for (const vp of pack.variableParts) {
          const n = vp.pool.endsWith('vignettes')
            ? lay.vignettes.filter((v) => v.pool === vp.pool).length
            : lay.parts.filter((p) => p.prefab.startsWith(vp.pool + '-')).length;
          expect(n, `${pack.id} ${seed} ${vp.pool}`).toBe(vp.pick);
        }
        for (const v of lay.vignettes) {
          expect(v.prefab).toBe(`${v.pool}-${v.index}`);
          expect(v.index >= 1 && v.index <= POOL_SIZE).toBe(true);
        }
        if (!pack.variableParts.some((v) => v.pool.endsWith('vignettes'))) expect(lay.vignettes).toEqual([]);
      }
    }
  });
});
