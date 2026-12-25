// W4-17: builds the brand signs of shopSigns.ts: a thin board with the brand logo on both faces, on a pole, a roof stand or
// a wall bracket. Without a DOM (tests, tools) the faces are plain brand-coloured. Wire: add the returned group to the world.
import * as THREE from 'three';
import { brandById } from './table';
import { brandLogo } from './logo';
import { signTexture } from './signTexture';
import { SHOP_SIGNS, type ShopSign } from './shopSigns';
import { COAST } from '../coast/config';

const BOARD = 0.12; // board thickness, m
const FACE_GAP = 0.05; // each logo plane floats this far off the board face (no coplanar faces)
const WALL_GAP = 0.3; // a wall sign hangs this far off the wall
const POLE_R = 0.07;

const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.85 });
const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.6, metalness: 0.4 });

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** One sign: board plus a logo plane on each side (front +z, back -z, turned so the text reads), centred at the origin. */
function board(s: ShopSign): THREE.Group {
  const g = new THREE.Group();
  const brand = brandById(s.brand);
  const w = s.width, h = s.width * 0.4;
  g.add(box(w + 0.1, h + 0.1, BOARD, woodMat, 0, 0, 0));
  let map: THREE.Texture | null = null;
  if (brand) map = signTexture(brandLogo(brand, { width: w, height: h }), 256);
  const mat = new THREE.MeshBasicMaterial(map ? { map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : { color: brand ? new THREE.Color(brand.palette.primary) : 0x888888 });
  for (const side of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.z = side * (BOARD / 2 + FACE_GAP);
    if (side < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  return g;
}

/** Build every shop sign. `groundY` gives the terrain height at a point (default flat 0). */
export function buildShopSigns(scene: THREE.Scene | THREE.Group, groundY: (x: number, z: number) => number = () => 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'shop-brand-signs';
  for (const s of SHOP_SIGNS) {
    const g = new THREE.Group();
    g.name = `brand-sign-${s.id}`;
    const deck = s.district === 'south-shore' ? COAST.boardwalk.deckLift : 0;
    const gy = groundY(s.x, s.z) + deck;
    const h = s.width * 0.4;
    const top = gy + s.height;
    const cy = top - h / 2 - 0.05; // board centre
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.yaw;
    if (s.mount === 'wall') {
      // Board hangs WALL_GAP off the wall on two iron arms; the wall point is the group origin.
      const b = board(s);
      b.position.set(0, cy, WALL_GAP + BOARD / 2);
      g.add(b);
      for (const dx of [-s.width * 0.35, s.width * 0.35]) g.add(box(0.05, 0.05, WALL_GAP + BOARD / 2, ironMat, dx, cy, (WALL_GAP + BOARD / 2) / 2));
    } else {
      // Pole: two posts a little in from the board edges (roof signs stand on the roof from `base`).
      const b = board(s);
      b.position.set(0, cy, 0);
      g.add(b);
      const foot = s.mount === 'roof' ? gy + (s.base ?? 0) : gy;
      const len = cy - h / 2 - 0.05 - foot;
      const pos = s.mount === 'roof' ? [-s.width * 0.4, s.width * 0.4] : [0];
      for (const dx of pos) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(POLE_R, POLE_R * 1.15, Math.max(0.1, len), 8), ironMat);
        post.position.set(dx, foot + Math.max(0.1, len) / 2, -BOARD / 2 - POLE_R - 0.02);
        g.add(post);
      }
    }
    root.add(g);
  }
  scene.add(root);
  return root;
}
