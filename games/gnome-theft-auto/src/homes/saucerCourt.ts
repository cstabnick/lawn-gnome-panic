// Saucer Court (E10-B2): the player's block of flats as three low wings round the Tall-One saucer courtyard, open to
// the street on the south. Pure piece list + a builder. Site: SAUCER_COURT (homes/types.ts); lore: saucer-court.md.
// Euro apartment block local bounds: x -5..5, z -4.03..4.80 (front +z), so a yaw turns the front toward the courtyard.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { DEFAULT_LOOK } from '../config';
import { makeGnome } from '../npc/gnomes';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { buildPieces, litWindow, textPlate, type HomePiece } from './pieces';
import { addNoticeSpot } from './notices';
import { SAUCER_COURT } from './types';

const HALF_PI = Math.PI / 2;
// Turfton palette (D8): terracotta west and north, cream glaze east, so the court is not monotone.
const CREAM = 0xd08a5c;
const CREAM_DARK = 0xc47a4e;
const GLAZE_EAST = 0xe6cfa0;
const GLAZE_EAST_DARK = 0xdcc08f;
const BLOCK_TOP = 14; // euro-apartment-block height
const RIM_LEN = 2.5; // saucer-rim-roof-edge length

// Wing faces onto the courtyard (world): west wall x, east wall x, north wall z (two blocks, the second a touch proud).
const WEST_FACE = 18.9;
const EAST_FACE = 41.1;
const NORTH_FACE_A = 78.6;
const NORTH_FACE_B = 78.8;

// Legible sizes (D58): the rules plate sits on the north wing's first block beside the door (x 28.5 clears the door
// frame at x 30 +- 0.72), the rota on the west face. Each has a "Read the notices" spot 1.2 m out on the courtyard side.
const RULES_PLATE = { x: 28.5, y: 1.6, z: NORTH_FACE_A + 0.05, w: 1.3, h: 0.8 };
const ROTA_PLATE = { x: WEST_FACE + 0.05, y: 1.8, z: 87, w: 1.5, h: 0.9 };
export const SAUCER_NOTICES = {
  rules: ['1. WIPE FEET', '2. NO RUNNING', '3. NO LODGERS', '4. I AM WATCHING'],
  rota: ['MON: nobody. TUE: nobody. WED: nobody. THU: nobody...'],
};
/** Interact spots that read the full notice lines (pure data; the builder adds them). */
export const SAUCER_NOTICE_SPOTS: { x: number; z: number; lines: string[] }[] = [
  { x: RULES_PLATE.x, z: NORTH_FACE_A + 1.2, lines: SAUCER_NOTICES.rules },
  { x: WEST_FACE + 1.2, z: ROTA_PLATE.z, lines: SAUCER_NOTICES.rota },
];

