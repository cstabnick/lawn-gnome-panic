// W4-17: builds the roadside fuel stations: a concrete pad, a canopy over a pump island (prefab), and a tall pole sign
// wearing the brand's logo, double sided, facing the road. Without a DOM the signs build untextured (flat brand colour).
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { flatLayer } from '@lawn/depth';
import { registerCull } from '../engine/cull';
import { siteById } from '../worldBuild/sites';
import { heightAt } from '../terrain/terrain';
import { brandLogo } from './logo';
import { signTexture } from './signTexture';
import { FUEL_SIGN_HEIGHT, FUEL_SIGN_WIDTH, STATIONS, stationSign, type FuelStation } from './stations';
import { brandById } from './table';

const CANOPY = 'gta-dew-pump';
const POST = 'wooden-post';
const CANOPY_SCALE = 1.8;
/** wooden-post is 1.5 m tall and 0.2 m thick; scaled to a pole as tall as the sign's top. */
const POST_SCALE_Y = FUEL_SIGN_HEIGHT / 1.5;
const PANEL_DEPTH = 0.1;

function buildSign(station: FuelStation): THREE.Group {
  const brand = brandById(station.brand);
  if (!brand) throw new Error(`unknown brand ${station.brand}`);
  const face = brandLogo(brand);
  const w = FUEL_SIGN_WIDTH, h = (FUEL_SIGN_WIDTH * face.height) / face.width;
  const g = new THREE.Group();
  const post = getPrefab(POST) ? buildPrefab(POST) : new THREE.Group();
  post.scale.set(1.6, POST_SCALE_Y, 1.6);
  g.add(post);
  const cy = FUEL_SIGN_HEIGHT - h / 2;
  // The panel sits in front of the pole (its back is 0.3 m clear of the pole's front).
  const pz = 0.45;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, PANEL_DEPTH), new THREE.MeshStandardMaterial({ color: brand.palette.ink }));
  back.position.set(0, cy, pz);
  g.add(back);
  const tex = signTexture(face);
  for (const side of [1, -1]) {
    const mat = new THREE.MeshBasicMaterial({ color: tex ? 0xffffff : brand.palette.primary, map: tex ?? undefined });
    flatLayer(mat, 'decal'); // lies on the panel face; the offset keeps it from fighting the panel
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plane.position.set(0, cy, pz + side * (PANEL_DEPTH / 2 + 0.01));
    if (side < 0) plane.rotation.y = Math.PI;
    g.add(plane);
  }
  return g;
}

function buildStation(station: FuelStation): THREE.Group {
  const site = siteById(station.siteId);
  const root = new THREE.Group();
  root.name = `fuel-${station.siteId}`;
  // Concrete apron (an area on the ground: its own draw layer).
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(site.hw * 2 - 2, site.hd * 2 - 2), flatLayer(new THREE.MeshStandardMaterial({ color: 0x8d8b84 }), 'area'));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(site.x, heightAt(site.x, site.z) + 0.03, site.z);
  root.add(pad);
  if (getPrefab(CANOPY)) {
    const c = buildPrefab(CANOPY);
    c.scale.setScalar(CANOPY_SCALE);
    c.position.set(site.x, heightAt(site.x, site.z), site.z);
    c.rotation.y = site.yaw;
    root.add(c);
  }
  const s = stationSign(station);
  const sign = buildSign(station);
  sign.position.set(s.x, heightAt(s.x, s.z), s.z);
  sign.rotation.y = s.yaw;
  root.add(sign);
  return root;
}

/** Build every fuel station into `scene` (call once, after the terrain is ready) and return the group. */
export function buildFuelStations(scene: THREE.Scene | THREE.Group): THREE.Group {
  const all = new THREE.Group();
  all.name = 'fuel-stations';
  for (const st of STATIONS) {
    const g = buildStation(st);
    registerCull(g, 'prop');
    all.add(g);
  }
  scene.add(all);
  return all;
}
