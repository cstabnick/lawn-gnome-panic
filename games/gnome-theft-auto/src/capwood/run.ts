// The Capwood Run's dressing (E14, site `rally-route`): the road surface, start paddock and pavilion, finish arch,
// stage flags, the Cap-water ford pools and their signs, story vignettes and the rally marshal. Route geometry:
// raceTrack/defs/capwoodRun.ts; the plan (props, signs, vignettes, residents): capwood/runPlan.ts.
import * as THREE from 'three';
import { flatLayer, LAYER } from '@lawn/depth';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { createAmbientGnomes } from '../ambientGnomes';
import { buildStaticCells } from '../cull';
import type { Area, AreaDeps } from '../dirtCountry/types';
import { buildSignText } from '../pardonlin/town';
import { propFootprint } from '../pardonlin/plan';
import { boundsOf } from '../pardonlin/layout';
import { buildDirtTrackSurface } from '../raceTrack/trackMesh';
import type { Track, TrackFord } from '../raceTrack/trackDef';
import { TRACKS } from '../raceTrack/tracks';
import { playAt } from '../sound';
import { heightAt, normalAt, waterAt } from '../terrain';
import type { Blip, Box, World } from '../types';
import { runPlan } from './runPlan';

/** The start paddock's centre, for the blip and the crowd murmur. */
const PADDOCK = { x: 90, z: -760 } as const;
const MURMUR_RANGE = 60;
const BURBLE_RANGE = 40;
const CAP_WATER = 0x9cc0a8;
const FOAM = 0xe8ecd8;
const BED = 0x4a4026;
/** Above the water's 'decal' layer (6): the foam line. */
const FOAM_LAYER = 7;

