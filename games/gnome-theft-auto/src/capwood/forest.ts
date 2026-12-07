// Capwood, the toadstool forest (E14, site `toadstool-forest`): giant toadstools, glowing caps at night, spores,
// the Great Ring, Warden Chanterelle Stook's stalk hut, signs, story vignettes and the forest's sounds.
// The placements are plain data in forestPlan.ts; this file turns them into merged cells, colliders, glow and life.
import * as THREE from 'three';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { flatLayer } from '@lawn/depth';
import { createAmbientGnomes } from '../npc/ambientGnomes';
import { roundBox } from '../vehicle/collide';
import { buildStaticCells } from '../engine/cull';
import type { Area, AreaDeps } from '../dirtCountry/types';
import { homeOf, registerHome } from '../homes/data';
import { buildSignText } from '../pardonlin/town';
import { playAt } from '../sound';
import { heightAt } from '../terrain/terrain';
import type { Blip, World } from '../types';
import { nearTrack } from '../raceTrack/tracks';
import { CAPWOOD_PLAN, CLEARINGS, FOREST_CENTRE, FOREST_FLOOR, FOREST_RECT, HUT_COLLIDER, RING_R, RING_TOADSTOOLS, WARDEN_DOOR } from './forestPlan';
import { GREAT_RING, WARDEN_HUT } from './spots';
import { softPointsMaterial } from '../weather/render';

/** The player is "in the forest" inside the site rectangle grown by this much (m). */
const SPORE_MARGIN = 30;
/** Nothing heavy runs when the player is farther than this from the site centre (m). */
const FAR = 400;
const SPORE_COUNT = 240;
const SPORE_BOX = 60;
const SPORE_HEIGHT = 10;
/** Sounds play only when the player is within this of a spot (m). */
const SOUND_RANGE = 60;
const GLOW_PALE = new THREE.Color(0xffe9a0);
const MIST_COUNT = 10;
const MIST_NIGHT = new THREE.Color(0x4a5a78);

/** Cap geometry per prefab, for the night glow under each cap: height of the cap's centre above the ground, its radius and half height. */
const CAP_SHELL: Record<string, { y: number; r: number; ry: number }> = {
  'capwood-toadstool-tall': { y: 9, r: 4.5, ry: 1.89 },
  'capwood-toadstool-squat': { y: 2.6, r: 3.2, ry: 0.64 },
};

interface SoundSpot { id: string; x: number; z: number; sound: string; when: 'day' | 'night' | 'any'; every: [number, number]; gain: number }

const SOUND_SPOTS: readonly SoundSpot[] = [
  { id: 'wind-high', x: 200, z: -1170, sound: 'wind-gust', when: 'any', every: [14, 26], gain: 0.5 },
  { id: 'drip', x: 215, z: -1105, sound: 'icicle-tink', when: 'any', every: [5, 11], gain: 0.5 },
  { id: 'birds-east', x: 320, z: -1215, sound: 'bird-song', when: 'day', every: [9, 18], gain: 0.7 },
  { id: 'birds-west', x: 140, z: -1230, sound: 'bird-chirp', when: 'day', every: [6, 13], gain: 0.7 },
  { id: 'crickets', x: 260, z: -1170, sound: 'cricket', when: 'night', every: [4, 9], gain: 0.7 },
  { id: 'owl-ring', x: 140, z: -1135, sound: 'owl', when: 'night', every: [14, 28], gain: 0.8 },
];

function mod(a: number, m: number): number { return ((a % m) + m) % m; }

