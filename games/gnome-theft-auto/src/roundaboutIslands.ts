// Roundabout islands (E28): the planted, kerbed island in the middle of every ring in ROUNDABOUTS. Each island is a
// grass disk (flat layer), a light kerb ring at its edge, a planter in the middle and one round collider. The Hatwheel
// also gets the "lost tourist" vignette. Filled by issue 2E.
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from './types';
import { placeRoundBox } from './collide';
import { ROUNDABOUTS, islandRadius, type Roundabout } from './roundabouts';
import { heightAt } from './terrain';
import { addGroundToGeometry, placeOnGround } from './terrainMesh';
import { pavingTexture } from './pardonlin/ground';
import { buildSignText } from './pardonlin/town';
import type { PlanSign } from './pardonlin/plan';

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
function monument(scene: THREE.Scene, id: string, rb: Roundabout, yaw: number, scale: number): void {
  if (!getPrefab(id)) return;
  const obj = buildPrefab(id, { lights: false });
  obj.rotation.y = yaw;
  obj.scale.setScalar(scale);
  placeOnGround(obj, rb.x, rb.z);
  scene.add(shadowed(obj));
}

/** Where a point `d` metres in front of a thing at (x, z) facing yaw lands. */
const ahead = (x: number, z: number, yaw: number, d: number): [number, number] => [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d];

/** The Hatwheel: the bronze hat on its plinth with a plate, "Allow Several Laps", and the lost tourist. */
function hatwheelMonument(scene: THREE.Scene, rb: Roundabout, R: number): void {
  const scale = 1.5;
  const yaw = Math.PI / 2; // faces east, up Rue Haute: the main approach
  monument(scene, 'pl-bronze-hat-monument', rb, yaw, scale);
  const [px, pz] = ahead(rb.x, rb.z, yaw, (1.0 + 0.07) * scale - 0.04);
  const signs: PlanSign[] = [
    { kind: 'plaque', text: 'THE HATWHEEL\n(A hat for whoever is not here)', x: px, z: pz, yaw, y: 0.78 * scale, w: 1.62, h: 0.52 },
  ];
  // The street sign stands on the grass east of the plinth, facing the approach.
  const a = (-12 * Math.PI) / 180;
  const sx = rb.x + Math.cos(a) * R * 0.74, sz = rb.z + Math.sin(a) * R * 0.74;
  place(scene, 'euro-street-sign', sx, sz, yaw);
  signs.push({ kind: 'street', text: 'ALLOW SEVERAL LAPS', x: sx, z: sz, yaw });
  scene.add(buildSignText(signs));
  hatwheelVignette(scene, rb, R);
}

/** Place du Pot: the empty plinth, its plaque and four clipped box balls. */
function potMonument(scene: THREE.Scene, rb: Roundabout, R: number): void {
  const scale = 1.8;
  const yaw = Math.PI; // faces north, toward the Teacup Row approach
  monument(scene, 'pl-empty-plinth', rb, yaw, scale);
  const [px, pz] = ahead(rb.x, rb.z, yaw, (0.85 + 0.07) * scale - 0.04);
  scene.add(buildSignText([{ kind: 'plaque', text: 'PLACE DU POT\n(Pot Not Included)', x: px, z: pz, yaw, y: 0.78 * scale, w: 1.6, h: 0.62 }]));
  for (const deg of [45, 135, 225, 315]) {
    const r = (deg * Math.PI) / 180;
    place(scene, 'boxwood-ball', rb.x + Math.cos(r) * R * 0.58, rb.z + Math.sin(r) * R * 0.58, 0);
  }
}

/** Build every roundabout's island (and the Hatwheel's vignette); push a round collider per island into boxes. */
export function buildRoundaboutIslands(scene: THREE.Scene, boxes: Box[]): void {
  for (const rb of ROUNDABOUTS) {
    const R = islandRadius(rb);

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
      hatwheelMonument(scene, rb, R);
    } else if (rb.id === PLACE_DU_POT) {
      cobbleBelt(scene, rb, R);
      potMonument(scene, rb, R);
    } else {
      planter(scene, rb, R);
    }

    placeRoundBox(boxes, rb.x, rb.z, R, heightAt(rb.x, rb.z) + ISLAND_H);
  }
}
