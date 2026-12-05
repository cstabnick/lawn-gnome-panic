// The Double Pot (L92, E01 2B): two downtown block footprints joined over street x = 120 by a roof slab, so the road
// runs through a tunnel in one long 2x1 tower. The two halves are ordinary TowerSpecs (world.ts addTower, styled by
// src/towers/); this file adds the slab. Numbers match the `double-pot` site (src/sites.ts): x 69..171, z -111..-69.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { buildStaticCells } from '../cull';
import { textPlate } from '../homes/pieces';
import { siteRect } from '../sites';
import { notePropSolids, placementOf } from '../solidProps';
import { undersideMat } from '../undersides';

/** The Double Pot (L92 mega block): two block footprints joined over street x = 120 by a roof slab (the tunnel roof). */
export const MEGA_BLOCK = {
  /** The two building halves (world rectangles, the block footprints minus the usual inset). */
  west: { minX: 69, maxX: 111, minZ: -111, maxZ: -69 },
  east: { minX: 129, maxX: 171, minZ: -111, maxZ: -69 },
  /** The tunnel roof slab over the street: its rectangle and its top (walkable later, E05 rooftops). */
  roof: { minX: 111, maxX: 129, minZ: -111, maxZ: -69, y: 9, thickness: 1 },
  /** Clear height under the slab (vehicles, the bus). */
  clearance: 8,
} as const;

/** How far the slab reaches into each half, so it overlaps the tower boxes instead of sharing a face with them. */
const SLAB_OVERLAP = 0.2;

// FX07 (D8): each half wears a terracotta pot shell. `double-pot-foot` (y 0..FOOT_H, open on the tunnel side so the
// tunnel walls, doors and plates stay bare) and `double-pot-shell` (FOOT_H up to the roof + DOUBLE_POT_RIM_ABOVE) are unit
// prefabs drawn for a 42.4 m footprint and scaled here. Offsets are metres beyond the tower facade (21 m half-width).
/** The foot's height: the shell starts here, above the tunnel slab (top y 9) with 0.3 m to spare. */
const FOOT_H = 9.3;
/** The rim top above the tower roof (matches the 1.1 m rooftop parapet). */
export const DOUBLE_POT_RIM_ABOVE = 1.1;
/** Wall offset at the foot, where the body starts, where the rim starts (body top) and the rim itself. */
const OFF_FOOT = 0.66, OFF_BODY_TOP = 3.0, OFF_RIM = 3.6;
/** Where the body ends and the rim begins, as a fraction of the shell height (matches double-pot-shell). */
const BODY_FRAC = 0.93;
let potTop = 0;
let potShellH = 0;

/** The shell's rim top y as built (0 before `buildMegaBlock` ran). The tower roof is `doublePotTop() - DOUBLE_POT_RIM_ABOVE`. */
export function doublePotTop(): number {
  return potTop;
}

/** How far the pot's wall stands outside the tower facade at world height `y` (the foot 0.66 m, then leaning out to 3 m). */
export function doublePotFaceOffset(y: number): number {
  if (potTop === 0 || y <= FOOT_H) return OFF_FOOT;
  const yBody = FOOT_H + BODY_FRAC * potShellH;
  if (y >= potTop) return OFF_RIM;
  if (y >= yBody) return OFF_RIM;
  return OFF_FOOT + ((OFF_BODY_TOP - OFF_FOOT) * (y - FOOT_H)) / (yBody - FOOT_H);
}

/** The shell wall's lean, tan of the angle from the vertical, above the foot (0 before it was built). */
export function doublePotLean(): number {
  return potTop === 0 ? 0 : (OFF_BODY_TOP - OFF_FOOT) / (BODY_FRAC * potShellH);
}

/** Throws when MEGA_BLOCK and the `double-pot` site disagree. */
export function assertMegaBlockMatchesSite(): void {
  const s = siteRect('double-pot');
  const m = MEGA_BLOCK;
  if (s.minX !== m.west.minX || s.maxX !== m.east.maxX || s.minZ !== m.west.minZ || s.maxZ !== m.west.maxZ) {
    throw new Error('MEGA_BLOCK does not match the double-pot site');
  }
}

