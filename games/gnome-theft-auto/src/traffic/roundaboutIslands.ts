// Roundabout islands (E28): the planted, kerbed island in the middle of every ring in ROUNDABOUTS. Each island is a
// grass disk (flat layer), a light kerb ring at its edge, a planter in the middle and one round collider. The Hatwheel
// also gets the "lost tourist" vignette. Filled by issue 2E.
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from '../types';
import { placeRoundBox } from '../vehicle/collide';
import { placementOf, propColliders } from '../worldBuild/solidProps';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLORS } from '../config';
import { ROUNDABOUTS, islandRadius, spokeMouths, type Roundabout, type SpokeMouth } from './roundabouts';
import { heightAt } from '../terrain/terrain';
import { addGroundToGeometry, placeOnGround } from '../terrain/terrainMesh';
import { pavingTexture } from '../pardonlin/ground';
import { buildSignText } from '../pardonlin/town';
import type { PlanSign } from '../pardonlin/plan';

const GRASS = 0x4f8a3a;
const KERB = 0xc9c6bd;
/** Top of the island (ground + this), metres. */
const ISLAND_H = 0.35;
/** Kerb tube radius: the kerb stands about 0.24 m above the grass. */
const KERB_R = 0.12;

function shadowed(g: THREE.Object3D): THREE.Object3D {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

/** A prefab on the ground at (x, z), turned to yaw; null when the id is not in the catalog yet. */
function place(scene: THREE.Scene, id: string, x: number, z: number, yaw: number, boxes?: Box[]): void {
  if (!getPrefab(id)) return;
  const obj = buildPrefab(id, { lights: false });
  obj.rotation.y = yaw;
  placeOnGround(obj, x, z);
  scene.add(shadowed(obj));
  if (boxes) solidOf(obj, boxes);
}

/** The collider of a placed prefab, from its footprint at full height (CX1): what the island's dressing looks like it is. */
function solidOf(obj: THREE.Object3D, boxes: Box[]): void {
  const p = placementOf(obj);
  if (p) boxes.push(...propColliders(p));
}

/** The planter in the middle of the island, scaled so its footprint radius is a third of the island radius. */
function planter(scene: THREE.Scene, rb: Roundabout, R: number, boxes: Box[]): void {
  if (!getPrefab('roundabout-planter')) return;
  const obj = buildPrefab('roundabout-planter', { lights: false });
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  const footprint = Math.max(size.x, size.z) / 2;
  if (footprint > 0) obj.scale.setScalar(R / 3 / footprint);
  placeOnGround(obj, rb.x, rb.z);
  scene.add(shadowed(obj));
  solidOf(obj, boxes);
}

/** The Hatwheel's lost-tourist vignette: props inside the island at fractions of its radius and angles in degrees. */
function hatwheelVignette(scene: THREE.Scene, rb: Roundabout, R: number, boxes: Box[]): void {
  const at = (frac: number, deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [rb.x + Math.cos(a) * R * frac, rb.z + Math.sin(a) * R * frac];
  };
  let [x, z] = at(0.6, 200);
  // No collider: the island is walked on at kerb height (ISLAND_H, 0.35 m), which is above the suitcase's 0.5 m top less a step.
  place(scene, 'lost-suitcase', x, z, 0.6);
  [x, z] = at(0.6, 20);
  place(scene, 'signpost', x, z, 0, boxes);
  [x, z] = at(0.72, 60);
  place(scene, 'boxwood-ball', x, z, 0, boxes);
  [x, z] = at(0.75, 100);
  place(scene, 'boxwood-ball', x, z, 0, boxes);
  [x, z] = at(0.5, 300);
  place(scene, 'boxwood-ball', x, z, 0, boxes);
}

/** Fillet radius where a spoke meets the ring, metres. */
const FILLET = 2.5;
/** Tarmac lift: just above the faceted ring ribbon underneath (world.ts, 0.02) and on the layer above it, so the round edge covers the facets at every distance. */
const TARMAC_LIFT = 0.028;
const OUTER_MARGIN = 0.35;

const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** A flat polygon (world x, z points) at height y, facing up. */
function flatPoly(pts: [number, number][], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
}

/**
 * The rounded corner between a spoke's edge and the ring's outer edge, on one side (side = +-1) of the mouth at `angle`:
 * bounded by the spoke edge, the ring's outer circle and a FILLET-radius arc tangent to both.
 */
function filletGeometry(rb: Roundabout, angle: number, width: number, side: number, outer: number): THREE.BufferGeometry {
  const ux = Math.cos(angle), uz = Math.sin(angle);
  const tx = -uz, tz = ux;
  const half = width / 2;
  const at = (radial: number, lateral: number): [number, number] =>
    [rb.x + ux * radial + tx * lateral * side, rb.z + uz * radial + tz * lateral * side];
  const corner = Math.sqrt(Math.max(0, outer * outer - half * half));
  // Fillet circle centre: FILLET beyond the spoke edge, FILLET outside the ring's outer circle.
  const fl = half + FILLET;
  const fr = Math.sqrt(Math.max(0, (outer + FILLET) ** 2 - fl * fl));
  // The first point sits a hair inside the spoke's edge so the fillet overlaps the spoke tarmac (no seam).
  const pts: [number, number][] = [at(corner - 0.3, half - 0.05)];
  const a0 = Math.atan2(0, -1); // from the centre, the spoke-edge tangent point lies towards -lateral (angle PI)
  const toRing = Math.atan2(-fr, -fl); // and the ring tangent point towards the ring centre (in the radial/lateral frame)
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (wrapPi(toRing - a0) * i) / steps;
    pts.push(at(fr + Math.sin(a) * FILLET, fl + Math.cos(a) * FILLET));
  }
  // Back along the ring's outer circle to the corner.
  const aT = Math.atan2(fl, fr); // lateral angle of the ring tangent point as seen from the ring centre
  const aC = Math.atan2(half, corner);
  for (let i = 1; i <= 4; i++) {
    const a = aT + ((aC - aT) * i) / 4;
    pts.push(at(Math.cos(a) * outer, Math.sin(a) * outer));
  }
  return flatPoly(pts, TARMAC_LIFT);
}

