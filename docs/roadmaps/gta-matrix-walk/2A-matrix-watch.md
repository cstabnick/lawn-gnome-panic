Epic: 2 Write traps
Depends on: none

## Environment
Working directory: C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\oarfish (repo root, a git worktree; never commit,
stash or switch branches). Node: in Git Bash run `export PATH="/c/Program Files/nodejs:$PATH"` if node is not found.
Dependencies are installed. three.js is 0.187. Do not start a dev server or a browser, and do not run `npm run build`.
Edit ONLY the two files named under Change. No new dependencies. The planner is editing
games/gnome-theft-auto/src/engine/matrixWalk.ts at the same time: `tsc` errors in that file are not yours.

## Goal
`games/gnome-theft-auto/src/engine/matrixWatch.ts` has four stubs. Fill them in so that any write that changes a
watched `THREE.Vector3` or `THREE.Quaternion` sets `cell.dirty = true`, and `add` / `remove` calls on objects are
reported. Add a vitest file that proves every way of writing is caught.

## Read first
- games/gnome-theft-auto/src/engine/matrixWatch.ts: the stubs and the header comment. Keep the header, the
  `WatchCell` interface and every exported signature exactly.
- node_modules/three/src/math/Quaternion.js: the class keeps its values in own fields `_x`, `_y`, `_z`, `_w`; `x`, `y`,
  `z`, `w` are prototype accessors that read and write them; every method writes `this._x = ...`.
- node_modules/three/src/math/Vector3.js: own fields `x`, `y`, `z`; every method writes `this.x = ...`.
- node_modules/three/src/core/Object3D.js: `add(object)` and `remove(object)` (both accept several arguments and call
  themselves once per argument), and how `rotation` (an Euler) and `quaternion` keep each other in step with
  `_onChange` callbacks: a write to `rotation` ends as writes to `quaternion._x` and so on.

## Change
- games/gnome-theft-auto/src/engine/matrixWatch.ts: implement as in Design.
- games/gnome-theft-auto/src/engine/matrixWatch.test.ts (new): the tests under Done when.

## Design (follow it exactly)
Module-level, created once:
```ts
const CELL = Symbol('watchCell');
const VX = Symbol('x'), VY = Symbol('y'), VZ = Symbol('z');            // Vector3 values
const QX = Symbol('_x'), QY = Symbol('_y'), QZ = Symbol('_z'), QW = Symbol('_w');   // Quaternion values
```
and ONE shared property descriptor per trapped field, built by a small factory, for example:
```ts
function trap(key: symbol): PropertyDescriptor {
  return {
    enumerable: true,
    configurable: true,
    get(this: Record<symbol, unknown>) { return this[key]; },
    set(this: Record<symbol, unknown>, v: unknown) {
      if (this[key] !== v) { this[key] = v; (this[CELL] as WatchCell).dirty = true; }
    },
  };
}
const DX = trap(VX), DY = trap(VY), DZ = trap(VZ);   // and four for the quaternion
```
The getter and setter functions are shared by every watched object: never create a closure per object.
`!==` is deliberate: writing the value already held does not set dirty, and writing NaN always does.

`watchVector3(v, cell)`:
- If `v` already has the `CELL` field (it is watched): set `v[CELL] = cell` and return.
- Otherwise read `v.x`, `v.y`, `v.z`; define the fields `CELL`, `VX`, `VY`, `VZ` on `v` with
  `Object.defineProperty(v, SYMBOL, { value, writable: true, enumerable: false, configurable: true })` (in that fixed
  order, so every watched vector has the same shape); then `Object.defineProperty(v, 'x', DX)`, `'y'`, `'z'` (in that
  order). After this `v.x` reads the same number as before and `Object.keys(v)` still lists `x`, `y`, `z`.

`watchQuaternion(q, cell)`: the same for the own fields `'_x'`, `'_y'`, `'_z'`, `'_w'` of the quaternion (values in
`QX`..`QW`). Do not touch the prototype accessors `x`, `y`, `z`, `w` or `_onChangeCallback`.

`isWatched(o)`: `Object.prototype.hasOwnProperty.call(o, CELL)`.

