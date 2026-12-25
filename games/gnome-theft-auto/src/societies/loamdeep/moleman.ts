// DJ Moleman's burrow (E17 issue B12): the hidden interior SOCIETY_INTERIORS.moleman at the bottom of the Long Tunnel.
// One long record plays through speakers dug into the soil. Listen at his decks; he says a line; the Long Tunnel goes
// back up to Loamdeep. defineInterior runs at import time (societies/index.ts imports this file).
import { getPrefab } from '@lawn/prefabs';
import { defineInterior, enterInterior } from '../../interiors';
import type { InteriorKit } from '../../interiors/types';
import { LOAMDEEP, MOLEMAN_BURROW, SOCIETY_INTERIORS } from '../config';
import { updateSocietySave } from '../save';
import { markLongTunnelArrival } from './interior';

const THEME = {
  floor: 0x4a3324,   // packed earth
  wall: 0x6a4630,    // warm brown walls
  trim: 0xb08d3a,    // brass
  ceiling: 0x3a2818, // warm dark earth (never black)
  light: 0xffc27a,   // warm amber
};

const LINES = [
  'Seat. Hear it? That\'s your heart, catching up.',
  'The family wants me home for supper. The family always wants me home for supper. I am home. It\'s just further down.',
  'A tunnel has no gaps in it, so the set has none either.',
  'Every record here was dug up by hand. Some of them were dug up by a mole. I am the mole.',
  'You can stand right on the speaker. Everybody does. It tickles, if it pleases you.',
];
let lineIdx = 0;

function say(line: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gta:interior-say', { detail: { name: 'DJ Moleman', line } }));
  }
}

/** Puts a prefab if it exists (E17 prefabs land in parallel: a missing one is skipped, not fatal). */
function putIf(kit: InteriorKit, id: string, x: number, z: number, yaw: number, opts?: Parameters<InteriorKit['put']>[4]): void {
  if (getPrefab(id)) kit.put(id, x, z, yaw, opts);
}

const { size, decks, moleman, arrive, stairsBack } = MOLEMAN_BURROW;