/**
 * Adds the two halves through `addTower` (centre x, z, width, depth, height, slot 0 west / 1 east) and the roof slab to
 * the scene. The slab is not a collider (a box is solid from the ground up and would block the road); the rooftop epic
 * adds its collision.
 */
export function buildMegaBlock(
  scene: THREE.Scene,
  addTower: (x: number, z: number, w: number, d: number, h: number, slot: number) => void,
  height: number,
): void {
  assertMegaBlockMatchesSite();
  const { west, east, roof } = MEGA_BLOCK;
  [west, east].forEach((r, slot) => {
    addTower((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2, r.maxX - r.minX, r.maxZ - r.minZ, height, slot);
  });
  buildPotShells(scene, height);
  const w = roof.maxX - roof.minX + 2 * SLAB_OVERLAP;
  // Inset 0.3 m at both ends so the slab's end faces never lie in the towers' facade planes (z-fight).
  const d = roof.maxZ - roof.minZ - 0.6;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w, roof.thickness, d),
    undersideMat(0x8d8f93, { roughness: 0.95 }),
  );
  slab.position.set((roof.minX + roof.maxX) / 2, roof.y - roof.thickness / 2, (roof.minZ + roof.maxZ) / 2);
  slab.castShadow = true;
  slab.receiveShadow = true;
  slab.name = 'double-pot-tunnel-roof';
  scene.add(slab);

  // Tunnel lamps: two rows hung under the slab (underside y = roof.y - thickness), no real lights.
  const lampY = roof.y - roof.thickness - 0.02;
  const lamps: { id: string; x: number; y: number; z: number; yaw: number }[] = [];
  for (const x of [116, 124]) {
    for (let z = -108; z <= -72; z += 6) lamps.push({ id: 'tunnel-lamp', x, y: lampY, z, yaw: Math.PI / 2 });
  }
  scene.add(buildStaticCells(lamps, { lights: false, name: 'double-pot-tunnel-lamps' }));

  // Portal plates on the slab's end faces (0.3 m inset), body y 8..9.
  const portal = 'DOUBLE POT TUNNEL\nHEADROOM 8 M';
  const portalOpts = { w: 6, h: 0.8, bg: 0x1d2a3a, fg: 0xf2c14e };
  const midX = (roof.minX + roof.maxX) / 2;
  scene.add(textPlate(portal, midX, 8.5, roof.minZ + 0.3 - 0.03, Math.PI, portalOpts));
  scene.add(textPlate(portal, midX, 8.5, roof.maxZ - 0.3 + 0.03, 0, portalOpts));

  // THORNE logo plates on the tunnel's inner facades, facing into the tunnel.
  const logo = { w: 2.4, h: 0.6, bg: 0x111111, fg: 0xd4af37 };
  scene.add(textPlate('THORNE', west.maxX + 0.03, 5.5, -90, Math.PI / 2, logo));
  scene.add(textPlate('THORNE', east.minX - 0.03, 5.5, -90, -Math.PI / 2, logo));
  // Sales floor sign by the door at (112.4, -84), on the west half's east facade.
  scene.add(textPlate('SALES FLOOR →', west.maxX + 0.03, 2.6, -84, Math.PI / 2, { w: 1.6, h: 0.45, bg: 0xf5f0e0, fg: 0x1d2a3a }));
  buildSalesDoor(scene);
}

/**
 * The pot shell round each half: the foot (ground storey, open on the tunnel side) and the leaning body with its rim, soil
 * lip and round windows above it. The windows are plain dark glass: the shell hides the tower's lit panes and gets no
 * night glow (W05 adds its own lit panes on the foot). No colliders.
 */
function buildPotShells(scene: THREE.Scene, height: number): void {
  const top = height + DOUBLE_POT_RIM_ABOVE;
  potTop = top;
  potShellH = top - FOOT_H;
  const { west, east } = MEGA_BLOCK;
  ([['west', west, 0], ['east', east, Math.PI]] as const).forEach(([name, r, yaw]) => {
    const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
    const sx = r.maxX - r.minX + 0.4, sz = r.maxZ - r.minZ + 0.4;
    const foot = buildPrefab('double-pot-foot', { lights: false });
    foot.scale.set(sx, FOOT_H, sz);
    foot.position.set(cx, 0, cz);
    foot.rotation.y = yaw; // the open side (+x) faces the tunnel
    foot.name = `double-pot-foot-${name}`;
    scene.add(foot);
    const shell = buildPrefab('double-pot-shell', { lights: false });
    shell.scale.set(sx, potShellH, sz);
    shell.position.set(cx, FOOT_H, cz);
    shell.name = `double-pot-shell-${name}`;
    scene.add(shell);
  });
}

