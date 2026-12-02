// Roundabout islands (E28): the planted, kerbed island in the middle of every ring in ROUNDABOUTS. Each island is a
// grass disk (flat layer), a light kerb ring at its edge, a planter in the middle and one round collider. The Hatwheel
// also gets the "lost tourist" vignette. Filled by issue 2E.
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from './types';
import { placeRoundBox } from './collide';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLORS } from './config';
import { ROUNDABOUTS, islandRadius, spokeMouths, type Roundabout, type SpokeMouth } from './roundabouts';
import { heightAt } from './terrain';
import { addGroundToGeometry, placeOnGround } from './terrainMesh';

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
function place(scene: THREE.Scene, id: string, x: number, z: number, yaw: number): void {
  if (!getPrefab(id)) return;
  const obj = buildPrefab(id, { lights: false });
  obj.rotation.y = yaw;
  placeOnGround(obj, x, z);
  scene.add(shadowed(obj));
}

/** The planter in the middle of the island, scaled so its footprint radius is a third of the island radius. */
function planter(scene: THREE.Scene, rb: Roundabout, R: number): void {
  if (!getPrefab('roundabout-planter')) return;
  const obj = buildPrefab('roundabout-planter', { lights: false });
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  const footprint = Math.max(size.x, size.z) / 2;
  if (footprint > 0) obj.scale.setScalar(R / 3 / footprint);
  placeOnGround(obj, rb.x, rb.z);
  scene.add(shadowed(obj));
}

/** The Hatwheel's lost-tourist vignette: props inside the island at fractions of its radius and angles in degrees. */
function hatwheelVignette(scene: THREE.Scene, rb: Roundabout, R: number): void {
  const at = (frac: number, deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [rb.x + Math.cos(a) * R * frac, rb.z + Math.sin(a) * R * frac];
  };
  let [x, z] = at(0.6, 200);
  place(scene, 'lost-suitcase', x, z, 0.6);
  [x, z] = at(0.6, 20);
  place(scene, 'signpost', x, z, 0);
  [x, z] = at(0.72, 60);
  place(scene, 'boxwood-ball', x, z, 0);
  [x, z] = at(0.75, 100);
  place(scene, 'boxwood-ball', x, z, 0);
  [x, z] = at(0.5, 300);
  place(scene, 'boxwood-ball', x, z, 0);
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

    planter(scene, rb, R);
    if (rb.id === 'roundabout/hatwheel') hatwheelVignette(scene, rb, R);

    placeRoundBox(boxes, rb.x, rb.z, R, heightAt(rb.x, rb.z) + ISLAND_H);
  }
}
