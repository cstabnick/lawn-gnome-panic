// The scene's per-frame matrix update, done incrementally: only what moved is recomputed.
//
// three's Scene.updateMatrixWorld visits every node every frame and recomposes its matrices (23,000 nodes a frame at
// Turfton, of which about 2,600 ever move: a quarter of the frame). installMatrixWalk replaces that walk on one scene
// with a flat scan: each direct child of the scene keeps a list of its nodes and their last position, rotation and
// scale, and three's own updateMatrixWorld(true) runs only on subtrees where one of those changed (or a child was
// added or removed). The matrices come out the same as three's walk; nothing is delayed or approximated.
// The scan reads no property of the scene objects themselves: each list keeps the position, quaternion, scale and
// children array of its nodes (three never replaces those), because a property read on objects of many shapes (meshes,
// groups, sprites, objects the culler wrapped) is slow enough that a first version that read `o.position` per node
// cost as much as three's walk.
// Rules for game code:
// - If you write an object's matrixWorld yourself for one render (a speech bubble fitted to the screen in
//   onBeforeRender), put it back in onAfterRender: nothing rebuilds it from position and scale any more.
// - Add and remove children with add() / remove(). A child spliced into the middle of `children` by hand is not seen.
// - matrixAutoUpdate and matrixWorldAutoUpdate are read when a list is built: set them before the object is added.
// - When an object starts or stops being skippable (the culler wraps it), call invalidate(object).
// Check: node tools/gta-matrix-walk.mjs compares every world matrix with a fresh one while driving the map.
// Roadmap and measurements: docs/roadmaps/gta-matrix-walk.md.
import type * as THREE from 'three';

export interface MatrixWalkOptions {
  /** True when this object's subtree must be left alone this frame (a root the culler has hidden). Default: never. */
  skip?: (o: THREE.Object3D) => boolean;
  /**
   * True for objects `skip` can ever be true for (the culler's wrapped roots); asked when a list is built, and `skip`
   * is then only asked for those. Default: every object is asked every frame (slow on a big scene).
   */
  canSkip?: (o: THREE.Object3D) => boolean;
}

/** Counts from the last update (the ?perf overlay, tests). */
export interface MatrixWalkStats {
  /** Nodes held in the lists of the scene's children. */
  nodes: number;
  /** Nodes compared this update. */
  scanned: number;
  /** Subtree roots three's updateMatrixWorld(true) was called on this update. */
  updated: number;
  /** Children of the scene whose list was (re)built this update. */
  rebuilt: number;
  /** Subtree roots left alone because `skip` returned true. */
  skipped: number;
}

export interface MatrixWalk {
  stats(): MatrixWalkStats;
  /** Rebuilds the list that holds `o` on the next update (it became skippable, or stopped being). */
  invalidate(o: THREE.Object3D): void;
  /** Gives the scene its own updateMatrixWorld back. */
  uninstall(): void;
}

/** Node flags. */
const TRS = 1;        // matrixAutoUpdate: compare position, quaternion and scale
const FLAGGED = 2;    // matrixAutoUpdate off: recompute when matrixWorldNeedsUpdate is set
const ALWAYS = 4;     // matrixWorldAutoUpdate off: three forces its children every frame, so do the same
const SKIPPABLE = 8;  // ask opts.skip for this node

/** One direct child of the scene, with flat data about its whole subtree. */
interface Unit {
  /** The subtree in depth-first pre-order; nodes[0] is the unit's root. */
  nodes: THREE.Object3D[];
  /** Each node's own position, quaternion, scale and children array (three never replaces them). */
  pos: THREE.Vector3[];
  quat: THREE.Quaternion[];
  scl: THREE.Vector3[];
  kidArr: THREE.Object3D[][];
  /** end[i] = index just past the last descendant of nodes[i]. */
  end: Int32Array;
  /** 10 numbers per node: position x y z, quaternion x y z w, scale x y z. */
  snap: Float64Array;
  /** children.length of each node when the list was built, and its last child. */
  kids: Int32Array;
  last: (THREE.Object3D | undefined)[];
  flags: Uint8Array;
  /** 1 = this node was skipped, so its subtree must be recomputed when it is next scanned. */
  stale: Uint8Array;
  /** The update counter value when this unit was last scanned or built. */
  frame: number;
}

