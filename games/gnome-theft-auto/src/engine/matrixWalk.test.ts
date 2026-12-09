import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { installMatrixWalk, type MatrixWalk } from './matrixWalk';

/** Seeded generator (mulberry32): the same seed always gives the same scene and the same edits. */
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

const geo = new THREE.BoxGeometry(1, 1, 1);

function leaf(rnd: () => number): THREE.Object3D {
  const o = rnd() < 0.5 ? new THREE.Mesh(geo, new THREE.MeshBasicMaterial()) : new THREE.Object3D();
  o.position.set(rnd() * 4 - 2, rnd() * 4 - 2, rnd() * 4 - 2);
  o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
  o.scale.setScalar(0.5 + rnd());
  return o;
}

/** 30 scene children, each a group with 3 groups of 2 leaves: 300 nodes without the scene. */
function makeScene(seed: number): THREE.Scene {
  const rnd = mulberry32(seed);
  const scene = new THREE.Scene();
  for (let c = 0; c < 30; c++) {
    const root = new THREE.Group();
    root.position.set(rnd() * 200 - 100, rnd() * 4, rnd() * 200 - 100);
    root.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    root.scale.setScalar(0.5 + rnd());
    scene.add(root);
    for (let m = 0; m < 3; m++) {
      const mid = new THREE.Group();
      mid.position.set(rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 6 - 3);
      mid.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      mid.scale.setScalar(0.5 + rnd());
      root.add(mid);
      for (let l = 0; l < 2; l++) mid.add(leaf(rnd));
    }
  }
  return scene;
}

/** Every node under the scene, depth-first pre-order (the scene itself excluded). */
function flat(root: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D): void => {
    out.push(o);
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);
  return out;
}

interface Pair {
  plain: THREE.Scene;
  walk: THREE.Scene;
  handle: MatrixWalk;
}

function pair(seed: number, opts?: Parameters<typeof installMatrixWalk>[1]): Pair {
  const plain = makeScene(seed);
  const walk = makeScene(seed);
  const handle = installMatrixWalk(walk, opts);
  return { plain, walk, handle };
}

function expectSame(plain: THREE.Scene, walk: THREE.Scene): void {
  const a = flat(plain);
  const b = flat(walk);
  expect(b.length).toBe(a.length);
  for (let i = 0; i < a.length; i++) {
    expect(Array.from(b[i].matrixWorld.elements)).toEqual(Array.from(a[i].matrixWorld.elements));
  }
}

function updateBoth(p: Pair): void {
  p.plain.updateMatrixWorld();
  p.walk.updateMatrixWorld();
}

/** Applies the same random transform edits to both scenes (same flat order, so the same nodes). */
function randomEdits(p: Pair, rnd: () => number, count: number): void {
  const nodes = flat(p.plain);
  for (let e = 0; e < count; e++) {
    const idx = Math.floor(rnd() * nodes.length);
    const kind = Math.floor(rnd() * 3);
    const v = rnd() * 3 - 1.5;
    for (const scene of [p.plain, p.walk]) {
      const o = flat(scene)[idx];
      if (kind === 0) o.position.x += v;
      else if (kind === 1) o.rotation.y = v;
      else o.scale.setScalar(0.5 + Math.abs(v));
    }
  }
}

