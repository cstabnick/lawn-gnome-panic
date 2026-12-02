// The big tent at Wader's Rest (E17 issue B5): the walk-in interior SOCIETY_INTERIORS.tent. Mother Saxifrage's grey
// canvas hall: the shrine to the Lady, mats in a ring, the rota of rules, reed tea, and two Flock members inside.
// Defined at import time (societies/index.ts imports this file). No chairs anywhere: no sitting on Tuesdays.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab } from '@lawn/prefabs';
import { defineInterior, type InteriorKit } from '../../interiors';
import { SOCIETY_CAST, SOCIETY_INTERIORS, TENT_ROOM, WADERS_REST } from '../config';

const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

const MAT_COUNT = 8;
const MAT_RING_R = 4;
const MAT_SIZE = 1.4;
const MAT_LIFT = 0.03;
const MAT_COLOUR = 0x8a8f94;

/** Eight reed mats in a ring round the room centre (not solid: you walk over them). Grey planes if the prefab is missing. */
function buildMats(kit: InteriorKit): void {
  if (getPrefab('reed-mat')) {
    for (let i = 0; i < MAT_COUNT; i++) {
      const a = (i / MAT_COUNT) * Math.PI * 2;
      kit.put('reed-mat', Math.sin(a) * MAT_RING_R, Math.cos(a) * MAT_RING_R, a, { solid: false }).name = 'tent-mat';
    }
    return;
  }
  const geo = new THREE.PlaneGeometry(MAT_SIZE, MAT_SIZE);
  const mat = flatLayer(new THREE.MeshStandardMaterial({ color: MAT_COLOUR, roughness: 0.95 }), LAYER.marking);
  for (let i = 0; i < MAT_COUNT; i++) {
    const a = (i / MAT_COUNT) * Math.PI * 2;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(Math.sin(a) * MAT_RING_R, MAT_LIFT, Math.cos(a) * MAT_RING_R);
    mesh.name = 'tent-mat';
    kit.group.add(mesh);
  }
}

const ROOF_TOP = 5; // the pole top and the apex of the canvas
const ROOF_SLOPE = 0.2; // metres of drop per metre of run
const ROOF_THICK = 0.08;
const HALF_OCTANT = Math.PI / 8;
const CANVAS = 0xd9dcd6;
const CANVAS_DARK = 0xc9ccc6;
const CANVAS_GLOW = 0xa2a49e; // lit by daylight through the canvas: a downward face gets no sun otherwise

/** A centre pole and a sloping canvas cone of eight panels from its top down to the walls, with seam battens. */
function buildCanvasRoof(kit: InteriorKit): void {
  const half = kit.size.w / 2 - 0.1;
  const tilt = Math.atan(ROOF_SLOPE);
  const pole = kit.block(0.22, ROOF_TOP - 0.03, 0.22, 0, 0, { color: 0x8a7257 });
  pole.name = 'tent-pole';
  const cap = kit.block(0.5, 0.18, 0.5, 0, 0, { y: ROOF_TOP - 0.18, color: 0x6e5a42, solid: false });
  cap.name = 'tent-pole-cap';

  const place = (mesh: THREE.Mesh, a: number, run: number, rise: number, name: string): void => {
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(tilt, a, 0);
    mesh.position.set(Math.sin(a) * run, rise, Math.cos(a) * run);
    mesh.name = name;
    mesh.userData.shell = true;
  };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const diag = i % 2 === 1;
    const run = diag ? half * 1.18 : half; // a diagonal reaches the corner
    const len = run / Math.cos(tilt);
    const w = 2 * run * Math.tan(HALF_OCTANT) + 0.1;
    const panel = kit.block(w, ROOF_THICK, len, 0, 0, {
      color: diag ? CANVAS_DARK : CANVAS, emissive: CANVAS_GLOW, solid: false,
    });
    place(panel, a, run / 2, ROOF_TOP - ROOF_SLOPE * run / 2 - ROOF_THICK, 'tent-panel');
  }
  // Seam battens along the hips between the panels (a hair under the canvas, a touch darker).
  for (let i = 0; i < 8; i++) {
    const b = ((i + 0.5) / 8) * Math.PI * 2;
    const run = (half * 1.08) / Math.cos(HALF_OCTANT) * 0.93;
    const hipTilt = Math.atan(ROOF_SLOPE);
    const batten = kit.block(0.1, 0.06, run / Math.cos(hipTilt), 0, 0, { color: 0x7d8288, emissive: 0x101010, solid: false });
    place(batten, b, run / 2, ROOF_TOP - ROOF_SLOPE * run / 2 - ROOF_THICK - 0.04, 'tent-batten');
  }
  // Guy-rope shadows through the canvas: thin dark diagonals just inside each wall.
  const inner = half - 0.04;
  const ropes: [number, number][] = [[-5.5, 0.5], [-1.5, -0.5], [4.5, 0.5], [6.5, -0.5]];
  for (const [t, lean] of ropes) {
    for (const sx of [-1, 1]) {
      if (t === -1.5) continue; // the rules board and the prophecy board hang there
      const zRope = kit.block(0.04, 3.4, 0.02, t, sx * inner, { y: 0.4, color: 0x7d8288, solid: false });
      zRope.rotation.z = lean; zRope.name = 'tent-rope';
      const xRope = kit.block(0.02, 3.4, 0.04, sx * inner, t * 0.9, { y: 0.4, color: 0x7d8288, solid: false });
      xRope.rotation.x = lean; xRope.name = 'tent-rope';
    }
  }
}

