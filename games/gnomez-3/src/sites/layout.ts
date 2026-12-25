// Where a site's pieces stand, pure and seeded by PlacedSite.seed (used by view/sites.ts and vignettes.ts).
import type { PlacedSite, SitePack } from '../game/types';
import { makeRng, mixSeed, type Rng } from '../world/rng';

/** One placed prefab. dx, dy are tiles from the site centre (+x east, +y south in world tiles); rotY degrees about the vertical axis. */
export interface LayoutPiece { prefab: string; dx: number; dy: number; rotY: number }
export interface VignetteSlot { pool: string; index: number /* 1..POOL_SIZE: prefab `${pool}-${index}` and text index */; prefab: string; dx: number; dy: number; rotY: number }
export interface SiteLayout {
  core: LayoutPiece[];          // the fixed core, one piece per pack.fixedCore id, in order
  parts: LayoutPiece[];         // wings / annexes picked from the non-vignette pools
  vignettes: VignetteSlot[];    // vignette props picked from the '*-vignettes' pools (near the core and along the entrance)
}
/** Every pool holds exactly this many prefabs: `${pool}-1` .. `${pool}-${POOL_SIZE}`. */
export const POOL_SIZE = 4;

/** Metres per prefab unit (one gnome height) and per tile. */
const UNIT_M = 1.7;
const TILE_M = 2;
/** Tiles per prefab unit. */
export const TILES_PER_UNIT = UNIT_M / TILE_M;

type Size = { w: number; d: number; h: number };
const S = (w: number, d: number, h: number): Size => ({ w, d, h });

const CORE_SIZES: Record<string, Size> = {
  'gz3-glasshouse-core-frame': S(52, 30, 16), 'gz3-glasshouse-core-boiler': S(12, 10, 14),
  'gz3-glasshouse-core-vault': S(8, 8, 6), 'gz3-glasshouse-core-beds': S(24, 14, 2),
  'gz3-shed-core-walls': S(24, 16, 16), 'gz3-shed-core-bench': S(10, 4, 6),
  'gz3-shed-core-toolwall': S(12, 2, 10), 'gz3-shed-core-padlock': S(3, 1.5, 4),
  'gz3-water-butt-core-barrel': S(10, 10, 18), 'gz3-water-butt-core-tap': S(3, 3, 4),
  'gz3-water-butt-core-gutter': S(16, 2, 3), 'gz3-water-butt-core-stand': S(12, 12, 6),
  'gz3-kiln-core-dome': S(18, 18, 11), 'gz3-kiln-core-hearth': S(8, 6, 5),
  'gz3-kiln-core-chimney': S(4, 4, 26), 'gz3-kiln-core-shelves': S(20, 6, 7),
  'gz3-mast-core-tower': S(6, 6, 60), 'gz3-mast-core-dish': S(10, 10, 6),
  'gz3-mast-core-hut': S(8, 8, 5), 'gz3-mast-core-stays': S(28, 28, 30),
  'gz3-fence-gate-core-gate': S(22, 2, 13), 'gz3-fence-gate-core-chain': S(10, 1, 4),
  'gz3-fence-gate-core-post': S(24, 2, 14), 'gz3-fence-gate-core-lamp': S(1.5, 1.5, 9),
  'gz3-grey-garden-core-bed': S(40, 40, 2), 'gz3-grey-garden-core-ring': S(56, 56, 1),
  'gz3-grey-garden-core-still': S(6, 6, 7), 'gz3-grey-garden-core-stakes': S(60, 60, 4),
};

/** Footprint (units) and height of a prefab id, or null if unknown. Pool entries share one size per pool. */
export function pieceSize(prefabId: string): Size | null {
  const c = CORE_SIZES[prefabId];
  if (c) return { ...c };
  const m = /^(gz3-[a-z-]+?)-(wings|annexes|stalls|vignettes)-\d+$/.exec(prefabId);
  if (!m) return null;
  const [, site, kind] = m;
  if (kind === 'vignettes') return S(3, 3, 2);
  if (kind === 'stalls') return S(6, 4, 4);
  if (kind === 'wings') return site === 'gz3-grey-garden' ? S(16, 12, 4) : S(14, 10, 8);
  if (site === 'gz3-mast') return S(8, 8, 5);
  return S(10, 8, 6);
}

