// Engine spike benchmark kernel (docs/design/gnome-theft-auto/engine-spike/research-plan.md, R5). Not shipped: compiled
// and run only by scripts/bench-engine.mjs. The same algorithms as the `typed` JavaScript in that script, so the two can
// be compared on identical input. The caller owns the memory layout and passes every pointer in.

const PARTS: i32 = 8;
const PARENTS = memory.data<i8>([-1, 0, 1, 1, 1, 1, 1, 2]);
const SCRATCH = memory.data(64, 16);

// Local matrix from position, XYZ Euler angles and scale (9 floats at `l`) into 16 floats at `m` (column-major).
// @ts-ignore: decorator
@inline
function composeLocal(l: usize, m: usize): void {
  const rx = load<f32>(l, 12), ry = load<f32>(l, 16), rz = load<f32>(l, 20);
  const sx = load<f32>(l, 24), sy = load<f32>(l, 28), sz = load<f32>(l, 32);
  const a = Mathf.cos(rx), b = Mathf.sin(rx), c = Mathf.cos(ry), d = Mathf.sin(ry), e = Mathf.cos(rz), f = Mathf.sin(rz);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  store<f32>(m, c * e * sx, 0);
  store<f32>(m, (af + be * d) * sx, 4);
  store<f32>(m, (bf - ae * d) * sx, 8);
  store<f32>(m, 0, 12);
  store<f32>(m, -c * f * sy, 16);
  store<f32>(m, (ae - bf * d) * sy, 20);
  store<f32>(m, (be + af * d) * sy, 24);
  store<f32>(m, 0, 28);
  store<f32>(m, d * sz, 32);
  store<f32>(m, -b * c * sz, 36);
  store<f32>(m, a * c * sz, 40);
  store<f32>(m, 0, 44);
  store<f32>(m, load<f32>(l, 0), 48);
  store<f32>(m, load<f32>(l, 4), 52);
  store<f32>(m, load<f32>(l, 8), 56);
  store<f32>(m, 1, 60);
}

// o = a * b for affine matrices (bottom row 0 0 0 1).
// @ts-ignore: decorator
@inline
function mulAffine(a: usize, b: usize, o: usize): void {
  const a0 = load<f32>(a, 0), a1 = load<f32>(a, 4), a2 = load<f32>(a, 8);
  const a4 = load<f32>(a, 16), a5 = load<f32>(a, 20), a6 = load<f32>(a, 24);
  const a8 = load<f32>(a, 32), a9 = load<f32>(a, 36), a10 = load<f32>(a, 40);
  for (let j: usize = 0; j < 48; j += 16) {
    const x = load<f32>(b + j, 0), y = load<f32>(b + j, 4), z = load<f32>(b + j, 8);
    store<f32>(o + j, a0 * x + a4 * y + a8 * z, 0);
    store<f32>(o + j, a1 * x + a5 * y + a9 * z, 4);
    store<f32>(o + j, a2 * x + a6 * y + a10 * z, 8);
    store<f32>(o + j, 0, 12);
  }
  const x = load<f32>(b, 48), y = load<f32>(b, 52), z = load<f32>(b, 56);
  store<f32>(o, a0 * x + a4 * y + a8 * z + load<f32>(a, 48), 48);
  store<f32>(o, a1 * x + a5 * y + a9 * z + load<f32>(a, 52), 52);
  store<f32>(o, a2 * x + a6 * y + a10 * z + load<f32>(a, 56), 56);
  store<f32>(o, 1, 60);
}

// o = a * b, full 4x4, one column per v128.
// @ts-ignore: decorator
@inline
function mulSimd(a: usize, b: usize, o: usize): void {
  const a0 = v128.load(a, 0), a1 = v128.load(a, 16), a2 = v128.load(a, 32), a3 = v128.load(a, 48);
  for (let j: usize = 0; j < 64; j += 16) {
    const c = b + j;
    v128.store(
      o + j,
      f32x4.add(
        f32x4.add(f32x4.mul(a0, f32x4.splat(load<f32>(c, 0))), f32x4.mul(a1, f32x4.splat(load<f32>(c, 4)))),
        f32x4.add(f32x4.mul(a2, f32x4.splat(load<f32>(c, 8))), f32x4.mul(a3, f32x4.splat(load<f32>(c, 12)))),
      ),
    );
  }
}

