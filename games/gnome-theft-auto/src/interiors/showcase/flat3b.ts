// Flat 3B, Saucer Court (E05 showcase interior, rebuilt by E10): the player's loaned flat. E10 builds it from the player's
// saved layout (home/layout.ts): every placed piece, the chosen wall and floor colours, a "Sleep" spot on each bed and a
// "Decorate" spot. The bank's letters, signs and the neighbour through the wall stay as fixed dressing. Locked until the
// loan is signed (ownership.ts). The door is on the Saucer Court stairwell (homes/types.ts SAUCER_COURT).
import * as THREE from 'three';
import { flag } from '../../core/flags';
import { defineInterior, INTERIOR_THEMES } from '../registry';
import type { InteriorKit, InteriorTheme } from '../types';
import { FLAT_ID, FLOOR_COLOURS, WALL_COLOURS } from '../../home/types';
import { clearPieceObjects, homeHooks, loadLayout, placedCount, registerPieceObject, stockOf } from '../../home/layout';
import { SAUCER_COURT } from '../../homes/types';
import { ownsProperty } from '../../save/ownership';
import { isChanged, choiceOf } from '../../worldChanges/defs';
import type { QuestSave } from '../../quests/types';

export const FLAT_3B_INTERIOR = FLAT_ID;

/**
 * Free floor spots E10 may fill with furniture (local coordinates, metres from the room centre). Kept for other code;
 * the furniture itself now comes from the player's layout.
 */
export const FLAT_3B_FURNISH_SLOTS: readonly { id: string; x: number; z: number; yaw: number }[] = [
  { id: 'bed', x: -3.8, z: -2.6, yaw: Math.PI / 2 },
  { id: 'sofa', x: 2.5, z: 0.5, yaw: -Math.PI / 2 },
  { id: 'table', x: -1, z: 1.5, yaw: 0 },
  { id: 'wardrobe', x: -5.3, z: -0.8, yaw: Math.PI / 2 },
  { id: 'shelf', x: 5.3, z: -2.5, yaw: -Math.PI / 2 },
  { id: 'rug', x: 0, z: -0.5, yaw: 0 },
];

const NEIGHBOUR_LINES = [
  'Wipe your feet. I can hear when you do not wipe your feet.',
  'Welcome to Saucer Court. Nobody sweeps the courtyard. That is a tradition now.',
  'If you are the bank, I paid. If you are not the bank, I also paid.',
];

/** Height of a prefab placed on the floor, from its bounds (used to stack and to set things on a crate's top). */
function topOf(obj: THREE.Object3D, fallback: number): number {
  const top = new THREE.Box3().setFromObject(obj).max.y;
  return Number.isFinite(top) && top > 0 ? top : fallback;
}

/** The colour of a wall or floor finish by id, or the flat's default when the id is unknown. */
function finishColour(list: readonly { id: string; color: number }[], id: string, fallback: number): number {
  return list.find((c) => c.id === id)?.color ?? fallback;
}

/** W09 is on (earned, or forced with `?worldchange=W09`): Pip lodges here. No later story row moves him out (he cooks dinner in 3B in #68), so his corner stays once it is on. */
function pipLivesHere(): boolean {
  try {
    if (isChanged('W09')) return true;
    return (flag('worldchange', { doc: 'showcase: comma list of world-change ids forced on (W09 lodges Pip)', kind: 'dev' }) ?? '').split(',').includes('W09');
  } catch {
    return false;
  }
}

/** D5: the Penthouse key hangs by the door once #21 is done and the player pocketed it (option A). `?key=1` forces it for shots. */
function keyHangs(): boolean {
  try {
    if (flag('key', { doc: 'showcase: 1 forces the Penthouse key to hang by the door', kind: 'dev' }) === '1') return true;
    const saves = JSON.parse(localStorage.getItem('gta-quests-v1') ?? '{}') as Record<string, QuestSave>;
    return saves['m21-penthouse-viewing']?.state === 'done' && choiceOf(saves, 'm21-penthouse-viewing') === 'A';
  } catch {
    return false;
  }
}

