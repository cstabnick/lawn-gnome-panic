import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { isWatched, watchQuaternion, watchStructure, watchVector3, type WatchCell } from './matrixWatch';

function fresh(): WatchCell {
  return { dirty: false };
}

function translation(x: number, y: number, z: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(x, y, z);
}

describe('watchVector3', () => {
  it('keeps values and sets dirty only on changing writes', () => {
    const other = new THREE.Vector3(1, 2, 3);
    const m = translation(4, 5, 6);
    const cases: [string, THREE.Vector3, (v: THREE.Vector3) => void][] = [
      ['v.x = 5', new THREE.Vector3(0, 0, 0), (v) => { v.x = 5; }],
      ['set', new THREE.Vector3(0, 0, 0), (v) => { v.set(1, 2, 3); }],
      ['copy', new THREE.Vector3(0, 0, 0), (v) => { v.copy(other); }],
      ['add', new THREE.Vector3(0, 0, 0), (v) => { v.add(other); }],
      ['addScaledVector', new THREE.Vector3(0, 0, 0), (v) => { v.addScaledVector(other, 2); }],
      ['multiplyScalar', new THREE.Vector3(1, 1, 1), (v) => { v.multiplyScalar(2); }],
      ['lerp', new THREE.Vector3(0, 0, 0), (v) => { v.lerp(other, 0.5); }],
      ['setScalar', new THREE.Vector3(0, 0, 0), (v) => { v.setScalar(4); }],
      ['fromArray', new THREE.Vector3(0, 0, 0), (v) => { v.fromArray([7, 8, 9]); }],
      ['applyMatrix4', new THREE.Vector3(0, 0, 0), (v) => { v.applyMatrix4(m); }],
      ['setFromMatrixPosition', new THREE.Vector3(0, 0, 0), (v) => { v.setFromMatrixPosition(m); }],
      ['normalize', new THREE.Vector3(3, 0, 0), (v) => { v.normalize(); }],
      ['y += 1', new THREE.Vector3(0, 0, 0), (v) => { v.y += 1; }],
    ];
    for (const [name, v, write] of cases) {
      const cell = fresh();
      watchVector3(v, cell);
      expect(cell.dirty, name).toBe(false);
      write(v);
      expect(cell.dirty, name).toBe(true);
    }
    // Expected values for a few of the writes.
    const a = new THREE.Vector3(0, 0, 0);
    watchVector3(a, fresh());
    a.applyMatrix4(m);
    expect(a.toArray()).toEqual([4, 5, 6]);
    const b = new THREE.Vector3(0, 0, 0);
    watchVector3(b, fresh());
    b.fromArray([7, 8, 9]);
    expect(b.toArray()).toEqual([7, 8, 9]);
    const c = new THREE.Vector3(3, 0, 0);
    watchVector3(c, fresh());
    c.normalize();
    expect(c.toArray()).toEqual([1, 0, 0]);
  });

  it('does not set dirty for writes of the value already held, but does for NaN', () => {
    const v = new THREE.Vector3(1, 2, 3);
    const cell = fresh();
    watchVector3(v, cell);
    v.set(1, 2, 3);
    expect(cell.dirty).toBe(false);
    v.x = v.x;
    expect(cell.dirty).toBe(false);
    v.x = NaN;
    expect(cell.dirty).toBe(true);
  });

  it('keeps the values readable and the key list unchanged', () => {
    const v = new THREE.Vector3(1, 2, 3);
    watchVector3(v, fresh());
    expect(v.x).toBe(1);
    expect(v.y).toBe(2);
    expect(v.z).toBe(3);
    expect(v.toArray()).toEqual([1, 2, 3]);
    expect(Object.keys(v)).toEqual(['x', 'y', 'z']);
    expect(isWatched(v)).toBe(true);
  });

  it('clone is a plain, unwatched vector with equal values', () => {
    const v = new THREE.Vector3(1, 2, 3);
    watchVector3(v, fresh());
    const c = v.clone();
    expect(isWatched(c)).toBe(false);
    expect(c.toArray()).toEqual([1, 2, 3]);
    expect(v.equals(c)).toBe(true);
  });

  it('re-pointing sends writes only to the newest cell', () => {
    const v = new THREE.Vector3(0, 0, 0);
    const cellA = fresh();
    const cellB = fresh();
    watchVector3(v, cellA);
    watchVector3(v, cellB);
    v.x = 1;
    expect(cellA.dirty).toBe(false);
    expect(cellB.dirty).toBe(true);
  });
});