// @ts-ignore: decorator
@inline
function animate(n: i32, t: f64, local: usize): void {
  for (let i = 0; i < n; i++) {
    const g = local + <usize>(i * PARTS * 36);
    const s = <f32>(Math.sin(t * 6 + <f64>i * 0.37) * 0.8);
    store<f32>(g, <f32>(<f64>i * 0.1 + t * 0.2), 16);
    store<f32>(g + 2 * 36, s, 12);
    store<f32>(g + 3 * 36, -s, 12);
    store<f32>(g + 4 * 36, -s, 12);
    store<f32>(g + 5 * 36, s, 12);
  }
}

// @ts-ignore: decorator
@inline
function cullAndPack(n: i32, world: usize, inst: usize, planes: usize, camX: f32, camY: f32, camZ: f32, drawDist: f32, cap: i32): i32 {
  let count = 0;
  const far = drawDist + 1.2;
  const far2 = far * far;
  for (let i = 0; i < n; i++) {
    const w = world + <usize>(i * PARTS * 64);
    const x = load<f32>(w, 48), y = load<f32>(w, 52) + 0.6, z = load<f32>(w, 56);
    const dx = x - camX, dy = y - camY, dz = z - camZ;
    if (dx * dx + dy * dy + dz * dz > far2) continue;
    let inside = true;
    for (let p: usize = 0; p < 96; p += 16) {
      if (load<f32>(planes + p, 0) * x + load<f32>(planes + p, 4) * y + load<f32>(planes + p, 8) * z + load<f32>(planes + p, 12) < -1.2) {
        inside = false;
        break;
      }
    }
    if (!inside) continue;
    for (let p = 0; p < PARTS; p++) {
      memory.copy(inst + <usize>((p * cap + count) * 64), w + <usize>(p * 64), 64);
    }
    count++;
  }
  return count;
}

/** One frame, scalar: animate, compose world matrices, cull, pack. Returns the visible count. */
export function frameScalar(n: i32, t: f64, local: usize, world: usize, inst: usize, planes: usize, camX: f32, camY: f32, camZ: f32, drawDist: f32, cap: i32): i32 {
  animate(n, t, local);
  for (let i = 0; i < n; i++) {
    const l = local + <usize>(i * PARTS * 36);
    const w = world + <usize>(i * PARTS * 64);
    composeLocal(l, w);
    for (let p = 1; p < PARTS; p++) {
      composeLocal(l + <usize>(p * 36), SCRATCH);
      mulAffine(w + <usize>(<i32>load<i8>(PARENTS + <usize>p) * 64), SCRATCH, w + <usize>(p * 64));
    }
  }
  return cullAndPack(n, world, inst, planes, camX, camY, camZ, drawDist, cap);
}

/** One frame with the matrix multiply in v128. */
export function frameSimd(n: i32, t: f64, local: usize, world: usize, inst: usize, planes: usize, camX: f32, camY: f32, camZ: f32, drawDist: f32, cap: i32): i32 {
  animate(n, t, local);
  for (let i = 0; i < n; i++) {
    const l = local + <usize>(i * PARTS * 36);
    const w = world + <usize>(i * PARTS * 64);
    composeLocal(l, w);
    for (let p = 1; p < PARTS; p++) {
      composeLocal(l + <usize>(p * 36), SCRATCH);
      mulSimd(w + <usize>(<i32>load<i8>(PARENTS + <usize>p) * 64), SCRATCH, w + <usize>(p * 64));
    }
  }
  return cullAndPack(n, world, inst, planes, camX, camY, camZ, drawDist, cap);
}

