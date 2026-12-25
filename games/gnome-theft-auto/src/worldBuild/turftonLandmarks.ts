// Turfton landmarks: the lobby, the mulch club, the tower and amphitheatre, the patio, greenhouse, culvert and vending
// machine scatter, plus the doorman and big-lou looks. Moved verbatim from world.ts.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMPHITHEATER, CULVERT_PORTALS, HOSPITAL, SPAWN, THORNE_TOWER } from '../config';
import { insideBox, roundBox } from '../vehicle/collide';
import { buildBiomes } from './biomes';
import { rectColliders } from './solidProps';
import type { BiomeId, Box, ParkedSpot, RoadNode, VehicleKind, VendingSpot, World } from '../types';
import { type GnomeLook } from '@lawn/gnome';
import { textPlate } from '../homes/pieces';
import { notePropSolids, placementOf } from './solidProps';
import { bar, addMerged, scaleUvs } from './geometry';
import { boxOf, tryInstantiate, dropProp, standGnome } from './prefabTools';

/** A window-grid texture: a 4 x 4 tile of windows, each lit or dark at random (seeded), shared by all towers. */
function windowTexture(rnd: () => number, wall: string, lit: string, dark: string, frame: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d');
  if (c) {
    c.fillStyle = wall;
    c.fillRect(0, 0, 256, 256);
    // Wall: speckle, faint panel seams and soot streaks under every window.
    for (let i = 0; i < 1800; i++) {
      c.globalAlpha = 0.12 + rnd() * 0.12;
      c.fillStyle = rnd() < 0.5 ? '#000' : '#fff';
      c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    c.globalAlpha = 0.18;
    c.fillStyle = '#000';
    for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 256, 1);
    c.globalAlpha = 1;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 64, y = row * 64;
        // Frame, then the glass as a gradient (a lit room glows warm at the bottom, a dark one reflects the sky), a
        // cross of mullions, a sill and a soot streak below.
        c.fillStyle = frame;
        c.fillRect(x + 4, y + 4, 56, 56);
        const isLit = rnd() < 0.45;
        const gr = c.createLinearGradient(0, y + 10, 0, y + 54);
        if (isLit) { gr.addColorStop(0, lit); gr.addColorStop(1, '#e0a14a'); } else { gr.addColorStop(0, '#6f8fa8'); gr.addColorStop(1, dark); }
        c.fillStyle = gr;
        c.fillRect(x + 10, y + 10, 44, 44);
        if (!isLit) {
          c.globalAlpha = 0.25;
          c.fillStyle = '#fff';
          c.beginPath();
          c.moveTo(x + 10, y + 10); c.lineTo(x + 30, y + 10); c.lineTo(x + 10, y + 34);
          c.closePath();
          c.fill();
          c.globalAlpha = 1;
        }
        c.fillStyle = frame;
        c.fillRect(x + 31, y + 10, 2, 44);
        c.fillRect(x + 10, y + 31, 44, 2);
        c.fillStyle = '#00000033';
        c.fillRect(x + 4, y + 60, 56, 3);
        c.globalAlpha = 0.14;
        c.fillStyle = '#000';
        c.fillRect(x + 14 + rnd() * 20, y + 63, 3 + rnd() * 4, 1);
        c.globalAlpha = 1;
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DOORMAN_LOOK: GnomeLook = {
  hat: 0xd9c9a0, shirt: 0xd9c9a0, pants: 0xb9a878, skin: 0xf1c27d, boots: 0x3a2e22, beard: 0xf4f4f4,
  hair: null, freckles: false, dress: false, glasses: false, bowlCut: null,
};
const BIG_LOU_LOOK: GnomeLook = {
  hat: 0x2a2a34, shirt: 0x2a2a34, pants: 0x22222a, skin: 0xd9a066, boots: 0x0e0e10, beard: null,
  hair: null, freckles: false, dress: false, glasses: true, bowlCut: null,
};

/**
 * Thorne Tower's ground-floor lobby on its south (+z) face: a lit glass band with gold mullions, the gold revolving
 * door, THORNE LAWN & ORDER over it, two beige doormen and topiary cubes clipped to exactly 1 m with a measuring stick.
 * `faceHalf` is half the main block's depth; `baseY` the top of the astroturf plinth the lobby stands on.
 */
function buildThorneLobby(scene: THREE.Scene, cx: number, cz: number, faceHalf: number, baseY: number, goldMat: THREE.Material): void {
  const faceZ = cz + faceHalf;
  const bandH = 4.6;
  // The lobby glass: warm, lit from inside, a little proud of the tower's face.
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x3b4a58, emissive: 0xc08a40, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.3 });
  const glassGeo = new THREE.BoxGeometry(12.6, bandH, 0.16).translate(cx, baseY + bandH / 2, faceZ + 0.08);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.receiveShadow = true;
  scene.add(glass);
  // Gold mullions and a header bar (clear of the door, which stands in the middle).
  const frame: THREE.BufferGeometry[] = [new THREE.BoxGeometry(12.9, 0.3, 0.3).translate(cx, baseY + bandH + 0.15, faceZ + 0.15)];
  for (const x of [-6.3, -4.2, 4.2, 6.3]) frame.push(new THREE.BoxGeometry(0.14, bandH, 0.28).translate(cx + x, baseY + bandH / 2, faceZ + 0.14));
  addMerged(scene, frame, goldMat);
  dropProp(scene, 'gold-revolving-door', cx, baseY, faceZ + 0.9, 0);
  // THORNE LAWN & ORDER over the door, on a charcoal plate.
  scene.add(textPlate('THORNE LAWN & ORDER', cx, baseY + 3.75, faceZ + 0.2, 0, { w: 8.4, h: 0.9, bg: 0x15151b, fg: 0xe8c14a }));
  // Two beige-uniformed doormen, one each side of the door, looking out at the street.
  for (const sx of [-1, 1]) standGnome(scene, DOORMAN_LOOK, cx + sx * 2.7, baseY, faceZ + 2.1, 0, 1.5);
  // Topiary cubes (1 m a side, to the stick) either side, and the inspector's measuring stick beside the left one.
  for (const x of [-4.6, -5.9, 4.6, 5.9]) dropProp(scene, 'topiary-cube', cx + x, baseY, faceZ + 2.6);
  dropProp(scene, 'measuring-stick', cx - 3.7, baseY, faceZ + 2.6, 0.25);
}

