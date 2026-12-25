// The Capwood Run (E14, route 2C): a long rally line over the Fells mountain and through Capwood, kept clear of the
// highways, the sites and Capwood's fixed places; a road that follows the land; and fords of Cap-water that never flood
// a car (while deep water elsewhere still does). Real terrain, landforms on.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { HIGHWAYS, VEHICLES } from '../config';
import { CAP_COUNT_SPOTS, GREAT_RING, ROUTE_CLEARANCE, WARDEN_HUT } from '../capwood/spots';
import { distToPolyline } from '../landforms/noise';
import { SITES, siteRect } from '../worldBuild/sites';
import { heightAt, naturalHeightAt, resetTerrainOptions, setTerrainOptions, waterAt } from '../terrain/terrain';
import type { Vehicle } from '../types';
import { WATERLOG, stepWaterlog } from '../vehicle/waterlog';
import { regionAt } from '../worldBuild/levels';
import { GROUND_TRACKS, nearTrack, TRACKS } from './tracks';

vi.mock('../engine/audio', () => ({ play: () => undefined }));

const T = TRACKS['capwood-run'];

beforeAll(() => {
  setTerrainOptions({ amplitude: 1, testHill: false, landforms: true });
  heightAt(0, 0); // build the grid once
});
afterAll(() => resetTerrainOptions());

function car(x: number, z: number, y: number, speed: number): Vehicle {
  return {
    id: 1, kind: 'ride-on', spec: VEHICLES['ride-on'], x, y, z, yaw: 0, speed, vy: 0, driver: 'none', tint: 0,
    object: {} as never, rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0,
    waterlog: 0, waterlogStalled: false, exploded: false, sunk: false,
  } as unknown as Vehicle;
}