/** Static cull, scalar: spheres as four arrays (x, y, z, r); writes the visible indices to `out`. */
export function cullScalar(n: i32, xs: usize, ys: usize, zs: usize, rs: usize, planes: usize, camX: f32, camY: f32, camZ: f32, drawDist: f32, out: usize): i32 {
  let count = 0;
  for (let i = 0; i < n; i++) {
    const o = <usize>i << 2;
    const x = load<f32>(xs + o), y = load<f32>(ys + o), z = load<f32>(zs + o), r = load<f32>(rs + o);
    const dx = x - camX, dy = y - camY, dz = z - camZ, far = drawDist + r;
    if (dx * dx + dy * dy + dz * dz > far * far) continue;
    let inside = true;
    for (let p: usize = 0; p < 96; p += 16) {
      if (load<f32>(planes + p, 0) * x + load<f32>(planes + p, 4) * y + load<f32>(planes + p, 8) * z + load<f32>(planes + p, 12) < -r) {
        inside = false;
        break;
      }
    }
    if (!inside) continue;
    store<u32>(out + (<usize>count << 2), i);
    count++;
  }
  return count;
}

/** Static cull, four spheres per step. `n` must be a multiple of 4. */
export function cullSimd(n: i32, xs: usize, ys: usize, zs: usize, rs: usize, planes: usize, camX: f32, camY: f32, camZ: f32, drawDist: f32, out: usize): i32 {
  let count = 0;
  const cx = f32x4.splat(camX), cy = f32x4.splat(camY), cz = f32x4.splat(camZ), dd = f32x4.splat(drawDist);
  for (let i = 0; i < n; i += 4) {
    const o = <usize>i << 2;
    const x = v128.load(xs + o), y = v128.load(ys + o), z = v128.load(zs + o), r = v128.load(rs + o);
    const dx = f32x4.sub(x, cx), dy = f32x4.sub(y, cy), dz = f32x4.sub(z, cz), far = f32x4.add(dd, r);
    let mask = f32x4.le(f32x4.add(f32x4.add(f32x4.mul(dx, dx), f32x4.mul(dy, dy)), f32x4.mul(dz, dz)), f32x4.mul(far, far));
    if (!v128.any_true(mask)) continue;
    const nr = f32x4.neg(r);
    for (let p: usize = 0; p < 96; p += 16) {
      const d = f32x4.add(
        f32x4.add(f32x4.mul(f32x4.splat(load<f32>(planes + p, 0)), x), f32x4.mul(f32x4.splat(load<f32>(planes + p, 4)), y)),
        f32x4.add(f32x4.mul(f32x4.splat(load<f32>(planes + p, 8)), z), f32x4.splat(load<f32>(planes + p, 12))),
      );
      mask = v128.and(mask, f32x4.ge(d, nr));
    }
    let bits = i32x4.bitmask(mask);
    while (bits) {
      const k = ctz<i32>(bits);
      store<u32>(out + (<usize>count << 2), i + k);
      count++;
      bits &= bits - 1;
    }
  }
  return count;
}

/** Bilinear sample of a square f32 grid: the cost of one small query across the boundary. */
export function sampleGrid(grid: usize, size: i32, x: f32, z: f32): f32 {
  const fx = x - Mathf.floor(x), fz = z - Mathf.floor(z);
  const i = <i32>x, j = <i32>z;
  const p = grid + (<usize>(j * size + i) << 2);
  const q = p + (<usize>size << 2);
  const a = load<f32>(p), b = load<f32>(p, 4), c = load<f32>(q), d = load<f32>(q, 4);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

/** The same query for `n` points in one call: (x, z) pairs in, heights out. */
export function sampleGridMany(grid: usize, size: i32, n: i32, pts: usize, out: usize): void {
  for (let k = 0; k < n; k++) {
    store<f32>(out + (<usize>k << 2), sampleGrid(grid, size, load<f32>(pts + (<usize>k << 3)), load<f32>(pts + (<usize>k << 3), 4)));
  }
}
