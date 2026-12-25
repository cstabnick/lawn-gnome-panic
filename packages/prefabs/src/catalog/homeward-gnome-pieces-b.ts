// Homeward Gnome pieces, part B: a rope-bridge slat, a carrier's shelter and a zip-line anchor post.
// Pieces are built by the game from these prefabs (games/homeward-gnome/src/view/pieceMeshes.ts and pieceLines.ts).
// Each piece with a damage stage breaks in two steps: 'worn' (scuffed, one part bent) and 'broken' (a part off).
import type { PrefabDef } from '../types';

export const HOMEWARD_PIECES_B: PrefabDef[] = [
  {
    id: 'rope-bridge-slat', name: 'Rope Bridge Slat', category: 'prop', uses: ['place'],
    tags: ['rope', 'bridge', 'slat', 'plank', 'span', 'lashing'], emoji: ['🌉'],
    about: 'One slat of a rope bridge, 0.7 long, with a rope lashing at each end. The game repeats it along a sag curve.',
    examine: [
      'A single grey board, worn smooth where the feet go, with a rope knotted round each end like a bow on a parcel.',
      'Carry the slats across one at a time, the saying goes. Carry two and you will spend the crossing looking down.',
      'The lashings are wet all year. Check them before every crossing, not after the first sway.',
      'A bridge is just a lot of slats that have agreed to hold each other up.',
      'Someone scratched a row of tally marks into this one. Nobody remembers how many crossings they count.',
    ],
    damage: [
      {
        name: 'worn', darken: 0.25,
        morph: { slat: { rot: [0, 0, 3] } },
      },
      {
        name: 'broken', darken: 0.6, sink: 0.03,
        hide: ['lashing-r'],
      },
    ],
    parts: [
      { s: 'box', d: [0.7, 0.04, 0.15], at: [0, 0.02, 0], c: 'wood', name: 'slat' },
      { s: 'cyl', d: [0.014, 0.014, 0.17], at: [-0.31, 0.045, 0], rot: [90, 0, 0], c: 'burlap', name: 'lashing-l' },
      { s: 'cyl', d: [0.014, 0.014, 0.17], at: [0.31, 0.045, 0], rot: [90, 0, 0], c: 'burlap', name: 'lashing-r' },
    ],
  },
  {
    id: 'carrier-shelter', name: 'Carrier Shelter', category: 'prop', uses: ['place'],
    tags: ['shelter', 'lean-to', 'tent', 'tarp', 'carrier', 'post', 'horn', 'locker'], emoji: ['⛺'], tint: 'green',
    about: 'A lean-to about 2.8 by 2.8: planks, a tinted tarp roof, a locker and a post-horn sign. No bedroll (the game adds one).',
    examine: [
      'Planks lashed to a frame with a tarp over the top. It keeps off the rain, most of the time.',
      'A carrier sleeps with one hand on the locker and one eye on the road. That is the whole trade.',
      'The tarp is the colour of whoever last patched it. Ask before you borrow the patch.',
      'Gnome rule: a shelter is only as dry as the side the wind is not coming from.',
      'The horn on the sign is for calling the next carrier. Nobody has ever heard it answer.',
    ],
    damage: [
      {
        name: 'worn', darken: 0.25,
        morph: { 'back-plank-2': { rot: [0, 0, 6] } },
      },
      {
        name: 'broken', darken: 0.6, sink: 0.03,
        hide: ['back-plank-4'],
        morph: { tarp: { rot: [-6, 0, 0] } },
      },
    ],
    parts: [
      // slanted back of planks, leaning out from the ground at z -0.6 up to z -1.2 at 1.6 high
      { s: 'box', d: [0.5, 1.71, 0.04], at: [-1.04, 0.82, -0.9], rot: [-20.6, 0, 0], c: 'wood', name: 'back-plank-0' },
      { s: 'box', d: [0.5, 1.71, 0.04], at: [-0.52, 0.82, -0.9], rot: [-20.6, 0, 0], c: 'wood', name: 'back-plank-1' },
      { s: 'box', d: [0.5, 1.71, 0.04], at: [0, 0.82, -0.9], rot: [-20.6, 0, 0], c: 'wood', name: 'back-plank-2' },
      { s: 'box', d: [0.5, 1.71, 0.04], at: [0.52, 0.82, -0.9], rot: [-20.6, 0, 0], c: 'wood', name: 'back-plank-3' },
      { s: 'box', d: [0.5, 1.71, 0.04], at: [1.04, 0.82, -0.9], rot: [-20.6, 0, 0], c: 'wood', name: 'back-plank-4' },
      // tarp roof, high at the back and sloping down to the front
      { s: 'box', d: [2.8, 0.03, 2.6], at: [0, 1.285, 0], rot: [15, 0, 0], c: 'tint', name: 'tarp' },
      // front posts
      { s: 'cyl', d: [0.04, 0.04, 1.0], at: [-1.3, 0.5, 1.2], c: 'wood-dark', seg: 6, name: 'post-l' },
      { s: 'cyl', d: [0.04, 0.04, 1.0], at: [1.3, 0.5, 1.2], c: 'wood-dark', seg: 6, name: 'post-r' },
      // locker against the back planks, with a lid
      { s: 'box', d: [0.5, 0.4, 0.4], at: [0.8, 0.2, -0.3], c: 'wood', name: 'locker' },
      { s: 'box', d: [0.54, 0.04, 0.44], at: [0.8, 0.43, -0.3], c: 'wood-dark', name: 'locker-lid' },
      // post-horn sign at the front left
      { s: 'cyl', d: [0.025, 0.025, 1.0], at: [-1.0, 0.5, 1.45], c: 'wood-dark', seg: 6, name: 'sign-pole' },
      { s: 'box', d: [0.36, 0.2, 0.03], at: [-0.8, 0.8, 1.45], c: 'straw', name: 'sign-board' },
      { s: 'cone', d: [0.04, 0.14], at: [-0.62, 0.8, 1.45], rot: [0, 0, -90], c: 'brass', seg: 8, name: 'sign-horn' },
    ],
  },
  {
    id: 'zip-anchor-post', name: 'Zip Anchor Post', category: 'prop', uses: ['place'],
    tags: ['zip', 'post', 'pulley', 'anchor', 'brace', 'wheel', 'brake', 'line'], emoji: ['🎢'],
    about: 'A braced post 1.5 tall with a pulley wheel at the top and a brake block on the side. Two face each other for a zip line.',
    examine: [
      'A stout post with two leaning braces and a wooden wheel at the top that turns with a tired creak.',
      'Ride the line sitting up, not hanging. The gnomes who hang from it come down with their hats in their hands.',
      'The brake block is leather. Lean on it gently, or the line stops and so do you, all at once.',
      'Nobody builds these to last. They are built to be replaced before the next wet spring.',
      'The wheel has a groove worn into it the exact width of a cable. Someone worked hard on that.',
    ],
    damage: [
      {
        name: 'worn', darken: 0.25,
        morph: { 'brace-a': { rot: [0, 0, 5] } },
      },
      {
        name: 'broken', darken: 0.6, sink: 0.03,
        hide: ['wheel'],
        morph: { brake: { rot: [0, 0, 15] } },
      },
    ],
    parts: [
      { s: 'cyl', d: [0.04, 0.04, 1.5], at: [0, 0.75, 0], c: 'wood', seg: 6, name: 'post' },
      // braces stand just outside the post (top ends at its surface, not through its axis), so no brace face lies
      // parallel to and a few mm inside a post facet (z-fighting, docs/rendering.md rule 5)
      { s: 'box', d: [0.05, 0.81, 0.05], at: [0, 0.37, 0.26], rot: [-29.6, 0, 0], c: 'wood-dark', name: 'brace-a' },
      { s: 'box', d: [0.05, 0.81, 0.05], at: [0, 0.37, -0.26], rot: [29.6, 0, 0], c: 'wood-dark', name: 'brace-b' },
      { s: 'box', d: [0.26, 0.03, 0.03], at: [0, 1.52, 0.06], c: 'iron-dark', name: 'axle' },
      { s: 'cyl', d: [0.1, 0.1, 0.04], at: [0, 1.52, 0.06], rot: [0, 0, 90], c: 'iron', seg: 10, name: 'wheel' },
      { s: 'box', d: [0.08, 0.14, 0.1], at: [0.09, 1.1, 0], c: 'leather-dark', name: 'brake' },
    ],
  },
];
