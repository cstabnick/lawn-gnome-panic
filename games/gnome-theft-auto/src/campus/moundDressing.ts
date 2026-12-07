// The Anthill's flanks (FX14 B6, G5#4): worn ant paths spiralling down to the three doors, vent holes with grit heaps,
// dropped sugar cubes, ants on the paths, grass tufts and stones low on the flank. Everything is deterministic (a
// hash, never Math.random), follows the ground, and keeps off the run-up, the landing area, the road and the doors.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { buildStaticCells } from '../engine/cull';
import { trails } from '../worldBuild/levels';
import { propColliders } from '../worldBuild/solidProps';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { OBSERVATORY } from './types';

type Pt = [number, number];

/** Metres each rule keeps clear. */
export const MOUND_CLEAR = { runUp: 5, road: 6, door: 4, leapMargin: 2 } as const;

/** A well-mixed hash in [0, 1) from an integer and a salt. */
function hash(i: number, salt: number): number {
  let h = (Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(salt | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function distToLine(pts: readonly (readonly [number, number])[], x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k];
    const vx = pts[k + 1][0] - ax, vz = pts[k + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1e-9)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

/** Resample a polyline every `step` metres (the last point is kept exactly). */
function resample(pts: readonly Pt[], step: number): Pt[] {
  const out: Pt[] = [[pts[0][0], pts[0][1]]];
  let carry = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    let s = step - carry;
    for (; s <= len; s += step) out.push([ax + ((bx - ax) * s) / len, az + ((bz - az) * s) / len]);
    carry = len - (s - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 0.01) out.push([last[0], last[1]]);
  return out;
}

export interface MoundPath {
  id: string;
  /** The usable stretches of the path (the parts that clear the road, run-up and landing area), 1.5 m apart. */
  runs: Pt[][];
  width: number;
}

export interface MoundPlan {
  paths: MoundPath[];
  vents: { x: number; z: number }[];
  placements: StaticPrefabPlacement[];
  counts: Record<string, number>;
}

/** The ground's gradient (rise per metre) at a point. */
function gradient(x: number, z: number): [number, number] {
  const d = 0.8;
  return [(heightAt(x + d, z) - heightAt(x - d, z)) / (2 * d), (heightAt(x, z + d) - heightAt(x, z - d)) / (2 * d)];
}

const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'XYZ');
const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();

/** An Euler rotation that tips a prop's up to the slope's normal, then turns it to `yaw`. */
function tilted(x: number, z: number, yaw: number, amount = 1): [number, number, number] {
  const [gx, gz] = gradient(x, z);
  _n.set(-gx * amount, 1, -gz * amount).normalize();
  _q.setFromUnitVectors(_up, _n);
  _qy.setFromAxisAngle(_up, yaw);
  _q.multiply(_qy);
  _e.setFromQuaternion(_q, 'XYZ');
  // The same turn can come out as (x ~ pi, y, z ~ pi): use the equivalent small-tilt form, so the prop is read as
  // standing (solidProps treats a large x/z as tipped over).
  if (Math.abs(_e.x) > Math.PI / 2) {
    return [_e.x - Math.sign(_e.x) * Math.PI, Math.PI - _e.y, _e.z - Math.sign(_e.z) * Math.PI];
  }
  return [_e.x, _e.y, _e.z];
}

/** Work out the whole dressing: paths, vents, placements. Pure apart from reading the terrain and the road. */
export function planMoundDressing(): MoundPlan {
  const { site, summit, runUp, leapClear, antDoors } = OBSERVATORY;
  const road = (trails().find((t) => t.id === 'trail/anthill-road')?.points ?? []) as readonly Pt[];

  /** Is (x, z) clear of everything the rules name? `pad` widens the keep-out (a path's half width, a prop's radius). */
  const clear = (x: number, z: number, pad = 0): boolean => {
    if (x < site.minX + 2 || x > site.maxX - 2 || z < site.minZ + 2 || z > site.maxZ - 2) return false;
    const m = MOUND_CLEAR.leapMargin + pad;
    if (x > leapClear.minX - m && x < leapClear.maxX + m && z > leapClear.minZ - m && z < leapClear.maxZ + m) return false;
    if (distToLine([[runUp.from.x, runUp.from.z], [runUp.to.x, runUp.to.z]], x, z) < MOUND_CLEAR.runUp + pad) return false;
    if (road.length > 1 && distToLine(road, x, z) < MOUND_CLEAR.road + pad + 0.5) return false;
    for (const d of antDoors) if (Math.hypot(x - d.x, z - d.z) < MOUND_CLEAR.door + pad + 1) return false;
    return true;
  };
  /** The doors' own ant lines run 13 m straight out of each door: keep scatter off that corridor (and off the door). */
  const offDoorLine = (x: number, z: number, along = 15, half = 3): boolean => {
    for (const d of antDoors) {
      const sn = Math.sin(d.yaw), cs = Math.cos(d.yaw);
      const out = (x - d.x) * sn + (z - d.z) * cs;
      const lat = (x - d.x) * cs - (z - d.z) * sn;
      if (out > -5 && out < along && Math.abs(lat) < half) return false;
    }
    return true;
  };

  // ---- the paths ----------------------------------------------------------------------------------------------
  /** Where each door's paths gather: 14 m out, past the end of the door's own ant line. */
  const meet = antDoors.map((d) => ({ x: d.x + Math.sin(d.yaw) * 14, z: d.z + Math.cos(d.yaw) * 14 }));
  const raw: { id: string; pts: Pt[]; width: number }[] = [];

  // Spirals: from high on the mound round the flank to the meeting point. `sweep` is the angle swung round the summit
  // (its sign picks the way round), `r0` where the path starts.
  const spirals: { door: number; sweep: number; r0: number; width: number; seed: number }[] = [
    { door: 0, sweep: -0.75, r0: 54, width: 0.9, seed: 1 },
    { door: 0, sweep: 0.5, r0: 60, width: 0.75, seed: 2 },
    { door: 1, sweep: 0.95, r0: 56, width: 0.9, seed: 3 },
    { door: 1, sweep: -0.8, r0: 62, width: 0.75, seed: 4 },
    { door: 2, sweep: 0.85, r0: 55, width: 0.9, seed: 5 },
    { door: 2, sweep: -0.9, r0: 60, width: 0.75, seed: 6 },
  ];
  for (const s of spirals) {
    const e = meet[s.door];
    const rE = Math.hypot(e.x - summit.x, e.z - summit.z);
    const aE = Math.atan2(e.z - summit.z, e.x - summit.x);
    const arc = Math.abs(s.sweep) * ((s.r0 + rE) / 2) + (rE - s.r0);
    const n = Math.max(8, Math.ceil(arc / 3));
    const pts: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const r = s.r0 + (rE - s.r0) * t + Math.sin(t * 11 + s.seed) * 1.6 * Math.sin(Math.PI * t);
      const a = aE + s.sweep * (1 - t) + Math.sin(t * 7 + s.seed * 2) * 0.03 * Math.sin(Math.PI * t);
      pts.push([summit.x + Math.cos(a) * r, summit.z + Math.sin(a) * r]);
    }
    raw.push({ id: `spiral-${s.door}-${s.seed}`, pts: resample(pts, 1.5), width: s.width });
  }
  // The sugar-store trail, carried on from the site's north-west corner to the north door.
  {
    const e = meet[0];
    const guide: Pt[] = [[site.minX + 5, site.minZ + 1.5], [site.minX + 8, 48], [1136, 61], [1148, 69], [e.x, e.z]];
    const pts: Pt[] = [];
    resample(guide, 3).forEach(([x, z], i, a) => {
      const w = Math.sin(i * 1.3) * 0.8 * Math.sin((Math.PI * i) / (a.length - 1));
      pts.push([x + w * 0.7, z - w * 0.7]);
    });
    raw.push({ id: 'sugar-trail', pts: resample(pts, 1.5), width: 0.8 });
  }

  const paths: MoundPath[] = raw.map((r) => {
    const runs: Pt[][] = [];
    let cur: Pt[] = [];
    for (const [x, z] of r.pts) {
      if (clear(x, z, r.width / 2)) cur.push([x, z]);
      else { if (cur.length >= 4) runs.push(cur); cur = []; }
    }
    if (cur.length >= 4) runs.push(cur);
    return { id: r.id, runs, width: r.width };
  });
  /** Distance from a point to the nearest path run (a sample 1.5 m apart, so measure to the polyline). */
  const pathDist = (x: number, z: number): number => {
    let best = Infinity;
    for (const p of paths) for (const run of p.runs) best = Math.min(best, distToLine(run, x, z));
    return best;
  };

  // ---- the placements -----------------------------------------------------------------------------------------
  const out: StaticPrefabPlacement[] = [];
  const have = (id: string): boolean => !!getPrefab(id);
  const counts: Record<string, number> = {};
  const put = (p: StaticPrefabPlacement): void => {
    if (!have(p.id)) return;
    out.push(p);
    counts[p.id] = (counts[p.id] ?? 0) + 1;
  };
  const sink = (x: number, z: number, r: number): number => {
    const [gx, gz] = gradient(x, z);
    return heightAt(x, z) - 0.04 - Math.min(0.5, r * Math.hypot(gx, gz) * 0.35);
  };

  // Ants: groups of three to five along every run, about every 10 m, walking down to the door or back up it.
  let g = 0;
  for (const p of paths) {
    for (const run of p.runs) {
      for (let i = 2; i < run.length - 5; i += 6 + (g % 2)) {
        const down = hash(g, 3) < 0.55;
        const n = 3 + Math.floor(hash(g, 4) * 3);
        for (let k = 0; k < n; k++) {
          const j = Math.min(run.length - 2, i + k);
          const [ax, az] = run[j], [bx, bz] = run[j + 1];
          const lat = (hash(g * 8 + k, 5) - 0.5) * p.width * 0.6;
          const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
          const x = ax - (dz / l) * lat, z = az + (dx / l) * lat;
          const yaw = Math.atan2(down ? dx : -dx, down ? dz : -dz) + (hash(g * 8 + k, 6) - 0.5) * 0.3;
          put({ id: 'rootwell-ant', x, y: heightAt(x, z), z, yaw, scale: 3 });
        }
        g++;
      }
      // A dropped cube about every 28 m, off to the side of the line.
      for (let i = 9; i < run.length; i += 19 + (g % 3) * 3) {
        const [x0, z0] = run[i], [x1, z1] = run[Math.max(0, i - 1)];
        const dx = x0 - x1, dz = z0 - z1, l = Math.hypot(dx, dz) || 1;
        const lat = (hash(i, 7) - 0.5) * p.width * 0.8;
        const x = x0 - (dz / l) * lat, z = z0 + (dx / l) * lat;
        const yaw = hash(i, 8) * Math.PI * 2;
        put({ id: 'sugar-cube', x, y: sink(x, z, 0.2), z, yaw, rot: tilted(x, z, yaw, 0.7), scale: 1.4 });
        g++;
      }
    }
  }

  // Vents and grit: some near each door, the rest scattered over the flank. None on a path.
  const vents: { x: number; z: number }[] = [];
  const tryVent = (x: number, z: number, salt: number): boolean => {
    if (!clear(x, z, 1.2) || !offDoorLine(x, z, 16, 4.5) || pathDist(x, z) < 2.4) return false;
    if (vents.some((v) => Math.hypot(v.x - x, v.z - z) < 9)) return false;
    const [gx, gz] = gradient(x, z);
    if (Math.hypot(gx, gz) > 0.62) return false;
    const yaw = hash(salt, 11) * Math.PI * 2;
    const sc = 1 + hash(salt, 12) * 0.5;
    vents.push({ x, z });
    put({ id: 'ant-vent-hole', x, y: sink(x, z, 0.6 * sc), z, yaw, rot: tilted(x, z, yaw, 0.8), scale: sc });
    // Grit heaps downhill of it (or to the east on flat ground), one or two.
    const gl = Math.hypot(gx, gz);
    const ux = gl > 0.02 ? -gx / gl : 1, uz = gl > 0.02 ? -gz / gl : 0;
    const heaps = 1 + (hash(salt, 13) > 0.5 ? 1 : 0);
    for (let h = 0; h < heaps; h++) {
      const dist = 1.5 + h * 0.8 + hash(salt * 4 + h, 14) * 0.6;
      const side = (h ? 1 : -1) * (0.3 + hash(salt * 4 + h, 15) * 0.7);
      const hx = x + ux * dist - uz * side, hz = z + uz * dist + ux * side;
      if (!clear(hx, hz, 0.5) || pathDist(hx, hz) < 1.2) continue;
      const hy = hash(salt * 4 + h, 16) * Math.PI * 2;
      const hs = 1 + hash(salt * 4 + h, 17) * 0.5;
      put({ id: 'grit-heap', x: hx, y: sink(hx, hz, 0.4 * hs), z: hz, yaw: hy, rot: tilted(hx, hz, hy, 0.8), scale: hs });
    }
    return true;
  };
  // Near the doors: 3 each, 7 to 22 m from a door, to the sides of its ant line.
  let salt = 100;
  for (const d of antDoors) {
    let placed = 0;
    for (let k = 0; k < 80 && placed < 3; k++, salt++) {
      const a = hash(salt, 20) * Math.PI * 2, r = 8 + hash(salt, 21) * 14;
      if (tryVent(d.x + Math.cos(a) * r, d.z + Math.sin(a) * r, salt)) placed++;
    }
  }
  // Across the flank: ring by ring from 46 to 112 m out from the summit.
  for (let k = 0; k < 600 && vents.length < 17; k++, salt++) {
    const a = hash(salt, 22) * Math.PI * 2, r = 46 + hash(salt, 23) * 66;
    tryVent(summit.x + Math.cos(a) * r, summit.z + Math.sin(a) * r, salt);
  }

  // Low flank: tufts and stones, thickest at the foot, thinning upward to nothing on the clean upper earth.
  const lowR0 = 66, lowR1 = 119;
  let tufts = 0, rocks = 0;
  const spread = (want: number, id: string, density: (r: number) => number, scale: (s: number) => number, base: number): void => {
    let made = 0;
    for (let k = 0; k < want * 40 && made < want; k++) {
      const a = hash(k, base) * Math.PI * 2, r = lowR0 - 8 + hash(k, base + 1) * (lowR1 - lowR0 + 8);
      if (hash(k, base + 2) > density(r)) continue;
      const x = summit.x + Math.cos(a) * r, z = summit.z + Math.sin(a) * r;
      if (!clear(x, z, 0.5) || !offDoorLine(x, z, 15, 2.2) || pathDist(x, z) < 0.9) continue;
      if (vents.some((v) => Math.hypot(v.x - x, v.z - z) < 1.8)) continue;
      const yaw = hash(k, base + 3) * Math.PI * 2;
      const sc = scale(hash(k, base + 4));
      if (id === 'grass-tuft') { put({ id, x, y: heightAt(x, z) - 0.03, z, yaw, scale: sc }); tufts++; }
      else { put({ id, x, y: sink(x, z, 0.4 * sc), z, yaw, rot: tilted(x, z, yaw, 0.9), scale: sc }); rocks++; }
      made++;
    }
  };
  const thin = (r: number): number => Math.max(0, Math.min(1, (r - lowR0 + 8) / 40)) ** 1.4;
  spread(160, 'grass-tuft', thin, (s) => 1.5 + s * 1.5, 200);
  spread(26, 'garden-rock', (r) => thin(r) * 0.9, (s) => 0.8 + s * 0.9, 300);
  void tufts; void rocks;

  return { paths, vents, placements: out, counts };
}

/** A draped strip along each run: one mesh for the whole network, a hair narrower at the ends of every run. */
function pathMesh(paths: readonly MoundPath[], color: number): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const p of paths) {
    for (const run of p.runs) {
      const base = pos.length / 3;
      run.forEach(([x, z], i) => {
        const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const taper = Math.min(1, 0.35 + Math.min(i, run.length - 1 - i) * 0.2);
        const half = (p.width * taper * (0.85 + 0.3 * Math.abs(Math.sin(i * 0.9 + base)))) / 2;
        for (const sgn of [-1, 1]) {
          const px = x + (-dz / l) * half * sgn, pz = z + (dx / l) * half * sgn;
          pos.push(px, heightAt(px, pz) + 0.05, pz);
        }
        if (i > 0) { const k = pos.length / 3 - 4; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, flatLayer(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), LAYER.decal));
  mesh.name = 'ant-paths';
  return mesh;
}

/** Static dressing on the mound's flanks: the stones and grit heaps get colliders, the ants, paths and tufts do not. */
export function buildMoundDressing(scene: THREE.Scene, boxes: Box[]): void {
  const plan = planMoundDressing();
  const group = new THREE.Group();
  group.name = 'mound-dressing';
  group.add(pathMesh(plan.paths, 0xa98458));
  if (plan.placements.length) group.add(buildStaticCells(plan.placements, { lights: false, name: 'mound-dressing-props' }));
  // Stones and grit heaps lie on the slope, tipped to follow it (more than solidProps reads as "tipped over"): they are
  // still solid where they sit, so give them their collider as if upright.
  for (const p of plan.placements) {
    if (p.id !== 'garden-rock' && p.id !== 'grit-heap') continue;
    boxes.push(...propColliders({ id: p.id, x: p.x, y: p.y ?? heightAt(p.x, p.z), z: p.z, yaw: p.rot ? p.rot[1] : (p.yaw ?? 0), scale: p.scale ?? 1 }));
  }
  scene.add(group);
}