describe('the Capwood Run route', () => {
  it('is 2.5-4 km, passes the summit, finishes at the Capwood clearing, and keeps clear of everything', () => {
    expect(T.length()).toBeGreaterThan(2500);
    expect(T.length()).toBeLessThan(4000);
    const S = T.samples();
    const dist = (x: number, z: number): number => Math.min(...S.map((p) => Math.hypot(p.x - x, p.z - z)));
    expect(dist(300, -900)).toBeLessThan(40);
    const f = T.frame(T.finishS());
    expect(Math.hypot(f.x - 150, f.z + 1300)).toBeLessThan(40);
    expect(dist(WARDEN_HUT.x, WARDEN_HUT.z)).toBeGreaterThanOrEqual(ROUTE_CLEARANCE);
    expect(dist(GREAT_RING.x, GREAT_RING.z)).toBeGreaterThanOrEqual(ROUTE_CLEARANCE);
    for (const c of CAP_COUNT_SPOTS) expect(dist(c.x, c.z), c.label).toBeGreaterThanOrEqual(ROUTE_CLEARANCE);
    for (const h of HIGHWAYS.filter((q) => ['north-outer', 'north-band', 'north-band-east'].includes(q.id))) {
      for (let k = 0; k < S.length; k += 3) {
        expect(distToPolyline(S[k].x, S[k].z, h.points), `${h.id} at s=${S[k].s.toFixed(0)}`).toBeGreaterThanOrEqual(30);
      }
    }
    const reach = T.def.barrierOffset;
    for (const site of SITES) {
      if (site.id === 'rally-route' || site.id === 'toadstool-forest') continue;
      const r = siteRect(site.id);
      for (let k = 0; k < S.length; k += 3) {
        const p = S[k];
        const inside = p.x > r.minX - reach && p.x < r.maxX + reach && p.z > r.minZ - reach && p.z < r.maxZ + reach;
        expect(inside, `${site.id} at s=${p.s.toFixed(0)}`).toBe(false);
      }
    }
    expect(Math.min(...S.map((p) => p.x))).toBeGreaterThan(-200);
  });

  it('has a road grade of at most 0.25 (except over the jump), and cut/fill under 8 m', () => {
    const S = T.samples();
    const jumps = T.def.jumps;
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k];
      const ds = Math.hypot(b.x - a.x, b.z - a.z);
      const overJump = jumps.some((j) => b.s > j.s - j.up - 2 && b.s < j.s + j.down + 2);
      if (!overJump) {
        expect(Math.abs(T.roadTopAt(b, 0) - T.roadTopAt(a, 0)) / ds, `grade at s=${b.s.toFixed(0)}`).toBeLessThanOrEqual(0.25);
      }
      expect(Math.abs(T.roadTopAt(b, 0) - naturalHeightAt(b.x, b.z)), `cut/fill at s=${b.s.toFixed(0)}`).toBeLessThan(8);
    }
  });

  describe('the climb (paddock to the summit junction)', () => {
    const S = T.samples();
    // The junction is control point (238, -872): where the summit traverse starts.
    const J = S.reduce((best, p) => (p.s > 600 && Math.hypot(p.x - 238, p.z + 872) < Math.hypot(best.x - 238, best.z + 872) ? p : best), S[S.length - 1]);
    const climb = S.filter((p) => p.s <= J.s);
    // Curvature peaks above 0.05 (radius under 20 m) a few metres apart are one corner.
    const hairpins: number[] = [];
    for (let i = 1; i < climb.length - 1; i++) {
      const c = Math.abs(climb[i].curv);
      if (c > 0.05 && c >= Math.abs(climb[i - 1].curv) && c >= Math.abs(climb[i + 1].curv)) {
        if (hairpins.length && climb[i].s - hairpins[hairpins.length - 1] < 40) continue;
        hairpins.push(climb[i].s);
      }
    }

    it('is long enough to leave the whole route 2.5 km or more, with the climb well before the descent', () => {
      expect(J.s).toBeGreaterThan(1450);
      expect(Math.hypot(J.x - 238, J.z + 872)).toBeLessThan(2);
    });

    it('has at most two hairpins, and sweepers (radius 35 m or more) elsewhere', () => {
      expect(hairpins.length).toBeLessThanOrEqual(2);
      for (const p of climb) {
        if (hairpins.some((h) => Math.abs(p.s - h) < 40)) continue;
        expect(Math.abs(p.curv), `curvature at s=${p.s.toFixed(0)}`).toBeLessThan(1 / 35);
      }
    });

    it('has at most two U-turns (heading turns over 150 degrees within 150 m)', () => {
      const turns: number[] = [];
      for (let i = 0; i < climb.length; i += 2) {
        for (let k = i + 10; k < Math.min(climb.length, i + 150); k += 5) {
          const dot = climb[i].tx * climb[k].tx + climb[i].tz * climb[k].tz;
          if (Math.acos(Math.max(-1, Math.min(1, dot))) > (150 * Math.PI) / 180) {
            if (!turns.length || climb[i].s - turns[turns.length - 1] > 150) turns.push(climb[i].s);
            break;
          }
        }
      }
      expect(turns.length, `U-turns at s=${turns.map((t) => t.toFixed(0)).join(',')}`).toBeLessThanOrEqual(2);
    });

    it('has no straight run longer than 120 m', () => {
      let run = 0;
      for (const p of climb) {
        run = Math.abs(p.curv) < 0.004 ? run + 1 : 0;
        expect(run, `straight ending at s=${p.s.toFixed(0)}`).toBeLessThanOrEqual(120);
      }
    });

    it('never doubles back within 45 m of itself, except round a hairpin', () => {
      for (let i = 0; i < climb.length; i += 3) {
        for (let k = i + 150; k < climb.length; k += 3) {
          if (hairpins.some((h) => Math.abs(climb[i].s - h) < 70 || Math.abs(climb[k].s - h) < 70)) continue;
          const d = Math.hypot(climb[i].x - climb[k].x, climb[i].z - climb[k].z);
          expect(d, `s=${climb[i].s.toFixed(0)} and s=${climb[k].s.toFixed(0)}`).toBeGreaterThanOrEqual(45);
        }
      }
    });

    it('keeps 30 m from the descent, and cuts or fills at most 3 m', () => {
      const descent = S.filter((p) => p.s > J.s + 10);
      for (const p of climb) {
        if (J.s - p.s > 60) {
          for (let k = 0; k < descent.length; k += 4) expect(Math.hypot(p.x - descent[k].x, p.z - descent[k].z), `s=${p.s.toFixed(0)}`).toBeGreaterThanOrEqual(30);
        }
        expect(Math.abs(T.roadTopAt(p, 0) - naturalHeightAt(p.x, p.z)), `cut/fill at s=${p.s.toFixed(0)}`).toBeLessThanOrEqual(3);
      }
    });

    it('stays in the Frostbite Fells and 45 m from every other track and route', () => {
      for (const p of climb) expect(regionAt(p.x, p.z), `region at s=${p.s.toFixed(0)}`).toBe('frostbite-fells');
      for (const o of GROUND_TRACKS) {
        if (o.id === T.id) continue;
        const os = o.samples();
        let near = Infinity;
        for (let i = 0; i < climb.length; i += 3) {
          for (let k = 0; k < os.length; k += 3) near = Math.min(near, Math.hypot(climb[i].x - os[k].x, climb[i].z - os[k].z));
        }
        expect(near, o.id).toBeGreaterThanOrEqual(45);
      }
    });

    it('leaves the descent where it was', () => {
      for (const [x, z] of [[302, -870], [356, -896], [316, -1010], [262, -1150], [140, -1288]]) {
        const near = S.filter((p) => p.s >= J.s).reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), Infinity);
        expect(near, `${x},${z}`).toBeLessThan(3);
      }
      // The jump and the fords stand where they always did.
      const at = (s: number) => T.sampleAt(s);
      expect(Math.hypot(at(T.def.jumps[0].s).x - 357.9, at(T.def.jumps[0].s).z + 940.7)).toBeLessThan(2);
      const f = T.def.fords ?? [];
      expect(Math.hypot(at(f[0].s).x - 290.2, at(f[0].s).z + 1151.1)).toBeLessThan(2);
      expect(Math.hypot(at(f[1].s).x - 261.7, at(f[1].s).z + 1197.1)).toBeLessThan(2);
    });
  });

  it('puts Cap-water in both fords, shallow everywhere', () => {
    const fords = T.def.fords ?? [];
    expect(fords).toHaveLength(2);
    for (const f of fords) {
      const c = T.sampleAt(f.s);
      const w = waterAt(c.x, c.z);
      expect(w?.ford, f.id).toBe(true);
      expect(w!.depth).toBeGreaterThan(0.2);
      expect(w!.depth).toBeLessThan(0.5);
      let deepest = 0;
      for (let d = -f.len / 2; d <= f.len / 2; d += 1) {
        const p = T.sampleAt(f.s + d);
        for (let lat = -T.def.width / 2; lat <= T.def.width / 2; lat += 1) {
          const q = waterAt(p.x + p.nx * lat, p.z + p.nz * lat);
          if (q) deepest = Math.max(deepest, q.depth);
        }
      }
      expect(deepest, f.id).toBeLessThan(0.6);
    }
  });

  it('never floods a car in a ford, but deep water still does', () => {
    const v = car(0, 0, 0, 4);
    const fords = T.def.fords ?? [];
    for (const f of fords) {
      for (let s = f.s - f.len / 2 - 20; s <= f.s + f.len / 2 + 20; s += 4 * 0.05) {
        const p = T.sampleAt(s);
        v.x = p.x; v.z = p.z; v.y = heightAt(p.x, p.z);
        stepWaterlog(v, 0.05);
        expect(v.waterlog ?? 0).toBeLessThanOrEqual(WATERLOG.fordCap + 1e-9);
        expect(v.waterlogStalled).toBeFalsy();
      }
    }
    // It did soak a little. 0.05 was an arbitrary fixture (the end-of-run level depends on ford depth and drying on the
    // 20 m run-out, and the smoothed ground makes the fords a touch shallower, 0.036): any clear non-zero soak will do.
    expect(v.waterlog ?? 0).toBeGreaterThan(0.02);
    let spot: { x: number; z: number } | null = null;
    for (let x = -850; x <= -650 && !spot; x += 10) {
      for (let z = -750; z <= -350 && !spot; z += 10) {
        const w = waterAt(x, z);
        if (w && !w.ford && w.depth > 1) spot = { x, z };
      }
    }
    expect(spot).not.toBeNull();
    const d = car(spot!.x, spot!.z, waterAt(spot!.x, spot!.z)!.surface - 0.1, 0);
    for (let i = 0; i < 400; i++) stepWaterlog(d, 0.05);
    expect(d.waterlogStalled).toBe(true);
  });

  it('is near the track on the centre line and not 60 m to the side at the summit', () => {
    for (const s of [100, 800, 1800, 2400]) {
      const p = T.sampleAt(s);
      expect(nearTrack(p.x, p.z)).toBe(true);
    }
    const p = T.samples().reduce((best, q) => (Math.hypot(q.x - 300, q.z + 900) < Math.hypot(best.x - 300, best.z + 900) ? q : best));
    // Sixty metres to the south-east of the summit pass (away from the road) is open country.
    expect(nearTrack(p.x + p.nx * 60, p.z + p.nz * 60)).toBe(false);
    expect(nearTrack(p.x - p.nx * 60, p.z - p.nz * 60)).toBe(false);
  });
});
