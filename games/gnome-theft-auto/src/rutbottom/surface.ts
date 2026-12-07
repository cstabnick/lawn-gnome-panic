// The Rutbottom Dirt Bowl's surface (FX14 B10): ruts and tyre lines along the racing line, darker mud and puddle sheens in
// the lap's low points (Mudguard Dip first), a painted lip line at each jump and loose clods on the shoulders. All draped
// on the road (drapedRibbon rides the same ground as the road ribbon) and on draw layers; nothing here is solid.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { TRACKS } from '../raceTrack/tracks';
import { drapedRibbon } from '../terrain/terrainMesh';
import { heightAt } from '../terrain/terrain';
import { jumpLips } from './plan';
import { PIT_GAP } from './spots';

const T = TRACKS.rutbottom;
type Pt = [number, number];

/** A small deterministic random stream (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addMerged(scene: THREE.Scene, name: string, geos: THREE.BufferGeometry[], mat: THREE.Material): void {
  if (!geos.length) return;
  let n = 0;
  for (const g of geos) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  const idx: number[] = [];
  let at = 0;
  for (const g of geos) {
    const p = g.getAttribute('position'), q = g.getAttribute('normal');
    pos.set(p.array as ArrayLike<number>, at * 3);
    nrm.set(q.array as ArrayLike<number>, at * 3);
    const gi = g.getIndex();
    if (gi) for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + at);
    at += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setIndex(idx);
  const mesh = new THREE.Mesh(out, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

const decalMat = (color: number, layer: number, rough = 1, metal = 0): THREE.MeshStandardMaterial =>
  flatLayer(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }), layer);

/** Points of lane `lat` from lap distance s0 to s1 every `step` m, wobbling a little (sideways amplitude `wob`). */
function lanePts(s0: number, s1: number, lat: number, wob: number, phase: number, step = 2): Pt[] {
  const pts: Pt[] = [];
  for (let s = s0; s <= s1 + 1e-6; s += step) {
    const l = lat + Math.sin(s * 0.11 + phase) * wob + Math.sin(s * 0.047 + phase * 2.3) * wob * 0.6;
    const p = T.frame(s, l);
    pts.push([p.x, p.z]);
  }
  return pts;
}

/** The lap distances (centre line) of the lowest points of the lap: Mudguard Dip first, then the deepest troughs. */
export function lowPoints(): number[] {
  const L = T.length();
  const dip = T.locate(1228, -705, 60);
  const out: number[] = dip ? [dip.s] : [];
  const h: number[] = [];
  for (let s = 0; s < L; s += 4) { const p = T.frame(s, 0); h.push(heightAt(p.x, p.z)); }
  const order = h.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const gap = (a: number, b: number): number => { const d = Math.abs(a - b); return Math.min(d, L - d); };
  for (const [, i] of order) {
    if (out.length >= 4) break;
    const s = i * 4;
    // A real trough: lower than the road 12 m either side of it.
    if (h[(i + 3) % h.length] > h[i] + 0.15 && h[(i - 3 + h.length) % h.length] > h[i] + 0.15 && out.every((o) => gap(o, s) > 90)) out.push(s);
  }
  return out;
}

