import { describe, expect, it } from 'vitest';
import type { PlacedSite, ShapePreset, SitePack } from '../game/types';
import { makeRng } from './rng';
import { reachable } from './reach';
import { routeSiteRoads } from './roads';
import { shapeInfo } from './shape';
import { siteEntrance } from './sitePlacement';
import { SITE_PACKS } from '../sites/packs';
import { buildMacroWorld } from './macro';
import type { MacroWorld, RoadEdge, SettlementNode, WorldSpec } from './types';

const spec: WorldSpec = { seed: 3, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
const nodes: SettlementNode[] = [
  { id: 0, x: 1000, y: 1000, kind: 'city', radius: 60 },
  { id: 1, x: 3000, y: 1000, kind: 'town', radius: 40 },
  { id: 2, x: 6000, y: 6000, kind: 'hamlet', radius: 20 },
];
const pack = (id: SitePack['id']): SitePack =>
  ({ id, rules: { footprint: { w: 10, h: 8 }, maxSlope: 1, minSpawnDistTiles: 0, minSiteDistTiles: 0, road: 'arterial' } }) as unknown as SitePack;
const site = (id: SitePack['id'], x: number, y: number): PlacedSite => ({ id, tileX: x, tileY: y, rot: 2, seed: 1, faction: -1 });
const link: RoadEdge = { a: 0, b: 1, cls: 'highway', pts: Int32Array.of(1000, 1000, 1500, 1000, 2000, 1000, 2500, 1000, 3000, 1000) };

function world(roads: RoadEdge[], sites: PlacedSite[]): MacroWorld {
  return { spec, nodes, roads, regionBiome: new Uint8Array(16).fill(1), sites };
}

describe('routeSiteRoads', () => {
  const packs = [pack('shed'), pack('kiln')];
  const sites = [site('shed', 1800, 1400), site('kiln', 5800, 5700)];
  it('makes self-loop spurs of the pack class ending at the entrance', () => {
    const spurs = routeSiteRoads(nodes, sites, packs, spec, makeRng(1));
    expect(spurs).toHaveLength(2);
    sites.forEach((s, i) => {
      const e = siteEntrance(s, packs[i]);
      const p = spurs[i].pts;
      expect(spurs[i].a).toBe(spurs[i].b);
      expect(spurs[i].cls).toBe('arterial');
      expect([p[8], p[9]]).toEqual([e.x, e.y]);
    });
    expect(spurs[1].a).toBe(2);
  });
  it('is deterministic and empty without nodes', () => {
    const a = routeSiteRoads(nodes, sites, packs, spec, makeRng(9));
    const b = routeSiteRoads(nodes, sites, packs, spec, makeRng(9));
    expect(a.map((e) => Array.from(e.pts))).toEqual(b.map((e) => Array.from(e.pts)));
    expect(routeSiteRoads([], sites, packs, spec, makeRng(9))).toEqual([]);
  });
  it('clamps every point inside the interior when a shape is set', () => {
    const sp: WorldSpec = { ...spec, shape: 'fenced-basin' };
    const info = shapeInfo(sp);
    if (!info) return;
    const far = [site('shed', info.interior.x1 + 300, info.interior.y1 + 300)];
    for (const e of routeSiteRoads(nodes, far, packs, sp, makeRng(2))) {
      for (let i = 0; i < e.pts.length; i += 2) {
        expect(e.pts[i]).toBeLessThanOrEqual(info.interior.x1 - 12);
        expect(e.pts[i + 1]).toBeLessThanOrEqual(info.interior.y1 - 12);
        expect(e.pts[i]).toBeGreaterThanOrEqual(info.interior.x0 + 12);
      }
    }
  });
});

describe('reachable (road)', () => {
  const packs = [pack('shed')];
  const s = site('shed', 1800, 1400);
  it('a site on a spur is reachable from both nodes of the network', () => {
    const spurs = routeSiteRoads(nodes, [s], packs, spec, makeRng(1));
    const w = world([link, ...spurs], [s]);
    const e = siteEntrance(s, packs[0]);
    expect(reachable(w, nodes[0], e, 'road')).toBe(true);
    expect(reachable(w, nodes[1], e, 'road')).toBe(true);
  });
  it('a spur not touching the network is not reachable', () => {
    const far = site('shed', 6200, 6300);
    const e = siteEntrance(far, packs[0]);
    const w = world([link], [far]);
    expect(reachable(w, nodes[0], e, 'road')).toBe(false);
  });
  it('a node of another component is unreachable', () => {
    const w = world([link], []);
    expect(reachable(w, nodes[0], nodes[2], 'road')).toBe(false);
  });
});

const PRESETS: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];
const N = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FUZZ_SEEDS ?? 50);

describe('end-to-end reach fuzz', () => {
  for (const shape of PRESETS) {
    it(`${shape}: every site is reachable by road and on foot`, () => {
      for (let seed = 1; seed <= N; seed++) {
        const w = buildMacroWorld({ seed, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape });
        const bigs = w.nodes.filter((n) => n.kind === 'city' || n.kind === 'town').slice(0, 6);
        for (const st of w.sites ?? []) {
          const sp = SITE_PACKS.find((q) => q.id === st.id);
          if (!sp) continue;
          const site = siteEntrance(st, sp);
          for (const n of bigs) {
            expect(reachable(w, n, site, 'road'), `seed ${seed} ${shape} ${st.id} from node ${n.id}`).toBe(true);
          }
          for (const n of w.nodes.filter((q) => q.kind === 'city').slice(0, 3)) {
            expect(reachable(w, n, site, 'foot', { stride: 32 }), `foot seed ${seed} ${shape} ${st.id} from ${n.id}`).toBe(true);
          }
        }
      }
    }, 600_000);
  }
});
