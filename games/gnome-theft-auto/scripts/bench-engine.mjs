// Engine spike benchmark (docs/design/gnome-theft-auto/engine-spike/research-plan.md, R5): is WebAssembly worth it over
// typed-array JavaScript for a render world? Times the same frame four ways on identical input:
//   objects    THREE.Object3D trees, updateMatrixWorld, Frustum.intersectsSphere, InstancedMesh.setMatrixAt
//   typed      plain JavaScript on Float32Array, no objects, no allocation in the frame
//   wasm       the same algorithm in AssemblyScript (assembly/engineBench.ts), scalar
//   wasm-simd  the same with the matrix multiply in v128
// plus a static cull over many spheres (the SIMD best case) and the cost of one small query across the boundary.
// Usage: node games/gnome-theft-auto/scripts/bench-engine.mjs [--quick]
import { main as ascMain } from 'assemblyscript/asc';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const here = dirname(fileURLToPath(import.meta.url));
const quick = process.argv.includes('--quick');
const WARM = quick ? 50 : 200;
const ITERS = quick ? 200 : 1000;

// ---- Compile the kernel (same flags as build-wasm.mjs, more memory).
let bytes = null;
const { error, stderr } = await ascMain(
  [join(here, '../assembly/engineBench.ts'), '--outFile', 'engineBench.wasm', '--runtime', 'stub', '--optimizeLevel', '3', '--shrinkLevel', '0',
    '--converge', '--noAssert', '--enable', 'simd', '--enable', 'bulk-memory', '--initialMemory', '1024', '--stackSize', '32768'],
  { writeFile(name, contents) { if (name.endsWith('.wasm')) bytes = Buffer.from(contents); } },
);
if (error || !bytes) { console.error(stderr.toString()); process.exit(1); }
const { instance } = await WebAssembly.instantiate(bytes, { env: { abort() { throw new Error('abort'); } } });
const ex = instance.exports;
const mem = ex.memory.buffer;
let brk = 1 << 20; // the module's own data and stack sit below 1 MB
const alloc = (n) => { const p = brk; brk += (n + 63) & ~63; if (brk > mem.byteLength) throw new Error('bench: out of wasm memory'); return p; };

// ---- Shared input.
const PARTS = 8;
const PARENTS = [-1, 0, 1, 1, 1, 1, 1, 2];
const REST = [ // position, Euler XYZ, scale per part: root, body, two arms, two legs, hat, held item
  [0, 0, 0, 0, 0, 0, 1, 1, 1],
  [0, 0.5, 0, 0, 0, 0, 1, 1, 1],
  [-0.3, 0.4, 0, 0, 0, 0, 1, 1, 1],
  [0.3, 0.4, 0, 0, 0, 0, 1, 1, 1],
  [-0.12, -0.3, 0, 0, 0, 0, 1, 1, 1],
  [0.12, -0.3, 0, 0, 0, 0, 1, 1, 1],
  [0, 0.5, 0, 0, 0, 0.1, 1, 1.2, 1],
  [0, -0.35, 0.1, 0.3, 0.2, 0.1, 0.8, 0.8, 0.8],
];
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function makeLocal(n) {
  const r = rng(7);
  const local = new Float32Array(n * PARTS * 9);
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < PARTS; p++) local.set(REST[p], (i * PARTS + p) * 9);
    const g = i * PARTS * 9;
    local[g] = (r() - 0.5) * 900; local[g + 2] = (r() - 0.5) * 900;
    local[g + 6] = local[g + 7] = local[g + 8] = 0.9 + r() * 0.2;
  }
  return local;
}
const camera = new THREE.PerspectiveCamera(62, 390 / 844, 0.1, 600);
camera.position.set(0, 1.6, 0);
camera.lookAt(0, 1.6, -1);
camera.updateMatrixWorld();
const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
const planes = new Float32Array(24);
frustum.planes.forEach((pl, i) => planes.set([pl.normal.x, pl.normal.y, pl.normal.z, pl.constant], i * 4));
const CAM = [0, 1.6, 0], DRAW = 170, RADIUS = 1.2;