/**
 * The Mulch Club's front: its black lifted to charcoal, the door's handle covered (lore: a door with no handle) and
 * said so on a plate, a velvet rope across the approach and Big Lou at the door. `club` is the built prefab (door on
 * its local +z, which the game turns to face east).
 */
export function dressMulchClub(scene: THREE.Scene, club: THREE.Group): void {
  // Charcoal, not black. Clone each dark material first: prefab materials may be shared with other prefabs.
  const charcoal = new THREE.Color(0x5c5f6c);
  club.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // Prefabs bake part colours into a vertex-colour attribute: lift the near-black vertices on a private copy.
    const col = o.geometry.getAttribute('color');
    if (!col) return;
    const geo = o.geometry.clone();
    const attr = geo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      if (Math.max(attr.getX(i), attr.getY(i), attr.getZ(i)) < 0.03) attr.setXYZ(i, charcoal.r, charcoal.g, charcoal.b);
    }
    o.geometry = geo;
  });
  // The door's brass handle sits at local (0.35, 0.55, 1.58): a slab a little proud of the door hides it.
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 1.12, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.8 }),
  );
  slab.position.set(0, 0.57, 1.62);
  slab.castShadow = true;
  club.add(slab);
  const plate = textPlate('NO HANDLE.\nKNOCK TWICE.', 0.8, 0.5, 1.56, 0, { w: 0.44, h: 0.42, bg: 0xc9a227, fg: 0x2b2116 });
  club.add(plate);

  club.updateMatrixWorld(true);
  const door = club.localToWorld(new THREE.Vector3(0, 0, 1.56));
  const yaw = club.rotation.y;
  const out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); // away from the door
  const side = new THREE.Vector3(out.z, 0, -out.x);
  const at = (d: number, t = 0): THREE.Vector3 => door.clone().addScaledVector(out, d).addScaledVector(side, t).setY(0);
  const rope = at(5.2);
  const ropePost = dropProp(scene, 'velvet-rope-post', rope.x, 0, rope.z, yaw, 1.6);
  if (ropePost) notePropSolids([placementOf(ropePost)!]);
  const lou = at(3.0);
  standGnome(scene, BIG_LOU_LOOK, lou.x, 0, lou.z, yaw, 1.9);
}

