// Brassknock Manor's interior (E16 issue C3): the tasting hall, entered by the BACK door (E05 defineInterior at import
// time), and the homes of the Countess, Chicory and Chard (E10 registerHome). Called once by index.ts installCountryside.
import * as THREE from 'three';
import { getPrefab } from '@lawn/prefabs';
import { defineInterior } from '../interiors/registry';
import type { InteriorKit, InteriorTheme } from '../interiors/types';
import { homeOf, registerHome } from '../homes/data';
import { MANOR } from './types';

const PI = Math.PI;

/** Cream walls, oxblood trim, a warm candle light. */
const HALL_THEME: InteriorTheme = { floor: 0x6b4a3a, wall: 0xeadcc2, trim: 0x6e1e2a, ceiling: 0xf4ecdc, light: 0xfff1d6 };
const STONE = 0x8a7f72;
const SOOT = 0x120d0b;

/** Prefabs added by another worker this epic: skipped (not thrown) while missing. */
function putIf(kit: InteriorKit, id: string, x: number, z: number, yaw = 0, opts?: Parameters<InteriorKit['put']>[4]): THREE.Object3D | null {
  return getPrefab(id) ? kit.put(id, x, z, yaw, opts) : null;
}

function say(name: string, line: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gta:interior-say', { detail: { name, line } }));
  }
}

/** Glasses and bottles down the table, chairs either side, a dust sheet at the far end. */
function setTable(kit: InteriorKit, tables: THREE.Object3D[]): void {
  const box = new THREE.Box3();
  for (const t of tables) box.expandByObject(t);
  const top = 0.725; // the cloth of the tasting-table (the box's own top is its bottle caps)
  const x0 = box.min.x + 0.45;
  const x1 = box.max.x - 0.45;
  const zc = (box.min.z + box.max.z) / 2;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    putIf(kit, 'martini-glass', x, zc + (i % 2 === 0 ? -0.22 : 0.22), 0, { solid: false, y: top, size: 0.16, by: 'h' });
  }
  for (let i = 0; i < 5; i++) {
    const x = x0 + 0.6 + ((x1 - x0 - 1.2) * i) / 4;
    putIf(kit, 'grape-dew-bottle', x, zc + (i % 2 === 0 ? 0.04 : -0.04), 0, { solid: false, y: top, size: 0.3, by: 'h' });
  }
  const cz = box.min.z - 0.55;
  const cz2 = box.max.z + 0.55;
  for (let i = 0; i < 6; i++) {
    const x = x0 + 0.4 + ((x1 - x0 - 0.8) * i) / 5;
    const sheeted = (i === 0 || i === 5) && getPrefab('dust-sheet-chair');
    putIf(kit, sheeted ? 'dust-sheet-chair' : 'chair', x, cz, 0, { solid: false });
    putIf(kit, 'chair', x, cz2, PI, { solid: false });
  }
  putIf(kit, 'dust-sheet-chair', box.max.x + 0.7, zc, -PI / 2, { solid: false });
}

/** A warm glow: two chandeliers over the table with a candle light each, and sconces between the windows. */
function lightHall(kit: InteriorKit): void {
  const h = kit.size.h;
  for (const x of [-4, 4]) {
    putIf(kit, 'chandelier', x, -1, 0, { solid: false, y: h - 1.1 });
    const pl = new THREE.PointLight(0xffd9a0, 22, 14, 1.4);
    pl.position.set(x, h - 1.4, -1);
    kit.group.add(pl);
  }
  for (const x of [5, 9]) putIf(kit, 'lamp', x, -7.6, 0, { solid: false, y: 1.6, size: 0.5, by: 'h' });
  for (const x of [-2.4, 2.4]) putIf(kit, 'lamp', x, 7.6, PI, { solid: false, y: 1.6, size: 0.5, by: 'h' });
  const side = new THREE.PointLight(0xffe2b8, 14, 16, 1.4);
  side.position.set(0, 3.5, 5);
  kit.group.add(side);
}