export function saucerCourtPieces(): HomePiece[] {
  const p: HomePiece[] = [];
  // Wings: blocks 10 m wide on a 10.5 m pitch (0.5 m gaps), inside the site rectangle.
  [74.25, 84.75, 95.25, 105.75].forEach((z, i) => {
    p.push({ prefab: 'euro-apartment-block', x: 14.1, z, yaw: HALF_PI, tint: i === 2 ? CREAM_DARK : CREAM });
    p.push({ prefab: 'euro-apartment-block', x: 45.9, z, yaw: -HALF_PI, tint: i === 1 ? GLAZE_EAST_DARK : GLAZE_EAST });
  });
  // North wing: two blocks overlapping 0.4 m, fronts 0.2 m apart so their faces never share a plane.
  p.push({ prefab: 'euro-apartment-block', x: 25.2, z: NORTH_FACE_A - 4.8, yaw: 0, tint: CREAM });
  p.push({ prefab: 'euro-apartment-block', x: 34.8, z: NORTH_FACE_B - 4.8, yaw: 0, tint: CREAM_DARK });

  // Saucer-rim roof edge along the courtyard-facing top edge of every block (0.02 m up, 0.05 m overhang); the second
  // north block sits 0.02 m higher so the two overlapping rims never share a plane.
  const rimAt = (bx: number, bz: number, yaw: number, lift: number) => {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const lx of [-3.75, -1.25, 1.25, 3.75]) {
      const lz = 4.7;
      p.push({ prefab: 'saucer-rim-roof-edge', x: bx + lx * c + lz * sn, z: bz - lx * sn + lz * c, yaw, y: BLOCK_TOP + lift, solid: false });
    }
  };
  [74.25, 84.75, 95.25, 105.75].forEach((z) => { rimAt(14.1, z, HALF_PI, 0.02); rimAt(45.9, z, -HALF_PI, 0.02); });
  rimAt(25.2, NORTH_FACE_A - 4.8, 0, 0.02);
  rimAt(34.8, NORTH_FACE_B - 4.8, 0, 0.04);
  // The block's water tank: a giant watering can on the north wing roof, spout over the courtyard.
  p.push({ prefab: 'watering-can-water-tank', x: 30, z: 73.2, yaw: 0, y: BLOCK_TOP, scale: 1.6, solid: false });
  // Softening the ground-floor glazing: planters along the courtyard faces (clear of the door, notices, crates, chair).
  [[WEST_FACE + 0.6, 76], [WEST_FACE + 0.6, 82], [WEST_FACE + 0.6, 92], [WEST_FACE + 0.6, 100], [EAST_FACE - 0.6, 76],
    [EAST_FACE - 0.6, 83], [EAST_FACE - 0.6, 101]].forEach(([x, z], i) => {
    p.push({ prefab: i % 2 ? 'pl-terracotta-urn' : 'euro-geranium-pot', x, z, yaw: 0, solid: false });
  });
  [[22.5, 79.6], [37.5, 79.6]].forEach(([x, z], i) => p.push({ prefab: i ? 'euro-geranium-pot' : 'pl-terracotta-urn', x, z, yaw: 0, solid: false }));

  // The saucer (a missing prefab is skipped with a warning), a rubber duck stranded in the dry bowl.
  p.push({ prefab: 'courtyard-saucer', x: SAUCER_COURT.saucer.x, z: SAUCER_COURT.saucer.z, yaw: 0, size: 15, solid: false });
  p.push({ prefab: 'rubber-duck', x: 30.6, z: 97.4, yaw: 2.4, y: 0.35, solid: false });

  // Stairwell door, set into the north wall, and the buzzer panel beside it.
  p.push({ prefab: 'panelled-door', x: SAUCER_COURT.stairDoor.x, z: 78.8, yaw: 0, solid: false });
  p.push({ prefab: 'buzzer-panel', x: 31.3, z: 79.6, yaw: 0, solid: false });

  // 1. Nobody sweeps the courtyard: an overflowing bin on the rim, a broom that was never used.
  p.push({ prefab: 'litter-bin', x: 39.2, z: 95, yaw: HALF_PI, solid: false });
  p.push({ prefab: 'parcel-box', x: 39.9, z: 94.1, yaw: 0.6, solid: false });
  p.push({ prefab: 'parcel-box', x: 39.7, z: 96.2, yaw: 2.1, solid: false });
  p.push({ prefab: 'broom', x: 39.9, z: 95.4, yaw: 0, solid: false });
  // 2. The saucer never held water: a hose into the dry bowl and a deck chair waiting for it to fill.
  p.push({ prefab: 'hose-reel', x: 25.5, z: 88.4, yaw: 0, size: 1.1, solid: false });
  p.push({ prefab: 'deck-chair', x: 30, z: 88.2, yaw: 0, solid: false });
  // 3. Moving day: the player's crates by the stairwell, a bedroll on top, a bike chained to the rack.
  p.push({ prefab: 'crate', x: 25, z: 79.8, yaw: 0.1 });
  p.push({ prefab: 'crate', x: 25.8, z: 79.8, yaw: -0.15 });
  p.push({ prefab: 'crate', x: 25, z: 79.8, yaw: 0.5, y: 0.6, solid: false });
  p.push({ prefab: 'bedroll', x: 25.8, z: 79.8, yaw: HALF_PI, y: 0.6, solid: false });
  p.push({ prefab: 'parcel-box', x: 25, z: 79.8, yaw: 0.3, y: 1.2, solid: false });
  p.push({ prefab: 'euro-bike-rack', x: 34.5, z: 79.9, yaw: 0, y: 0.02 });
  p.push({ prefab: 'push-mower-bike', x: 34.5, z: 79.9, yaw: HALF_PI, solid: false });
  // 4. Hyssop's watch post: her chair by the door and a stop sign leaning on it.
  p.push({ prefab: 'chair', x: 28.5, z: 79.7, yaw: 0, solid: false });
  p.push({ prefab: 'signpost', x: 29.1, z: 79.5, yaw: 0, solid: false });
  // 5. Washing between the wings, a row of mailboxes by the street entrance.
  p.push({ prefab: 'euro-washing-line', x: 21, z: 88, yaw: HALF_PI, solid: false });
  p.push({ prefab: 'euro-washing-line', x: 39, z: 90, yaw: HALF_PI, solid: false });
  [106.6, 107.4, 108.2].forEach((z) => p.push({ prefab: 'mailbox', x: 19.7, z, yaw: HALF_PI, solid: false }));
  // Street-entrance sign post.
  p.push({ prefab: 'signpost', x: 21.5, z: 109.4, yaw: 0, solid: false });
  return p;
}