/** A small tileable texture of slow lighter streaks and foam flecks, for the Cap-water's drift (streaks run along u). */
function rippleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rnd = mulberry32(0x91);
    ctx.fillStyle = '#d9e2bf';
    ctx.fillRect(0, 0, 128, 128);
    // Soft darker eddies, then thin pale wavy glints (wrapped, so the tile repeats).
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(70,95,50,0.16)';
      ctx.beginPath(); ctx.ellipse(rnd() * 128, rnd() * 128, 10 + rnd() * 14, 3 + rnd() * 4, 0, 0, 6.3); ctx.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 128, y = rnd() * 128, len = 12 + rnd() * 26, bend = (rnd() - 0.5) * 8;
      ctx.strokeStyle = rnd() < 0.7 ? 'rgba(255,255,245,0.8)' : 'rgba(60,85,45,0.35)';
      ctx.lineWidth = 1 + rnd() * 1.5;
      for (const ox of [-128, 0, 128]) {
        ctx.beginPath(); ctx.moveTo(x + ox, y); ctx.quadraticCurveTo(x + ox + len / 2, y + bend, x + ox + len, y); ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A soft-edged strip texture (opaque core, clear edges across u) for the stream bed. */
function bedTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 4;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The sheet's half-width on one side at distance `s`: the road plus a bulge that is 0 at the ford's ends, with seeded wobble. */
interface FordShape { surface: number; extent: (side: -1 | 1, s: number) => number }

function fordShape(track: Track, ford: TrackFord): FordShape {
  const rnd = mulberry32(seedOf(ford.id));
  const hw = track.def.width / 2 + 0.6;
  const over = [2.2 + rnd() * 0.8, 2.2 + rnd() * 0.8];
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const c = track.frame(ford.s, 0);
  const surface = waterAt(c.x, c.z)?.surface ?? heightAt(c.x, c.z);
  return {
    surface,
    extent(side, s) {
      const k = side < 0 ? 0 : 1;
      const t = Math.min(1, Math.max(-1, (s - ford.s) / (ford.len / 2)));
      const bulge = Math.pow(Math.max(0, 1 - t * t), 0.8);
      const wobble = 0.35 * Math.sin(s * 0.55 + ph[k * 2]) + 0.2 * Math.sin(s * 1.35 + ph[k * 2 + 1]);
      const pinch = 1 - 0.4 * smooth(0.8, 1, Math.abs(t));
      return hw * pinch + over[k] * bulge + wobble * (0.3 + 0.7 * bulge);
    },
  };
}

/** One ford's water: a sheet cut to the road plus a curved overflow (flow scrolls across the road), and a broken foam line round it. */
function buildFordPool(track: Track, ford: TrackFord, shape: FordShape, map: THREE.Texture): THREE.Object3D | null {
  const STEP = 0.75, NC = 20;
  const sA = ford.s - ford.len / 2 + 0.15, sB = ford.s + ford.len / 2 - 0.15;
  const rows = Math.ceil((sB - sA) / STEP);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const rowS = (i: number): number => sA + (sB - sA) * (i / rows);
  for (let i = 0; i <= rows; i++) {
    const s = rowS(i);
    const eL = shape.extent(-1, s), eR = shape.extent(1, s);
    for (let j = 0; j <= NC; j++) {
      const lat = -eL + (eL + eR) * (j / NC);
      const p = track.frame(s, lat);
      pos.push(p.x, shape.surface, p.z);
      uv.push(lat * 0.18, (s - ford.s) * 0.18);
    }
  }
  const W = NC + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < NC; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
      const mx = (pos[a * 3] + pos[b * 3] + pos[c * 3] + pos[d * 3]) / 4;
      const mz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2] + pos[d * 3 + 2]) / 4;
      if (!waterAt(mx, mz)?.ford) continue;
      idx.push(a, c, d, a, d, b);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({
    color: CAP_WATER, map, transparent: true, opacity: 0.7, roughness: 0.12, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide,
    emissive: 0x2c4224, emissiveIntensity: 0.8,
  });
  flatLayer(m, 'decal');
  const mesh = new THREE.Mesh(g, m);
  mesh.name = `capwood-run-ford-${ford.id}`;
  mesh.frustumCulled = true;

  // Foam: pale dashes along the outline (only where the water really stands there).
  const rnd = mulberry32(seedOf(ford.id) ^ 0x5eed);
  const fp: number[] = [], fi: number[] = [];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < rows; i++) {
      if (rnd() < 0.3) continue;
      const s0 = rowS(i), s1 = rowS(i + 1);
      const e0 = shape.extent(side, s0), e1 = shape.extent(side, s1);
      const q = [track.frame(s0, side * (e0 - 0.4)), track.frame(s0, side * (e0 + 0.3)), track.frame(s1, side * (e1 + 0.3)), track.frame(s1, side * (e1 - 0.4))];
      const mx = (q[0].x + q[2].x) / 2, mz = (q[0].z + q[2].z) / 2;
      if (!waterAt(mx, mz)?.ford) continue;
      const base = fp.length / 3;
      for (const p of q) fp.push(p.x, shape.surface, p.z);
      fi.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const group = new THREE.Group();
  group.name = `capwood-run-ford-group-${ford.id}`;
  group.add(mesh);
  if (fi.length) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    fg.setIndex(fi);
    fg.computeVertexNormals();
    const fm = flatLayer(new THREE.MeshStandardMaterial({
      color: FOAM, transparent: true, opacity: 0.7, roughness: 0.9, depthWrite: false, side: THREE.DoubleSide,
    }), FOAM_LAYER);
    const foam = new THREE.Mesh(fg, fm);
    foam.name = `capwood-run-ford-foam-${ford.id}`;
    group.add(foam);
  }
  return group;
}

/** One stream bed leaving a ford on one side: a meandering centre line with a width at each step. */
interface Channel { pts: { x: number; z: number; w: number; a: number; l: number }[]; side: -1 | 1; nx: number[]; nz: number[] }

function channelFor(track: Track, ford: TrackFord, side: -1 | 1, rnd: () => number): Channel {
  const L0 = 5.5, L1 = 21 + rnd() * 6;
  const phase = rnd() * 6.28, amp = 1.1 + rnd() * 0.8, w0 = 3.4 + rnd() * 1.0;
  // A stream is straight-ish across the road, not bent with it: lay it out in the ford's own axes (the road's frame steps between samples).
  const o = track.frame(ford.s, 0), q = track.frame(ford.s, 10);
  const ql = Math.hypot(q.x - o.x, q.z - o.z) || 1;
  const Lx = (q.x - o.x) / ql, Lz = (q.z - o.z) / ql;
  const pts: Channel['pts'] = [];
  for (let l = L0; l <= L1; l += 0.5) {
    const grow = smooth(L0, L0 + 8, l);
    const off = amp * grow * Math.sin((l - L0) * 0.3 + phase);
    const p = { x: o.x + Lx * side * l - Lz * off, z: o.z + Lz * side * l + Lx * off };
    const w = w0 * (1 + 0.15 * Math.sin(l * 0.7 + phase)) * (1 - 0.35 * smooth(L1 - 8, L1, l));
    pts.push({ x: p.x, z: p.z, w, a: 1 - smooth(L1 - 6, L1, l), l });
  }
  const nx: number[] = [], nz: number[] = [];
  pts.forEach((p, k) => {
    const q = pts[Math.min(pts.length - 1, k + 1)], o = pts[Math.max(0, k - 1)];
    let dx = q.x - o.x, dz = q.z - o.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    nx.push(-dz); nz.push(dx);
  });
  return { pts, side, nx, nz };
}