// ---- 1. objects
function makeObjects(n, local) {
  const root = new THREE.Group();
  const gnomes = [];
  for (let i = 0; i < n; i++) {
    const parts = [];
    for (let p = 0; p < PARTS; p++) {
      const o = new THREE.Object3D();
      const l = (i * PARTS + p) * 9;
      o.position.set(local[l], local[l + 1], local[l + 2]);
      o.rotation.set(local[l + 3], local[l + 4], local[l + 5]);
      o.scale.set(local[l + 6], local[l + 7], local[l + 8]);
      (p === 0 ? root : parts[PARENTS[p]]).add(o);
      parts.push(o);
    }
    gnomes.push(parts);
  }
  const geo = new THREE.BufferGeometry(), mat = new THREE.MeshBasicMaterial();
  const meshes = Array.from({ length: PARTS }, () => new THREE.InstancedMesh(geo, mat, n));
  const sphere = new THREE.Sphere(new THREE.Vector3(), RADIUS);
  const cam = new THREE.Vector3(...CAM);
  const far2 = (DRAW + RADIUS) ** 2;
  return {
    meshes,
    frame(t) {
      for (let i = 0; i < n; i++) {
        const parts = gnomes[i];
        const s = Math.sin(t * 6 + i * 0.37) * 0.8;
        parts[0].rotation.y = i * 0.1 + t * 0.2;
        parts[2].rotation.x = s; parts[3].rotation.x = -s; parts[4].rotation.x = -s; parts[5].rotation.x = s;
      }
      root.updateMatrixWorld();
      let count = 0;
      for (let i = 0; i < n; i++) {
        const parts = gnomes[i];
        const e = parts[0].matrixWorld.elements;
        sphere.center.set(e[12], e[13] + 0.6, e[14]);
        if (sphere.center.distanceToSquared(cam) > far2 || !frustum.intersectsSphere(sphere)) continue;
        for (let p = 0; p < PARTS; p++) meshes[p].setMatrixAt(count, parts[p].matrixWorld);
        count++;
      }
      return count;
    },
  };
}

