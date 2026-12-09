// Write traps for the incremental matrix walk (matrixWalk.ts): a still object costs nothing per frame, because any
// write to its position, quaternion or scale, and any add() or remove() on it, raises a flag at the moment it
// happens. The walk then looks only at units whose flag is up. Nothing is polled and nothing is late.
//
// A watched Vector3 keeps its x, y and z as accessors on the instance (shared getter and setter functions, the values
// in symbol-keyed fields); a watched Quaternion does the same for _x, _y, _z and _w, which every Quaternion and Euler
// write goes through. A write of the value already held does not raise the flag.
import type * as THREE from 'three';

/** Shared by everything in one unit of the walk: any watched write that changes a value sets `dirty`. */
export interface WatchCell {
  dirty: boolean;
}

// Module-level keys. The cell pointer and the raw values live under these symbols, so they never show in Object.keys.
const CELL = Symbol('watchCell');
const VX = Symbol('x'), VY = Symbol('y'), VZ = Symbol('z');                          // Vector3 values
const QX = Symbol('_x'), QY = Symbol('_y'), QZ = Symbol('_z'), QW = Symbol('_w');    // Quaternion values

type Bag = Record<symbol, unknown>;

/** One shared accessor pair per trapped field. Every watched object uses these same functions. */
function trap(key: symbol): PropertyDescriptor {
  return {
    enumerable: true,
    configurable: true,
    get(this: Bag) { return this[key]; },
    set(this: Bag, v: unknown) {
      if (this[key] !== v) { this[key] = v; (this[CELL] as WatchCell).dirty = true; }
    },
  };
}

const DX = trap(VX), DY = trap(VY), DZ = trap(VZ);
const DQX = trap(QX), DQY = trap(QY), DQZ = trap(QZ), DQW = trap(QW);

function hold(o: object, key: symbol, value: unknown): void {
  Object.defineProperty(o, key, { value, writable: true, enumerable: false, configurable: true });
}

/** Makes every changing write to v.x, v.y or v.z set cell.dirty. Calling it again points the vector at the new cell. */
export function watchVector3(v: THREE.Vector3, cell: WatchCell): void {
  if (isWatched(v)) { (v as unknown as Bag)[CELL] = cell; return; }
  const x = v.x, y = v.y, z = v.z;
  hold(v, CELL, cell);
  hold(v, VX, x);
  hold(v, VY, y);
  hold(v, VZ, z);
  Object.defineProperty(v, 'x', DX);
  Object.defineProperty(v, 'y', DY);
  Object.defineProperty(v, 'z', DZ);
}

/** Makes every changing write to the quaternion (through any Quaternion or Euler method) set cell.dirty. */
export function watchQuaternion(q: THREE.Quaternion, cell: WatchCell): void {
  if (isWatched(q)) { (q as unknown as Bag)[CELL] = cell; return; }
  const raw = q as unknown as { _x: number; _y: number; _z: number; _w: number };
  const x = raw._x, y = raw._y, z = raw._z, w = raw._w;
  hold(q, CELL, cell);
  hold(q, QX, x);
  hold(q, QY, y);
  hold(q, QZ, z);
  hold(q, QW, w);
  Object.defineProperty(q, '_x', DQX);
  Object.defineProperty(q, '_y', DQY);
  Object.defineProperty(q, '_z', DQZ);
  Object.defineProperty(q, '_w', DQW);
}

/** True once watchVector3 or watchQuaternion has been called on this object. */
export function isWatched(o: object): boolean {
  return Object.prototype.hasOwnProperty.call(o, CELL);
}

/**
 * Wraps `add`, `remove` and `attach` on `proto` (Object3D.prototype) so `onChange(parent)` runs after every call.
 * attach is wrapped too: in three.js it links the child without calling add(), so it would otherwise go unseen.
 * Returns a function that puts the original methods back.
 */
export function watchStructure(proto: object, onChange: (parent: THREE.Object3D) => void): () => void {
  type Method = (...args: THREE.Object3D[]) => unknown;
  const p = proto as { add: Method; remove: Method; attach: Method };
  const add = p.add, remove = p.remove, attach = p.attach;
  p.add = function (this: THREE.Object3D, ...args: THREE.Object3D[]) { const r = add.apply(this, args); onChange(this); return r; };
  p.remove = function (this: THREE.Object3D, ...args: THREE.Object3D[]) { const r = remove.apply(this, args); onChange(this); return r; };
  p.attach = function (this: THREE.Object3D, ...args: THREE.Object3D[]) { const r = attach.apply(this, args); onChange(this); return r; };
  return () => { p.add = add; p.remove = remove; p.attach = attach; };
}
