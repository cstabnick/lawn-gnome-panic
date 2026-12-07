// W4-25: the canvas memory guard (src/engine/canvasMemory.ts) scales on phones only, and every canvas the game creates is either
// guarded or small. iOS Safari kills a tab whose canvases exceed its pixel budget, so a new unguarded large canvas fails here.
import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadWith(coarse: boolean): Promise<typeof import('../engine/canvasMemory')> {
  vi.resetModules();
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('coarse'), media: q }));
  return import('../engine/canvasMemory');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('canvas memory guard', () => {
  it('paints text canvases at half scale on a coarse pointer', async () => {
    expect((await loadWith(true)).TEXT_CANVAS_SCALE).toBe(0.5);
  });

  it('leaves desktop (a fine pointer, or no matchMedia) unchanged', async () => {
    expect((await loadWith(false)).TEXT_CANVAS_SCALE).toBe(1);
    vi.resetModules();
    vi.stubGlobal('matchMedia', undefined);
    expect((await import('../engine/canvasMemory')).TEXT_CANVAS_SCALE).toBe(1);
  });

  it('caps a visible canvas at 1 MP on phones only', async () => {
    const m = await loadWith(false);
    expect(m.canvasDpr(3, 360, 640, false)).toBe(3); // desktop: as asked
    expect(m.canvasDpr(2, 360, 640, true)).toBe(2); // 720 x 1280 = 0.92 MP is within the cap
    expect(m.canvasDpr(3, 390, 844, true)).toBeLessThan(2); // 1170 x 2532 = 3 MP is not
    const capped = m.canvasDpr(3, 390, 844, true);
    expect(390 * capped * 844 * capped).toBeLessThanOrEqual(m.PHONE_CANVAS_MAX_PX + 1);
    expect(m.canvasDpr(1, 100, 100, true)).toBe(1); // small canvases keep their ratio
  });
});

// ---- Every canvas the game creates ------------------------------------------------------------------------------------
// ts-ignore: import.meta.glob is vite's; this project has no vite/client types.
// @ts-ignore
const RAW = import.meta.glob(['../**/*.ts', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const sources = (): string[] => Object.keys(RAW);
const readFileSync = (p: string): string => RAW[p];

const CREATES = /createElement\(\s*['"]canvas['"]\s*\)|new OffscreenCanvas\(/;
const rel = (p: string): string => p.replace(/^\.\.\//, '');

/**
 * Files that create a canvas without importing canvasMemory, and why that is fine. Each is at most 256 x 256 px (65,536 px)
 * on a phone, or is not drawn on one. Adding a canvas over that size means importing canvasMemory (TEXT_CANVAS_SCALE,
 * lazyCanvasTexture, releaseCanvasAfterUpload, canvasDpr), not adding a line here.
 */
const SMALL: Record<string, string> = {
  'engine/atmosphere.ts': '128 x 128 mote atlas',
  'worldBuild/biomes/setpieces/chapelVan.ts': '256 x 64 van trim',
  'briefing/portrait.ts': '128 x 128 portrait',
  'campus/field.ts': '64 x 64 blot',
  'capwood/run.ts': '128 x 128 ripple, 64 x 4 bed',
  'coast/deckKit.ts': '1024 x 8 planks, 2048 x 16 decking (32 k px)',
  'coast/nightLights.ts': '128 x 128 pool',
  'country/trellisLife.ts': '64 x 64 puff',
  'critters/snowcap.ts': '64 x 64 puffs',
  'worldBuild/districts.ts': '512 x 128 welcome boards (65 k px)',
  'fire/view.ts': '64 x 64 soft flame',
  'hud/bigMapTiles.ts': 'hud.ts reads (pointer: coarse) itself: minimap picture capped at 2048 px, 512 px tiles, small shade grids',
  'hud/paintWorld.ts': 'moved out of hud.ts (epic 5A): the minimap picture, capped at 2048 px (MAP_BG_MAX_PX) in hud.ts',
  'hud/worldLayers.ts': 'moved out of hud.ts (epic 5A): small shade and paint grids',
  'pardonlin/nightGlow.ts': '128 x 128 pool, 64 x 128 pane',
  'quests/cutscene.ts': '128 x 168 poster',
  'quests/markers3d.ts': '64 x 64 letter badges',
  'worldBuild/rampSkins.ts': '256 x 256 wheelchair symbol',
  'remotes.ts': 'name pill, about 300 x 56',
  'testing/equipSheet.ts': 'dev tool page, never on a phone',
  'terrain/textures.ts': '256 x 256 ground tiles',
  'traffic/wake.ts': '64 x 64 foam',
  'water/waterMesh.ts': '128 x 128 flow',
  'weather/render.ts': '32 x 32 and 128 x 128 flakes',
  'winter/slopeLife.ts': '64 x 64 puff',
  'worldBuild/turftonLandmarks.ts': '256 x 256 window grid',
};

describe('every canvas file is guarded or small', () => {
  const files = sources().filter((p) => rel(p) !== 'engine/canvasMemory.ts' && CREATES.test(readFileSync(p)));

  it('finds the canvas files', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it('imports canvasMemory, or is on the small list', () => {
    const bad = files.filter((p) => {
      const text = readFileSync(p);
      return !/from '(\.\.?\/)+(engine\/)?canvasMemory'/.test(text) && !(rel(p) in SMALL);
    });
    expect(bad.map(rel)).toEqual([]);
  });

  it('the large canvas files named in the audit use the guard', () => {
    for (const f of [
      'brands/signTexture.ts', 'worldBuild/brands.ts', 'towers/signAtlas.ts', 'towers/facadeAtlas.ts', 'shops/fronts.ts',
      'cityScenery/decals.ts', 'pardonlin/ground.ts', 'lockup/marking.ts', 'weapons/gunStore.ts', 'glaze/glazeStage.ts', 'skyTraffic/banner.ts',
      'interiors/kit.ts', 'workplaces/comedy/runtime.ts', 'homes/pieces.ts', 'gnomlet/apps/gnomeyBird.ts', 'home/decorUi.ts',
    ]) {
      const text = readFileSync('../' + f);
      expect(/from '(\.\.?\/)+(engine\/)?canvasMemory'/.test(text), f).toBe(true);
      expect(/TEXT_CANVAS_SCALE|lazyCanvasTexture|canvasDpr/.test(text), `${f} uses a guard`).toBe(true);
    }
  });

  it('the small list has no stale entries', () => {
    const live = new Set(files.map(rel));
    expect(Object.keys(SMALL).filter((f) => !live.has(f))).toEqual([]);
  });
});
