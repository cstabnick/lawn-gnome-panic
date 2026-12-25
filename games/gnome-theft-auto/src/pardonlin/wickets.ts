// The Wickets (E28): the old perimeter fence left standing between Trellisdown and Pardonlin (x = -1397), with a gated
// 14 m gap where each road passes (z -500, z -30, z 1000). Each gap: a wicket-gate on the north side, a customs-hut on
// the south side (Trellisdown side), a wicket-sign facing east toward arriving traffic. The Grand Wicket (z -30) has
// the luggage vignette. Filled by issue 2E.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildPrefab, buildStaticPrefabs, getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import type { Box } from '../types';
import { heightAt } from '../terrain/terrain';
import { addGroundToGeometry, placeOnGround } from '../terrain/terrainMesh';
import { placeRoundBox } from '../vehicle/collide';
import { placementOf, propColliders } from '../worldBuild/solidProps';
import { bakeGnomeCrowd } from './crowd';
import type { PlanSign } from './plan';
import { buildSignText } from './town';
import { GRAND_HUT, WICKET_CARS, WICKET_QUEUE, WICKET_SUITCASES } from './wicketFolk';

/** The fence line (x), the run's z extent, and the road gaps (z of each road centre line). */
const FENCE_X = -1397;
const FENCE_Z0 = -900;
const FENCE_Z1 = 1100;
const GAPS = [-500, -30, 1000] as const;
/** Half the gap width: the fence stops this far either side of a road centre line. */
const GAP_HALF = 7;

/** Same look as the perimeter fence (biomes.ts): post and rail colours, plank bay, heights. */
const FENCE_H = 9.5;
const POST_H = FENCE_H + 1.2;
const PLANK_STEP = 15;
const POST_COLOR = 0x735236;
const RAIL_COLOR = 0x523924;

/** Hut and sign offsets from their gap's road centre line (all beyond the 7 m clear distance). */
const GATE_DZ = -GAP_HALF;
const HUT_X = -1385;
const HUT_DZ = 10;
const SIGN_X = -1372;
const SIGN_DZ = -9;

function boxGeo(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return addGroundToGeometry(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
}

function shadowed(g: THREE.Object3D): THREE.Object3D {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

/** A prefab placed on the ground at (x, z) and turned to yaw; null when the id is not in the catalog yet. */
function place(scene: THREE.Scene, id: string, x: number, z: number, yaw: number): THREE.Group | null {
  if (!getPrefab(id)) return null;
  const obj = buildPrefab(id, { lights: false });
  obj.rotation.y = yaw;
  placeOnGround(obj, x, z);
  scene.add(shadowed(obj));
  return obj;
}

/** The collider of a placed prefab from its footprint at full height (CX1): a sign post, a suitcase, a crate. */
function solidProp(boxes: Box[], obj: THREE.Object3D | null): void {
  const p = obj ? placementOf(obj) : null;
  if (p) boxes.push(...propColliders(p));
}

/** A solid collider for a placed object: its world footprint and its top. */
function solid(boxes: Box[], obj: THREE.Object3D): void {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  boxes.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, h: b.max.y });
}

/** The fence runs left between the gaps: [from, to] in z. */
function fenceRuns(): [number, number][] {
  const runs: [number, number][] = [];
  let from = FENCE_Z0;
  for (const g of GAPS) {
    runs.push([from, g - GAP_HALF]);
    from = g + GAP_HALF;
  }
  runs.push([from, FENCE_Z1]);
  return runs;
}

/** R3-G2: one plank panel is at most this long; between panels stands a thin post and the plank height changes. */
export const PANEL_MAX = 5;
const PANEL_HEIGHTS = [FENCE_H, FENCE_H - 1.1, FENCE_H - 0.5];
/** The visible plank gap between two panels (a thin post stands in it). */
const PANEL_GAP = 0.3;

export interface FencePanel { z0: number; z1: number; h: number }

/** The plank panels of one run [a, b]: every PLANK_STEP bay split into panels of at most PANEL_MAX, heights alternating. */
export function fencePanels(a: number, b: number): FencePanel[] {
  const out: FencePanel[] = [];
  let n = 0;
  for (let t = a; t < b - 1e-6; t += PLANK_STEP) {
    const L = Math.min(PLANK_STEP, b - t);
    const k = Math.max(1, Math.ceil(L / PANEL_MAX - 1e-6));
    for (let i = 0; i < k; i++, n++) {
      out.push({ z0: t + (L * i) / k + (i === 0 ? 0.65 : PANEL_GAP / 2), z1: t + (L * (i + 1)) / k - (i === k - 1 ? 0.65 : PANEL_GAP / 2), h: PANEL_HEIGHTS[n % PANEL_HEIGHTS.length] });
    }
  }
  return out;
}