/** Core placement in the site's front-local frame: lx right, lz toward the entrance (tiles), quarterTurns of extra rotation. */
type CoreSpot = [lx: number, lz: number, quarter?: number];
const CORE_SPOTS: Record<string, CoreSpot[]> = {
  glasshouse: [[0, 0], [-14, 5], [0, -19.5], [6, -2]],
  shed: [[0, 0], [0, -2.2], [0, -5.8], [0, 7.8]],
  'water-butt': [[0, 0], [0, 6.5], [0, -7], [0, 0]],
  kiln: [[0, 0], [0, 10.4], [0, -9], [-11.3, 0, 1]],
  mast: [[0, 0], [0, 0], [0, 8.5], [0, 0]],
  'fence-gate': [[0, 0], [0, 0], [0, 0], [11, 1.8]],
  'grey-garden': [[0, 0], [0, 0], [0, 0], [0, 0]],
};

interface Rect { x0: number; x1: number; z0: number; z1: number }
const ROT_Y = [180, 90, 0, 270] as const; // by site.rot: 0 N, 1 E, 2 S, 3 W (front +z toward the entrance)

function rectOf(lx: number, lz: number, size: Size, quarter: number): Rect {
  const odd = quarter % 2 !== 0;
  const hw = (odd ? size.d : size.w) * TILES_PER_UNIT / 2;
  const hd = (odd ? size.w : size.d) * TILES_PER_UNIT / 2;
  return { x0: lx - hw, x1: lx + hw, z0: lz - hd, z1: lz + hd };
}
const overlaps = (a: Rect, b: Rect, gap: number): boolean =>
  a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.z0 < b.z1 + gap && a.z1 > b.z0 - gap;

