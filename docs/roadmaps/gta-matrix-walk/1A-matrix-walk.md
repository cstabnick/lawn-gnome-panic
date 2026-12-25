Epic: 1 Incremental matrix walk
Depends on: none

## Environment
Working directory: C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\oarfish (repo root, a git worktree; never commit,
stash or switch branches). Node: in Git Bash run `export PATH="/c/Program Files/nodejs:$PATH"` if node is not found.
Dependencies are installed. three.js is 0.187. Do not start a dev server or a browser, and do not run `npm run build`.
Edit ONLY the two files named under Change. No new dependencies.

## Goal
`games/gnome-theft-auto/src/engine/matrixWalk.ts` has a stub `installMatrixWalk`. Fill it in: it replaces a scene's
`updateMatrixWorld` with an incremental update that gives exactly the same `matrixWorld` on every node as three's own
walk, but only calls three's update on subtrees whose position, rotation, scale or children changed. Add a vitest file
that proves the "exactly the same" part.

## Read first
- games/gnome-theft-auto/src/engine/matrixWalk.ts: the stub. Keep its header comment, its three exported interfaces
  and the exported function's signature exactly as they are; replace only the function body (and add private helpers).
- node_modules/three/src/core/Object3D.js: `updateMatrix()` and `updateMatrixWorld(force)`. This is what you must
  match. In short:
  ```js
  updateMatrix() { this.matrix.compose(this.position, this.quaternion, this.scale); this.matrixWorldNeedsUpdate = true; }
  updateMatrixWorld(force) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix);
        else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    for (const child of this.children) child.updateMatrixWorld(force);
  }
  ```
- games/gnome-theft-auto/src/engine/cull.test.ts (first 30 lines only): the test style (vitest, three imported as
  `import * as THREE from 'three'`).

## Change
- games/gnome-theft-auto/src/engine/matrixWalk.ts: implement `installMatrixWalk` as in Design below.
- games/gnome-theft-auto/src/engine/matrixWalk.test.ts (new): the tests under Done when.

## Design (follow it exactly; it was checked against the game)

Terms: a *unit* is one direct child of the scene, with flat data about its whole subtree.

```ts
interface Unit {
  nodes: THREE.Object3D[];   // the subtree in depth-first pre-order; nodes[0] is the unit's root
  end: Int32Array;           // end[i] = index just past the last descendant of nodes[i]
  snap: Float64Array;        // 10 numbers per node: position x y z, quaternion x y z w, scale x y z
  kids: Int32Array;          // children.length of each node when the list was built
  last: (THREE.Object3D | undefined)[];   // the last child of each node when the list was built
  stale: Uint8Array;         // 1 = this node was skipped, so its subtree must be recomputed when it is next scanned
  frame: number;             // the update counter value when this unit was last scanned or built
}
```
Keep units in a `WeakMap<THREE.Object3D, Unit>` owned by the install call. Keep an update counter `frame` that goes up
by one per call of the replaced `updateMatrixWorld`.

`installMatrixWalk(scene, opts)`:
1. `const base = scene.updateMatrixWorld;` (whatever is there now, own property or prototype). Remember whether the
   scene had an OWN property `updateMatrixWorld` before (`Object.prototype.hasOwnProperty.call`).
2. Assign `scene.updateMatrixWorld = function (force?: boolean): void { ... }` (the replacement below).
3. `uninstall()` restores it: if there was an own property before, assign `base` back; otherwise `delete` the own
   property. After uninstall the scene behaves as before the install.
4. `stats()` returns the counters of the most recent update (a new plain object each call is fine).

The replacement `updateMatrixWorld(force)`:
1. `frame++`; reset the counters `scanned`, `updated`, `rebuilt`, `skipped` to 0.
2. If `force === true`: call `base.call(scene, true)`, forget every unit (replace the WeakMap with a new one), set
   `nodes` to 0 and return.
3. The scene's own node, exactly as three does for one node:
   `if (scene.matrixAutoUpdate) scene.updateMatrix();` then if `scene.matrixWorldNeedsUpdate`: when
   `scene.matrixWorldAutoUpdate === true` set `scene.matrixWorld` (copy of `scene.matrix` when `scene.parent === null`,
   else `multiplyMatrices(scene.parent.matrixWorld, scene.matrix)`), then `scene.matrixWorldNeedsUpdate = false`.
   Keep a private copy of the 16 `scene.matrixWorld.elements` from the previous update. If any element differs from
   that copy (or there is no copy yet), the scene itself moved: update the copy and set a local `sceneMoved = true`.
4. For each `child` of `scene.children` (index loop, the array is not modified during it):
   - `let u = units.get(child)`.
   - If `sceneMoved`, or `u` is undefined, or `u.frame !== frame - 1`: `u = build(child)` (below), `rebuilt++`.
   - Otherwise `scan(u)` (below).
   - `u.frame = frame`.
5. `nodes` = the sum of `u.nodes.length` over the scene's children this update.

