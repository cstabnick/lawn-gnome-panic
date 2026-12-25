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
// Units that hold still stop being scanned at all (matrixWatch.ts): after WATCH_AFTER clean scans a unit's positions,
// quaternions and scales get write traps and its nodes are entered for add() / remove() reports, and from then on the
// unit is scanned only in a frame where one of those raised its flag. The few nodes with matrixAutoUpdate off (terrain
// chunks, merged batches) have no trap; their matrixWorldNeedsUpdate is still read each frame. A unit with a part the
// culler has hidden is woken when the culler shows or hides something in it (wake), and whenever `skipActive` says
// nothing is being skipped. The result is still exactly three's: a write wakes the unit before the next update.
// Rules for game code:
// - If you write an object's matrixWorld yourself for one render (a speech bubble fitted to the screen in
//   onBeforeRender), put it back in onAfterRender: nothing rebuilds it from position and scale any more.
// - Add and remove children with add() / remove(). A child spliced into the middle of `children` by hand is not seen.
// - matrixAutoUpdate and matrixWorldAutoUpdate are read when a list is built: set them before the object is added.
// - When an object starts or stops being skippable (the culler wraps it), call invalidate(object).
// Check: node tools/gta-matrix-walk.mjs compares every world matrix with a fresh one while driving the map.
// Roadmap and measurements: docs/roadmaps/gta-matrix-walk.md.
import type * as THREE from 'three';
import { watchQuaternion, watchStructure, watchVector3, type WatchCell } from './matrixWatch';

export interface MatrixWalkOptions {
  /** True when this object's subtree must be left alone this frame (a root the culler has hidden). Default: never. */
  skip?: (o: THREE.Object3D) => boolean;
  /**
   * True for objects `skip` can ever be true for (the culler's wrapped roots); asked when a list is built, and `skip`
   * is then only asked for those. Default: every object is asked every frame (slow on a big scene).
   */
  canSkip?: (o: THREE.Object3D) => boolean;
  /** False while `skip` returns false for everything (no cull pass is on): units with skipped parts are then scanned. */
  skipActive?: () => boolean;
  /** Clean scans in a row before a unit gets write traps and stops being scanned. 0 = never. Default 90. */
  watchAfter?: number;
  /** Most nodes given traps in one update (spreads the cost after load). Default 1500. */
  watchBudget?: number;
}

/** Counts from the last update (the ?perf overlay, tests). */
export interface MatrixWalkStats {
  /** Nodes held in the lists of the scene's children. */
  nodes: number;
  /** Nodes compared this update. */
  scanned: number;
  /** Nodes in units that were not scanned this update (still, with write traps). */
  asleep: number;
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
  /** Scans the list that holds `o` on the next update (the culler showed or hid it). */
  wake(o: THREE.Object3D): void;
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
  /** Raised by a watched write or an add/remove under this unit's root. Kept across rebuilds of the same root. */
  cell: WatchCell;
  /** Scans in a row that found nothing to do. */
  clean: number;
  /** The unit's nodes have write traps: it is scanned only when its cell is dirty. */
  watched: boolean;
  /** Indices of nodes without a trap (matrixAutoUpdate off), read each frame while the unit sleeps. */
  polled: number[];
  /** Holds a node whose children are forced every frame: never sleeps. */
  restless: boolean;
  /** The last scan skipped something (or left a stale mark). */
  hasStale: boolean;
}