function shuffle<T>(rng: Rng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function siteLayout(site: PlacedSite, pack: SitePack): SiteLayout {
  const theta = ROT_Y[site.rot] * Math.PI / 180;
  const cs = Math.round(Math.cos(theta)); const sn = Math.round(Math.sin(theta));
  const toWorld = (lx: number, lz: number): { dx: number; dy: number } => ({ dx: lx * cs + lz * sn + 0, dy: -lx * sn + lz * cs + 0 });
  const baseRot = ROT_Y[site.rot];
  const out = (prefab: string, lx: number, lz: number, quarter: number): LayoutPiece => {
    const { dx, dy } = toWorld(lx, lz);
    return { prefab, dx: dx + 0, dy: dy + 0, rotY: (baseRot + quarter * 90) % 360 };
  };

  const FW = pack.rules.footprint.w; const FH = pack.rules.footprint.h;
  const halfW = FW / 2; const halfH = FH / 2;
  const solids: Rect[] = [];
  const core: LayoutPiece[] = [];
  const spots = CORE_SPOTS[pack.id] ?? [];
  let union: Rect | null = null;
  pack.fixedCore.forEach((id, i) => {
    const sp = spots[i] ?? [0, 0, 0];
    const quarter = sp[2] ?? 0;
    core.push(out(id, sp[0], sp[1], quarter));
    const size = pieceSize(id);
    if (!size) return;
    const r = rectOf(sp[0], sp[1], size, quarter);
    union = union
      ? { x0: Math.min(union.x0, r.x0), x1: Math.max(union.x1, r.x1), z0: Math.min(union.z0, r.z0), z1: Math.max(union.z1, r.z1) }
      : r;
  });
  const coreRect: Rect = union ?? { x0: -2, x1: 2, z0: -2, z1: 2 };
  solids.push(coreRect);

  const rng = makeRng(mixSeed(site.seed, 0x51e7));
  const parts: LayoutPiece[] = [];
  const vignettes: VignetteSlot[] = [];

  /** Seeded tries over progressively looser rules; returns a free spot for a rect of the given size or null. */
  const place = (
    size: Size, quarter: number, stages: { gap: number; inset: number; ok: (r: Rect, cx: number, cz: number) => boolean; sample?: (r: Rng) => [number, number] }[],
  ): { lx: number; lz: number } | null => {
    for (const st of stages) {
      for (let t = 0; t < 60; t++) {
        const [lx, lz] = st.sample
          ? st.sample(rng)
          : [rng.range(-halfW + st.inset, halfW - st.inset), rng.range(-halfH + st.inset, halfH - st.inset)];
        const r = rectOf(lx, lz, size, quarter);
        if (r.x0 < -halfW + st.inset || r.x1 > halfW - st.inset || r.z0 < -halfH + st.inset || r.z1 > halfH - st.inset) continue;
        if (solids.some((s) => overlaps(r, s, st.gap))) continue;
        if (!st.ok(r, lx, lz)) continue;
        return { lx, lz };
      }
    }
    // Deterministic scan, loosest rules.
    const last = stages[stages.length - 1];
    for (let lz = -halfH + last.inset; lz <= halfH - last.inset; lz += 1) {
      for (let lx = -halfW + last.inset; lx <= halfW - last.inset; lx += 1) {
        const r = rectOf(lx, lz, size, quarter);
        if (r.x0 < -halfW + last.inset || r.x1 > halfW - last.inset || r.z0 < -halfH + last.inset || r.z1 > halfH - last.inset) continue;
        if (solids.some((s) => overlaps(r, s, last.gap))) continue;
        return { lx, lz };
      }
    }
    return null;
  };

  const innerHalf = (cx: number, cz: number): boolean => Math.abs(cx) <= halfW / 2 && Math.abs(cz) <= halfH / 2;
  const onEntranceStrip = (r: Rect): boolean => r.z1 > 0 && r.x0 < 4 && r.x1 > -4;

  for (const vp of pack.variableParts) {
    const vignette = vp.pool.endsWith('vignettes');
    const idx = shuffle(rng, Array.from({ length: POOL_SIZE }, (_, i) => i + 1)).slice(0, Math.min(vp.pick, POOL_SIZE));
    idx.forEach((index, n) => {
      const prefab = `${vp.pool}-${index}`;
      const size = pieceSize(prefab);
      if (!size) return;
      if (!vignette) {
        const quarter = rng.int(4);
        const spot = place(size, quarter, [
          { gap: 3, inset: 4, ok: (r, cx, cz) => !innerHalf(cx, cz) && !onEntranceStrip(r) },
          { gap: 2, inset: 3, ok: (r, cx, cz) => !innerHalf(cx, cz) && !onEntranceStrip(r) },
          { gap: 1.5, inset: 2, ok: (r) => !onEntranceStrip(r) },
          { gap: 0.5, inset: 1, ok: (r) => !onEntranceStrip(r) },
          { gap: 0, inset: 0.5, ok: () => true },
        ]);
        if (!spot) return;
        const r = rectOf(spot.lx, spot.lz, size, quarter);
        solids.push(r);
        parts.push(out(prefab, spot.lx, spot.lz, quarter));
        return;
      }
      const quarter = rng.int(4);
      const distTo = (cx: number, cz: number): number => {
        const ox = Math.max(coreRect.x0 - cx, 0, cx - coreRect.x1);
        const oz = Math.max(coreRect.z0 - cz, 0, cz - coreRect.z1);
        return Math.hypot(ox, oz);
      };
      const stages: Parameters<typeof place>[2] = [];
      if (n % 2 === 1) {
        const side = rng.chance(0.5) ? 1 : -1;
        stages.push({
          gap: 1, inset: 2, ok: () => true,
          sample: (g) => [side * g.range(5, 7), g.range(Math.max(coreRect.z1 + 2, 3), Math.max(Math.min(coreRect.z1 + 14, halfH - 3), coreRect.z1 + 3))],
        });
      }
      stages.push(
        { gap: 1, inset: 2, ok: (_r, cx, cz) => { const d = distTo(cx, cz); return d >= 6 && d <= 14; } },
        { gap: 1, inset: 2, ok: (_r, cx, cz) => { const d = distTo(cx, cz); return d >= 4 && d <= 28; } },
        { gap: 0.5, inset: 1, ok: () => true },
        { gap: 0, inset: 0.5, ok: () => true },
      );
      const spot = place(size, quarter, stages);
      if (!spot) return;
      solids.push(rectOf(spot.lx, spot.lz, size, quarter));
      const p = out(prefab, spot.lx, spot.lz, quarter);
      vignettes.push({ pool: vp.pool, index, prefab, dx: p.dx, dy: p.dy, rotY: p.rotY });
    });
  }
  return { core, parts, vignettes };
}