/** Thorne Lawn & Order HQ: obsidian-and-gold monolithic skyscraper rising to THORNE_TOWER.height (86). */
export function buildThorneTower(scene: THREE.Scene, boxes: Box[], rnd: () => number): void {
  const { x: cx, z: cz, footprint, height } = THORNE_TOWER;
  const baseGroup = tryInstantiate(scene, 'gta-thorne-tower', { footprint }, cx, cz, 0);
  // Deep charcoal (not black: the old #12131a read as a void from the pavement), with a faint warm glow.
  const obsidianTex = windowTexture(rnd, '#2b2f3c', '#ffd25a', '#3a4152', '#c9a227');
  const obsidianMat = new THREE.MeshStandardMaterial({
    map: obsidianTex, roughness: 0.35, metalness: 0.25, emissive: 0x3a2a14, emissiveIntensity: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.3, metalness: 0.7 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffe07a, emissive: 0xc99622 });

  const mainW = 18, mainD = 18, mainH = 56;
  const upperW = 13, upperD = 13, upperH = 16;
  const crownY = mainH + upperH;
  const pentW = 8, pentD = 8, pentH = 5;
  const spireBaseY = crownY + pentH;
  const spireH = height - spireBaseY - 0.8;

  addMerged(scene, [
    scaleUvs(new THREE.BoxGeometry(mainW, mainH, mainD).translate(cx, mainH / 2, cz), mainW, mainH, mainD),
    scaleUvs(new THREE.BoxGeometry(upperW, upperH, upperD).translate(cx, mainH + upperH / 2, cz), upperW, upperH, upperD),
    scaleUvs(new THREE.BoxGeometry(pentW, pentH, pentD).translate(cx, crownY + pentH / 2, cz), pentW, pentH, pentD),
  ], obsidianMat);

  const goldGeos: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(upperW + 1.2, 1.1, upperD + 1.2).translate(cx, crownY + 0.55, cz),
    new THREE.BoxGeometry(pentW + 0.8, 0.7, pentD + 0.8).translate(cx, spireBaseY, cz),
    new THREE.CylinderGeometry(0.18, 0.9, spireH, 8).translate(cx, spireBaseY + spireH / 2, cz),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // 0.15 taller than the block so the column tops do not share the roof's plane, and 1.2 wide so their faces
      // stand clear of the base prefab's (both z-fight otherwise).
      goldGeos.push(new THREE.BoxGeometry(1.2, mainH + 0.15, 1.2).translate(cx + sx * (mainW / 2), (mainH + 0.15) / 2, cz + sz * (mainD / 2)));
    }
  }
  addMerged(scene, goldGeos, goldMat);
  addMerged(scene, [new THREE.SphereGeometry(0.75, 10, 8).translate(cx, height - 0.4, cz)], glowMat);

  // A faint warm rim along the top edge of the main block.
  const rimY = mainH - 0.35;
  addMerged(scene, [
    new THREE.BoxGeometry(mainW + 0.4, 0.14, 0.14).translate(cx, rimY, cz + mainD / 2 + 0.2),
    new THREE.BoxGeometry(mainW + 0.4, 0.14, 0.14).translate(cx, rimY, cz - mainD / 2 - 0.2),
    new THREE.BoxGeometry(0.14, 0.14, mainD + 0.4).translate(cx + mainW / 2 + 0.2, rimY, cz),
    new THREE.BoxGeometry(0.14, 0.14, mainD + 0.4).translate(cx - mainW / 2 - 0.2, rimY, cz),
  ], glowMat);

  buildThorneLobby(scene, cx, cz, mainD / 2, baseGroup ? 0.18 * baseGroup.scale.x : 0, goldMat);

  const hw = footprint / 2;
  const box: Box = baseGroup
    ? { ...boxOf(baseGroup), h: height }
    : { minX: cx - hw, maxX: cx + hw, minZ: cz - hw, maxZ: cz + hw, h: height };
  box.minX = Math.min(box.minX, cx - mainW / 2);
  box.maxX = Math.max(box.maxX, cx + mainW / 2);
  box.minZ = Math.min(box.minZ, cz - mainD / 2);
  box.maxZ = Math.max(box.maxZ, cz + mainD / 2);
  boxes.push(box);
}