defineInterior({
  id: SOCIETY_INTERIORS.tent,
  name: 'The Big Tent',
  door: WADERS_REST.tentDoor,
  exit: WADERS_REST.tentExit,
  size: TENT_ROOM.size,
  theme: {
    floor: 0xc8b07a, // rush matting, tan
    wall: 0xd9dcd6, // pale grey canvas
    trim: 0x8a7257, // weathered wood
    ceiling: 0x9aa0a6, // grey canvas
    light: 0xf2efe6, // soft
  },
  ambience: 'loch',
  prompt: 'Enter the Big Tent',
  build(kit) {
    kit.room();
    kit.door(TENT_ROOM.door[0], TENT_ROOM.door[1], TENT_ROOM.doorYaw);
    buildCanvasRoof(kit);

    // The shrine to the Lady on the south side, facing the door; a one-leg stone in front of it.
    const [sx, sz] = TENT_ROOM.shrine;
    kit.put('lady-shrine', sx, sz, N);
    kit.put('one-leg-stone', sx, sz - 1.2, 0, { solid: false });

    // The mats in a ring.
    buildMats(kit);

    // Along the canvas walls: the reed tea urn, the rota board, two banners. The middle of the floor stays open.
    kit.put('reed-tea-urn', -6.5, 4, 0);
    // A wobble is a thought; a thought is a cup of reed tea: the cups stack by the urn.
    if (getPrefab('cup-stack')) kit.put('cup-stack', -5.4, 4.5, 0, { solid: false });
    kit.put('rota-board', 7.4, -2, -E);
    kit.put('flock-banner', -7.3, -5, E);
    kit.put('flock-banner', 7.3, 4, W);

    // The Lady's ribbon: the one pink thing in the tent, on the west side where she faces. It is hers.
    if (getPrefab('pink-ribbon-garland')) {
      kit.put('pink-ribbon-garland', -6.6, 0.9, E, { solid: false, size: 2.4, by: 'h' });
      if (getPrefab('reed-clump')) {
        kit.put('reed-clump', -6.9, 0.2, 0, { solid: false });
        kit.put('reed-clump', -6.8, 1.7, 0, { solid: false });
      }
      kit.sign(
        'THE LADY\'S RIBBON.\n(IT IS HERS. WE ONLY KEEP IT DRY.)',
        -7.9, 2.3, 1.5, E,
        { w: 2.4, h: 0.8, bg: 0xf5f2ea, fg: 0x2b2f33 },
      );
    }
    // Brother Crake's tally, kept for him on the rota.
    kit.sign(
      'CUPS OWED\nBROTHER CRAKE: |||| ||||\n(no hurry)',
      7.9, 2.0, 0.9, W,
      { w: 1.6, h: 1.0, bg: 0xf5f2ea, fg: 0x2b2f33 },
    );

    // Signs: the rules on the west wall, today's tick-box on the north wall, the prophecy on the south wall.
    kit.sign(
      'THE RULES (as kept)\n1. One leg at every sermon\n2. No sitting on Tuesdays\n3. Pink is for the Lady only\n'
        + '4. Never turn your back on her to eat\n5. A wobble is a thought; a thought is a cup of reed tea',
      -7.9, 2.5, -2, E,
      { w: 3.6, h: 2.5, bg: 0xf5f2ea, fg: 0x2b2f33 },
    );
    kit.sign(
      'TODAY IS:\n[ ] TUESDAY\n[ ] NOT TUESDAY\n(tick one, carefully)',
      -4.5, 2.6, -7.9, 0,
      { w: 2.4, h: 1.3, bg: 0xf5f2ea, fg: 0x2b2f33 },
    );
    kit.sign(
      'PROPHECIES THIS WEEK:\nthe Even Cut, on the longest day.\nAlso rain.',
      0, 2.6, 7.9, N,
      { w: 3.0, h: 1.2, bg: 0xf5f2ea, fg: 0x2b2f33 },
    );

    // Two residents. Sister Plover stands by the rules board (facing it); Novice Pipit stands on a mat.
    const grey = { shirt: 0x8d9096, hat: 0x9aa0a8 };
    kit.npc({
      id: 'plover',
      x: 5.6,
      z: -2,
      yaw: E,
      name: SOCIETY_CAST.plover,
      look: { ...grey, beard: null },
      line: 'Rule six is under discussion. It has been under discussion since the spring.',
    });
    kit.npc({
      id: 'pipit',
      x: 0,
      z: -4,
      yaw: 0,
      name: SOCIETY_CAST.pipit,
      look: { ...grey, beard: 0x7a5c3e },
      line: 'Which leg is it? Mother says either. I keep picking the wrong either.',
    });
  },
});
