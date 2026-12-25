// Big map at the default zoom (G9 N5): no two badges overlap once thinned, and the Pardonlin name sits fully inside the map.
// Run: npx vitest run src/mapBadges.test.ts
import { describe, expect, it } from 'vitest';
import { installFakeDom } from './testing/fakeDom';
import { BIG_BADGE_R, layoutMapLabels, RIM_PLACES, thinBadges, type BadgeSpot, type MapLabelWish, type PlaceKind } from './map/mapIcons';
import { placeBlips } from './map/mapPois';
import { fitScale, worldToScreen, type MapView, type MapViewport } from './map/bigMapView';
import { REGIONS } from './worldBuild/levels';
import { WORLD_HALF } from './config';

installFakeDom();

// The desktop big map in a 960x600 window (about 460 px square) and a 390x844 phone (about 350 px square), fitted.
const VIEWPORTS: [string, number][] = [['960x600', 460], ['390x844', 350]];
const measure = (text: string, size: number): number => text.length * size * 0.58;

function fitted(side: number): { vp: MapViewport; view: MapView } {
  const minScale = fitScale(side, side, WORLD_HALF);
  return { vp: { w: side, h: side, half: WORLD_HALF, minScale, maxScale: minScale * 8 }, view: { cx: 0, cz: 0, scale: minScale } };
}

describe('big map badges at the default zoom', () => {
  for (const [name, side] of VIEWPORTS) {
    it(`${name}: no two badges overlap, and the crowd was real before thinning`, () => {
      const { vp, view } = fitted(side);
      const spots: BadgeSpot[] = placeBlips().flatMap((b, i) => {
        if (b.kind === 'tower') return []; // hidden until the zoom
        const { sx, sy } = worldToScreen(view, vp, b.x, b.z);
        return [{ i, x: sx, y: sy, prio: RIM_PLACES.has(b.kind as PlaceKind) ? 0 : 1 }];
      });
      const kept = thinBadges(spots).size;
      const keptSpots = spots.filter((s) => thinBadges(spots).has(s.i));
      expect(kept).toBeGreaterThan(0);
      expect(kept).toBeLessThan(spots.length); // something was thinned: downtown is crowded
      for (let a = 0; a < keptSpots.length; a++) {
        for (let b = a + 1; b < keptSpots.length; b++) {
          expect(Math.hypot(keptSpots[a].x - keptSpots[b].x, keptSpots[a].y - keptSpots[b].y)).toBeGreaterThanOrEqual(2 * BIG_BADGE_R);
        }
      }
    });
  }

  it('keeps every service when it can: services win a contested spot', () => {
    const spots: BadgeSpot[] = [{ i: 0, x: 10, y: 10, prio: 1 }, { i: 1, x: 14, y: 10, prio: 0 }];
    expect([...thinBadges(spots)]).toEqual([1]);
  });
});

describe('big map region names stay inside the map', () => {
  for (const [name, side] of VIEWPORTS) {
    it(`${name}: the Pardonlin name is fully inside the map rectangle`, () => {
      const { vp, view } = fitted(side);
      const pts = REGIONS.pardonlin.border;
      const lx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const lz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const { sx, sy } = worldToScreen(view, vp, lx, lz);
      // Worst case: the name wants the very edge of the map.
      for (const x of [sx, side - 1, 1]) {
        const wish: MapLabelWish = { text: 'Pardonlin', x, y: sy - 20, side: 'below', size: 12, prio: 0.5 };
        const [spot] = layoutMapLabels([wish], measure, side, side);
        expect(spot).toBeDefined();
        expect(spot.box[0]).toBeGreaterThanOrEqual(4); // a few px clear of the edge, not touching it
        expect(spot.box[2]).toBeLessThanOrEqual(side - 4);
        expect(spot.box[1]).toBeGreaterThanOrEqual(0);
        expect(spot.box[3]).toBeLessThanOrEqual(side);
      }
    });
  }
});