describe('matrixWalk', () => {
  it('matches three after the first update and while nothing changes', () => {
    const p = pair(1);
    updateBoth(p);
    expectSame(p.plain, p.walk);
    const total = flat(p.walk).length;
    for (let k = 0; k < 5; k++) {
      updateBoth(p);
      expectSame(p.plain, p.walk);
      expect(p.handle.stats().updated).toBe(0);
      expect(p.handle.stats().scanned).toBe(total);
    }
  });

  it('matches three over 20 frames of random edits and only updates a few subtrees', () => {
    const p = pair(2);
    const rnd = mulberry32(22);
    updateBoth(p);
    const total = flat(p.walk).length;
    for (let f = 0; f < 20; f++) {
      randomEdits(p, rnd, 3 + Math.floor(rnd() * 3));
      updateBoth(p);
      expectSame(p.plain, p.walk);
      const s = p.handle.stats();
      expect(s.updated).toBeGreaterThan(0);
      expect(s.updated).toBeLessThan(total / 3);
    }
  });

  it('matches three through structure changes', () => {
    const p = pair(3);
    updateBoth(p);

    // add a child with its own child under a deep leaf, in both scenes
    const addDeep = (scene: THREE.Scene): void => {
      const g = new THREE.Group();
      g.position.set(1, 2, 3);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
      m.position.set(0.5, 0, 0);
      g.add(m);
      flat(scene)[5].add(g);
    };
    addDeep(p.plain);
    addDeep(p.walk);
    updateBoth(p);
    expectSame(p.plain, p.walk);
    expect(p.handle.stats().rebuilt).toBeGreaterThanOrEqual(1);

    // remove a node (with its subtree) in both; index 13 is a group under a direct child (not the child itself)
    for (const scene of [p.plain, p.walk]) {
      const o = flat(scene)[13];
      o.parent!.remove(o);
    }
    updateBoth(p);
    expectSame(p.plain, p.walk);
    expect(p.handle.stats().rebuilt).toBeGreaterThanOrEqual(1);

    // remove one child and add another to the same parent in the same frame (the length is unchanged)
    for (const scene of [p.plain, p.walk]) {
      const parent = flat(scene)[1];
      parent.remove(parent.children[0]);
      parent.add(new THREE.Object3D());
    }
    updateBoth(p);
    expectSame(p.plain, p.walk);
    expect(p.handle.stats().rebuilt).toBeGreaterThanOrEqual(1);

    // add a new direct child to the scene
    for (const scene of [p.plain, p.walk]) {
      const g = new THREE.Group();
      g.position.set(-5, 0, 5);
      g.add(new THREE.Object3D());
      scene.add(g);
    }
    updateBoth(p);
    expectSame(p.plain, p.walk);
    expect(p.handle.stats().rebuilt).toBeGreaterThanOrEqual(1);
  });

  it('matches three for a node with matrixAutoUpdate off and a hand-set matrix', () => {
    const p = pair(4);
    updateBoth(p);
    for (const scene of [p.plain, p.walk]) {
      const o = flat(scene)[4];
      o.matrixAutoUpdate = false;
      o.matrix.makeRotationZ(0.3).setPosition(1, 2, 3);
      o.matrixWorldNeedsUpdate = true;
    }
    // matrixAutoUpdate is read when a list is built: a change afterwards needs invalidate()
    p.handle.invalidate(flat(p.walk)[4]);
    updateBoth(p);
    expectSame(p.plain, p.walk);

    for (const scene of [p.plain, p.walk]) {
      flat(scene)[4].matrix.makeTranslation(-4, 0.5, 2);
      flat(scene)[4].matrixWorldNeedsUpdate = true;
      flat(scene)[5].position.x += 1;
    }
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('skips the subtrees the skip function names and catches up when they come back', () => {
    const hidden = new Set<THREE.Object3D>();
    const p = pair(5, { skip: (o) => hidden.has(o) });
    updateBoth(p);

    const nodesP = flat(p.walk);
    const rootA = nodesP[0]; // a direct child of the scene
    const deepB = nodesP[12]; // a leaf in another direct child's subtree
    const subtree = (o: THREE.Object3D): THREE.Object3D[] => {
      const out: THREE.Object3D[] = [];
      const visit = (x: THREE.Object3D): void => {
        out.push(x);
        for (const c of x.children) visit(c);
      };
      visit(o);
      return out;
    };
    const inside = [...subtree(rootA), ...subtree(deepB)];
    const insideIdx = new Set(inside.map((o) => nodesP.indexOf(o)));
    const saved = inside.map((o) => o.matrixWorld.elements.slice());

    hidden.add(rootA);
    hidden.add(deepB);
    for (const scene of [p.plain, p.walk]) {
      // things inside the hidden subtrees (not their ancestors) and things outside them
      flat(scene)[3].position.x += 2;
      flat(scene)[6].rotation.y = 1.1;
      flat(scene)[13].scale.setScalar(2);
      flat(scene)[20].position.z += 3;
      flat(scene)[50].rotation.x = 0.4;
    }
    p.plain.updateMatrixWorld();
    p.walk.updateMatrixWorld();

    expect(p.handle.stats().skipped).toBe(2);
    const plainNodes = flat(p.plain);
    const walkNodes = flat(p.walk);
    walkNodes.forEach((o, i) => {
      if (insideIdx.has(i)) return;
      expect(Array.from(o.matrixWorld.elements)).toEqual(Array.from(plainNodes[i].matrixWorld.elements));
    });
    inside.forEach((o, k) => {
      expect(Array.from(o.matrixWorld.elements)).toEqual(Array.from(saved[k]));
    });

    hidden.clear();
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('matches three after a forced update and on the next ordinary update', () => {
    const p = pair(6);
    const rnd = mulberry32(66);
    updateBoth(p);
    randomEdits(p, rnd, 5);
    p.plain.updateMatrixWorld(true);
    p.walk.updateMatrixWorld(true);
    expectSame(p.plain, p.walk);
    randomEdits(p, rnd, 5);
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('gives the scene its own updateMatrixWorld back on uninstall', () => {
    const p = pair(7);
    const rnd = mulberry32(77);
    updateBoth(p);
    p.handle.uninstall();
    expect(Object.prototype.hasOwnProperty.call(p.walk, 'updateMatrixWorld')).toBe(false);
    randomEdits(p, rnd, 6);
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('matches three when an object is removed, left out for two updates and added back', () => {
    const p = pair(8);
    const rnd = mulberry32(88);
    updateBoth(p);
    const moved = flat(p.plain)[4];
    const movedWalk = flat(p.walk)[4];
    moved.parent!.remove(moved);
    movedWalk.parent!.remove(movedWalk);
    updateBoth(p);
    expectSame(p.plain, p.walk);
    randomEdits(p, rnd, 4);
    updateBoth(p);
    expectSame(p.plain, p.walk);

    const target = (scene: THREE.Scene): THREE.Object3D => flat(scene)[20];
    target(p.plain).add(moved);
    target(p.walk).add(movedWalk);
    moved.position.set(3, 1, -2);
    movedWalk.position.set(3, 1, -2);
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });
});

describe('matrixWalk with write traps (sleeping units)', () => {
  /** A pair whose units go to sleep after 3 clean scans; `settle` runs enough updates for all of them to sleep. */
  const sleepy = (seed: number, opts: Parameters<typeof installMatrixWalk>[1] = {}): Pair => pair(seed, { watchAfter: 3, ...opts });
  const settle = (p: Pair): void => { for (let k = 0; k < 6; k++) updateBoth(p); };

  it('stops scanning units that hold still, and still matches three', () => {
    const p = sleepy(11);
    settle(p);
    expectSame(p.plain, p.walk);
    const s = p.handle.stats();
    expect(s.scanned).toBe(0);
    expect(s.asleep).toBe(flat(p.walk).length);
    expect(s.updated).toBe(0);
  });

  it('wakes only the unit that was written to, in the same update', () => {
    const p = sleepy(12);
    const rnd = mulberry32(120);
    settle(p);
    const total = flat(p.walk).length;
    for (let f = 0; f < 30; f++) {
      randomEdits(p, rnd, 1 + Math.floor(rnd() * 3));
      updateBoth(p);
      expectSame(p.plain, p.walk);
      const s = p.handle.stats();
      expect(s.scanned).toBeGreaterThan(0);
      expect(s.scanned).toBeLessThan(total / 2);
    }
    settle(p);
    expect(p.handle.stats().scanned).toBe(0);
  });

  it('catches every kind of write on a sleeping node', () => {
    const p = sleepy(13);
    settle(p);
    const other = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.2, 0.1));
    const m = new THREE.Matrix4().makeRotationX(0.4).setPosition(1, 2, 3);
    const writes: ((o: THREE.Object3D) => void)[] = [
      (o) => { o.position.y = 7; },
      (o) => o.position.set(1, 2, 3),
      (o) => o.position.add(new THREE.Vector3(0.5, 0, 0)),
      (o) => { o.rotation.z = 0.7; },
      (o) => o.rotation.set(0.1, 0.2, 0.3),
      (o) => o.quaternion.slerp(other, 0.5),
      (o) => o.quaternion.copy(other),
      (o) => o.rotateY(0.3),
      (o) => o.lookAt(5, 1, -3),
      (o) => o.translateZ(2),
      (o) => o.scale.setScalar(1.7),
      (o) => { o.scale.x = 0.25; },
      (o) => o.applyMatrix4(m),
    ];
    writes.forEach((write, k) => {
      const idx = 3 + k * 7;
      write(flat(p.plain)[idx]);
      write(flat(p.walk)[idx]);
      updateBoth(p);
      expectSame(p.plain, p.walk);
      settle(p);
      expect(p.handle.stats().scanned).toBe(0);
    });
  });

  it('catches add and remove under a sleeping unit', () => {
    const p = sleepy(14);
    settle(p);
    const grow = (scene: THREE.Scene): void => {
      const g = new THREE.Group();
      g.position.set(1, 2, 3);
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
      flat(scene)[9].add(g);
    };
    grow(p.plain); grow(p.walk);
    updateBoth(p);
    expectSame(p.plain, p.walk);

    settle(p);
    for (const scene of [p.plain, p.walk]) { const o = flat(scene)[17]; o.parent!.remove(o); }
    updateBoth(p);
    expectSame(p.plain, p.walk);

    settle(p);
    // move a subtree from one sleeping unit to another, then move it
    const a = flat(p.plain)[5], b = flat(p.walk)[5];
    flat(p.plain)[40].add(a); flat(p.walk)[40].add(b);
    updateBoth(p);
    expectSame(p.plain, p.walk);
    settle(p);
    a.position.x += 2; b.position.x += 2;
    updateBoth(p);
    expectSame(p.plain, p.walk);

    settle(p);
    for (const scene of [p.plain, p.walk]) { const g = new THREE.Group(); g.position.set(9, 0, 9); scene.add(g); }
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('a hand-set matrix on a sleeping node with matrixAutoUpdate off is picked up from matrixWorldNeedsUpdate', () => {
    const plain = makeScene(15), walk = makeScene(15);
    for (const scene of [plain, walk]) flat(scene)[6].matrixAutoUpdate = false;
    const p: Pair = { plain, walk, handle: installMatrixWalk(walk, { watchAfter: 3 }) };
    settle(p);
    for (const scene of [p.plain, p.walk]) {
      flat(scene)[6].matrix.makeTranslation(4, 5, 6);
      flat(scene)[6].matrixWorldNeedsUpdate = true;
    }
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });

  it('skipped parts of a sleeping unit catch up on wake() and when skipping is off', () => {
    const hidden = new Set<THREE.Object3D>();
    let active = true;
    const p = sleepy(16, { skip: (o) => hidden.has(o), skipActive: () => active });
    const root = p.walk.children[2];
    const twin = p.plain.children[2];
    hidden.add(root);
    settle(p);
    // moved while hidden: its matrices wait
    root.position.x += 3; twin.position.x += 3;
    updateBoth(p);
    const before = Array.from(root.matrixWorld.elements);
    settle(p);
    expect(Array.from(root.matrixWorld.elements)).toEqual(before);
    expect(before).not.toEqual(Array.from(twin.matrixWorld.elements));
    // shown again: the culler reports it
    hidden.delete(root);
    p.handle.wake(root);
    updateBoth(p);
    expectSame(p.plain, p.walk);

    // hidden and moved again, then an update while nothing is being skipped (no cull pass)
    hidden.add(root);
    p.handle.wake(root);
    settle(p);
    root.position.z -= 2; twin.position.z -= 2;
    settle(p);
    hidden.clear();
    active = false;
    updateBoth(p);
    expectSame(p.plain, p.walk);
  });
});