/**
 * The Even-Estates sales door in the tunnel's west wall (door spot (112.4, -84), interiors/showcase/doublePot.ts): a beige
 * canopy, a sign over it, a model-estate window beside it and an A-board on the pavement edge (pavement x 111..115).
 */
function buildSalesDoor(scene: THREE.Scene): void {
  const wallX = MEGA_BLOCK.west.maxX, doorZ = -84;
  const canopy = buildPrefab('even-estates-sales-canopy', { lights: false });
  canopy.position.set(wallX + 0.67, 2.55, doorZ); // its back bar (z -0.65) on the wall
  canopy.rotation.y = Math.PI / 2;
  canopy.name = 'double-pot-sales-canopy';
  scene.add(canopy);
  const sign = textPlate('THORNE EVEN-ESTATES\nSALES · BY APPOINTMENT', wallX + 0.04, 3.95, doorZ, Math.PI / 2, { w: 3.8, h: 0.8, bg: 0xd9c8a5, fg: 0x2b2116 });
  sign.name = 'double-pot-sales-sign';
  scene.add(sign);
  const display = buildPrefab('model-estate-display', { lights: false });
  display.position.set(wallX + 0.28, 0.6, doorZ + 4.4);
  display.rotation.y = Math.PI / 2;
  display.name = 'double-pot-model-estate';
  scene.add(display);
  notePropSolids([placementOf(display)!]);
  // The A-board stands on the pavement edge, front toward +z (read by anyone walking up the tunnel street).
  const board = new THREE.Group();
  board.name = 'double-pot-a-board';
  const s = 1.5;
  board.add(buildPrefab('sandwich-board', { scale: s, lights: false }));
  const face = textPlate('NOW SELLING\nPHASE 3', 0, 0.604, 0.203, 0, { w: 0.68, h: 0.98, bg: 0x2f3a35, fg: 0xf1ecd8 });
  face.rotation.x = -22 * Math.PI / 180; // lies on the leaning front board
  board.add(face);
  board.position.set(wallX + 3.1, 0, doorZ + 1.2);
  board.rotation.y = 0.6; // turned a little toward the road so the door's visitors read it as they come up the street
  scene.add(board);
  notePropSolids([placementOf(board.children[0])!]);
}

/**
 * FX05 (D3): the HOA lockup's door (lore `hoa-lockup`: "entered by a door in the Double Pot Tunnel"), a permanent beige
 * door in the tunnel's west wall, a plate over it and a loudspeaker over that, each 0.05..0.3 m proud of x = 111. Built
 * by app.ts after the world (with the stage sets), so the golden layout stays pinned. #62's pen stands in front of it.
 */
export function buildHoaLockupDoor(scene: THREE.Scene): void {
  const doorZ = -98, wallX = MEGA_BLOCK.west.maxX;
  const door = buildPrefab('panelled-door', { tint: 0xd8c9a2, lights: false });
  door.position.set(wallX + 0.15, 0, doorZ);
  door.rotation.y = Math.PI / 2;
  door.scale.setScalar(1.2);
  door.name = 'hoa-lockup-door';
  scene.add(door);
  scene.add(textPlate('HOA HOLDING (WAIT HERE)', wallX + 0.05, 3.2, doorZ, Math.PI / 2, { w: 2.8, h: 0.4, bg: 0xd8c9a2, fg: 0x2b2a26 }));
  const speaker = buildPrefab('pl-horn-speaker', { lights: false });
  speaker.position.set(wallX + 0.3, 3.64, doorZ);
  speaker.rotation.y = Math.PI / 2;
  speaker.scale.setScalar(0.3);
  speaker.name = 'hoa-lockup-speaker';
  scene.add(speaker);
}