describe('watchQuaternion', () => {
  it('sets dirty on each changing write', () => {
    const other = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1);
    const axis = new THREE.Vector3(1, 0, 0);
    const cases: [string, THREE.Quaternion, (q: THREE.Quaternion) => void][] = [
      ['set', new THREE.Quaternion(), (q) => { q.set(0, 0, 1, 0); }],
      ['copy', new THREE.Quaternion(), (q) => { q.copy(other); }],
      ['setFromEuler', new THREE.Quaternion(), (q) => { q.setFromEuler(new THREE.Euler(0.1, 0.2, 0.3)); }],
      ['setFromAxisAngle', new THREE.Quaternion(), (q) => { q.setFromAxisAngle(axis, 0.5); }],
      ['multiply', new THREE.Quaternion(), (q) => { q.multiply(other); }],
      ['premultiply', new THREE.Quaternion(), (q) => { q.premultiply(other); }],
      ['slerp', new THREE.Quaternion(), (q) => { q.slerp(other, 0.3); }],
      ['x = 0.5', new THREE.Quaternion(), (q) => { q.x = 0.5; }],
      ['identity', new THREE.Quaternion(0, 1, 0, 0), (q) => { q.identity(); }],
      ['normalize', new THREE.Quaternion(0, 0, 0, 2), (q) => { q.normalize(); }],
    ];
    for (const [name, q, write] of cases) {
      const cell = fresh();
      watchQuaternion(q, cell);
      expect(cell.dirty, name).toBe(false);
      write(q);
      expect(cell.dirty, name).toBe(true);
    }
  });

  it('keeps values readable and copy of itself is not dirty', () => {
    const q = new THREE.Quaternion(0, 0, 0, 1);
    const cell = fresh();
    watchQuaternion(q, cell);
    expect([q.x, q.y, q.z, q.w]).toEqual([0, 0, 0, 1]);
    q.copy(q.clone());
    expect(cell.dirty).toBe(false);
    expect(isWatched(q)).toBe(true);
    expect(isWatched(q.clone())).toBe(false);
  });
});

describe('Object3D writes', () => {
  it('a watched object flags every write the same as an unwatched twin', () => {
    const m = translation(1, 2, 3);
    const other = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7);
    const writes: [string, (o: THREE.Object3D) => void][] = [
      ['rotation.y', (o) => { o.rotation.y = 0.4; }],
      ['rotation.set', (o) => { o.rotation.set(0.1, 0, 0); }],
      ['rotateY', (o) => { o.rotateY(0.2); }],
      ['lookAt', (o) => { o.lookAt(1, 2, 3); }],
      ['translateX', (o) => { o.translateX(1); }],
      ['position.z', (o) => { o.position.z = 9; }],
      ['scale.setScalar', (o) => { o.scale.setScalar(2); }],
      ['applyMatrix4', (o) => { o.applyMatrix4(m); }],
      ['quaternion.slerp', (o) => { o.quaternion.slerp(other, 0.5); }],
    ];
    for (const [name, write] of writes) {
      const watched = new THREE.Object3D();
      const twin = new THREE.Object3D();
      const cell = fresh();
      watchVector3(watched.position, cell);
      watchVector3(watched.scale, cell);
      watchQuaternion(watched.quaternion, cell);
      expect(cell.dirty, name).toBe(false);
      write(watched);
      write(twin);
      expect(cell.dirty, name).toBe(true);
      watched.updateMatrix();
      twin.updateMatrix();
      expect(Array.from(watched.matrix.elements), name).toEqual(Array.from(twin.matrix.elements));
    }
    const o = new THREE.Object3D();
    watchQuaternion(o.quaternion, fresh());
    o.rotation.y = 0.4;
    expect(o.rotation.y).toBeCloseTo(0.4);
  });
});

describe('watchStructure', () => {
  const originalAdd = THREE.Object3D.prototype.add;
  const originalRemove = THREE.Object3D.prototype.remove;
  const originalAttach = THREE.Object3D.prototype.attach;
  let undo: (() => void) | undefined;

  afterEach(() => {
    undo?.();
    undo = undefined;
  });

  it('reports the parent on add, remove, removeFromParent, clear and attach', () => {
    const seen: THREE.Object3D[] = [];
    undo = watchStructure(THREE.Object3D.prototype, (p) => seen.push(p));

    const parent = new THREE.Object3D();
    const child = new THREE.Object3D();
    parent.add(child);
    expect(seen).toEqual([parent]);

    seen.length = 0;
    const a = new THREE.Object3D();
    const b = new THREE.Object3D();
    parent.add(a, b);
    expect(seen).toContain(parent);

    seen.length = 0;
    parent.remove(child);
    expect(seen).toEqual([parent]);

    seen.length = 0;
    const other = new THREE.Object3D();
    other.add(child);
    parent.add(child);
    seen.length = 0;
    other.add(child);
    expect(seen).toContain(other);
    expect(seen).toContain(parent);

    seen.length = 0;
    child.removeFromParent();
    expect(seen).toContain(other);

    seen.length = 0;
    parent.add(child);
    seen.length = 0;
    parent.clear();
    expect(seen).toContain(parent);

    seen.length = 0;
    const moved = new THREE.Object3D();
    parent.attach(moved);
    expect(seen).toContain(parent);
  });

  it('the undo function restores the original add and remove', () => {
    const seen: THREE.Object3D[] = [];
    const restore = watchStructure(THREE.Object3D.prototype, (p) => seen.push(p));
    restore();
    undo = undefined;
    expect(THREE.Object3D.prototype.add).toBe(originalAdd);
    expect(THREE.Object3D.prototype.remove).toBe(originalRemove);
    expect(THREE.Object3D.prototype.attach).toBe(originalAttach);

    const parent = new THREE.Object3D();
    parent.add(new THREE.Object3D());
    expect(seen).toEqual([]);
  });
});