`watchStructure(proto, onChange)`: `const add = proto.add, remove = proto.remove;` then assign
```ts
proto.add = function (this: THREE.Object3D, ...args: THREE.Object3D[]) { const r = add.apply(this, args); onChange(this); return r; };
proto.remove = function (this: THREE.Object3D, ...args: THREE.Object3D[]) { const r = remove.apply(this, args); onChange(this); return r; };
```
(cast `proto` as needed; no `any` in exported signatures). The returned function assigns `add` and `remove` back.

## Contract
Exactly the exports of the stub: `WatchCell`, `watchVector3`, `watchQuaternion`, `isWatched`, `watchStructure`, with
the stub's signatures. The file keeps `import type * as THREE from 'three'` (no three values at run time).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` reports no error in matrixWatch.ts or matrixWatch.test.ts.
- From games/gnome-theft-auto: `npx vitest run src/engine/matrixWatch.test.ts` passes, with these tests (each makes a
  fresh `cell = { dirty: false }`, and resets `cell.dirty = false` between steps):
  a. Vector3: after `watchVector3(v, cell)` the values read the same; `cell.dirty` is false. Each of these sets dirty
     and leaves the right value: `v.x = 5`, `v.set(1, 2, 3)`, `v.copy(other)`, `v.add(other)`, `v.addScaledVector(other, 2)`,
     `v.multiplyScalar(2)`, `v.lerp(other, 0.5)`, `v.setScalar(4)`, `v.fromArray([7, 8, 9])`, `v.applyMatrix4(m)` (a
     translation matrix), `v.setFromMatrixPosition(m)`, `v.normalize()` (on a non-unit vector), `v.y += 1`.
     Writing the same values again (`v.set` with the current values, `v.x = v.x`) leaves dirty false. `v.x = NaN` sets
     dirty. `v.clone()` returns a plain vector with the same values for which `isWatched` is false. `v.equals(v.clone())`
     is true. `v.toArray()` and `Object.keys(v)` give `[x, y, z]` values and `['x', 'y', 'z']`.
  b. Quaternion: after `watchQuaternion(q, cell)` values read the same. Each sets dirty: `q.set(0, 0, 1, 0)`,
     `q.copy(other)`, `q.setFromEuler(new THREE.Euler(0.1, 0.2, 0.3))`, `q.setFromAxisAngle(axis, 0.5)`,
     `q.multiply(other)`, `q.premultiply(other)`, `q.slerp(other, 0.3)`, `q.x = 0.5`, `q.identity()` (from a
     non-identity value), `q.normalize()` (from a non-unit value). `q.copy(q.clone())` leaves dirty false.
  c. Object3D (the real use): `const o = new THREE.Object3D();` watch `o.position`, `o.scale` and `o.quaternion` with one
     cell. Each sets dirty: `o.rotation.y = 0.4`, `o.rotation.set(0.1, 0, 0)`, `o.rotateY(0.2)`, `o.lookAt(1, 2, 3)`,
     `o.translateX(1)`, `o.position.z = 9`, `o.scale.setScalar(2)`, `o.applyMatrix4(m)`, `o.quaternion.slerp(other, 0.5)`.
     After each, a twin object that was never watched and received the same calls has the same `matrix` after
     `updateMatrix()` on both (compare `Array.from(o.matrix.elements)` with `toEqual`).
     `o.rotation.y` reads back what was written.
  d. Re-pointing: `watchVector3(v, cellA)` then `watchVector3(v, cellB)`: a write sets only `cellB.dirty`.
  e. watchStructure on `THREE.Object3D.prototype` with a recording callback: `parent.add(child)` reports `parent`;
     `parent.add(a, b)` reports `parent` at least once; `parent.remove(child)` reports `parent`; `other.add(child)`
     when `child` already has a parent reports both the new and the old parent; `child.removeFromParent()` and
     `parent.clear()` report `parent`; `parent.attach(child)` reports `parent`. After calling the returned undo
     function, `THREE.Object3D.prototype.add` and `.remove` are the original functions again (compare with references
     saved before) and nothing is reported. Always call the undo function in a `finally` or `afterEach`, so other
     tests in the run see the original prototype.

## Out of scope
Every other file, in particular games/gnome-theft-auto/src/engine/matrixWalk.ts, matrixWalk.test.ts, cull.ts and
app.ts. Do not run the dev server, the build or the other tests of the game.