// ---- 2. typed
function composeLocal(L, l, M, m) {
  const a = Math.cos(L[l + 3]), b = Math.sin(L[l + 3]), c = Math.cos(L[l + 4]), d = Math.sin(L[l + 4]), e = Math.cos(L[l + 5]), f = Math.sin(L[l + 5]);
  const sx = L[l + 6], sy = L[l + 7], sz = L[l + 8];
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  M[m] = c * e * sx; M[m + 1] = (af + be * d) * sx; M[m + 2] = (bf - ae * d) * sx; M[m + 3] = 0;
  M[m + 4] = -c * f * sy; M[m + 5] = (ae - bf * d) * sy; M[m + 6] = (be + af * d) * sy; M[m + 7] = 0;
  M[m + 8] = d * sz; M[m + 9] = -b * c * sz; M[m + 10] = a * c * sz; M[m + 11] = 0;
  M[m + 12] = L[l]; M[m + 13] = L[l + 1]; M[m + 14] = L[l + 2]; M[m + 15] = 1;
}
function mulAffine(A, a, B, O, o) {
  const a0 = A[a], a1 = A[a + 1], a2 = A[a + 2], a4 = A[a + 4], a5 = A[a + 5], a6 = A[a + 6], a8 = A[a + 8], a9 = A[a + 9], a10 = A[a + 10];
  for (let j = 0; j < 12; j += 4) {
    const x = B[j], y = B[j + 1], z = B[j + 2];
    O[o + j] = a0 * x + a4 * y + a8 * z; O[o + j + 1] = a1 * x + a5 * y + a9 * z; O[o + j + 2] = a2 * x + a6 * y + a10 * z; O[o + j + 3] = 0;
  }
  const x = B[12], y = B[13], z = B[14];
  O[o + 12] = a0 * x + a4 * y + a8 * z + A[a + 12]; O[o + 13] = a1 * x + a5 * y + a9 * z + A[a + 13]; O[o + 14] = a2 * x + a6 * y + a10 * z + A[a + 14]; O[o + 15] = 1;
}
function makeTyped(n, local0) {
  const local = local0.slice(), world = new Float32Array(n * PARTS * 16), inst = new Float32Array(n * PARTS * 16), scratch = new Float32Array(16);
  const far2 = (DRAW + RADIUS) ** 2;
  const phase = { animate: 0, compose: 0, cull: 0 };
  const animate = (t) => {
    for (let i = 0; i < n; i++) {
      const g = i * PARTS * 9, s = Math.sin(t * 6 + i * 0.37) * 0.8;
      local[g + 4] = i * 0.1 + t * 0.2;
      local[g + 2 * 9 + 3] = s; local[g + 3 * 9 + 3] = -s; local[g + 4 * 9 + 3] = -s; local[g + 5 * 9 + 3] = s;
    }
  };
  const compose = () => {
    for (let i = 0; i < n; i++) {
      const l = i * PARTS * 9, w = i * PARTS * 16;
      composeLocal(local, l, world, w);
      for (let p = 1; p < PARTS; p++) {
        composeLocal(local, l + p * 9, scratch, 0);
        mulAffine(world, w + PARENTS[p] * 16, scratch, world, w + p * 16);
      }
    }
  };
  const cull = () => {
    let count = 0;
    for (let i = 0; i < n; i++) {
      const w = i * PARTS * 16;
      const x = world[w + 12], y = world[w + 13] + 0.6, z = world[w + 14];
      const dx = x - CAM[0], dy = y - CAM[1], dz = z - CAM[2];
      if (dx * dx + dy * dy + dz * dz > far2) continue;
      let inside = true;
      for (let p = 0; p < 24; p += 4) if (planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -RADIUS) { inside = false; break; }
      if (!inside) continue;
      for (let p = 0; p < PARTS; p++) {
        const s = w + p * 16, d = (p * n + count) * 16;
        for (let k = 0; k < 16; k++) inst[d + k] = world[s + k];
      }
      count++;
    }
    return count;
  };
  return {
    inst, phase,
    frame(t) { animate(t); compose(); return cull(); },
    framePhases(t) {
      let t0 = performance.now(); animate(t); let t1 = performance.now(); phase.animate += t1 - t0;
      compose(); t0 = performance.now(); phase.compose += t0 - t1;
      const c = cull(); phase.cull += performance.now() - t0;
      return c;
    },
  };
}

// ---- 3 and 4. wasm
const MAXN = 10000;
const W = { local: alloc(MAXN * PARTS * 36), world: alloc(MAXN * PARTS * 64), inst: alloc(MAXN * PARTS * 64), planes: alloc(96) };
new Float32Array(mem, W.planes, 24).set(planes);
function makeWasm(n, local0, fn) {
  return {
    reset() { new Float32Array(mem, W.local, n * PARTS * 9).set(local0); },
    inst: new Float32Array(mem, W.inst, n * PARTS * 16),
    frame: (t) => fn(n, t, W.local, W.world, W.inst, W.planes, CAM[0], CAM[1], CAM[2], DRAW, n),
  };
}

// ---- Timing.
function time(frame) {
  let f = 0;
  for (let i = 0; i < WARM; i++) frame(f++ * 0.016);
  const ts = new Float64Array(ITERS);
  for (let i = 0; i < ITERS; i++) { const t0 = performance.now(); frame(f++ * 0.016); ts[i] = performance.now() - t0; }
  ts.sort();
  return { p50: ts[ITERS >> 1] * 1000, p95: ts[Math.floor(ITERS * 0.95)] * 1000 };
}
const us = (v) => (v >= 100 ? v.toFixed(0) : v.toFixed(1)).padStart(8);
const maxDiff = (a, b, len) => { let m = 0; for (let i = 0; i < len; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; } return m; };