/** Seeded lattice noise in 0..1 (smooth between lattice points), for mottled edges and litter. */
function hash2(ix: number, iz: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A soft round blob texture (white, alpha falling off to the edge), for mist and glow sprites. No canvas needed. */
function blobTexture(): THREE.DataTexture {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const d = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) * 2;
      const a = Math.max(0, 1 - d);
      const k = (j * n + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = 255;
      data[k + 3] = Math.round(255 * a * a * (3 - 2 * a));
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The Great Ring's fairy ring of grass: a thin annulus (about 1.5-2 m wide, r 11.6-13.4) of darker, lusher grass with a
 * mottled edge. Follows the ground, on the decal draw layer; the inside stays the lighter meadow.
 */
function fairyRing(): THREE.Mesh {
  const seg = 96, rad = 3;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const dark = new THREE.Color(0x2f5a24), lush = new THREE.Color(0x3f7030), c = new THREE.Color();
  for (let j = 0; j <= rad; j++) {
    const t = j / rad;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const n1 = vnoise(Math.cos(a) * 5 + 40, Math.sin(a) * 5 + 40), n2 = vnoise(Math.cos(a) * 9 + 90, Math.sin(a) * 9 + 90);
      const rIn = 11.55 + n1 * 0.4, rOut = 13.45 - n2 * 0.35;
      const r = rIn + (rOut - rIn) * t;
      const x = GREAT_RING.x + Math.cos(a) * r, z = GREAT_RING.z + Math.sin(a) * r;
      pos.push(x, heightAt(x, z) + 0.06, z);
      c.copy(dark).lerp(lush, vnoise(x * 0.9, z * 0.9));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rad; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i, b = j * seg + ((i + 1) % seg), cc = a + seg, d = b + seg;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, flatLayer(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 'decal'));
  m.name = 'capwood-fairy-ring';
  m.receiveShadow = true;
  return m;
}

/**
 * The forest floor: one draped mesh of moss and leaf litter over the FOREST_FLOOR patches. It is a single height
 * grid (so overlapping patches never z-fight), cut to a mottled edge, with vertex colours from moss through litter
 * to a lighter green at the rim. On the area draw layer, under the road and the decals.
 */
function forestFloor(): THREE.Mesh {
  const CELL = 2;
  const nx = Math.ceil((FOREST_RECT.maxX - FOREST_RECT.minX) / CELL), nz = Math.ceil((FOREST_RECT.maxZ - FOREST_RECT.minZ) / CELL);
  const infl = new Float32Array((nx + 1) * (nz + 1));
  const smooth = (e0: number, e1: number, v: number): number => {
    const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  // Coverage: 1 over the whole site, fading over the last ~13 m of the edge (mottled), and 0 in the clearings, inside
  // the Great Ring, the hut yard and a band along the road (so the road's own dirt shows).
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = FOREST_RECT.minX + i * CELL, z = FOREST_RECT.minZ + j * CELL;
      const n = vnoise(x * 0.12, z * 0.12) * 2 + vnoise(x * 0.4, z * 0.4) - 1.5;
      const edge = Math.min(x - FOREST_RECT.minX, FOREST_RECT.maxX - x, z - FOREST_RECT.minZ, FOREST_RECT.maxZ - z);
      let v = smooth(0, 13, edge + n * 4);
      for (const cl of CLEARINGS) v = Math.min(v, smooth(0, 5, Math.hypot(x - cl.x, z - cl.z) - cl.r + 1 + n * 2));
      v = Math.min(v, smooth(0, 3, Math.hypot(x - GREAT_RING.x, z - GREAT_RING.z) - 14.2));
      v = Math.min(v, smooth(0, 4, Math.hypot(x - WARDEN_HUT.x, z - WARDEN_HUT.z) - 12));
      if (v > 0 && nearTrack(x, z, 3)) v = 0;
      else if (v > 0 && nearTrack(x, z, 5)) v *= 0.5;
      infl[j * (nx + 1) + i] = v;
    }
  }
  const moss = new THREE.Color(0x3d5a2a), deep = new THREE.Color(0x4a6a32), litter = new THREE.Color(0x5e4b30), litter2 = new THREE.Color(0x6b5636), c = new THREE.Color();
  const remap = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const vert = (i: number, j: number): number => {
    const k = j * (nx + 1) + i;
    if (remap[k] >= 0) return remap[k];
    const x = FOREST_RECT.minX + i * CELL, z = FOREST_RECT.minZ + j * CELL;
    pos.push(x, heightAt(x, z) + 0.05, z);
    c.copy(moss).lerp(deep, vnoise(x * 0.25 + 7, z * 0.25 + 3));
    const lit = vnoise(x * 0.55 + 21, z * 0.55 + 5);
    if (lit > 0.45) c.lerp(vnoise(x * 0.3, z * 0.3 + 9) > 0.5 ? litter : litter2, Math.min(1, (lit - 0.45) * 3.5) * 0.85);
    col.push(c.r, c.g, c.b, Math.min(1, infl[k] * 1.6));
    return (remap[k] = pos.length / 3 - 1);
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = infl[j * (nx + 1) + i], b = infl[j * (nx + 1) + i + 1], cc = infl[(j + 1) * (nx + 1) + i], d = infl[(j + 1) * (nx + 1) + i + 1];
      if (Math.max(a, b, cc, d) < 0.02) continue;
      const va = vert(i, j), vb = vert(i + 1, j), vc = vert(i, j + 1), vd = vert(i + 1, j + 1);
      idx.push(va, vc, vb, vb, vc, vd);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Vertex alpha fades the patches into the meadow; transparent, so it sorts after the opaque ground and never writes depth.
  const m = new THREE.Mesh(g, flatLayer(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide }), 'area'));
  m.name = 'capwood-forest-floor';
  m.receiveShadow = true;
  return m;
}