const AMPH_OPEN: [number, number][] = [[-81.3, -82.5], [-87.3, -78.5]];

/** Turfton Amphitheater: sunken plaza, raised covered stage, and 4 stepped seating tiers inside (-90, -90). */
export function buildAmphitheater(scene: THREE.Scene, boxes: Box[]): void {
  const { x: cx, z: cz } = AMPHITHEATER;
  const stoneGeos: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(14.8, 15.2, 0.14, 24).translate(cx, 0.07, cz),
    new THREE.BoxGeometry(13, 1.2, 5.2).translate(cx, 0.6, cz - 8.5),
    new THREE.BoxGeometry(14, 5.2, 1.2).translate(cx, 2.6, cz - 12),
  ];
  for (const sx of [-1, 1]) {
    stoneGeos.push(new THREE.CylinderGeometry(0.55, 0.65, 5.5, 8).translate(cx + sx * 6.2, 2.75, cz - 6.5));
  }
  boxes.push({ minX: cx - 7, maxX: cx + 7, minZ: cz - 12.6, maxZ: cz - 11.4, h: 5.2 });
  boxes.push({ minX: cx - 6.5, maxX: cx + 6.5, minZ: cz - 11.1, maxZ: cz - 5.9, h: 1.2 });

  const tierRadii = [8.2, 10.1, 12.0, 13.9];
  const tierHeights = [0.65, 1.3, 1.95, 2.6];
  const segCount = 7;
  for (let t = 0; t < tierRadii.length; t++) {
    const r = tierRadii[t];
    const h = tierHeights[t];
    const segW = (Math.PI * r) / segCount + 0.35;
    for (let k = 0; k < segCount; k++) {
      const a = 0.16 + ((Math.PI - 0.32) * (k + 0.5)) / segCount;
      const sx = cx + Math.cos(a) * r;
      const sz = cz + Math.sin(a) * r;
      stoneGeos.push(
        new THREE.BoxGeometry(segW, h, 1.85)
          .rotateY(-a + Math.PI / 2)
          .translate(sx, h / 2, sz),
      );
      // CX1: the two upper tiers are seat walls: a chain of round colliders along the segment, each as wide as the tier is
      // deep. The two low front tiers (0.65 and 1.3 m) stay open: the stage marks (stages.ts amphitheater) stand on them,
      // and the stage test counts any box under a mark as "inside a collider" (tried; failed on 6 marks).
      if (t < 2) continue;
      const TIER_R = 0.75;
      const n = Math.max(2, Math.ceil((segW - 2 * TIER_R) / 1.2) + 1);
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : -(segW / 2 - TIER_R) + ((segW - 2 * TIER_R) * i) / (n - 1);
        const bx = sx - Math.sin(a) * u, bz = sz + Math.cos(a) * u;
        // founders-boot-intro puts cameras at (-81.3, -82.5) and (-87.3, -78.5) on tier 3: leave those seats walk-through.
        if (AMPH_OPEN.some(([ox, oz]) => Math.hypot(ox - bx, oz - bz) < TIER_R + 0.6)) continue;
        boxes.push(roundBox(bx, bz, TIER_R, h));
      }
    }
  }
  addMerged(scene, stoneGeos, new THREE.MeshStandardMaterial({ color: 0xc4b59b, roughness: 0.88 }));
  addMerged(scene, [
    new THREE.BoxGeometry(14.8, 0.5, 7.2).rotateX(0.14).translate(cx, 5.7, cz - 9.1),
  ], new THREE.MeshStandardMaterial({ color: 0x8a2c24, roughness: 0.6 }));
  addMerged(scene, [
    new THREE.SphereGeometry(0.4, 8, 6).translate(cx - 4.5, 5.2, cz - 6.4),
    new THREE.SphereGeometry(0.4, 8, 6).translate(cx + 4.5, 5.2, cz - 6.4),
  ], new THREE.MeshStandardMaterial({ color: 0xffe49a, emissive: 0xffc844 }));
}