/** One ring's tarmac: the annulus (round, covering the faceted ring) and a fillet at each side of each spoke mouth. */
function tarmacGeometry(rb: Roundabout, mouths: readonly SpokeMouth[]): THREE.BufferGeometry {
  const inner = rb.r - rb.width / 2 - 0.1;
  const outer = rb.r + rb.width / 2 + OUTER_MARGIN;
  const parts: THREE.BufferGeometry[] = [
    new THREE.RingGeometry(inner, outer, 72, 3).rotateX(-Math.PI / 2).translate(0, TARMAC_LIFT, 0),
  ];
  // rotateX(-PI/2) maps the ring's (x, y) to world (x, -y): fine for a full circle.
  for (const m of mouths) {
    for (const side of [-1, 1]) parts.push(filletGeometry(rb, m.angle, m.width, side, outer));
  }
  // Fillets are world-space; the annulus is about the origin.
  parts[0].translate(rb.x, 0, rb.z);
  return mergeGeometries(parts, false) ?? parts[0];
}

/** The kerb on the ring's outer edge: arc pieces between the spoke mouths (a gap at each), merged. */
function kerbGeometry(rb: Roundabout, mouths: readonly SpokeMouth[]): THREE.BufferGeometry {
  const radius = rb.r + rb.width / 2 + OUTER_MARGIN + KERB_R;
  const gaps = mouths.map((m) => ({ a: m.angle, h: (m.width / 2 + FILLET + 0.6) / radius }));
  const arcs: [number, number][] = []; // [start, length]
  if (gaps.length === 0) arcs.push([0, Math.PI * 2]);
  for (let i = 0; i < gaps.length; i++) {
    const g = gaps[i], n = gaps[(i + 1) % gaps.length];
    const start = g.a + g.h;
    let len = wrapPi(n.a - n.h - start);
    if (gaps.length === 1) len = Math.PI * 2 - 2 * g.h;
    else if (len < 0) len += Math.PI * 2;
    if (len > 0.05 && len < Math.PI * 2) arcs.push([start, len]);
  }
  const parts = arcs.map(([start, len]) =>
    new THREE.TorusGeometry(radius, KERB_R, 6, Math.max(2, Math.ceil(len / (Math.PI / 24))), len)
      .rotateZ(start).rotateX(Math.PI / 2).translate(rb.x, KERB_R, rb.z));
  return mergeGeometries(parts, false) ?? parts[0];
}