/** Plates and windows for the court (world positions). */
function details(): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const dark = { bg: 0x2b2116, fg: 0xd4af37 };
  const paper = { bg: 0xe9e2c8, fg: 0x3a3226 };
  // Over the door and the buzzer name plates, on the north wall's second block (face z 78.8).
  out.push(textPlate('SAUCER COURT\nSTAIRS 1-3', 30.2, 2.6, NORTH_FACE_B + 0.05, 0, { w: 0.8, h: 0.35, ...dark }));
  out.push(textPlate('3A  H. DOORMAT\n3B  (YOU)', 31.6, 1.7, NORTH_FACE_B + 0.05, 0, { w: 0.8, h: 0.35, ...dark }));
  // Hyssop's notice on the door (door front z 78.94).
  out.push(textPlate('STAIRWELL RULES\n1. WIPE FEET  2. NO RUNNING\n3. NO LODGERS  4. I AM WATCHING', RULES_PLATE.x, RULES_PLATE.y, RULES_PLATE.z, 0, { w: RULES_PLATE.w, h: RULES_PLATE.h, ...paper }));
  // Signage jokes.
  out.push(textPlate('SAUCER COURT\nresidents only\n(and the bank)', 21.5, 1.3, 109.5, 0, { w: 1.2, h: 0.8, ...dark }));
  out.push(textPlate('COURTYARD CLEANING ROTA:\nMON: nobody  TUE: nobody\nWED: nobody  THU: nobody...', ROTA_PLATE.x, ROTA_PLATE.y, ROTA_PLATE.z, HALF_PI, { w: ROTA_PLATE.w, h: ROTA_PLATE.h, ...paper }));
  // Windows on the courtyard faces, some at each floor.
  [74.25, 84.75, 95.25, 105.75].forEach((z, i) => {
    out.push(litWindow(WEST_FACE + 0.03, 3.5 + (i % 2) * 4.5, z, HALF_PI));
    out.push(litWindow(EAST_FACE - 0.03, 8 + (i % 2) * -4.5, z, -HALF_PI));
  });
  out.push(litWindow(WEST_FACE + 0.03, 12, 84.75, HALF_PI));
  out.push(litWindow(EAST_FACE - 0.03, 12, 95.25, -HALF_PI));
  // North wall: Hyssop's ground-floor window (3A), then Flat 3B's two windows on the first floor above the door.
  const hw = SAUCER_COURT.hyssopWindow;
  out.push(litWindow(hw.x, 1.7, NORTH_FACE_A + 0.03, 0));
  out.push(litWindow(27.8, 5.5, NORTH_FACE_A + 0.03, 0));
  out.push(litWindow(32.2, 5.5, NORTH_FACE_B + 0.03, 0));
  out.push(litWindow(24, 9.5, NORTH_FACE_A + 0.03, 0));
  out.push(litWindow(36, 9.5, NORTH_FACE_B + 0.03, 0));
  // Drainage-hole windows (a flower pot's hole set into the wall): courtyard faces and the north wing, clear of lit panes.
  const hole = (x: number, y: number, z: number, yaw: number) => {
    const o = buildPrefab('drainage-hole-window', { lights: false });
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    out.push(o);
  };
  hole(WEST_FACE + 0.03, 5.5, 79.5, HALF_PI);
  hole(WEST_FACE + 0.03, 9.5, 100.5, HALF_PI);
  hole(EAST_FACE - 0.03, 5.5, 89.5, -HALF_PI);
  hole(21, 5.5, NORTH_FACE_A + 0.03, 0);
  hole(39, 5.5, NORTH_FACE_B + 0.03, 0);
  return out;
}

/** Build Saucer Court into the scene; returns its colliders (the lead pushes them into world.boxes). */
export function buildSaucerCourt(scene: THREE.Scene): Box[] {
  const boxes = buildPieces(scene, saucerCourtPieces(), 'saucer-court');
  const group = new THREE.Group();
  group.name = 'saucer-court-details';
  for (const o of details()) group.add(o);
  scene.add(group);
  for (const s of SAUCER_NOTICE_SPOTS) addNoticeSpot(s, s.lines);

  // Hyssop Doormat: retired lollipop-crossing warden, hi-vis coat, white beard, red hat. A figure, no collider.
  const life = new THREE.Group();
  life.name = 'saucer-court-life';
  const m = makeGnome(life, { ...DEFAULT_LOOK, hat: 0xd93636, shirt: 0xf2d22e, beard: 0xffffff });
  m.object.position.set(27.6, heightAt(27.6, 79.7), 79.7);
  m.object.rotation.y = 0;
  scene.add(life);
  return boxes;
}