/** Patio Heights: walled flagstone compound inside block (150, -150), leaving x = 180 and z = -180 clear. */
export function buildPatioHeights(scene: THREE.Scene, boxes: Box[]): void {
  const minX = 130, maxX = 170, minZ = -170, maxZ = -130;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const gateMinX = 146, gateMaxX = 154;

  // 0.2 in from each side: the edges sit inside the 0.7 m walls instead of flush with the wall ends (z-fighting).
  addMerged(scene, [new THREE.BoxGeometry(maxX - minX - 0.4, 0.16, maxZ - minZ - 0.4).translate(cx, 0.08, cz)],
    new THREE.MeshStandardMaterial({ color: 0xbcbcc4, roughness: 0.85 }));
  addMerged(scene, [new THREE.BoxGeometry(26, 0.06, 26).translate(cx, 0.19, cz)],
    new THREE.MeshStandardMaterial({ color: 0x4ca64a, roughness: 0.9 }));

  const wallGeos: THREE.BufferGeometry[] = [];
  const ironGeos: THREE.BufferGeometry[] = [];
  const addFenceSeg = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const isX = Math.abs(bx - ax) >= Math.abs(bz - az);
    const w = isX ? len : 0.7, d = isX ? 0.7 : len;
    wallGeos.push(new THREE.BoxGeometry(w, 0.55, d).translate(mx, 0.275, mz));
    ironGeos.push(new THREE.BoxGeometry(isX ? len : 0.18, 0.12, isX ? 0.18 : len).translate(mx, 1.75, mz));
    ironGeos.push(new THREE.BoxGeometry(isX ? len : 0.14, 0.1, isX ? 0.14 : len).translate(mx, 1.1, mz));
    const posts = Math.max(2, Math.round(len / 4));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      ironGeos.push(new THREE.BoxGeometry(0.22, 1.35, 0.22).translate(ax + (bx - ax) * t, 1.2, az + (bz - az) * t));
    }
    boxes.push({ minX: mx - w / 2, maxX: mx + w / 2, minZ: mz - d / 2, maxZ: mz + d / 2, h: 1.9 });
  };
  addFenceSeg(minX, minZ, maxX, minZ);
  addFenceSeg(minX, minZ, minX, maxZ);
  addFenceSeg(maxX, minZ, maxX, maxZ);
  addFenceSeg(minX, maxZ, gateMinX, maxZ);
  addFenceSeg(gateMaxX, maxZ, maxX, maxZ);

  // Gate pillars and Gate-Guard Gary's sentry box.
  for (const gx of [gateMinX - 0.5, gateMaxX + 0.5]) {
    wallGeos.push(new THREE.BoxGeometry(1.1, 2.5, 1.1).translate(gx, 1.25, maxZ));
    boxes.push({ minX: gx - 0.55, maxX: gx + 0.55, minZ: maxZ - 0.55, maxZ: maxZ + 0.55, h: 2.5 });
  }
  wallGeos.push(new THREE.BoxGeometry(2.0, 2.6, 2.0).translate(142.5, 1.3, maxZ - 1.8));
  boxes.push({ minX: 141.5, maxX: 143.5, minZ: maxZ - 2.8, maxZ: maxZ - 0.8, h: 2.6 });

  addMerged(scene, wallGeos, new THREE.MeshStandardMaterial({ color: 0x8e8f96, roughness: 0.8 }));
  addMerged(scene, ironGeos, new THREE.MeshStandardMaterial({ color: 0x222328, roughness: 0.5, metalness: 0.5 }));
  addMerged(scene, [
    new THREE.SphereGeometry(0.35, 8, 6).translate(gateMinX - 0.5, 2.75, maxZ),
    new THREE.SphereGeometry(0.35, 8, 6).translate(gateMaxX + 0.5, 2.75, maxZ),
  ], new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 }));
}