/** R3-G2: a clipped topiary on the town (west) side at the middle of every bay, so the fence foot is planted, not bare. */
export function fenceTopiary(a: number, b: number): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let t = a; t < b - 1e-6; t += PLANK_STEP) {
    const L = Math.min(PLANK_STEP, b - t);
    if (L >= PLANK_STEP * 0.6) out.push({ x: FENCE_X - 2.4, z: t + L / 2 });
  }
  return out;
}

/** Posts and planks for one run: panels with a thin post between each, a full post at each bay start and at the run's end. */
function fenceGeometry(a: number, b: number, posts: THREE.BufferGeometry[], rails: THREE.BufferGeometry[], planks: THREE.BufferGeometry[]): void {
  for (let t = a; t < b - 1e-6; t += PLANK_STEP) {
    const L = Math.min(PLANK_STEP, b - t);
    const mid = t + L / 2;
    posts.push(boxGeo(1.3, POST_H, 1.3, FENCE_X, POST_H / 2, t));
    rails.push(boxGeo(0.85, 0.55, L, FENCE_X, 2.6, mid), boxGeo(0.85, 0.55, L, FENCE_X, 7.6, mid));
  }
  posts.push(boxGeo(1.3, POST_H, 1.3, FENCE_X, POST_H / 2, b));
  const ps = fencePanels(a, b);
  ps.forEach((p, i) => {
    planks.push(boxGeo(0.45, p.h, p.z1 - p.z0, FENCE_X, p.h / 2, (p.z0 + p.z1) / 2));
    const next = ps[i + 1];
    if (next && next.z0 - p.z1 < 1) posts.push(boxGeo(0.6, Math.min(p.h, next.h) + 0.7, 0.6, FENCE_X, (Math.min(p.h, next.h) + 0.7) / 2, (p.z1 + next.z0) / 2));
  });
}