/** Deep stone surrounds and drawn-back oxblood curtains on the three north windows. */
function dressWindows(kit: InteriorKit): void {
  for (const x of [3, 7, 11]) {
    kit.block(2.1, 0.22, 0.3, x, -7.85, { y: 1.35, color: STONE, solid: false });
    kit.block(2.1, 0.22, 0.3, x, -7.85, { y: 3.3, color: STONE, solid: false });
    kit.block(0.22, 2.0, 0.3, x - 0.94, -7.85, { y: 1.35, color: STONE, solid: false });
    kit.block(0.22, 2.0, 0.3, x + 0.94, -7.85, { y: 1.35, color: STONE, solid: false });
    putIf(kit, 'window-curtains', x, -7.65, 0, { solid: false, size: 3.3, by: 'w' });
  }
}

/** Five barrels laid on their sides in a low cradle against the west wall, between the hearths. */
function barrelRack(kit: InteriorKit): void {
  const cz = 2.5;
  kit.block(1.3, 0.2, 2.7, -12.3, cz, { color: 0x4a2a22 });
  const lay = (id: string, z: number, bottom: number): number => {
    if (!getPrefab(id)) return bottom + 0.7;
    const o = kit.put(id, -12.3, z, 0, { solid: false, size: 0.8, by: 'h' });
    o.rotation.z = PI / 2;
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    o.position.x += -12.3 - (b.min.x + b.max.x) / 2;
    o.position.y += bottom - b.min.y;
    o.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(o).max.y;
  };
  let topY = 0.2;
  for (const z of [cz - 0.85, cz, cz + 0.85]) topY = lay('barrel', z, 0.2);
  for (const z of [cz - 0.42, cz + 0.42]) lay('gta-dew-barrel', z, topY - 0.05);
  kit.sign('GRAPE-DEW, LAID DOWN.\nDO NOT WAKE.', -12.9, 2.3, cz, PI / 2, { w: 1.6, h: 0.5, bg: 0xf4ecdc, fg: 0x3a1a16 });
}

/** A gilt frame behind the portrait, the painting hung in it, and the dry caption plate under it. */
function portrait(kit: InteriorKit, text: string, x: number, wallZ: number): void {
  const dir = wallZ > 0 ? 1 : -1;
  const yaw = dir > 0 ? PI : 0;
  kit.block(2.5, 1.9, 0.08, x, wallZ - dir * 0.065, { y: 2.2, color: 0x8a6a2a, solid: false });
  putIf(kit, 'painting', x, wallZ - dir * 0.34, yaw, { solid: false, size: 2.2, by: 'w', y: -0.55 });
  kit.sign(text, x, 1.85, wallZ - dir * 0.115, yaw, { w: 2.4, h: 0.6, bg: 0x3a2a1a, fg: 0xf4ecdc });
}

/**
 * A fireplace in a wall: the edge point (ex, ez) is on the inner face of the wall, (ix, iz) points into the room.
 * A stone surround stands against the wall and a dark opening sits in front of it.
 */
function hearth(kit: InteriorKit, ex: number, ez: number, ix: number, iz: number, lit = false): void {
  const across = ix !== 0; // a wall along z (west or east) runs across x
  const sx = ex + ix * 0.4;
  const sz = ez + iz * 0.4;
  kit.block(across ? 0.8 : 2.0, 1.1, across ? 2.0 : 0.8, sx, sz, { color: STONE });
  const ox = ex + ix * 0.86;
  const oz = ez + iz * 0.86;
  kit.block(across ? 0.04 : 1.2, 0.6, across ? 1.2 : 0.04, ox, oz, { y: 0.25, color: SOOT, solid: false });
  if (lit) putIf(kit, 'campfire', ex + ix * 1.4, ez + iz * 1.4, 0, { solid: false });
}