/** Greenhouse Strip: glass-arch grow-lamp canopies arching over x = 60 at y >= 8.5, clear of z = 0. */
export function buildGreenhouseStrip(scene: THREE.Scene, boxes: Box[]): void {
  const spans: [number, number][] = [[-50, -10], [10, 50]];
  const ironGeos: THREE.BufferGeometry[] = [];
  const glassGeos: THREE.BufferGeometry[] = [];
  const pinkGlowGeos: THREE.BufferGeometry[] = [];
  const amberGlowGeos: THREE.BufferGeometry[] = [];
  const leftX = 52.5, rightX = 67.5, midX = 60;
  const springY = 8.5, archRise = 6.0, halfSpan = (rightX - leftX) / 2;

  for (const [z0, z1] of spans) {
    const spanLen = z1 - z0;
    const zMid = (z0 + z1) / 2;
    const ribZs = [z0 + 2, z0 + 14, z0 + 26, z1 - 2];
    for (const pz of ribZs) {
      for (const px of [leftX, rightX]) {
        ironGeos.push(new THREE.BoxGeometry(0.7, springY, 0.7).translate(px, springY / 2, pz));
        ironGeos.push(new THREE.BoxGeometry(1.0, 0.5, 1.0).translate(px, 0.25, pz));
        boxes.push({ minX: px - 0.45, maxX: px + 0.45, minZ: pz - 0.45, maxZ: pz + 0.45, h: springY + archRise });
      }
      // Arch rib facets over x = 60.
      const segs = 6;
      for (let k = 0; k < segs; k++) {
        const a0 = (Math.PI * k) / segs, a1 = (Math.PI * (k + 1)) / segs;
        const x0 = midX - Math.cos(a0) * halfSpan, y0 = springY + Math.sin(a0) * archRise;
        const x1 = midX - Math.cos(a1) * halfSpan, y1 = springY + Math.sin(a1) * archRise;
        const segLen = Math.hypot(x1 - x0, y1 - y0);
        const ang = Math.atan2(y1 - y0, x1 - x0);
        ironGeos.push(
          new THREE.BoxGeometry(segLen + 0.15, 0.35, 0.45)
            .rotateZ(ang)
            .translate((x0 + x1) / 2, (y0 + y1) / 2, pz),
        );
      }
    }
    // Continuous glass barrel vault + longitudinal grow-lamp tubes over the span.
    const segs = 6;
    for (let k = 0; k < segs; k++) {
      const a0 = (Math.PI * k) / segs, a1 = (Math.PI * (k + 1)) / segs;
      const x0 = midX - Math.cos(a0) * halfSpan, y0 = springY + Math.sin(a0) * archRise;
      const x1 = midX - Math.cos(a1) * halfSpan, y1 = springY + Math.sin(a1) * archRise;
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      glassGeos.push(
        new THREE.BoxGeometry(segLen, 0.12, spanLen)
          .rotateZ(ang)
          .translate((x0 + x1) / 2, (y0 + y1) / 2, zMid),
      );
    }
    pinkGlowGeos.push(new THREE.BoxGeometry(0.45, 0.25, spanLen - 4).translate(midX - 3.6, springY + 3.4, zMid));
    pinkGlowGeos.push(new THREE.BoxGeometry(0.45, 0.25, spanLen - 4).translate(midX + 3.6, springY + 3.4, zMid));
    amberGlowGeos.push(new THREE.BoxGeometry(0.5, 0.25, spanLen - 4).translate(midX, springY + 4.8, zMid));
  }

  addMerged(scene, ironGeos, new THREE.MeshStandardMaterial({ color: 0x2a5648, roughness: 0.5, metalness: 0.4 }));
  const glassGeo = mergeGeometries(glassGeos, false);
  if (glassGeo) {
    scene.add(new THREE.Mesh(
      glassGeo,
      new THREE.MeshStandardMaterial({ color: 0x99ebd8, transparent: true, opacity: 0.34, roughness: 0.18, side: THREE.DoubleSide }),
    ));
  }
  addMerged(scene, pinkGlowGeos, new THREE.MeshStandardMaterial({ color: 0xff66cc, emissive: 0xd936a8 }));
  addMerged(scene, amberGlowGeos, new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xd99b26 }));
}