/** Replaces `scene.updateMatrixWorld` with the incremental update. */
export function installMatrixWalk(scene: THREE.Object3D, opts: MatrixWalkOptions = {}): MatrixWalk {
  const skip = opts.skip;
  const canSkip = opts.canSkip;
  const hadOwn = Object.prototype.hasOwnProperty.call(scene, 'updateMatrixWorld');
  const base = scene.updateMatrixWorld;

  let units = new WeakMap<THREE.Object3D, Unit>();
  /** The unit of scene.children[c] at the last update, so the usual frame needs no map lookup. */
  let order: (Unit | undefined)[] = [];
  let frame = 0;
  let scanned = 0;
  let updated = 0;
  let rebuilt = 0;
  let skipped = 0;
  let nodeCount = 0;
  const sceneElems = new Float64Array(16);
  let haveSceneElems = false;

  /** Runs three's own update on the subtree of `root` and makes a new unit for it. */
  function build(root: THREE.Object3D): Unit {
    updated++;
    root.updateMatrixWorld(true);
    const nodes: THREE.Object3D[] = [];
    const ends: number[] = [];
    const visit = (o: THREE.Object3D): void => {
      const at = nodes.length;
      nodes.push(o);
      ends.push(0);
      for (const c of o.children) visit(c);
      ends[at] = nodes.length;
    };
    visit(root);
    const n = nodes.length;
    const u: Unit = {
      nodes, pos: [], quat: [], scl: [], kidArr: [],
      end: Int32Array.from(ends),
      snap: new Float64Array(n * 10),
      kids: new Int32Array(n),
      last: [],
      flags: new Uint8Array(n),
      stale: new Uint8Array(n),
      frame,
    };
    const a = u.snap;
    for (let i = 0; i < n; i++) {
      const o = nodes[i];
      const p = o.position, q = o.quaternion, s = o.scale, ch = o.children;
      u.pos.push(p); u.quat.push(q); u.scl.push(s); u.kidArr.push(ch);
      const k = i * 10;
      a[k] = p.x; a[k + 1] = p.y; a[k + 2] = p.z;
      a[k + 3] = q.x; a[k + 4] = q.y; a[k + 5] = q.z; a[k + 6] = q.w;
      a[k + 7] = s.x; a[k + 8] = s.y; a[k + 9] = s.z;
      u.kids[i] = ch.length;
      u.last.push(ch[ch.length - 1]);
      const able = skip !== undefined && (canSkip === undefined || canSkip(o));
      u.flags[i] = (o.matrixAutoUpdate ? TRS : FLAGGED) | (o.matrixWorldAutoUpdate !== true ? ALWAYS : 0) | (able ? SKIPPABLE : 0);
      u.stale[i] = able && skip(o) ? 1 : 0;
    }
    units.set(root, u);
    return u;
  }

  /** Recomputes only the nodes of `u` that changed. Returns the unit that is current afterwards. */
  function scan(u: Unit): Unit {
    const nodes = u.nodes, pos = u.pos, quat = u.quat, scl = u.scl, kidArr = u.kidArr;
    const end = u.end, stale = u.stale, flags = u.flags, kids = u.kids, last = u.last, a = u.snap;
    const n = nodes.length;
    let done = 0; // nodes with index < done were already recomputed by an ancestor in this scan
    let i = 0;
    while (i < n) {
      const f = flags[i];
      if ((f & SKIPPABLE) !== 0 && skip!(nodes[i])) {
        stale[i] = 1;
        skipped++;
        i = end[i];
        continue;
      }
      const ch = kidArr[i];
      const len = ch.length;
      if (len !== kids[i] || ch[len - 1] !== last[i]) {
        // a child was added or removed somewhere under this unit: start over for the whole unit
        rebuilt++;
        scanned += i;
        return build(nodes[0]);
      }
      let dirty = stale[i] === 1;
      if ((f & TRS) !== 0) {
        const p = pos[i], q = quat[i], s = scl[i];
        const k = i * 10;
        // !== so a NaN always counts as changed, as it does for three
        if (a[k] !== p.x || a[k + 1] !== p.y || a[k + 2] !== p.z || a[k + 3] !== q.x || a[k + 4] !== q.y || a[k + 5] !== q.z
          || a[k + 6] !== q.w || a[k + 7] !== s.x || a[k + 8] !== s.y || a[k + 9] !== s.z) {
          a[k] = p.x; a[k + 1] = p.y; a[k + 2] = p.z;
          a[k + 3] = q.x; a[k + 4] = q.y; a[k + 5] = q.z; a[k + 6] = q.w;
          a[k + 7] = s.x; a[k + 8] = s.y; a[k + 9] = s.z;
          dirty = true;
        }
      } else if (nodes[i].matrixWorldNeedsUpdate) dirty = true;
      if ((f & ALWAYS) !== 0) dirty = true;
      if (dirty) {
        stale[i] = 0;
        if (i >= done) {
          nodes[i].updateMatrixWorld(true);
          updated++;
          done = end[i];
        }
      }
      i++;
    }
    scanned += n;
    return u;
  }

  function update(force?: boolean): void {
    frame++;
    scanned = 0;
    updated = 0;
    rebuilt = 0;
    skipped = 0;
    if (force === true) {
      base.call(scene, true);
      units = new WeakMap<THREE.Object3D, Unit>();
      order = [];
      nodeCount = 0;
      return;
    }

    // The scene's own node, as three does it for one node.
    if (scene.matrixAutoUpdate) scene.updateMatrix();
    if (scene.matrixWorldNeedsUpdate) {
      if (scene.matrixWorldAutoUpdate === true) {
        if (scene.parent === null) scene.matrixWorld.copy(scene.matrix);
        else scene.matrixWorld.multiplyMatrices(scene.parent.matrixWorld, scene.matrix);
      }
      scene.matrixWorldNeedsUpdate = false;
    }
    const me = scene.matrixWorld.elements;
    let sceneMoved = !haveSceneElems;
    for (let k = 0; k < 16; k++) {
      if (sceneElems[k] !== me[k]) sceneMoved = true;
      sceneElems[k] = me[k];
    }
    haveSceneElems = true;

    const kids = scene.children;
    let total = 0;
    for (let c = 0; c < kids.length; c++) {
      const child = kids[c];
      let u = order[c];
      if (u === undefined || u.nodes[0] !== child) u = units.get(child);
      if (sceneMoved || u === undefined || u.frame !== frame - 1) {
        rebuilt++;
        u = build(child);
      } else {
        u = scan(u);
      }
      u.frame = frame;
      order[c] = u;
      total += u.nodes.length;
    }
    order.length = kids.length;
    nodeCount = total;
  }

  scene.updateMatrixWorld = (force?: boolean): void => update(force);

  return {
    stats: () => ({ nodes: nodeCount, scanned, updated, rebuilt, skipped }),
    invalidate: (o) => {
      let r: THREE.Object3D | null = o;
      while (r !== null && r.parent !== scene) r = r.parent;
      const u = r === null ? undefined : units.get(r);
      if (u) u.frame = -1;
    },
    uninstall: () => {
      if (hadOwn) scene.updateMatrixWorld = base;
      else delete (scene as Partial<THREE.Object3D>).updateMatrixWorld;
    },
  };
}