/** A strip draped on the ground along a channel: width scale `ws`, lift above the ground, alpha fading down the channel. */
function channelStrip(ch: Channel, ws: number, lift: number, flow: boolean): THREE.BufferGeometry {
  const COLS = 5;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  ch.pts.forEach((p, k) => {
    for (let c = 0; c < COLS; c++) {
      const u = c / (COLS - 1), e = u * 2 - 1;
      const x = p.x + ch.nx[k] * e * p.w * ws / 2, z = p.z + ch.nz[k] * e * p.w * ws / 2;
      const n = normalAt(x, z);
      pos.push(x, heightAt(x, z) + lift, z);
      nrm.push(n.x, n.y, n.z);
      uv.push(flow ? ch.side * p.l * 0.3 : u, flow ? u : p.l * 0.3);
      col.push(1, 1, 1, p.a);
    }
    if (k > 0) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = (k - 1) * COLS + c, b = a + COLS;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

interface FordDressing { shape: FordShape; channels: Channel[]; placements: StaticPrefabPlacement[] }

/** Everything round one ford that is not the sheet: stream beds, stepping stones across one, reeds and rocks on the banks. */
function planFord(track: Track, ford: TrackFord, avoid: { x: number; z: number }[]): FordDressing {
  const rnd = mulberry32(seedOf(ford.id) ^ 0xf0d);
  const shape = fordShape(track, ford);
  const channels = [channelFor(track, ford, -1, rnd), channelFor(track, ford, 1, rnd)];
  const placements: StaticPrefabPlacement[] = [];
  const free = (x: number, z: number): boolean => {
    const spot = track.locate(x, z, track.def.barrierOffset + 6);
    if (spot && Math.abs(spot.lat) < track.def.barrierOffset + 0.5) return false;
    return !avoid.some((a) => Math.hypot(a.x - x, a.z - z) < 2);
  };
  const put = (id: string, x: number, z: number, scale: number, yaw: number): void => {
    if (!free(x, z)) return;
    placements.push({ id, x, y: heightAt(x, z), z, yaw, scale });
    avoid.push({ x, z });
  };
  // A walker's crossing off the carriageway on the north-west side: six slabs, irregular, over the stream bed.
  const n = 6;
  for (let i = 0; i < n; i++) {
    const s = ford.s - 5.6 + i * 2.2 + (rnd() - 0.5) * 0.7;
    const p = track.frame(s, -(9.3 + (rnd() - 0.5) * 0.9));
    put('stepping-stone', p.x, p.z, 0.9 + rnd() * 0.3, rnd() * 6.28);
  }
  // Reeds and rocks along both banks.
  for (const ch of channels) {
    ch.pts.forEach((p, k) => {
      if (k % 6 !== 2 || p.l < 8) return;
      for (const e of [-1, 1]) {
        if (rnd() < 0.2) continue;
        const d = p.w / 2 + 0.3 + rnd() * 0.7;
        const x = p.x + ch.nx[k] * e * d, z = p.z + ch.nz[k] * e * d;
        const r = rnd();
        if (r < 0.15) put('garden-rock', x, z, 0.7 + rnd() * 0.4, rnd() * 6.28);
        else if (r < 0.6) put('reed-clump', x, z, 0.9 + rnd() * 0.4, rnd() * 6.28);
        else put('reed-bed', x, z, 0.8 + rnd() * 0.3, rnd() * 6.28);
      }
    });
  }
  return { shape, channels, placements };
}

export function createCapwoodRunDressing(scene: THREE.Scene, world: World, deps: AreaDeps): Area {
  void deps;
  const track = TRACKS['capwood-run'];
  buildDirtTrackSurface(scene, track, { prefix: 'capwood-run' });

  const plan = runPlan(track);
  const placements: StaticPrefabPlacement[] = [];
  const boxes: Box[] = world.boxes;
  for (const p of plan.props) {
    const ground = heightAt(p.x, p.z);
    placements.push({ id: p.id, x: p.x, y: ground + (p.y ?? 0), z: p.z, yaw: p.yaw ?? 0, rot: p.rot, scale: p.scale, tint: p.tint, trim: p.trim });
    const f = propFootprint(p);
    if (f && p.solid) {
      const r = boundsOf(f);
      boxes.push('r' in p.solid ? { ...r, h: ground + p.solid.h, shape: 'round' } : { ...r, h: ground + p.solid.h });
    }
  }
  for (const s of plan.solids) {
    const ground = heightAt(s.x, s.z);
    if ('r' in s) boxes.push({ minX: s.x - s.r, maxX: s.x + s.r, minZ: s.z - s.r, maxZ: s.z + s.r, h: ground + s.h, shape: 'round' });
    else {
      const r = boundsOf({ x: s.x, z: s.z, w: s.w, d: s.d, yaw: s.yaw });
      boxes.push({ ...r, h: ground + s.h });
    }
  }
  const SIGN_PREFAB = { menu: 'euro-chalkboard-sign', poster: 'euro-poster-board', street: 'euro-street-sign' } as const;
  for (const s of plan.signs) {
    if (s.kind !== 'menu' && s.kind !== 'poster' && s.kind !== 'street') continue;
    const ground = heightAt(s.x, s.z);
    placements.push({ id: SIGN_PREFAB[s.kind], x: s.x, y: ground, z: s.z, yaw: s.yaw });
    boxes.push({ minX: s.x - 0.15, maxX: s.x + 0.15, minZ: s.z - 0.15, maxZ: s.z + 0.15, h: ground + 2, shape: 'round' });
  }
  // Round each ford: stream beds, a stepping-stone crossing, reeds and rocks (kept 2 m clear of the plan's props and signs).
  const fords = track.def.fords ?? [];
  const avoid = [...plan.props, ...plan.signs].map((p) => ({ x: p.x, z: p.z }));
  const fordDress = fords.map((f) => planFord(track, f, avoid));
  for (const d of fordDress) placements.push(...d.placements);
  scene.add(buildStaticCells(placements, { lights: false, name: 'capwood-run' }));
  if (plan.signs.length) {
    const text = buildSignText(plan.signs);
    text.name = 'capwood-run-sign-text';
    scene.add(text);
  }

  // Cap-water: a sheet and foam per ford, and the wet stream bed leaving each side of it.
  const ripples: THREE.CanvasTexture[] = [];
  const bedMap = bedTexture();
  fords.forEach((f, k) => {
    const ripple = rippleTexture();
    ripples.push(ripple);
    const pool = buildFordPool(track, f, fordDress[k].shape, ripple);
    if (pool) scene.add(pool);
    for (const ch of fordDress[k].channels) {
      const bed = new THREE.Mesh(channelStrip(ch, 1, 0.1, false), flatLayer(new THREE.MeshStandardMaterial({
        color: BED, map: bedMap, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide,
      }), LAYER.area));
      bed.name = `capwood-run-ford-bed-${f.id}`;
      const rill = new THREE.Mesh(channelStrip(ch, 0.5, 0.13, true), flatLayer(new THREE.MeshStandardMaterial({
        color: CAP_WATER, map: ripple, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, roughness: 0.2, side: THREE.DoubleSide,
        emissive: 0x2c4224, emissiveIntensity: 0.4,
      }), LAYER.marking));
      rill.name = `capwood-run-ford-rill-${f.id}`;
      scene.add(bed, rill);
    }
  });
  const fordCentres = fords.map((f) => track.frame(f.s, 0));

  const people = createAmbientGnomes(scene, plan.residents);
  let murmur = 0;
  let burble = 0;
  let clock = 0;
  const blip: Blip = { x: PADDOCK.x, z: PADDOCK.z, color: '#ff7a00', label: 'the Capwood Run', kind: 'speedway' };

  return {
    update(dt, px, pz) {
      clock += dt;
      // The stream runs across the road (+lat), so the streaks slide towards +u.
      for (const r of ripples) r.offset.set(1 - ((clock * 0.04) % 1), 0);
      people.update(dt, px, pz);
      murmur -= dt;
      if (murmur <= 0 && Math.hypot(px - PADDOCK.x, pz - PADDOCK.z) < MURMUR_RANGE) {
        playAt('crowd-murmur', PADDOCK);
        murmur = 3;
      }
      burble -= dt;
      if (burble <= 0) {
        for (const c of fordCentres) {
          if (Math.hypot(px - c.x, pz - c.z) < BURBLE_RANGE) { playAt('water-lap', c); burble = 2.5; break; }
        }
      }
    },
    blips: () => [blip],
  };
}
