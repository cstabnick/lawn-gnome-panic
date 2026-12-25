// Creek and puddle water surfaces. The Spill is a ribbon along data.creek that rides on creekLevel; puddles are
// flat discs from the paint file; the Spill Head fall is a scrolling vertical plane (docs/roadmaps/homeward-gnome/E1-areas.md, V4).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { ViewCtx, ViewSystem } from './types';
import levelJson from '../data/far-beds-1.level.json';
import paintJson from '../data/far-beds-1.paint.json';

// Local constants (not in config.ts yet).
const RIBBON_OVERHANG = 0.3;          // metres beyond the creek halfWidth
const RIBBON_STEP = 1;                // densify the centreline every 1 m
const WATER_COLOR = 0x4f7f86;
const WATER_OPACITY = 0.78;
const FALL_HEIGHT = 2;                // metres
const FALL_X = 5;
const FALL_Z = -91.5;
const RIPPLE_FLOW = 0.35;             // texture repeats per second along the creek
const FALL_FLOW = 1.2;                // texture repeats per second down the fall

type CreekRow = [number, number, number, number];   // [x, z, halfWidth, depth0]
type Puddle = [number, number, number, number];     // [x, z, r, depth]

// Creek bed line (E1-areas.md "Shared facts").
const bedY = (z: number): number => 0.5 - 0.5 * (z + 90) / 200;

const creekRows = (levelJson as unknown as { data: { creek: CreekRow[] } }).data.creek;
const puddles = (paintJson as unknown as { puddles: Puddle[] }).puddles;

interface Sample { x: number; z: number; hw: number; depth: number; s: number }

/** Centreline rows densified every RIBBON_STEP metres; hw and depth0 interpolated linearly along the polyline. */
function densify(rows: CreekRow[]): Sample[] {
  const out: Sample[] = [];
  let s = 0;
  for (let i = 0; i < rows.length - 1; i++) {
    const [x0, z0, hw0, d0] = rows[i];
    const [x1, z1, hw1, d1] = rows[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(len / RIBBON_STEP));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, hw: hw0 + (hw1 - hw0) * t, depth: d0 + (d1 - d0) * t, s });
      s += len / n;
    }
  }
  const last = rows[rows.length - 1];
  out.push({ x: last[0], z: last[1], hw: last[2], depth: last[3], s });
  return out;
}

/** A seamless tile of soft ripple lines (white on alpha; the material colour tints it). */
function rippleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y0 = i * (128 / 6) + 6;
    g.beginPath();
    for (let x = 0; x <= 128; x += 4) {
      const y = y0 + Math.sin((x / 128) * Math.PI * 4 + i) * 4;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function creekRibbon(rows: CreekRow[], tex: THREE.Texture): THREE.Mesh {
  const samples = densify(rows);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 1)];
    const b = samples[Math.min(samples.length - 1, i + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const L = Math.hypot(tx, tz) || 1;
    tx /= L;
    tz /= L;
    const nx = -tz;
    const nz = tx;
    const w = p.hw + RIBBON_OVERHANG;
    const y = bedY(p.z) + p.depth;     // water surface at creek level 0
    pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
    uv.push(0, p.s / 4, 1, p.s / 4);
    if (i > 0) {
      const q = 2 * i;
      idx.push(q - 2, q, q + 1, q - 2, q + 1, q - 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: WATER_COLOR, map: tex, transparent: true, opacity: WATER_OPACITY,
    roughness: 0.2, side: THREE.DoubleSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, flatLayer(mat, LAYER.area));
  mesh.name = 'creek';
  return mesh;
}

export function createWaterView(v: ViewCtx): ViewSystem {
  const group = new THREE.Group();
  group.name = 'water';
  v.scene.add(group);

  // The Spill: one ribbon, lifted by creekLevel each frame.
  const rippleTex = rippleTexture();
  const creek = creekRibbon(creekRows, rippleTex);
  group.add(creek);

  // Puddles from the paint file.
  const puddleMat = flatLayer(new THREE.MeshStandardMaterial({
    color: WATER_COLOR, transparent: true, opacity: WATER_OPACITY, roughness: 0.15, depthWrite: false,
  }), LAYER.tint);
  for (const [x, z, r] of puddles) {
    const geo = new THREE.CircleGeometry(r, 20);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, puddleMat);
    m.position.set(x, v.terrain.heightAt(x, z) + 0.02, z);
    m.name = 'puddle';
    group.add(m);
  }

  // The Spill Head fall: a vertical plane facing south, at the top of the drop.
  const fallTex = rippleTexture();
  fallTex.repeat.set(2, 4);
  const fallW = creekRows[0][2] * 2 + RIBBON_OVERHANG * 2;
  const fallMat = new THREE.MeshStandardMaterial({
    color: WATER_COLOR, map: fallTex, transparent: true, opacity: WATER_OPACITY,
    roughness: 0.2, side: THREE.DoubleSide, depthWrite: false,
  });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(fallW, FALL_HEIGHT), flatLayer(fallMat, LAYER.area));
  fall.position.set(FALL_X, v.terrain.heightAt(FALL_X, FALL_Z) + FALL_HEIGHT / 2, FALL_Z);
  fall.name = 'spillHeadFall';
  group.add(fall);

  return {
    update(dt) {
      creek.position.y = v.sim.env.creekLevel;
      rippleTex.offset.y -= dt * RIPPLE_FLOW;
      fallTex.offset.y -= dt * FALL_FLOW;
    },
  };
}