defineInterior({
  id: FLAT_3B_INTERIOR,
  name: 'Flat 3B, Saucer Court',
  prompt: 'Enter Flat 3B',
  door: { ...SAUCER_COURT.stairDoor },
  exit: { ...SAUCER_COURT.exit },
  size: { w: 12, d: 10, h: 3 },
  theme: 'flat',
  ambience: 'city',
  locked: () => (ownsProperty(FLAT_ID) ? null : 'Flat 3B is locked. The First Kiln Bank has the keys.'),
  build(kit: InteriorKit) {
    clearPieceObjects();
    const l = loadLayout();

    const theme: InteriorTheme = {
      ...INTERIOR_THEMES.flat,
      wall: finishColour(WALL_COLOURS, l.wall, INTERIOR_THEMES.flat.wall),
      floor: finishColour(FLOOR_COLOURS, l.floor, INTERIOR_THEMES.flat.floor),
    };
    kit.room({ theme });
    kit.door(0, 4.8, Math.PI);

    // Two windows on the north wall (0.05 m in front of it).
    kit.window(-3, -4.95, 0, 1.6, 1.2, 1.0);
    kit.window(3, -4.95, 0, 1.6, 1.2, 1.0);

    // The player's furniture. Wall pieces hang at their wall height; rugs and wall pieces do not block.
    for (const it of l.items) {
      const s = stockOf(it.prefab);
      const obj = kit.put(it.prefab, it.x, it.z, it.yaw, {
        solid: !(s?.flat || s?.wall),
        y: s?.wall ? (s.wallY ?? 0) : undefined,
      });
      registerPieceObject(it.uid, obj);
      if (s?.sleep) {
        kit.spot({ id: 'sleep-' + it.uid, x: it.x, z: it.z, prompt: 'Sleep (saves the game)', run: () => homeHooks()?.sleep() });
      }
    }
    kit.spot({ id: 'decorate', x: 2.2, z: 4.1, prompt: 'Decorate the flat', run: () => homeHooks()?.decorate() });

    // Fixed dressing that always stays: the bank's notice, the price sticky note, post piling up by the door.
    kit.sign('PROPERTY OF THE FIRST KILN BANK.\nPLEASE DO NOT ENJOY THE WALLS.', -5.95, 1.6, 0, Math.PI / 2, {
      w: 2.2, h: 0.6, bg: 0xf5f0e1, fg: 0x263238,
    });
    // Lowered from 1.5 m: on entry it sat under the HUD buttons on the right (G1#4).
    kit.sign('FLAT 3B: 1,500 ACORNS\n(PLUS FEELINGS)', 5.95, 0.95, -1, -Math.PI / 2, {
      w: 1.0, h: 0.45, bg: 0xfff176, fg: 0x263238,
    });
    kit.sign('LOAN REPAYMENT DUE:\nEVERY DAY', 5.95, 1.9, 2.5, -Math.PI / 2, {
      w: 0.7, h: 0.5, bg: 0xffee58, fg: 0x263238,
    });
    // Post piling up by the door: seven letters at half size, fanned, one of them opened.
    const fan: Array<[number, number, number]> = [
      [-0.55, 3.95, 0.5], [-0.8, 4.05, 0.05], [-0.35, 4.15, 1.0], [-1.05, 3.9, -0.4],
      [-0.7, 4.3, 0.8], [-1.25, 4.2, 0.3], [-0.45, 3.75, -0.2],
    ];
    fan.forEach(([x, z, yaw], i) => {
      kit.put('sealed-letter', x, z, yaw, { solid: false, size: 0.2, y: 0.004 * i });
    });
    kit.put('scribbled-note', -0.9, 4.45, -0.6, { solid: false, size: 0.18, y: 0.03 });

    // A vignette without text: Hyssop's welcome plant, left on a parcel by the window and never watered.
    const parcel = kit.put('parcel-box', 4.9, -4.2, 0);
    kit.put('plant', 4.9, -4.2, 0, { y: topOf(parcel, 0.4) });

    // Moving day: boxes by the east wall, until the player has placed six pieces ("not unpacked yet").
    if (placedCount(l) < 6) {
      const boxLow = kit.put('crate', 4.6, 2.8, 0, { size: 0.6, by: 'h' });
      kit.put('crate', 4.6, 1.6, 0, { size: 0.6, by: 'h' });
      kit.put('crate', 4.6, 2.8, 0, { size: 0.6, by: 'h', y: topOf(boxLow, 0.45), solid: false });
      kit.put('parcel-box', 3.6, 3.4, 0.4, { solid: false, size: 0.4 });
    }

    // The key from #21 ("Pocket the key"): on a hook by the door, with a plate.
    if (keyHangs()) {
      kit.put('glaze-key-hook-board', 1.3, 4.95, Math.PI, { y: 1.2, solid: false });
      kit.put('penthouse-key', 1.3, 4.86, Math.PI, { y: 1.26, solid: false, size: 0.3, by: 'h' });
      kit.sign('PENTHOUSE KEY (BEIGE).\nDO NOT USE.', 1.3, 1.0, 4.97, Math.PI, { w: 0.55, h: 0.2, bg: 0xf5f0e1, fg: 0x263238 });
    }

    // Pip's corner (W09): a bedroll by the door, his toolbox, two mugs, and his note. Fixed dressing, never in the layout.
    if (pipLivesHere()) {
      kit.put('camp-bedroll', -4.4, 3.8, 0, { solid: false, size: 1.4, y: 0.02 });
      const tools = kit.put('glaze-extra-toolbox', -3.4, 4.4, 0.4, { solid: false });
      const top = topOf(tools, 0.2);
      kit.put('cocoa-mug', -3.45, 4.4, 0, { solid: false, size: 0.1, by: 'h', y: top });
      kit.put('cocoa-mug', -3.3, 4.45, 2, { solid: false, size: 0.1, by: 'h', y: top });
      kit.put('glaze-extra-bell', -3.9, 3.2, 0.3, { solid: false, y: 0.02 });
      kit.sign('I PAY IN FIXING\nTHINGS \u2014 P.', -5.95, 1.2, 3.8, Math.PI / 2, { w: 0.6, h: 0.3, bg: 0xfff176, fg: 0x263238 });
    }

    // The neighbour through the wall (flat 3A, Hyssop Doormat): each knock gets the next line, in turn.
    let next = 0;
    kit.spot({
      id: 'wall-3a',
      x: -5.3,
      z: 2.5,
      prompt: 'Knock on the wall (flat 3A)',
      run() {
        const line = NEIGHBOUR_LINES[next % NEIGHBOUR_LINES.length];
        next += 1;
        window.dispatchEvent(new CustomEvent('gta:interior-say', {
          detail: { name: 'Hyssop Doormat (through the wall)', line },
        }));
      },
    });
    // No resident inside: it is the player's flat.
  },
});