/** A dashed white circle at the ring's centre-line radius (the faceted ring's straight chord dashes are skipped). */
function dashGeometry(rb: Roundabout): THREE.BufferGeometry {
  const dash = 3, gap = 3;
  const n = Math.max(6, Math.round((2 * Math.PI * rb.r) / (dash + gap)));
  const len = (2 * Math.PI) / n * (dash / (dash + gap));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    parts.push(new THREE.RingGeometry(rb.r - 0.06, rb.r + 0.06, 6, 1, (i * 2 * Math.PI) / n, len)
      .rotateX(Math.PI / 2).translate(rb.x, 0.04, rb.z));
  }
  return mergeGeometries(parts, false) ?? parts[0];
}

/** Pardonlin's two rings (FX10) carry a monument, a cobbled belt and a sign instead of the Turfton planter. */
const HATWHEEL = 'roundabout/hatwheel';
const PLACE_DU_POT = 'roundabout/place-du-pot';
/** One cobble is about 0.2 m: the cobble texture holds 14 across. */
const COBBLE_TILE_M = 2.8;

/** The cobbled belt round a Pardonlin island: an annulus from R - 2.2 to R - 0.25, one draw layer above the grass. */
function cobbleBelt(scene: THREE.Scene, rb: Roundabout, R: number): void {
  const geo = new THREE.RingGeometry(R - 2.2, R - 0.25, 72, 2).rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / COBBLE_TILE_M, pos.getZ(i) / COBBLE_TILE_M);
  geo.translate(rb.x, 0.03, rb.z);
  const mat = flatLayer(new THREE.MeshStandardMaterial({ map: pavingTexture('cobble'), roughness: 0.92 }), LAYER.decal);
  const belt = new THREE.Mesh(addGroundToGeometry(geo), mat);
  belt.name = `${rb.id}:cobbles`;
  belt.receiveShadow = true;
  scene.add(belt);
}

/** A monument prefab at the island's centre, turned to yaw and scaled. */
function monument(scene: THREE.Scene, id: string, rb: Roundabout, yaw: number, scale: number, boxes: Box[]): void {
  if (!getPrefab(id)) return;
  const obj = buildPrefab(id, { lights: false });
  obj.rotation.y = yaw;
  obj.scale.setScalar(scale);
  placeOnGround(obj, rb.x, rb.z);
  scene.add(shadowed(obj));
  solidOf(obj, boxes);
}

/** Where a point `d` metres in front of a thing at (x, z) facing yaw lands. */
const ahead = (x: number, z: number, yaw: number, d: number): [number, number] => [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d];

/** The Hatwheel: the bronze hat on its plinth with a plate, "Allow Several Laps", and the lost tourist. */
function hatwheelMonument(scene: THREE.Scene, rb: Roundabout, R: number, boxes: Box[]): void {
  const scale = 1.5;
  const yaw = Math.PI / 2; // faces east, up Rue Haute: the main approach
  monument(scene, 'pl-bronze-hat-monument', rb, yaw, scale, boxes);
  const [px, pz] = ahead(rb.x, rb.z, yaw, (1.0 + 0.07) * scale - 0.04);
  const signs: PlanSign[] = [
    { kind: 'plaque', text: 'THE HATWHEEL\n(A hat for whoever is not here)', x: px, z: pz, yaw, y: 0.78 * scale, w: 1.62, h: 0.52 },
  ];
  // The street sign stands on the grass east of the plinth, facing the approach.
  const a = (-12 * Math.PI) / 180;
  const sx = rb.x + Math.cos(a) * R * 0.74, sz = rb.z + Math.sin(a) * R * 0.74;
  place(scene, 'euro-street-sign', sx, sz, yaw, boxes);
  signs.push({ kind: 'street', text: 'ALLOW SEVERAL LAPS', x: sx, z: sz, yaw });
  scene.add(buildSignText(signs));
  hatwheelVignette(scene, rb, R, boxes);
}