console.log(`# bench-engine: node ${process.version}, three r${THREE.REVISION}, kernel ${bytes.length} bytes, ${WARM} warm-up + ${ITERS} timed frames`);
console.log('\n## Frame: animate + compose 8-part rigs + cull + pack (microseconds per frame, median / p95)\n');
console.log('| N gnomes | visible | objects | typed | wasm | wasm-simd | objects/typed | typed/wasm | typed/wasm-simd | max diff |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const n of [100, 500, 2000, 10000]) {
  const local = makeLocal(n);
  const impls = { objects: makeObjects(n, local), typed: makeTyped(n, local), wasm: makeWasm(n, local, ex.frameScalar), simd: makeWasm(n, local, ex.frameSimd) };
  const res = {};
  for (const [k, im] of Object.entries(impls)) { im.reset?.(); res[k] = time(im.frame); }
  // Agreement on one more frame at the same time.
  const T = 12.345;
  const counts = {}, bufs = {};
  for (const [k, im] of Object.entries(impls)) {
    im.reset?.();
    counts[k] = im.frame(T);
    if (k === 'objects') { const b = new Float32Array(n * PARTS * 16); im.meshes.forEach((m, p) => b.set(m.instanceMatrix.array.subarray(0, counts[k] * 16), p * n * 16)); bufs[k] = b; }
    else bufs[k] = im.inst.slice();
  }
  const same = new Set(Object.values(counts)).size === 1;
  let diff = 0;
  if (same) for (const k of ['typed', 'wasm', 'simd']) for (let p = 0; p < PARTS; p++) diff = Math.max(diff, maxDiff(bufs.objects.subarray(p * n * 16), bufs[k].subarray(p * n * 16), counts.objects * 16));
  const cell = (r) => `${us(r.p50).trim()} / ${us(r.p95).trim()}`;
  console.log(`| ${n} | ${same ? counts.objects : `MISMATCH ${JSON.stringify(counts)}`} | ${cell(res.objects)} | ${cell(res.typed)} | ${cell(res.wasm)} | ${cell(res.simd)} | ${(res.objects.p50 / res.typed.p50).toFixed(1)}x | ${(res.typed.p50 / res.wasm.p50).toFixed(2)}x | ${(res.typed.p50 / res.simd.p50).toFixed(2)}x | ${diff.toExponential(1)} |`);
  if (n === 2000) {
    const ty = impls.typed; let f = 0;
    for (let i = 0; i < ITERS; i++) ty.framePhases(f++ * 0.016);
    const tot = ty.phase.animate + ty.phase.compose + ty.phase.cull;
    globalThis.__phases = `typed at N=2000 by phase: animate ${((ty.phase.animate / tot) * 100).toFixed(0)}%, compose ${((ty.phase.compose / tot) * 100).toFixed(0)}%, cull and pack ${((ty.phase.cull / tot) * 100).toFixed(0)}%`;
  }
}
console.log(`\n${globalThis.__phases}`);