/** Replaces `scene.updateMatrixWorld` with the incremental update. */
export function installMatrixWalk(scene: THREE.Object3D, opts: MatrixWalkOptions = {}): MatrixWalk {
  const skip = opts.skip;
  const canSkip = opts.canSkip;
  const hadOwn = Object.prototype.hasOwnProperty.call(scene, 'updateMatrixWorld');
  const base = scene.updateMatrixWorld;

  const skipActive = opts.skipActive;
  const watchAfter = opts.watchAfter ?? 90;
  const watchBudget = opts.watchBudget ?? 1500;
  let units = new WeakMap<THREE.Object3D, Unit>();
  /** One cell per scene child, kept while the child lives, so traps set on an earlier list still reach it. */
  const cells = new WeakMap<THREE.Object3D, WatchCell>();
  /** The cell of every node that was in a watched unit (for add / remove reports). */
  const nodeCell = new WeakMap<THREE.Object3D, WatchCell>();
  let asleep = 0;
  let budget = 0;
  let anyChange = false;
  // add() and remove() are wrapped on the prototype that owns them (Object3D.prototype), found from the scene.
  let proto: object = scene;
  while (proto !== null && !Object.prototype.hasOwnProperty.call(proto, 'add')) proto = Object.getPrototypeOf(proto) as object;
  const unwatchStructure = watchAfter > 0 && proto !== null
    ? watchStructure(proto, (parent) => { const c = nodeCell.get(parent); if (c !== undefined) c.dirty = true; })
    : (): void => {};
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
      cell: cells.get(root) ?? { dirty: false },
      clean: 0, watched: false, polled: [], restless: false, hasStale: false,
    };
    cells.set(root, u.cell);
    u.cell.dirty = false;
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
      if (u.stale[i] === 1) u.hasStale = true;
      if ((u.flags[i] & TRS) === 0) u.polled.push(i);
      if ((u.flags[i] & ALWAYS) !== 0) u.restless = true;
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
    let hasStale = false;
    anyChange = false;
    while (i < n) {
      const f = flags[i];
      if ((f & SKIPPABLE) !== 0 && skip!(nodes[i])) {
        stale[i] = 1;
        hasStale = true;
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
        anyChange = true;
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
    u.hasStale = hasStale;
    u.clean = anyChange ? 0 : u.clean + 1;
    return u;
  }

  /** Gives every node of `u` write traps: from now on it is scanned only when its cell is dirty. */
  function watch(u: Unit): void {
    const cell = u.cell;
    for (let i = 0; i < u.nodes.length; i++) {
      watchVector3(u.pos[i], cell);
      watchQuaternion(u.quat[i], cell);
      watchVector3(u.scl[i], cell);
      nodeCell.set(u.nodes[i], cell);
    }
    cell.dirty = false;
    u.watched = true;
    budget -= u.nodes.length;
  }

  /** True when a sleeping unit can be left alone this update. */
  function still(u: Unit, wakeStale: boolean): boolean {
    if (u.cell.dirty || (wakeStale && u.hasStale)) return false;
    const polled = u.polled;
    for (let j = 0; j < polled.length; j++) if (u.nodes[polled[j]].matrixWorldNeedsUpdate) return false;
    return true;
  }

  function update(force?: boolean): void {
    frame++;
    scanned = 0;
    updated = 0;
    rebuilt = 0;
    skipped = 0;
    asleep = 0;
    budget = watchBudget;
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

    const wakeStale = skipActive !== undefined && !skipActive();
    const kids = scene.children;
    let total = 0;
    for (let c = 0; c < kids.length; c++) {
      const child = kids[c];
      let u = order[c];
      if (u === undefined || u.nodes[0] !== child) u = units.get(child);
      if (sceneMoved || u === undefined || u.frame !== frame - 1) {
        rebuilt++;
        u = build(child);
      } else if (u.watched && still(u, wakeStale)) {
        asleep += u.nodes.length;
      } else {
        u.cell.dirty = false;
        u = scan(u);
        if (!u.watched && watchAfter > 0 && u.clean >= watchAfter && !u.restless && budget > 0) watch(u);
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
    stats: () => ({ nodes: nodeCount, scanned, asleep, updated, rebuilt, skipped }),
    wake: (o) => {
      let r: THREE.Object3D | null = o;
      while (r !== null && r.parent !== scene) r = r.parent;
      const c = r === null ? undefined : cells.get(r);
      if (c) c.dirty = true;
    },
    invalidate: (o) => {
      let r: THREE.Object3D | null = o;
      while (r !== null && r.parent !== scene) r = r.parent;
      const u = r === null ? undefined : units.get(r);
      if (u) u.frame = -1;
    },
    uninstall: () => {
      unwatchStructure();
      if (hadOwn) scene.updateMatrixWorld = base;
      else delete (scene as Partial<THREE.Object3D>).updateMatrixWorld;
    },
  };
}