/** Under-Deck storm-drain culvert entrance props at downtown (-10, -10) and SW canal (-195, 195). */
export function buildCulvertPortals(scene: THREE.Scene, boxes: Box[]): void {
  const brickGeos: THREE.BufferGeometry[] = [];
  const metalGeos: THREE.BufferGeometry[] = [];
  const darkGeos: THREE.BufferGeometry[] = [];
  const glowGeos: THREE.BufferGeometry[] = [];
  const bollardGeos: THREE.BufferGeometry[] = [];

  for (const [cx, cz, yaw] of [
    [CULVERT_PORTALS.downtown.x, CULVERT_PORTALS.downtown.z, 0],
    [CULVERT_PORTALS.canal.x, CULVERT_PORTALS.canal.z, Math.PI / 4],
  ] as const) {
    const place = (g: THREE.BufferGeometry, lx: number, ly: number, lz: number): THREE.BufferGeometry =>
      g.translate(lx, ly, lz).rotateY(yaw).translate(cx, 0, cz);
    brickGeos.push(place(new THREE.BoxGeometry(4.4, 0.1, 4.4), 0, 0.05, 0));
    brickGeos.push(place(new THREE.BoxGeometry(0.7, 2.7, 2.8), -1.65, 1.35, -0.3));
    brickGeos.push(place(new THREE.BoxGeometry(0.7, 2.7, 2.8), 1.65, 1.35, -0.3));
    brickGeos.push(place(new THREE.BoxGeometry(4.0, 0.7, 2.8), 0, 2.7, -0.3));
    metalGeos.push(place(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 12, 1, false, 0, Math.PI)
      .rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0, 1.3, -0.25));
    darkGeos.push(place(new THREE.BoxGeometry(2.4, 2.3, 0.25), 0, 1.15, -1.4));
    glowGeos.push(place(new THREE.SphereGeometry(0.24, 8, 6), 1.1, 2.15, 0.95));
    bollardGeos.push(place(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 8), -1.8, 0.45, 1.5));
    bollardGeos.push(place(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 8), 1.8, 0.45, 1.5));

    // Wing walls (0.7 x 2.8 m, local z -1.7..1.1, here to 0.85); the mouth between the wings
    // stays open so the portal is still walked up to. CX1: turned with the portal (the old boxes ignored the yaw).
    boxes.push(...rectColliders([
      { u0: -2.0, u1: -1.3, v0: -1.7, v1: 0.85, top: 3.0 },
      { u0: 1.3, u1: 2.0, v0: -1.7, v1: 0.85, top: 3.0 },
    ], cx, 0, cz, yaw));
    // Downtown only left open: the two yellow bollards (local (+-1.8, 1.5); the culvert stages put Sal and the centre mark
    // on them) and the dark end panel (the portal-low cutscene camera sits inside it). The canal portal has both solid.
    if (yaw !== 0) {
      boxes.push(...rectColliders([
        { u0: -1.2, u1: 1.2, v0: -1.55, v1: -1.25, top: 2.3 },
        { u0: -1.98, u1: -1.62, v0: 1.32, v1: 1.68, top: 0.9, round: true },
        { u0: 1.62, u1: 1.98, v0: 1.32, v1: 1.68, top: 0.9, round: true },
      ], cx, 0, cz, yaw));
    }
  }

  addMerged(scene, brickGeos, new THREE.MeshStandardMaterial({ color: 0x7c6a5c, roughness: 0.9 }));
  addMerged(scene, metalGeos, new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.5, metalness: 0.5 }));
  addMerged(scene, darkGeos, new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 1 }));
  addMerged(scene, glowGeos, new THREE.MeshStandardMaterial({ color: 0x7dff9c, emissive: 0x2ec955 }));
  addMerged(scene, bollardGeos, new THREE.MeshStandardMaterial({ color: 0xf2b724, roughness: 0.5 }));
}