export function createCapwoodForest(scene: THREE.Scene, world: World, deps: AreaDeps): Area {
  const root = new THREE.Group();
  root.name = 'capwood-forest';
  scene.add(root);

  // ---- Static prefabs, signs and colliders ----
  const placements: StaticPrefabPlacement[] = [];
  for (const p of CAPWOOD_PLAN.props) {
    const gy = heightAt(p.x, p.z);
    placements.push({ id: p.id, x: p.x, y: gy + (p.y ?? 0), z: p.z, yaw: p.yaw ?? 0, rot: p.rot, scale: p.scale, tint: p.tint, trim: p.trim });
    if (p.solid) {
      world.boxes.push('r' in p.solid
        ? roundBox(p.x, p.z, p.solid.r, gy + p.solid.h)
        : { minX: p.x - p.solid.w / 2, maxX: p.x + p.solid.w / 2, minZ: p.z - p.solid.d / 2, maxZ: p.z + p.solid.d / 2, h: gy + p.solid.h });
    }
  }
  placements.push({ id: 'toadstool-cottage', x: WARDEN_HUT.x, y: heightAt(WARDEN_HUT.x, WARDEN_HUT.z), z: WARDEN_HUT.z, yaw: WARDEN_HUT.yaw });
  world.boxes.push(roundBox(HUT_COLLIDER.x, HUT_COLLIDER.z, HUT_COLLIDER.r, heightAt(HUT_COLLIDER.x, HUT_COLLIDER.z) + HUT_COLLIDER.h));
  root.add(buildStaticCells(placements, { lights: false, name: 'capwood' }));
  if (CAPWOOD_PLAN.signs.length) root.add(buildSignText(CAPWOOD_PLAN.signs));

  const home = homeOf('chanterelle');
  if (home) registerHome({ ...home, door: [WARDEN_DOOR.x, WARDEN_DOOR.z, WARDEN_DOOR.yaw] });

  // ---- The forest floor: moss and leaf litter under the clumps ----
  root.add(forestFloor());

  // ---- Night glow: a faint emissive underside under every tall and squat cap (a thin lower shell in the cap's own
  // colour, barely paler), so the caps stay readable through it. No shells round the whole cap. ----
  const caps = CAPWOOD_PLAN.props.filter((p) => CAP_SHELL[p.id]);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glowMat, caps.length);
  glow.name = 'capwood-cap-glow';
  glow.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  caps.forEach((p, i) => {
    const c = CAP_SHELL[p.id];
    const s = p.scale ?? 1;
    pos.set(p.x, heightAt(p.x, p.z) + c.y * s, p.z);
    sc.set(c.r * s * 1.02, c.ry * s * 1.06, c.r * s * 1.02);
    glow.setMatrixAt(i, m4.compose(pos, q, sc));
    glow.setColorAt(i, col.set(p.tint ?? 0xc8382e).lerp(GLOW_PALE, 0.15));
  });
  glow.instanceMatrix.needsUpdate = true;
  if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
  root.add(glow);

  // ---- The Great Ring: a fairy ring of darker grass, a soft halo on each pale toadstool, a few glow sprites under it ----
  root.add(fairyRing());
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xb8ffc8, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  const halos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), haloMat, RING_TOADSTOOLS);
  halos.name = 'capwood-ring-halos';
  halos.frustumCulled = false;
  for (let k = 0; k < RING_TOADSTOOLS; k++) {
    const a = (k / RING_TOADSTOOLS) * Math.PI * 2;
    const x = GREAT_RING.x + Math.cos(a) * RING_R, z = GREAT_RING.z + Math.sin(a) * RING_R;
    halos.setMatrixAt(k, m4.compose(pos.set(x, heightAt(x, z) + 0.7, z), q, sc.set(0.6, 0.4, 0.6)));
  }
  halos.instanceMatrix.needsUpdate = true;
  root.add(halos);
  const blob = blobTexture();
  const ringGlowMat = new THREE.SpriteMaterial({ map: blob, color: 0xb8ffc8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGlow = new THREE.Group();
  ringGlow.name = 'capwood-ring-glow';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, r = k === 0 ? 0 : 6;
    const x = GREAT_RING.x + Math.cos(a) * r, z = GREAT_RING.z + Math.sin(a) * r;
    const sp = new THREE.Sprite(ringGlowMat);
    sp.position.set(x, heightAt(x, z) + 0.9, z);
    sp.scale.set(k === 0 ? 14 : 9, k === 0 ? 5 : 4, 1);
    ringGlow.add(sp);
  }
  ringGlow.visible = false;
  root.add(ringGlow);

  // ---- Mist: a few big soft sprites low in the core, a little denser at night ----
  const mistMat = new THREE.SpriteMaterial({ map: blob, color: 0xdfe8e0, transparent: true, opacity: 0.1, depthWrite: false });
  const mist = new THREE.Group();
  mist.name = 'capwood-mist';
  const mistPatches = FOREST_FLOOR
    .filter((p) => Math.hypot(p.x - FOREST_CENTRE.x, p.z - FOREST_CENTRE.z) < 90)
    .sort((a, b) => hash2(a.x * 7, a.z * 7) - hash2(b.x * 7, b.z * 7))
    .slice(0, MIST_COUNT);
  mistPatches.forEach((p, k) => {
    const sp = new THREE.Sprite(mistMat);
    sp.position.set(p.x, heightAt(p.x, p.z) + 1.6 + (k % 3) * 0.6, p.z);
    sp.scale.set(34 + (k % 4) * 6, 9, 1);
    mist.add(sp);
  });
  root.add(mist);

  // ---- Spores ----
  const sporePos = new Float32Array(SPORE_COUNT * 3);
  const base = new Float32Array(SPORE_COUNT * 3);
  const vel = new Float32Array(SPORE_COUNT * 3);
  for (let i = 0; i < SPORE_COUNT; i++) {
    // Deterministic scatter (golden-ratio steps), no Math.random: the same forest every run.
    const f = (k: number): number => mod(i * k + k * 0.37, 1);
    base[i * 3] = f(0.6180339) * SPORE_BOX;
    base[i * 3 + 1] = f(0.7548776) * SPORE_HEIGHT;
    base[i * 3 + 2] = f(0.5698402) * SPORE_BOX;
    vel[i * 3] = (f(0.3247179) - 0.5) * 0.6;
    vel[i * 3 + 1] = 0.25 + f(0.4655712) * 0.45;
    vel[i * 3 + 2] = (f(0.8191725) - 0.5) * 0.6;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  // Soft round motes (D58, weather/render.ts), still additive so they glow in the ring's shade.
  const sporeMat = softPointsMaterial(0xf3e6a0, 0.14, { opacity: 0.4, blending: THREE.AdditiveBlending, maxPx: 6, nearFade: [0.6, 2] });
  const spores = new THREE.Points(sporeGeo, sporeMat);
  spores.name = 'capwood-spores';
  spores.frustumCulled = false;
  spores.visible = false;
  root.add(spores);

  // ---- People ----
  const residents = createAmbientGnomes(scene, CAPWOOD_PLAN.residents);

  // ---- Sound timers (seeded gaps) ----
  let seed = 0x5f3a91;
  const rnd = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const next = SOUND_SPOTS.map((s) => rnd() * s.every[1]);

  let clock = 0;
  let ringSeen = false;

  const blipList: Blip[] = [{ x: 250, z: -1180, color: '#c8382e', kind: 'park', label: 'Capwood' }];

  return {
    update(dt, px, pz, night) {
      if (Math.hypot(px - FOREST_CENTRE.x, pz - FOREST_CENTRE.z) > FAR) {
        spores.visible = false;
        glow.visible = false;
        halos.visible = false;
        ringGlow.visible = false;
        mist.visible = false;
        return;
      }
      clock += dt;
      residents.update(dt, px, pz);

      glowMat.opacity = 0.16 * night;
      glow.visible = night > 0.05;
      haloMat.opacity = 0.09 * night;
      halos.visible = night > 0.05;
      ringGlowMat.opacity = 0.22 * night;
      ringGlow.visible = night > 0.05;
      mistMat.opacity = 0.09 + 0.06 * night;
      mistMat.color.setHex(0xdfe8e0).lerp(MIST_NIGHT, night);
      mist.visible = true;

      const inForest = px > FOREST_RECT.minX - SPORE_MARGIN && px < FOREST_RECT.maxX + SPORE_MARGIN
        && pz > FOREST_RECT.minZ - SPORE_MARGIN && pz < FOREST_RECT.maxZ + SPORE_MARGIN;
      spores.visible = inForest;
      if (inForest) {
        const gy = heightAt(px, pz);
        const half = SPORE_BOX / 2;
        for (let i = 0; i < SPORE_COUNT; i++) {
          sporePos[i * 3] = px - half + mod(base[i * 3] + clock * vel[i * 3] - px + half, SPORE_BOX);
          sporePos[i * 3 + 1] = gy + mod(base[i * 3 + 1] + clock * vel[i * 3 + 1], SPORE_HEIGHT);
          sporePos[i * 3 + 2] = pz - half + mod(base[i * 3 + 2] + clock * vel[i * 3 + 2] - pz + half, SPORE_BOX);
        }
        sporeGeo.attributes.position.needsUpdate = true;
        sporeMat.opacity = 0.2 + 0.5 * night;
        sporeMat.size = 0.12 + 0.1 * night;
      }

      for (let i = 0; i < SOUND_SPOTS.length; i++) {
        const s = SOUND_SPOTS[i];
        next[i] -= dt;
        if (next[i] > 0) continue;
        next[i] = s.every[0] + rnd() * (s.every[1] - s.every[0]);
        if (Math.hypot(px - s.x, pz - s.z) > SOUND_RANGE) continue;
        if (s.when === 'day' && night > 0.4) continue;
        if (s.when === 'night' && night < 0.6) continue;
        playAt(s.sound, { x: s.x, z: s.z }, { maxDist: SOUND_RANGE, gain: s.gain, bus: 'ambience' });
      }

      if (!ringSeen && night > 0.5 && Math.hypot(px - GREAT_RING.x, pz - GREAT_RING.z) <= GREAT_RING.r) {
        ringSeen = true;
        deps.unlock('gta-toadstool-trail');
        deps.toast('The Great Ring glows. Section Nine does not apply to looking.');
      }
    },
    blips: () => blipList,
  };
}