/** Build the Pardonlin boundary fence, its three Wicket gates and customs huts; push their colliders into boxes. */
export function buildWickets(scene: THREE.Scene, boxes: Box[]): void {
  // ---- The fence: merged geometry, one mesh per material; one collider per run ---------------------------------------
  const posts: THREE.BufferGeometry[] = [];
  const planks: THREE.BufferGeometry[] = [];
  const rails: THREE.BufferGeometry[] = [];
  for (const [a, b] of fenceRuns()) {
    fenceGeometry(a, b, posts, rails, planks);
    let top = -Infinity;
    for (let z = a; z <= b; z += 5) top = Math.max(top, heightAt(FENCE_X, z));
    top = Math.max(top, heightAt(FENCE_X, b));
    boxes.push({ minX: FENCE_X - 0.8, maxX: FENCE_X + 0.8, minZ: a, maxZ: b, h: top + POST_H });
  }
  const postMat = new THREE.MeshStandardMaterial({ color: POST_COLOR, roughness: 0.92 });
  const railMat = new THREE.MeshStandardMaterial({ color: RAIL_COLOR, roughness: 0.92 });
  const layers: [THREE.BufferGeometry[], THREE.Material][] = [[[...posts, ...planks], postMat], [rails, railMat]];
  for (const [geos, mat] of layers) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  for (const rz of GAPS) {
    // The gate: open, on the north side of the gap, its colliders are the two gate posts at the fence ends.
    const gz = rz + GATE_DZ;
    const gate = place(scene, 'wicket-gate', FENCE_X, gz, 0);
    if (gate) {
      solid(boxes, gate);
    } else {
      boxes.push({ minX: FENCE_X - 0.8, maxX: FENCE_X + 0.8, minZ: gz - 0.8, maxZ: gz + 0.8, h: heightAt(FENCE_X, gz) + 2 });
    }

    // The customs hut: south of the gap, on the Trellisdown side, its door facing the road (north).
    const hut = place(scene, 'customs-hut', HUT_X, rz + HUT_DZ, Math.PI);
    if (hut) solid(boxes, hut);

    // The sign: east of the fence, facing east toward arriving traffic (local +z turned to +x).
    solidProp(boxes, place(scene, 'wicket-sign', SIGN_X, rz + SIGN_DZ, Math.PI / 2));
  }

  // ---- The Grand Wicket vignette (z -30): the queue of luggage at the south side of the gap, the cone at the line -----
  const gz = GAPS[1] + HUT_DZ;
  solidProp(boxes, place(scene, 'lost-suitcase', -1368, gz + 0.5, 0.4));
  solidProp(boxes, place(scene, 'lost-suitcase', -1364, gz - 0.3, -0.2));
  solidProp(boxes, place(scene, 'crate', -1358, gz + 0.2, 0.1));
  solidProp(boxes, place(scene, 'traffic-cone', -1376, gz - 1.5, 0));

  // ---- The customs counter: a ledge under the hut's window, a hat and the stamp on it ----------------------------------
  // The hut is yawed PI, so its window faces north (the road); the window's sill is 1.2 m up and the ledge top is at 0.155
  // in its own frame. The kepi sits on the east end, the stamp, ink pad and a stamped paper on the west.
  const hx = GRAND_HUT.x, hz = GRAND_HUT.z;
  const ledgeZ = hz - 1.14;
  const ledgeY = heightAt(hx, ledgeZ) + 1.2 - 0.155;
  const still: StaticPrefabPlacement[] = [
    { id: 'pl-customs-stamp', x: hx, y: ledgeY, z: ledgeZ, yaw: Math.PI },
    { id: 'pl-warden-kepi', x: hx + 0.33, y: ledgeY + 0.16, z: ledgeZ, yaw: Math.PI - 0.5, scale: 0.8 },
  ];

  // ---- The welcome board on the town side: PARDONLIN. Pardon? Its face north, to the road -------------
  const bx = -1410, bz = -21.4, byaw = Math.PI; // faces the road (north): its old east face stood against the town fence and could not be read
  still.push({ id: 'pl-welcome-board', x: bx, y: heightAt(bx, bz), z: bz, yaw: byaw });
  boxes.push({ minX: bx - 1.55, maxX: bx + 1.55, minZ: bz - 0.25, maxZ: bz + 0.25, h: heightAt(bx, bz) + 3.1 });

  // ---- The queue at the boom, Trellisdown side: two small cars on the verge, suitcases, travellers ------------------------
  for (const c of WICKET_CARS) {
    still.push({ id: c.id, x: c.x, y: heightAt(c.x, c.z), z: c.z, yaw: c.yaw, scale: c.scale });
    // Nose west, so the car is long in x; fully off the 7 m road (its far side is 2.6 m from the verge line).
    boxes.push({ minX: c.x - 1.05, maxX: c.x + 1.05, minZ: c.z - 0.65, maxZ: c.z + 0.65, h: heightAt(c.x, c.z) + 1.3 });
  }
  for (const [x, z, yaw] of WICKET_SUITCASES) {
    const suitcase = { id: 'lost-suitcase', x, y: heightAt(x, z), z, yaw };
    still.push(suitcase);
    boxes.push(...propColliders(suitcase));
  }
  scene.add(buildStaticPrefabs(still.filter((p) => getPrefab(p.id)), { lights: false, name: 'wicket-props' }));

  const plates: PlanSign[] = [
    { kind: 'banner', text: 'PARDONLIN.\nPardon?', x: bx, z: bz, yaw: byaw, y: 2.25, w: 2.5, h: 1.0 },
    { kind: 'plaque', text: 'Please queue to enter. Please queue to leave.', x: bx, z: bz, yaw: byaw, y: 1.4, w: 2.2, h: 0.42 },
    // The back, for a gnome leaving.
    { kind: 'banner', text: 'Leaving already?\nPardon.', x: bx, z: bz, yaw: byaw + Math.PI, y: 2.25, w: 2.5, h: 1.0 },
  ];
  scene.add(buildSignText(plates));

  // R3-G2: topiary at the foot of the town side, one per bay (no signs; the planting is the break in the planks).
  if (getPrefab('euro-topiary-lollipop')) {
    const topiary: StaticPrefabPlacement[] = [];
    for (const [a, b] of fenceRuns()) {
      for (const t of fenceTopiary(a, b)) {
        const p = { id: 'euro-topiary-lollipop', x: t.x, y: heightAt(t.x, t.z), z: t.z, yaw: 0 };
        topiary.push(p);
        boxes.push(...propColliders(p));
      }
    }
    scene.add(buildStaticPrefabs(topiary, { lights: false, name: 'wicket-fence-topiary' }));
  }

  // The baked travellers stand still in the queue: a round collider each, gnome height.
  for (const t of WICKET_QUEUE) placeRoundBox(boxes, t.x, t.z, 0.3, heightAt(t.x, t.z) + 1.5);
  const travellers = bakeGnomeCrowd(WICKET_QUEUE, 'wicket-travellers');
  if (travellers) scene.add(travellers);
}