`build(root)`: call `root.updateMatrixWorld(true)` (three's own update of the whole subtree; `updated++`). Then walk
the subtree in pre-order (an explicit stack or recursion, parent before its children, children in array order) and
fill a new Unit: `nodes`, `end`, `snap` (from `o.position.x/y/z`, `o.quaternion.x/y/z/w`, `o.scale.x/y/z`), `kids`
(`o.children.length`), `last` (`o.children[o.children.length - 1]`), and `stale[i] = 1` if `opts.skip?.(o)` is true for
that node, else 0. Store it in the WeakMap and return it.

`scan(u)`:
```
let done = 0;                       // nodes with index < done were already recomputed by an ancestor in this scan
let i = 0;
while (i < u.nodes.length) {
  const o = u.nodes[i];
  if (skip && skip(o)) { u.stale[i] = 1; skipped++; i = u.end[i]; continue; }     // leave the whole subtree alone
  scanned++;
  const ch = o.children, len = ch.length;
  if (len !== u.kids[i] || (len > 0 && ch[len - 1] !== u.last[i])) {
    // a child was added or removed somewhere under this unit: start over for the whole unit
    build(u.nodes[0]) replaces this unit (store the new one in the WeakMap under the same root, rebuilt++), then return the new unit
  }
  let dirty = u.stale[i] === 1;
  if (o.matrixAutoUpdate) {
    compare the 10 numbers with u.snap at offset i * 10; if any differs (use !==), write all 10 and set dirty = true
  } else if (o.matrixWorldNeedsUpdate) dirty = true;
  if (o.matrixWorldAutoUpdate !== true) dirty = true;
  if (dirty) {
    u.stale[i] = 0;
    if (i >= done) { o.updateMatrixWorld(true); updated++; done = u.end[i]; }
  }
  i++;
}
```
`scan` returns the unit that is now current (the same one, or the rebuilt one), so step 4 can set its `frame`.
Notes that matter:
- Always call the object's own `o.updateMatrixWorld(true)` (a method call), never a copy of three's function: the game
  overrides that method on some objects.
- When `i < done` the node was recomputed by an ancestor's call; still compare and refresh its snapshot (the loop
  above does), just do not call the update again.
- Compare with `!==` so a NaN always counts as changed (three would recompute it every frame too).
- No allocation inside `scan` (no closures, arrays or objects per node): it runs over about 38,000 nodes a frame.
- `skip` is `opts.skip`, read once at install.

## Contract
The exports of matrixWalk.ts stay exactly as in the stub: `MatrixWalkOptions`, `MatrixWalkStats`, `MatrixWalk`,
`installMatrixWalk(scene: THREE.Object3D, opts?: MatrixWalkOptions): MatrixWalk`. The file keeps
`import type * as THREE from 'three'` if it needs no three values at run time (it should not: use the objects' own
methods); the test file imports three normally.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes (run from the repo root).
- From games/gnome-theft-auto: `npx vitest run src/engine/matrixWalk.test.ts` passes, with these tests. Use a helper
  that builds the same small scene twice from a seeded pseudo-random generator (a `mulberry32`-style function you write
  in the test; no `Math.random`): a `THREE.Scene` with about 30 direct children, each a `THREE.Group` tree two or
  three levels deep with `THREE.Mesh` or `THREE.Object3D` leaves (about 300 nodes in all), random positions,
  rotations and scales. One copy ("plain") is updated with three's own `scene.updateMatrixWorld()`; the other ("walk")
  has `installMatrixWalk`. A helper `same(a, b)` walks both scenes in the same order and expects every node's
  `matrixWorld.elements` to be equal (`toEqual` on `Array.from(...)`, exact).
  a. After the first update, and after 5 more updates with nothing changed, the two scenes are the same; from the
     second update on `stats().updated` is 0 and `stats().scanned` equals the node count without the scene.
  b. Each frame for 20 frames, apply the same random edits to both scenes (move a leaf's `position`, set a group's
     `rotation.y`, change a `scale`, on a few nodes picked by the seeded generator), update both: the same every frame.
     `stats().updated` is greater than 0 and less than a third of the node count.
  c. Structure: add a new child (with its own child) under a deep node in both, update: same. Remove a node in both,
     update: same. Remove one child and add another to the same parent in the same frame (the length is unchanged):
     same. Add a new direct child to the scene: same. `stats().rebuilt` is at least 1 in each of those updates.
  d. A node with `matrixAutoUpdate = false` whose `matrix` is set by hand and `matrixWorldNeedsUpdate = true`: same in
     both, including its children.
  e. `skip`: install with `skip: (o) => hidden.has(o)` for a `Set` you control. Put one direct child of the scene and
     one deeper node in the set, move things inside them and outside them, update: nodes outside the skipped subtrees
     match the plain scene, nodes inside keep the `matrixWorld` they had before (compare with a saved copy), and
     `stats().skipped` is 2. Then empty the set and update: the whole scene matches the plain one again.
  f. `scene.updateMatrixWorld(true)` gives the same result as plain, and the next ordinary update too.
  g. `uninstall()`: afterwards `Object.prototype.hasOwnProperty.call(scene, 'updateMatrixWorld')` is false, and
     updates still match the plain scene.
  h. An object removed from the scene, moved, left out for 2 updates and added back: same.

## Out of scope
Every other file, in particular games/gnome-theft-auto/src/engine/cull.ts and games/gnome-theft-auto/src/app.ts (the
planner already wired `installMatrixWalk(scene, { skip: culledNow })` there). Do not run the dev server, the build or
the other tests of the game.