/** Ruts, tyre lines, mud, puddles and lip lines into the scene; returns the clods to merge with the bowl's static props. */
export function buildBowlSurface(scene: THREE.Scene): StaticPrefabPlacement[] {
  const L = T.length();
  const R = rng(0xd1273b);
  const half = T.def.width / 2;
  const jumpS = jumpLips().map((j) => j.s);
  const nearJump = (s: number, pad: number): boolean => jumpS.some((j) => Math.abs(s - j) < pad);
  const lows = lowPoints();

  // Ruts: two dark runs on the racing line, then fainter tyre lines out on the road's edges. Broken runs, gaps between.
  const ruts: THREE.BufferGeometry[] = [];
  const tyres: THREE.BufferGeometry[] = [];
  for (const [lat, width, sink, wob] of [[-1.2, 0.35, ruts, 0.12], [1.2, 0.35, ruts, 0.12], [-3.7, 0.22, tyres, 0.3], [3.9, 0.22, tyres, 0.3], [0.1, 0.18, tyres, 0.5]] as const) {
    let s = R() * 20;
    while (s < L - 6) {
      const len = 20 + R() * 20;
      const a = s, b = Math.min(L - 2, s + len);
      // Stay off the jump lips (their line is painted there) and out of the pit gap's bend.
      if (!nearJump((a + b) / 2, len / 2 + 2)) sink.push(drapedRibbon(lanePts(a, b, lat, wob, R() * 6), width, 0.14));
      s = b + 8 + R() * 14;
    }
  }
  addMerged(scene, 'rutbottom-ruts', ruts, decalMat(0x4a3724, LAYER.decal));
  addMerged(scene, 'rutbottom-tyres', tyres, decalMat(0x6d5238, LAYER.decal));

  // Mud: a wide dark wet patch round each low point (below the ruts), with puddles whose sheen catches the sky.
  const mud: THREE.BufferGeometry[] = [];
  const puddles: THREE.BufferGeometry[] = [];
  lows.forEach((s, k) => {
    const len = k === 0 ? 34 : 22;
    mud.push(drapedRibbon(lanePts(s - len / 2, s + len / 2, 0, 0.8, k * 1.7), k === 0 ? 8.6 : 6.4, 0.12));
    const n = k === 0 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const ps = s + (i - (n - 1) / 2) * 9 + (R() - 0.5) * 3;
      puddles.push(drapedRibbon(lanePts(ps - 3, ps + 3, (R() - 0.5) * 2.2, 0.15, R() * 5, 1.5), 1.7 + R() * 0.8, 0.13));
    }
  });
  addMerged(scene, 'rutbottom-mud', mud, flatLayer(new THREE.MeshStandardMaterial({ color: 0x4d3a28, roughness: 0.75 }), LAYER.marking));
  addMerged(scene, 'rutbottom-puddles', puddles, decalMat(0x2a2118, LAYER.decal, 0.12, 0.2));

  // Lip lines: a painted white line across the road at each jump's lip, read at run time from the track's def.
  const lips: THREE.BufferGeometry[] = [];
  for (const j of jumpLips()) {
    const a = T.frame(j.s, -half), b = T.frame(j.s, half);
    lips.push(drapedRibbon([[a.x, a.z], [(a.x + b.x) / 2, (a.z + b.z) / 2], [b.x, b.z]], 0.4, 0.16));
  }
  addMerged(scene, 'rutbottom-lips', lips, decalMat(0xf2efe6, LAYER.marker));

  // Clods: 200 thrown about the shoulders and run-off, never the centre 6 m, thicker on the outside of the corners.
  const clods: StaticPrefabPlacement[] = [];
  if (!getPrefab('mud-clod')) return clods;
  const pitGap = (s: number): boolean => s > PIT_GAP.from - 4 && s < PIT_GAP.to + 4;
  for (let tries = 0; clods.length < 200 && tries < 2000; tries++) {
    const s = R() * L;
    if (pitGap(s)) continue;
    const curv = T.sampleAt(s).curv;
    const bend = Math.min(1, Math.abs(curv) * 90);
    // The outside of a left-hander (curv > 0) is the -n side.
    const side = R() < 0.5 + 0.35 * bend * (curv > 0 ? -1 : 1) ? 1 : -1;
    if (R() > 0.5 + bend * 0.5 && tries % 3 === 0) continue;
    const lat = side * (3.2 + R() * 6);
    const p = T.frame(s, lat);
    clods.push({ id: 'mud-clod', x: p.x, y: heightAt(p.x, p.z), z: p.z, yaw: R() * Math.PI * 2, scale: 0.8 + R() * 0.9 });
  }
  return clods;
}