defineInterior({
  id: MANOR.interior,
  name: 'Brassknock Manor',
  // The BACK door: the south wall of the house, the spot 1.5 m outside it, facing south.
  door: { x: -1150, z: 41.5, yaw: 0 },
  exit: { x: -1150, z: 43, yaw: 0 },
  size: { w: 26, d: 16, h: 6 },
  theme: HALL_THEME,
  prompt: 'Go in round the back',
  build(kit) {
    kit.room();
    kit.door(0, 8, PI);

    // The tasting hall: a long rug, the tasting table, laid for a tasting, and two urns.
    kit.block(16, 0.02, 3.4, 0, -1, { y: 0.02, color: 0x6e1e2a, solid: false });
    // Three tasting tables end to end make one long table (9 m).
    const tables = [-3.06, 0, 3.06].map((x) => putIf(kit, 'tasting-table', x, -1, 0)).filter((t): t is THREE.Object3D => t !== null);
    putIf(kit, 'manor-urn', -4.5, -2.6, 0);
    putIf(kit, 'manor-urn', 4.5, -2.6, 0);
    if (tables.length) setTable(kit, tables);
    lightHall(kit);
    dressWindows(kit);
    barrelRack(kit);
    kit.spot({ id: 'manor-grape-dew', x: 1.6, z: 0.4, prompt: 'Admire the grape-dew', run: () => say('Brassknock Manor', 'Brass caps, thimble glasses. Chicory says the cap is the only part that is for show.') });

    // Seven hearths: three on the west wall (the Countess lights the middle one), two on the south wall, two on the north.
    hearth(kit, -13, -5, 1, 0);
    hearth(kit, -13, 0, 1, 0, true);
    hearth(kit, -13, 5, 1, 0);
    hearth(kit, -9, 8, 0, -1);
    hearth(kit, 9, 8, 0, -1);
    hearth(kit, -11, -8, 0, 1);
    hearth(kit, -1, -8, 0, 1);

    // Three windows on the north wall, over the vines.
    kit.window(3, -7.95, 0, 1.6, 1.8, 1.5);
    kit.window(7, -7.95, 0, 1.6, 1.8, 1.5);
    kit.window(11, -7.95, 0, 1.6, 1.8, 1.5);

    // Framed portraits, with dry captions.
    portrait(kit, 'THE FIRST BRASSKNOCK\nWHO PLANTED A VINE', -4.5, 8);
    portrait(kit, 'THE SECOND BRASSKNOCK\nWHO SIGNED THE CHARTER', 4.5, 8);
    portrait(kit, 'THE COUNTESS\nWHO SMILES AT EVERYONE\nTHE SAME DISTANCE', -6, -8);

    // A bookcase under the Countess's portrait.
    putIf(kit, 'bookshelf', -6, -7.1, 0, { size: 2.2 });

    // Dust sheets along the east wall (most rooms are shut).
    for (const z of [-3.3, 0.2, 4.2, 6.8]) putIf(kit, 'dust-sheet-chair', 11.6, z, -PI / 2, { solid: false });

    // The footman, by the back door.
    kit.npc({
      id: 'brassknock-footman', name: 'Footman Pell', x: 3.2, z: 5.6, yaw: PI,
      look: { hat: 0x1d1d1d, shirt: 0x2b2b2b, beard: 0xd9d4c8 },
      line: 'Round the back was correct. The knocker is for the charter. Nobody has used it since.',
    });

    // A corridor of shut doors along the east wall.
    const doors: { z: number; plate: string; line: string }[] = [
      { z: -5, plate: 'MORNING ROOM\n(UNUSED)', line: 'Shut. The plate says MORNING ROOM (UNUSED).' },
      { z: -1.5, plate: 'SECOND\nMORNING ROOM', line: 'Shut. The plate says SECOND MORNING ROOM.' },
      { z: 2, plate: 'LEDGERS', line: 'Shut. Somebody has written LEDGERS on the plate and then rubbed it out, not very hard.' },
    ];
    for (const d of doors) {
      kit.block(0.2, 2.2, 1.4, 12.85, d.z, { color: 0x4a2a22 });
      kit.sign(d.plate, 12.7, 1.7, d.z, -PI / 2, { w: 0.9, h: 0.5, bg: 0xf4ecdc, fg: 0x3a1a16 });
      kit.spot({ id: `manor-door-${d.z}`, x: 11.4, z: d.z, prompt: 'Try the door', run: () => say('Brassknock Manor', d.line) });
    }
  },
});

/** Registers the E10 home doors for wisteria, chicory and chard. Called once by index.ts installCountryside. */
export function registerCountryHomes(): void {
  const wisteria = homeOf('wisteria');
  if (wisteria) registerHome({ ...wisteria, door: [MANOR.door.x, 41.5, 0], kind: 'interior', interiorId: MANOR.interior });
  // The lodge's front door, facing south.
  const chicory = homeOf('chicory');
  if (chicory) registerHome({ ...chicory, door: [-1172, -73.5, 0] });
  // The caravan door on its east side.
  const chard = homeOf('chard');
  if (chard) registerHome({ ...chard, door: [-309, -102, PI / 2] });
}