// ---- Static cull: M spheres, frustum and draw distance, visible indices out.
console.log('\n## Static cull over M spheres (microseconds per call, median / p95)\n');
console.log('| M spheres | visible | typed | wasm | wasm-simd | typed/wasm | typed/wasm-simd |');
console.log('|---|---|---|---|---|---|---|');
for (const m of [35000, 100000, 1000000]) {
  const r = rng(11);
  const xs = new Float32Array(m), ys = new Float32Array(m), zs = new Float32Array(m), rs = new Float32Array(m), out = new Uint32Array(m);
  for (let i = 0; i < m; i++) { xs[i] = (r() - 0.5) * 1800; ys[i] = r() * 6; zs[i] = (r() - 0.5) * 1800; rs[i] = 0.5 + r() * 4; }
  const save = brk;
  const P = { xs: alloc(m * 4), ys: alloc(m * 4), zs: alloc(m * 4), rs: alloc(m * 4), out: alloc(m * 4) };
  new Float32Array(mem, P.xs, m).set(xs); new Float32Array(mem, P.ys, m).set(ys); new Float32Array(mem, P.zs, m).set(zs); new Float32Array(mem, P.rs, m).set(rs);
  const typed = () => {
    let count = 0;
    const camX = CAM[0], camY = CAM[1], camZ = CAM[2];
    for (let i = 0; i < m; i++) {
      const x = xs[i], y = ys[i], z = zs[i], rad = rs[i];
      const dx = x - camX, dy = y - camY, dz = z - camZ, far = DRAW + rad;
      if (dx * dx + dy * dy + dz * dz > far * far) continue;
      let inside = true;
      for (let p = 0; p < 24; p += 4) if (planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -rad) { inside = false; break; }
      if (inside) out[count++] = i;
    }
    return count;
  };
  const wasm = () => ex.cullScalar(m, P.xs, P.ys, P.zs, P.rs, W.planes, CAM[0], CAM[1], CAM[2], DRAW, P.out);
  const simd = () => ex.cullSimd(m, P.xs, P.ys, P.zs, P.rs, W.planes, CAM[0], CAM[1], CAM[2], DRAW, P.out);
  const c = [typed(), wasm(), simd()];
  const a = time(typed), b = time(wasm), s = time(simd);
  console.log(`| ${m} | ${new Set(c).size === 1 ? c[0] : `MISMATCH ${c}`} | ${us(a.p50).trim()} / ${us(a.p95).trim()} | ${us(b.p50).trim()} / ${us(b.p95).trim()} | ${us(s.p50).trim()} / ${us(s.p95).trim()} | ${(a.p50 / b.p50).toFixed(2)}x | ${(a.p50 / s.p50).toFixed(2)}x |`);
  brk = save;
}

// ---- Boundary: one small query per call, a million times, against one batched call.
{
  const SIZE = 901, CALLS = 1_000_000;
  const r = rng(3);
  const grid = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < grid.length; i++) grid[i] = r() * 40;
  const pts = new Float32Array(CALLS * 2);
  for (let i = 0; i < pts.length; i++) pts[i] = r() * (SIZE - 2);
  const G = alloc(grid.length * 4), PT = alloc(pts.length * 4), O = alloc(CALLS * 4);
  new Float32Array(mem, G, grid.length).set(grid); new Float32Array(mem, PT, pts.length).set(pts);
  const js = (x, z) => {
    const i = x | 0, j = z | 0, fx = x - i, fz = z - j, p = j * SIZE + i, q = p + SIZE;
    const a = grid[p], b = grid[p + 1], c = grid[q], d = grid[q + 1];
    return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
  };
  const runs = { 'JavaScript, per call': () => { let s = 0; for (let k = 0; k < CALLS; k++) s += js(pts[k * 2], pts[k * 2 + 1]); return s; },
    'WebAssembly, per call': () => { let s = 0; for (let k = 0; k < CALLS; k++) s += ex.sampleGrid(G, SIZE, pts[k * 2], pts[k * 2 + 1]); return s; },
    'WebAssembly, one batched call': () => { ex.sampleGridMany(G, SIZE, CALLS, PT, O); return 0; } };
  console.log('\n## Boundary: 1,000,000 bilinear height samples (milliseconds, median of 15)\n');
  console.log('| how | ms | ns per sample |');
  console.log('|---|---|---|');
  for (const [name, fn] of Object.entries(runs)) {
    for (let i = 0; i < 5; i++) fn();
    const ts = [];
    for (let i = 0; i < 15; i++) { const t0 = performance.now(); fn(); ts.push(performance.now() - t0); }
    ts.sort((a, b) => a - b);
    console.log(`| ${name} | ${ts[7].toFixed(2)} | ${((ts[7] * 1e6) / CALLS).toFixed(1)} |`);
  }
}