/** Place du Pot: the empty plinth, its plaque and four clipped box balls. */
function potMonument(scene: THREE.Scene, rb: Roundabout, R: number, boxes: Box[]): void {
  const scale = 1.8;
  const yaw = Math.PI; // faces north, toward the Teacup Row approach
  monument(scene, 'pl-empty-plinth', rb, yaw, scale, boxes);
  const [px, pz] = ahead(rb.x, rb.z, yaw, (0.85 + 0.07) * scale - 0.03); // the plate (+0.06) sits 0.03 proud of the brass
  scene.add(buildSignText([{ kind: 'plaque', text: 'PLACE DU POT\n(Pot Not Included)', x: px, z: pz, yaw, y: 0.78 * scale, w: 2.7, h: 1.1 }]));
  for (const deg of [45, 135, 225, 315]) {
    const r = (deg * Math.PI) / 180;
    place(scene, 'boxwood-ball', rb.x + Math.cos(r) * R * 0.58, rb.z + Math.sin(r) * R * 0.58, 0, boxes);
  }
}

/** Build every roundabout's island (and the Hatwheel's vignette); push a round collider per island into boxes. */
export function buildRoundaboutIslands(scene: THREE.Scene, boxes: Box[]): void {
  const tarmacMat = flatLayer(new THREE.MeshStandardMaterial({ color: COLORS.road, side: THREE.DoubleSide }), LAYER.edge); // over the faceted ring ribbon (LAYER.road), so the round edge wins
  const kerbMat = new THREE.MeshLambertMaterial({ color: KERB });
  const dashMat = flatLayer(new THREE.MeshBasicMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide }), LAYER.decal); // over the spokes' own lines where they meet the ring
  for (const rb of ROUNDABOUTS) {
    const R = islandRadius(rb);
    const mouths = spokeMouths(rb);

    // Round tarmac with rounded spoke mouths, a kerb with gaps at the mouths, and a dashed lane line.
    const tarmac = new THREE.Mesh(addGroundToGeometry(tarmacGeometry(rb, mouths)), tarmacMat);
    tarmac.name = `${rb.id}-tarmac`;
    tarmac.receiveShadow = true;
    scene.add(tarmac);
    const outerKerb = new THREE.Mesh(addGroundToGeometry(kerbGeometry(rb, mouths)), kerbMat);
    outerKerb.name = `${rb.id}-kerb`;
    outerKerb.castShadow = true;
    outerKerb.receiveShadow = true;
    scene.add(outerKerb);
    const dashes = new THREE.Mesh(addGroundToGeometry(dashGeometry(rb)), dashMat);
    dashes.name = `${rb.id}-dashes`;
    scene.add(dashes);

    // The grass disk, laid flat on the ground in its own draw layer.
    const disk = new THREE.Mesh(
      addGroundToGeometry(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2).translate(rb.x, 0.03, rb.z)),
      flatLayer(new THREE.MeshLambertMaterial({ color: GRASS }), LAYER.area),
    );
    disk.receiveShadow = true;
    scene.add(disk);

    // The kerb: a thin ring at the island edge, standing on the ground.
    const kerb = new THREE.Mesh(
      addGroundToGeometry(new THREE.TorusGeometry(R, KERB_R, 6, 48).rotateX(Math.PI / 2).translate(rb.x, KERB_R, rb.z)),
      new THREE.MeshLambertMaterial({ color: KERB }),
    );
    kerb.castShadow = true;
    kerb.receiveShadow = true;
    scene.add(kerb);

    if (rb.id === HATWHEEL) {
      cobbleBelt(scene, rb, R);
      hatwheelMonument(scene, rb, R, boxes);
    } else if (rb.id === PLACE_DU_POT) {
      cobbleBelt(scene, rb, R);
      potMonument(scene, rb, R, boxes);
    } else {
      planter(scene, rb, R, boxes);
    }

    placeRoundBox(boxes, rb.x, rb.z, R, heightAt(rb.x, rb.z) + ISLAND_H);
  }
}