defineInterior({
  id: SOCIETY_INTERIORS.moleman,
  name: "DJ Moleman's Burrow",
  door: LOAMDEEP.door,
  exit: LOAMDEEP.exit,
  size,
  theme: THEME,
  floor: 'earth',
  ambience: 'silent',
  hiddenDoor: true,
  onEnter() {
    say('Oh. A visitor. Mind the cable.');
  },
  build(kit) {
    kit.room({ theme: THEME });
    kit.spawn(arrive[0], arrive[1], Math.PI);

    // The round wall: a ring of earth segments at radius 4 m, turned to face the centre. Open at the south for the way up.
    const R = 4.0;
    const N = 24;
    const SEG_COLORS = [0x5e3e2a, 0x66442e, 0x6e4a32, 0x62412c];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;       // 0 = east, counter-clockwise seen from above
      const x = Math.cos(a) * R;
      const z = Math.sin(a) * R;
      if (z > 3.3 && Math.abs(x) < 1.3) continue; // the gap at the south
      // The south arc stays low (a cut-away) so the camera behind the player sees over it into the room.
      const m = kit.block(1.2, z > 2.0 ? 1.0 - (i % 2) * 0.03 : 3.38 - (i % 2) * 0.02, 0.4, x, z, { solid: z > 2.0, color: SEG_COLORS[i % SEG_COLORS.length] });
      m.rotation.y = -a + Math.PI / 2;
    }
    // Invisible colliders: the corners outside the ring, and the arc of the ring itself in eight chords.
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      kit.block(1.5, 3.4, 1.5, sx * 3.75, sz * 3.75, { solid: true, color: 0x5e3e2a }).visible = false;
    }
    for (const [x, z, w, d] of [
      [0, -4.1, 6, 0.6], [-4.1, 0, 0.6, 6], [4.1, 0, 0.6, 6], [-2.6, 4.1, 2.8, 0.6], [2.6, 4.1, 2.8, 0.6],
    ] as const) {
      kit.block(w, 3.4, d, x, z, { solid: true, color: 0x5e3e2a }).visible = false;
    }

    // Posts and roots round the ring, for rhythm.
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const x = Math.cos(a) * (R - 0.25);
      const z = Math.sin(a) * (R - 0.25);
      if (z > 2) continue;
      kit.block(0.16, 3.32, 0.16, x, z, { color: i % 2 ? 0x4a3020 : 0xd8c8a0 });
    }
    for (const [x, z, y, len] of [[-3.5, -1.6, 1.9, 0.9], [3.6, 1.2, 2.3, 0.7], [-3.2, 2.4, 1.2, 0.8], [2.2, -3.3, 2.5, 0.8]] as const) {
      const m = kit.block(0.07, len, 0.07, x, z, { solid: false, color: 0xd8c8a0, y });
      m.rotation.z = 0.5;
      m.rotation.x = 0.3;
    }

    // His decks at the middle of the north wall, him behind them facing south (raised a little so his head clears the decks).
    kit.block(1.8, 0.25, 1.0, moleman[0], moleman[1], { solid: false, color: 0x4a3020 });
    putIf(kit, 'dj-moleman', moleman[0], moleman[1], 0, { y: 0.25 });
    putIf(kit, 'moleman-decks', decks[0], decks[1], 0);

    // Speakers dug into the wall either side of the decks.
    putIf(kit, 'dug-speaker', -2.6, -2.9, Math.PI / 6);
    putIf(kit, 'dug-speaker', 2.6, -2.9, -Math.PI / 6);

    // A warm lamp right over him, and a glowing patch on the ceiling.
    putIf(kit, 'pendant-lamp', moleman[0], moleman[1] + 0.6, 0, { solid: false, y: 3.4 - 0.72 });
    kit.block(1.6, 0.06, 1.6, moleman[0], moleman[1] + 0.6, { solid: false, color: 0xffc27a, emissive: 0xffa040, y: 3.34 });
    putIf(kit, 'mole-lamp-lit', -1.5, -3.75, 0, { y: 1.8, solid: false });
    putIf(kit, 'mole-lamp-lit', 1.5, -3.75, 0, { y: 1.8, solid: false });

    // A moss rug in front of the decks.
    putIf(kit, 'moss-rug', 0, -1.4, 0, { solid: false });

    // Cables from the decks up the north wall and across the ceiling.
    for (const dx of [-0.35, -0.15, 0.15, 0.35]) {
      kit.block(0.05, 2.95, 0.05, dx, -3.7, { solid: false, color: 0x111111, y: 0.3 });
      kit.block(0.05, 0.05, 4.2, dx * 2, -1.9, { solid: false, color: 0x111111, y: 3.25 });
    }

    // Stacked records, some on crates, round the west and east walls.
    putIf(kit, 'root-crate', -3.55, 0.4, Math.PI / 2);
    putIf(kit, 'record-stack', -3.55, 0.4, 0, { y: 0.45 });
    putIf(kit, 'record-stack', -3.5, -0.8, 0);
    putIf(kit, 'record-stack', -3.1, -1.6, 0.4);
    putIf(kit, 'root-crate', 3.55, -1.4, -Math.PI / 2);
    putIf(kit, 'record-stack', 3.55, -1.4, 0, { y: 0.45 });
    putIf(kit, 'record-stack', 3.4, -2.3, 0.3);

    // The kettle, by a stool.
    putIf(kit, 'mole-stool', -3.1, 1.7, 0);
    putIf(kit, 'camp-tripod-kettle', -3.5, 2.2, 0.5, { size: 0.6, by: 'h' });

    // The supper (from Mum), on a round table with a stool.
    putIf(kit, 'mole-table-round', 3.0, 2.0, 0);
    putIf(kit, 'supper-cloche', 3.0, 2.0, 0, { y: 0.55 });
    putIf(kit, 'mole-stool', 2.3, 2.5, 0);
    // Signs on the ring: each hangs at radius r on the room side of its wall, square to the wall's normal (the ring is
    // round, so a flat board at the wall's own spot ran into the wall at its ends).
    const onRing = (x: number, z: number, r: number): { x: number; z: number; yaw: number } => {
      const a = Math.atan2(z, x);
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) };
    };
    const supper = onRing(3.55, 2.1, 3.7);
    kit.sign('SUPPER (FROM MUM).\nSTILL WARM.\nIT IS ALWAYS STILL WARM.', supper.x, 1.5, supper.z, supper.yaw, { w: 1.3, h: 0.7, bg: 0x5a3b22, fg: 0xf6e6c0 });

    // The hat stand: the only hat in Loamdeep is on the aerial.
    putIf(kit, 'hat-stand-empty', -3.5, 0.5, 0, { size: 1.6, by: 'h', solid: false });
    kit.sign('HATS\n(ONE. SEE THE AERIAL.)', -3.55, 1.75, -0.6, Math.PI / 2, { w: 1.4, h: 0.5, bg: 0x2a1d10, fg: 0xf2d27a });

    // One very good chair, worn red, mole-sized, against the ring by the records.
    putIf(kit, 'armchair', -3.2, -2.3, Math.PI / 2 + 0.5, { size: 0.8, by: 'h', tint: 0xa03a2a });

    // Roots hanging from the ceiling.
    for (const [x, z] of [[-2.2, -1.2], [2.4, -0.4], [-1.0, 1.4], [1.6, 3.0]] as const) putIf(kit, 'hanging-roots', x, z, 0, { y: 3.4 - 0.97, solid: false });

    // NOT THE TRANSMITTER: a thin root and a big sign.
    const root = kit.block(0.08, 3.36, 0.08, 3.4, -1.9, { solid: false, color: 0xd8c8a0 });
    root.rotation.z = 0.04;
    const transmitter = onRing(3.15, -1.9, 3.7);
    kit.sign('NOT THE TRANSMITTER', transmitter.x, 1.4, transmitter.z, transmitter.yaw, { w: 1.6, h: 0.5, bg: 0x2a1d10, fg: 0xf2d27a });

    // Wall signs, on the ring facing the centre (onRing): on the room side of the wall, square to the wall's normal.
    const floor = onRing(-3.74, 1.2, 3.7);
    kit.sign('THE FLOOR YOU ARE STANDING ON IS THE SPEAKER', floor.x, 1.9, floor.z, floor.yaw, { w: 1.6, h: 0.7, bg: 0x2a1d10, fg: 0xf2d27a });
    const cress = onRing(3.74, 0.6, 3.7);
    kit.sign('TO CRESS,\nFROM BELOW', cress.x, 1.9, cress.z, cress.yaw, { w: 1.2, h: 0.7, bg: 0x5a3b22, fg: 0xf6e6c0 });
    const mower = onRing(0, -3.76, 3.6);
    kit.sign("PLEASE DO NOT SAY 'MOWER' AND 'KICK DRUM' IN THE SAME BREATH. SAY 'SEAT'.", mower.x, 2.5, mower.z, mower.yaw, { w: 2.2, h: 0.7, bg: 0x2a1d10, fg: 0xf2d27a });

    // Listen at the decks: 1.6 m south of them.
    kit.spot({
      id: 'listen-decks',
      x: decks[0],
      z: decks[1] + 1.6,
      prompt: 'Listen at the decks',
      run() {
        updateSocietySave((s) => { s.molemanMet++; });
        say(LINES[lineIdx]);
        lineIdx = (lineIdx + 1) % LINES.length;
      },
    });

    // Back up the Long Tunnel.
    kit.spot({
      id: 'back-up',
      x: stairsBack[0],
      z: stairsBack[1],
      prompt: 'Back up the Long Tunnel',
      run() {
        markLongTunnelArrival();
        enterInterior(SOCIETY_INTERIORS.loamdeep);
      },
    });
  },
});