/** Scatter Acorn-Cola and Dandelion Fizz vending machines along downtown sidewalks. */
export function scatterVendingMachines(scene: THREE.Scene, boxes: Box[]): VendingSpot[] {
  const out: VendingSpot[] = [];
  const spots: { x: number; z: number; yaw: number; id: string }[] = [
    { x: -7.0, z: -22, yaw: Math.PI / 2, id: 'gta-vending-cola' },
    { x: 7.0, z: -20, yaw: -Math.PI / 2, id: 'gta-vending-fizz' },
    { x: -7.0, z: 32, yaw: Math.PI / 2, id: 'gta-vending-fizz' },
    { x: 7.0, z: -46, yaw: -Math.PI / 2, id: 'gta-vending-cola' },
    { x: -24, z: 7.0, yaw: 0, id: 'gta-vending-cola' },
    { x: 24, z: -7.0, yaw: Math.PI, id: 'gta-vending-fizz' },
    { x: -46, z: -7.0, yaw: Math.PI, id: 'gta-vending-fizz' },
    { x: 46, z: 7.0, yaw: 0, id: 'gta-vending-cola' },
    { x: -53.0, z: 24, yaw: -Math.PI / 2, id: 'gta-vending-cola' },
    { x: 53.0, z: -18, yaw: Math.PI / 2, id: 'gta-vending-fizz' },
    { x: -67.0, z: 32, yaw: Math.PI / 2, id: 'gta-vending-fizz' },
    { x: 67.0, z: 18, yaw: -Math.PI / 2, id: 'gta-vending-cola' },
  ];
  for (const s of spots) {
    if (Math.hypot(s.x - SPAWN.x, s.z - SPAWN.z) < 6) continue;
    if (Math.hypot(s.x - HOSPITAL.respawn.x, s.z - HOSPITAL.respawn.z) < 5) continue;
    if (insideBox(s.x, 0.5, s.z, boxes)) continue;
    const g = tryInstantiate(scene, s.id, { footprint: 1.2 }, s.x, s.z, s.yaw);
    if (!g) continue;
    const box = boxOf(g);
    boxes.push(box);
    out.push({ x: s.x, z: s.z, yaw: s.yaw, brand: s.id === 'gta-vending-fizz' ? 'fizz' : 'cola', object: g, box });
  }
  return out;
}