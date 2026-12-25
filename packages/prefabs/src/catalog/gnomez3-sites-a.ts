// GnomeZ 3 key-site prefabs, part a (E9): the Glasshouse, the Shed, the Water Butt and the Kiln.
// Every piece is at Tall scale (1 unit = one gnome height, drawn 1.7 m), so a "small" prop is still bigger than a cottage.
// Sizes are a contract with games/gnomez-3/src/sites/layout.ts: width x depth x height in units, +-10%.
// `footprint` only on the SOLID pieces. Big pieces carry a bare `pivots` entry: the catalog test calls a prop "life-size"
// (allowed to be over 3 units) only if it has a footprint, a pivot or a seat, and the open pieces have no footprint.
import type { Part, PrefabDef } from '../types';

type V = [number, number, number];
type C = Part['c'];
type O = Partial<Part>;

const bx = (d: V, at: V, c: C, o: O = {}): Part => ({ s: 'box', d, at, c, ...o });
const cy = (rt: number, rb: number, h: number, at: V, c: C, o: O = {}): Part => ({ s: 'cyl', d: [rt, rb, h], at, c, seg: 10, ...o });
const co = (r: number, h: number, at: V, c: C, o: O = {}): Part => ({ s: 'cone', d: [r, h], at, c, seg: 8, ...o });
const ba = (r: number, at: V, c: C, o: O = {}): Part => ({ s: 'ball', d: [r], at, c, seg: 8, ...o });
const wd = (d: V, at: V, c: C, o: O = {}): Part => ({ s: 'wedge', d, at, c, ...o });
const rg = (r: number, t: number, at: V, c: C, o: O = {}): Part => ({ s: 'ring', d: [r, t], at, c, seg: 12, ...o });

const BRICK = 0x9a4a35;
const BRICK_D = 0x6e3326;
const FIREBRICK = 0xc9a77a;
const ALU = 0xb4bec6;
const PLASTIC = 0x2f7a45;
const PLASTIC_D = 0x23603a;
const SOOT = 0x26231f;
const FELT = 0x2e3238;
const TAR = 0x3a2a1e;
const TOMATO = 'red' as const;

interface Spec {
  id: string; name: string; site: string; cat?: PrefabDef['category'];
  solid?: [number, number]; mount?: 'wall'; about: string; ex: [string, string, string, string, ...string[]];
  tags?: string[]; parts: Part[];
}

function mk(s: Spec): PrefabDef {
  return {
    id: s.id, name: s.name, category: s.cat ?? 'prop', uses: ['place'],
    tags: ['site', 'tall', s.site, ...(s.tags ?? [])], emoji: [],
    ...(s.solid ? { footprint: { r: s.solid[0], h: s.solid[1] } } : {}),
    ...(s.mount ? { mount: s.mount } : {}),
    about: s.about, examine: s.ex, parts: s.parts,
  };
}

// A gnome-sized clay figure: a cone body and a ball head, standing on `y`.
const figure = (x: number, y: number, z: number, c: C = 'clay', mirror = false): Part[] => [
  co(0.45, 1.3, [x, y + 0.65, z], c, { seg: 6, mirror }),
  ba(0.32, [x, y + 1.45, z], c, { seg: 6, mirror }),
];
// A little pot.
const pot = (x: number, y: number, z: number, c: C = 'terracotta', r = 0.6, h = 0.9, mirror = false): Part =>
  cy(r, r * 0.7, h, [x, y + h / 2, z], c, { seg: 8, mirror });
// A sack.
const sack = (x: number, z: number, rot = 0): Part => ({ s: 'ball', d: [0.9], at: [x, 1.0, z], rot: [0, rot, 0], scale: [1, 1.1, 0.8], c: 'burlap', seg: 7 });
const GLASS_A = 0.3;
const glass = (d: V, at: V, o: O = {}): Part => bx(d, at, 'glass', { alpha: GLASS_A, ...o });

export const GNOMEZ3_SITES_A: PrefabDef[] = [
  // ===================================================================== THE GLASSHOUSE: core
  mk({
    id: 'gz3-glasshouse-core-frame', name: 'Tall Glasshouse Frame', site: 'glasshouse',
    about: 'Core, OPEN 52x30x16: brick plinth, aluminium ribs, glass walls, a 6 wide door gap on +z, a pitched glass roof with a ridge.',
    tags: ['glasshouse', 'greenhouse', 'frame', 'glass', 'core'],
    ex: [
      'A cathedral of grey ribs and cloudy panes. The cold comes off it, and so does a smell of old tomato leaves.',
      'Saying: a whole pane is a target for every stone-thrower in the Fencelands, and a broken one is bad luck for all of them.',
      'Tip: go in by the door gap on the near side. The panes look strong, but they are glass.',
      'Joke: the Tall Ones built a house of glass and then lived in the shed. Make of that what you will.',
    ],
    parts: [
      bx([52.6, 1.5, 0.6], [0, 0.75, -15], BRICK), bx([0.6, 1.5, 30.6], [26, 0.75, 0], BRICK, { mirror: true }),
      bx([23, 1.5, 0.6], [14.5, 0.75, 15], BRICK, { mirror: true }),
      glass([52, 8.5, 0.2], [0, 5.75, -15]), glass([0.2, 8.5, 30], [26, 5.75, 0], { mirror: true }),
      glass([23, 8.5, 0.2], [14.5, 5.75, 15], { mirror: true }),
      glass([52.6, 0.25, 16.2], [0, 13, 7.5], { rot: [21.8, 0, 0] }), glass([52.6, 0.25, 16.2], [0, 13, -7.5], { rot: [-21.8, 0, 0] }),
      bx([52.6, 0.5, 0.5], [0, 15.75, 0], ALU),
      bx([0.3, 0.3, 16.2], [0, 13, 7.5], ALU, { rot: [21.8, 0, 0] }), bx([0.3, 0.3, 16.2], [13, 13, 7.5], ALU, { rot: [21.8, 0, 0], mirror: true }),
      bx([0.3, 0.3, 16.2], [0, 13, -7.5], ALU, { rot: [-21.8, 0, 0] }), bx([0.3, 0.3, 16.2], [13, 13, -7.5], ALU, { rot: [-21.8, 0, 0], mirror: true }),
      bx([52.6, 0.3, 0.3], [0, 10, 15], ALU), bx([52.6, 0.3, 0.3], [0, 10, -15], ALU),
      bx([0.4, 8.5, 0.4], [0, 5.75, 15], ALU), bx([0.4, 8.5, 0.4], [13, 5.75, 15], ALU, { mirror: true }), bx([0.4, 8.5, 0.4], [26, 5.75, 15], ALU, { mirror: true }),
      bx([0.4, 8.5, 0.4], [0, 5.75, -15], ALU), bx([0.4, 8.5, 0.4], [13, 5.75, -15], ALU, { mirror: true }), bx([0.4, 8.5, 0.4], [26, 5.75, -15], ALU, { mirror: true }),
      bx([0.5, 8.5, 0.5], [3, 5.75, 15], ALU, { mirror: true }), bx([6.5, 0.4, 0.5], [0, 9.8, 15], ALU),
      wd([0.2, 6, 15], [26, 13, -7.5], 'glass', { alpha: GLASS_A, mirror: true }),
      wd([0.2, 6, 15], [26, 13, 7.5], 'glass', { alpha: GLASS_A, rot: [0, 180, 0], mirror: true }),
      bx([0.3, 0.3, 30], [26, 5.7, 0], ALU, { mirror: true }), bx([52, 0.3, 0.3], [0, 5.7, -15], ALU),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-core-boiler', name: 'Tall Glasshouse Boiler', site: 'glasshouse', solid: [6, 14],
    about: 'Core, SOLID 12x10x14: iron boiler on a brick base with a flue and a firebox door on +z. Part "lit" (glow) is the ember window, shown only when lit.',
    tags: ['glasshouse', 'boiler', 'iron', 'flue', 'fire', 'core'],
    ex: [
      'A fat iron barrel on a brick plinth, with a chimney pipe and a hot black door. Rivets as big as a gnome\'s head.',
      'Saying: the Tall Ones kept summer in by feeding this thing coal, and the glass kept it from leaving.',
      'Tip: a lit boiler means someone is home. An unlit one means someone was, and might return.',
      'Joke: it is the only stove in the Fencelands that heats a whole field and still leaves your feet cold.',
    ],
    parts: [
      bx([12, 2, 10], [0, 1, 0], BRICK), cy(4.2, 4.2, 9, [0, 6.5, 0], 'iron-dark'), ba(4.2, [0, 11, 0], 'iron-dark', { scale: [1, 0.4, 1] }),
      rg(4.3, 0.25, [0, 4, 0], 'iron', { rot: [90, 0, 0] }), rg(4.3, 0.25, [0, 9, 0], 'iron', { rot: [90, 0, 0] }),
      bx([5, 4, 1.5], [0, 4, 4.2], 'iron'), bx([3.6, 3, 0.3], [0, 4, 4.98], SOOT),
      bx([2.4, 1.6, 0.2], [0, 4, 5.1], 'flame', { glow: true, name: 'lit' }),
      cy(0.9, 0.9, 2.5, [0, 12.75, 0], 'iron'), cy(1.3, 1.0, 0.5, [0, 13.75, 0], 'iron-dark'),
      cy(0.5, 0.5, 0.4, [3, 8, 4], 'brass', { rot: [90, 0, 0] }), ba(0.4, [3, 8, 4.3], 'brass'),
      bx([1.6, 0.4, 0.4], [-3.4, 3, 4.5], 'iron-dark'),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-core-vault', name: 'Tall Seed Vault', site: 'glasshouse', solid: [4, 6],
    about: 'Core, SOLID 8x8x6: a squat steel box with a round wheel door facing +z.',
    tags: ['glasshouse', 'vault', 'safe', 'seed', 'steel', 'core'],
    ex: [
      'A squat steel box with a round door and a wheel on it. It is cold, even in the sun, and it hums when the wind blows.',
      'Saying: the Tall Ones locked their summers in iron boxes, so a seed would not forget what to do.',
      'Tip: a wheel that turns is a door that opens. This one has not turned in a hundred years.',
      'Joke: a gnome has three ways to open it: patience, a lever, and giving up and calling it a stool.',
    ],
    parts: [
      bx([8, 0.4, 8], [0, 0.2, 0], 'iron-dark'), bx([8, 5.6, 8], [0, 3.2, 0], 'steel'),
      cy(2.3, 2.3, 0.3, [0, 3.2, 4.15], 'iron', { rot: [90, 0, 0], seg: 14 }), rg(2.3, 0.15, [0, 3.2, 4.3], 'iron-dark'),
      rg(1.2, 0.18, [0, 3.2, 4.35], 'brass'), bx([2.5, 0.25, 0.25], [0, 3.2, 4.35], 'brass'), bx([0.25, 2.5, 0.25], [0, 3.2, 4.35], 'brass'),
      ba(0.4, [0, 3.2, 4.4], 'brass'),
      bx([0.5, 1, 0.3], [-2.8, 3.2, 4.1], 'iron-dark'), bx([0.5, 1, 0.3], [2.8, 3.2, 4.1], 'iron-dark'),
      bx([6, 0.2, 0.2], [0, 5.5, 3.95], 'rust'),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-core-beds', name: 'Tall Tomato Beds', site: 'glasshouse',
    about: 'Core, OPEN 24x14x2: three raised soil beds in rows with green tomato plants and big red tomatoes.',
    tags: ['glasshouse', 'tomato', 'beds', 'soil', 'plants', 'garden', 'core'],
    ex: [
      'Three timber beds of black soil, each with tomato plants taller than a gnome and fruit the size of a gnome\'s head.',
      'Saying: the soil still remembers how, and the tomatoes still think the Tall Ones are coming back.',
      'Tip: red ones are ripe. Green ones are a promise. Hatless ones are a different problem.',
      'Joke: one tomato feeds a gnome for a day. The same tomato, thrown, ends an argument for good.',
    ],
    parts: [
      ...[-5, 0, 5].flatMap((z): Part[] => [
        bx([24, 0.5, 3.6], [0, 0.25, z], 'wood-dark'), bx([23.4, 0.6, 3.0], [0, 0.4, z], 'dirt'),
        cy(0.12, 0.12, 1.5, [0, 1.1, z], 'leaf-dark'), ba(0.6, [0, 1.4, z], 'leaf', { scale: [1.2, 1.1, 1] }),
        cy(0.12, 0.12, 1.5, [7, 1.1, z], 'leaf-dark', { mirror: true }), ba(0.6, [7, 1.4, z], 'leaf', { scale: [1.2, 1.1, 1], mirror: true }),
      ]),
      ba(0.45, [0.5, 1.2, 5.6], TOMATO), ba(0.45, [7.4, 1.3, 0.5], TOMATO, { mirror: true }), ba(0.4, [-0.6, 1.1, -4.4], TOMATO),
      ba(0.4, [6.5, 1.0, -4.5], TOMATO), ba(0.35, [0.4, 1.0, 0.6], 'leaf-dark'),
    ],
  }),

  // ===================================================================== THE SHED: core
  mk({
    id: 'gz3-shed-core-walls', name: 'Tall Garden Shed', site: 'shed', solid: [12, 16],
    about: 'Core, SOLID 24x16x16: weatherboard walls, felt roof, one door on +z with a hasp, one small window.',
    tags: ['shed', 'walls', 'weatherboard', 'felt', 'door', 'core'],
    ex: [
      'Tarred boards the size of cart roads, a roof like a hillside of felt, and a door with a gap under it a gnome can crawl through.',
      'Saying: everything a gnome needs for a blade, a barrel or an engine is in the Shed, if you can reach the back of it.',
      'Tip: the door will not open, the gap will. Go in low, and bring a lantern.',
      'Joke: the Tall Ones built a fortress for their spades and then forgot where they put the key.',
    ],
    parts: [
      bx([23.6, 11.6, 15.6], [0, 5.8, 0], 'wood-dark'),
      ...[2, 4, 6, 8, 10].map((y) => bx([24, 0.25, 0.15], [0, y, 7.9], TAR)),
      bx([0.9, 12, 0.9], [11.8, 6, 7.7], 'wood', { mirror: true }), bx([0.9, 12, 0.9], [11.8, 6, -7.7], 'wood', { mirror: true }),
      bx([25, 0.4, 9.2], [0, 14, 4.0], FELT, { rot: [26.6, 0, 0] }), bx([25, 0.4, 9.2], [0, 14, -4.0], FELT, { rot: [-26.6, 0, 0] }),
      bx([25, 0.5, 0.5], [0, 16, 0], TAR),
      wd([0.4, 4, 12], [-6, 14, 7.8], 'wood-dark', { rot: [0, 90, 0], mirror: true }),
      wd([0.4, 4, 12], [-6, 14, -7.8], 'wood-dark', { rot: [0, 90, 0], mirror: true }),
      bx([5.6, 9.4, 0.3], [3, 4.7, 8.1], 'wood'), bx([6.2, 0.4, 0.4], [3, 9.5, 8.2], 'wood'),
      bx([1.0, 2.2, 0.2], [0.9, 4.7, 8.35], 'iron-dark'), bx([0.5, 0.7, 0.25], [1.3, 4.7, 8.45], 'iron'),
      bx([3.8, 3.8, 0.15], [-7, 7.5, 7.95], 'wood'), bx([3, 3, 0.2], [-7, 7.5, 8.0], 'glass', { alpha: 0.5 }),
      bx([0.2, 3, 0.2], [-7, 7.5, 8.1], 'wood'),
    ],
  }),
  mk({
    id: 'gz3-shed-core-bench', name: 'Tall Workbench', site: 'shed', solid: [5, 6],
    about: 'Core, SOLID 10x4x6: a workbench with a vice and a small work lamp. Part "lit" (glow) is the lamp bulb.',
    tags: ['shed', 'workbench', 'vice', 'lamp', 'tools', 'core'],
    ex: [
      'A plank table at the height of a roof, scarred with Tall cuts, with an iron jaw bolted to one end and a lamp on a bent arm.',
      'Saying: whatever a gnome builds here comes out sharper than it went in, and a little more Tall.',
      'Tip: the jaw is a vice. It will hold a thing so tightly you will have to ask it nicely to let go.',
      'Joke: the lamp has never been lit by a gnome, and yet it is warm. Nobody wants to be the one to ask.',
    ],
    parts: [
      bx([10, 0.6, 4], [0, 3.5, 0], 'wood-light'), bx([0.6, 3.2, 0.6], [4.6, 1.6, 1.4], 'wood', { mirror: true }),
      bx([0.6, 3.2, 0.6], [4.6, 1.6, -1.4], 'wood', { mirror: true }), bx([9, 0.3, 3.4], [0, 1.2, 0], 'wood'),
      bx([1.2, 1.0, 0.8], [-3.5, 4.3, 1.1], 'iron-dark'), bx([0.4, 0.9, 0.2], [-3.5, 4.3, 1.65], 'iron'),
      cy(0.12, 0.12, 0.5, [-3.5, 4.3, 1.95], 'iron', { rot: [90, 0, 0], seg: 6 }),
      cy(0.8, 0.9, 0.2, [3.5, 3.9, -1.2], 'iron-dark'), cy(0.12, 0.12, 1.6, [3.5, 4.7, -1.2], 'iron', { seg: 6 }),
      cy(0.12, 0.12, 1.2, [3.0, 5.4, -1.2], 'iron', { rot: [0, 0, 60], seg: 6 }), co(0.6, 0.7, [2.6, 5.4, -1.2], 'iron-dark', { rot: [0, 0, 180] }),
      ba(0.28, [2.6, 5.0, -1.2], 'spark', { glow: true, name: 'lit' }),
      bx([1.8, 0.3, 0.3], [0, 3.95, 0.3], 'wood', { rot: [0, 25, 0] }), bx([0.6, 0.5, 0.5], [0.8, 4.2, 0.5], 'iron', { rot: [0, 25, 0] }),
    ],
  }),
  mk({
    id: 'gz3-shed-core-toolwall', name: 'Tall Tool Wall', site: 'shed',
    about: 'Core, OPEN 12x2x10: a pegboard wall hung with spades, forks and a saw (a spade is about 8 long), on posts with a low shelf.',
    tags: ['shed', 'tools', 'pegboard', 'spade', 'fork', 'saw', 'core'],
    ex: [
      'A wall of boards hung with iron: spades like standing stones, a fork with tines taller than a gnome, and a saw with teeth.',
      'Saying: every spade the Tall Ones owned hangs here, and every spade is a spear if you stand it right.',
      'Tip: the tools hang on pegs. Take one and the wall remembers; leave it and it will not mind.',
      'Joke: it is the best-stocked armoury in the Fencelands, and nobody there has ever planned a war.',
    ],
    parts: [
      bx([12, 10, 0.5], [0, 5, -0.75], 'wood'), bx([0.6, 10, 0.6], [5.7, 5, -0.75], 'wood-dark', { mirror: true }),
      bx([12, 0.5, 0.6], [0, 9.8, -0.5], 'wood-dark'),
      cy(0.15, 0.15, 5.6, [-4, 6.2, -0.3], 'wood-light', { seg: 6 }), bx([0.9, 0.25, 0.25], [-4, 9.1, -0.3], 'wood-light'), bx([1.3, 2.4, 0.15], [-4, 2.2, -0.3], 'steel'),
      cy(0.15, 0.15, 5.6, [-1.5, 6.2, -0.3], 'wood-light', { seg: 6 }), bx([0.9, 0.25, 0.25], [-1.5, 9.1, -0.3], 'wood-light'), bx([1.3, 2.4, 0.15], [-1.5, 2.2, -0.3], 'steel'),
      cy(0.15, 0.15, 6, [1.2, 5.9, -0.3], 'wood-light', { seg: 6 }), bx([1.5, 0.3, 0.2], [1.2, 2.6, -0.3], 'iron'),
      bx([0.15, 1.6, 0.15], [1.2, 1.7, -0.3], 'iron'), bx([0.15, 1.6, 0.15], [0.55, 1.7, -0.3], 'iron'), bx([0.15, 1.6, 0.15], [1.85, 1.7, -0.3], 'iron'),
      bx([3.8, 0.9, 0.12], [4, 6.2, -0.3], 'steel', { rot: [0, 0, -25] }), bx([0.5, 1.6, 0.25], [2.6, 7.3, -0.3], 'wood-dark', { rot: [0, 0, -25] }),
      bx([12, 0.4, 1.8], [0, 1.0, 0.1], 'wood-dark'), cy(0.7, 0.7, 0.9, [-4, 1.65, 0.2], 'iron', { seg: 8 }), cy(0.6, 0.6, 0.7, [3.5, 1.55, 0.1], 'rust', { seg: 8 }),
    ],
  }),
  mk({
    id: 'gz3-shed-core-padlock', name: 'The Tall Padlock', site: 'shed', solid: [1.5, 4],
    about: 'Core, SOLID 3x1.5x4: the cart-sized brass padlock hanging on an iron hasp plate.',
    tags: ['shed', 'padlock', 'lock', 'hasp', 'brass', 'core'],
    ex: [
      'A brass padlock the size of a wagon, hanging on a hasp. Cold, heavy, and rather pleased with itself.',
      'Saying: no gnome has ever solved it, and the ones who tried still talk about it at funerals.',
      'Tip: do not pick it. Walk under the door; the padlock cares about the door, not the gap.',
      'Joke: the keyhole is big enough to crawl into, which is how three of its worst enemies became its best-kept secret.',
    ],
    parts: [
      bx([3, 4, 0.3], [0, 2, -0.75], 'iron-dark'), bx([3, 2.2, 1.2], [0, 1.4, 0], 'brass'),
      bx([0.35, 1.6, 0.35], [0.8, 3.0, 0], 'steel', { mirror: true }), bx([1.95, 0.35, 0.35], [0, 3.8, 0], 'steel'),
      bx([0.5, 0.8, 0.15], [0, 1.4, 0.65], SOOT), ba(0.2, [0, 1.8, 0.65], SOOT),
    ],
  }),

  // ===================================================================== THE WATER BUTT: core
  mk({
    id: 'gz3-water-butt-core-barrel', name: 'The Tall Water Butt', site: 'water-butt', solid: [5, 24], mount: 'wall',
    about: 'Core, SOLID 10x10x18: a green plastic rain barrel with a lid and ribs. Underside at y=6 (the stand carries it), so the prefab floats on purpose: mount "wall".',
    tags: ['water', 'butt', 'barrel', 'plastic', 'rain', 'core'],
    ex: [
      'A green plastic drum with ribs and a lid like a field, standing on a tower of timber. It drums when the rain falls on it.',
      'Saying: the water at the top is sweet and the water at the bottom is cold as a grave, and there is something down there.',
      'Tip: there is nothing down there. It is only the dark, which does not mind a visitor.',
      'Joke: it has never run dry, and every faction has tried to drink it dry anyway.',
    ],
    parts: [
      cy(4.8, 5.0, 17, [0, 14.5, 0], PLASTIC), cy(5.1, 5.1, 0.6, [0, 6.3, 0], PLASTIC_D),
      rg(5.05, 0.35, [0, 8.7, 0], PLASTIC_D, { rot: [90, 0, 0] }), rg(5.0, 0.35, [0, 11.5, 0], PLASTIC_D, { rot: [90, 0, 0] }),
      rg(4.95, 0.35, [0, 14.3, 0], PLASTIC_D, { rot: [90, 0, 0] }), rg(4.9, 0.35, [0, 17.1, 0], PLASTIC_D, { rot: [90, 0, 0] }),
      rg(4.85, 0.35, [0, 19.9, 0], PLASTIC_D, { rot: [90, 0, 0] }),
      cy(4.9, 4.9, 0.8, [0, 23.6, 0], PLASTIC_D), cy(1.4, 1.4, 0.6, [0, 24.0, -2.2], PLASTIC), rg(1.2, 0.2, [0, 24.3, -2.2], PLASTIC_D, { rot: [90, 0, 0] }),
      bx([1.2, 1.2, 1.0], [0, 8.5, 5.0], PLASTIC_D), cy(0.35, 0.35, 1.2, [3.4, 21.8, 4.0], PLASTIC_D, { rot: [90, 0, 0], seg: 6 }),
    ],
  }),
  mk({
    id: 'gz3-water-butt-core-tap', name: 'The Tall Tap', site: 'water-butt', solid: [1.5, 4],
    about: 'Core, SOLID 3x3x4: a brass tap on a riser over a stone drip slab, with a drip (small ball) at the spout, front +z.',
    tags: ['water', 'tap', 'brass', 'spigot', 'drip', 'core'],
    ex: [
      'A brass tap taller than a gnome, with a crossbar handle and a bead of water that never quite falls.',
      'Saying: hold the tap and everyone downstream is your guest, or your enemy.',
      'Tip: turn the handle slowly. A fast tap is a flood, and a flood is a fight.',
      'Joke: it drips once a minute. That is the oldest clock in the Fencelands, and it is always right on time.',
    ],
    parts: [
      bx([3, 0.3, 3], [0, 0.15, 0], 'stone'), cy(0.5, 0.5, 2.4, [0, 1.5, -0.5], 'brass'), ba(0.6, [0, 2.7, -0.5], 'brass'),
      cy(0.4, 0.4, 2.0, [0, 2.7, 0.5], 'brass', { rot: [90, 0, 0] }), cy(0.5, 0.4, 0.4, [0, 2.7, 1.5], 'brass', { rot: [90, 0, 0] }),
      cy(0.15, 0.15, 0.7, [0, 3.3, -0.5], 'brass'), bx([1.8, 0.3, 0.3], [0, 3.8, -0.5], 'brass'),
      ba(0.25, [0, 2.0, 1.55], 'water', { scale: [1, 1.4, 1] }),
    ],
  }),
  mk({
    id: 'gz3-water-butt-core-gutter', name: 'The Tall Gutter', site: 'water-butt',
    about: 'Core, OPEN 16x2x3: a gutter run on stakes with a downpipe and splash slab at one end (the layout stands it beside the barrel).',
    tags: ['water', 'gutter', 'downpipe', 'pipe', 'rain', 'core'],
    ex: [
      'A long grey channel on stakes, ending in a pipe that drops to the ground. Rainwater runs through it with a sound like applause.',
      'Saying: rain comes off the roof, down the gutter, and into the butt. That is all anyone really knows.',
      'Tip: keep it clear of leaves. A blocked gutter spills over the side, and a spilled gutter is a bog.',
      'Joke: nobody can find the roof it drains. It has been working for a hundred years on an unseen job.',
    ],
    parts: [
      bx([16, 0.3, 1.8], [0, 2.1, 0], 'iron'), bx([16, 0.9, 0.2], [0, 2.55, 0.85], 'iron'), bx([16, 0.9, 0.2], [0, 2.55, -0.85], 'iron'),
      bx([0.3, 2, 0.3], [7, 1, 0], 'wood-dark', { mirror: true }), bx([1.6, 0.5, 1.6], [-6.5, 2.3, 0], 'iron-dark'),
      cy(0.5, 0.5, 2.0, [-6.5, 1.0, 0], 'iron'), cy(0.6, 0.6, 0.3, [-6.5, 0.2, 0], 'iron-dark'), bx([1.8, 0.2, 1.8], [-6.5, 0.1, 0], 'stone'),
      ba(0.5, [4, 2.35, 0.2], 'moss', { scale: [2, 0.3, 1] }),
    ],
  }),
  mk({
    id: 'gz3-water-butt-core-stand', name: 'The Tall Butt Stand', site: 'water-butt', solid: [6, 6],
    about: 'Core, SOLID 12x12x6: four timber legs on brick footings with cross planks and a plank deck at y=6 that carries the barrel.',
    tags: ['water', 'stand', 'legs', 'timber', 'planks', 'core'],
    ex: [
      'Four timber legs on brick feet, braced with cross planks, carrying a deck of boards. It creaks like a ship.',
      'Saying: the Tall Ones put the barrel up high so the water would run down to them. Gnomes put it up high so it would be harder to take.',
      'Tip: the open ground under the stand is where the ambushes happen. Walk it fast or not at all.',
      'Joke: the stand is the only thing holding up the most valuable thing in the country. Nobody has ever thanked it.',
    ],
    parts: [
      bx([2.4, 0.6, 2.4], [5, 0.3, 5], BRICK, { mirror: true }), bx([2.4, 0.6, 2.4], [5, 0.3, -5], BRICK, { mirror: true }),
      bx([1.6, 4.8, 1.6], [5, 3.0, 5], 'wood-dark', { mirror: true }), bx([1.6, 4.8, 1.6], [5, 3.0, -5], 'wood-dark', { mirror: true }),
      bx([8.4, 0.6, 0.5], [0, 2.5, 5], 'wood'), bx([8.4, 0.6, 0.5], [0, 2.5, -5], 'wood'),
      bx([0.5, 0.6, 8.4], [5, 2.5, 0], 'wood', { mirror: true }),
      bx([9.6, 0.5, 0.4], [0, 3.0, 5.35], 'wood', { rot: [0, 0, 28] }), bx([9.6, 0.5, 0.4], [0, 3.0, -5.35], 'wood', { rot: [0, 0, -28] }),
      bx([12, 0.6, 3.8], [0, 5.7, -4], 'wood-light'), bx([12, 0.6, 3.8], [0, 5.7, 0], 'wood-light'), bx([12, 0.6, 3.8], [0, 5.7, 4], 'wood-light'),
    ],
  }),

  // ===================================================================== THE KILN: core
  mk({
    id: 'gz3-kiln-core-dome', name: 'The Tall Kiln Dome', site: 'kiln', solid: [9, 11],
    about: 'Core, SOLID 18x18x11: a stepped firebrick dome with iron straps and a stoked arch door on +z.',
    tags: ['kiln', 'dome', 'firebrick', 'brick', 'arch', 'core'],
    ex: [
      'A round brick oven the size of a hill, black with old smoke, with an arched mouth a gnome could march into.',
      'Saying: every gnome in the Fencelands was fired in a kiln, and this is the first one, or the last one.',
      'Tip: the bricks are still warm after dark, with nobody feeding it. Warm your hands at the door and do not ask why.',
      'Joke: goblins will not go near it, and they say that is where the cracked ones go. They say it loudly.',
    ],
    parts: [
      cy(8.6, 9, 2, [0, 1, 0], FIREBRICK, { seg: 16 }), cy(8.0, 8.6, 2, [0, 3, 0], FIREBRICK, { seg: 16 }), cy(7.0, 8.0, 2, [0, 5, 0], FIREBRICK, { seg: 16 }),
      cy(5.5, 7.0, 1.8, [0, 6.9, 0], FIREBRICK, { seg: 16 }), cy(3.6, 5.5, 1.6, [0, 8.6, 0], FIREBRICK, { seg: 16 }), cy(1.6, 3.6, 1.2, [0, 10.0, 0], FIREBRICK, { seg: 16 }),
      cy(1.8, 1.8, 0.4, [0, 10.8, 0], SOOT, { seg: 16 }),
      rg(8.9, 0.25, [0, 1, 0], 'iron-dark', { rot: [90, 0, 0], seg: 16 }), rg(8.3, 0.25, [0, 4, 0], 'iron-dark', { rot: [90, 0, 0], seg: 16 }),
      rg(6.4, 0.25, [0, 6.5, 0], 'iron-dark', { rot: [90, 0, 0], seg: 16 }),
      bx([5.4, 4.2, 1.0], [0, 2.1, 8.6], BRICK_D), bx([3.6, 3, 1.2], [0, 1.5, 8.9], SOOT), cy(1.8, 1.8, 1.2, [0, 3, 8.9], SOOT, { rot: [90, 0, 0] }),
      bx([4.6, 0.4, 0.6], [0, 4.5, 9.1], BRICK_D), ba(0.3, [-3.5, 6.5, 6.5], SOOT, { scale: [1, 1, 0.6] }), ba(0.3, [3.5, 6.5, 6.5], SOOT, { scale: [1, 1, 0.6] }),
    ],
  }),
  mk({
    id: 'gz3-kiln-core-hearth', name: 'The Tall Firing Hearth', site: 'kiln', solid: [4, 5],
    about: 'Core, SOLID 8x6x5: a brick firing hearth with an arched mouth, logs and ash on +z. Part "lit" (glow) is the fire, shown only when lit.',
    tags: ['kiln', 'hearth', 'fire', 'brick', 'firebox', 'core'],
    ex: [
      'A brick box with a black mouth, a ledge to kneel at, and a heap of ash that will not stay cold.',
      'Saying: warm pots are where gnomes come from, and this is where the warmth begins.',
      'Tip: feed it dry wood and slow. A hungry fire eats the kiln, a fed one eats the cold.',
      'Joke: hands out of the mouth. The hearth was built for pots and has never made an exception for fingers.',
    ],
    parts: [
      bx([8, 4, 5], [0, 2, -0.5], BRICK), bx([8.4, 0.8, 5.4], [0, 4.4, -0.5], BRICK_D), bx([8.4, 0.5, 1.0], [0, 0.25, 2.5], 'stone'),
      bx([3.4, 2.6, 0.3], [0, 1.9, 2.02], SOOT), cy(1.7, 1.7, 0.3, [0, 3.2, 2.02], SOOT, { rot: [90, 0, 0] }),
      ba(1.1, [0, 1.3, 2.1], 'flame', { glow: true, name: 'lit', scale: [1.4, 1, 0.5] }),
      cy(0.3, 0.3, 2.2, [-0.8, 0.6, 2.5], 'wood-dark', { rot: [0, 0, 90], seg: 6 }), cy(0.3, 0.3, 2.0, [0.8, 0.6, 2.9], 'wood', { rot: [0, 0, 90], seg: 6 }),
      ba(0.6, [2.4, 0.2, 2.7], 'stone-dark', { scale: [1.4, 0.3, 1] }),
    ],
  }),
  mk({
    id: 'gz3-kiln-core-chimney', name: 'The Tall Kiln Chimney', site: 'kiln', solid: [2, 26],
    about: 'Core, SOLID 4x4x26: a tall tapered brick chimney with courses, a band and a flared cap.',
    tags: ['kiln', 'chimney', 'brick', 'stack', 'core'],
    ex: [
      'A brick tower you can steer by, narrowing as it climbs, with a black mouth at the top that still smokes some evenings.',
      'Saying: if the Kiln chimney smokes, someone is home, and if it does not, someone is hiding.',
      'Tip: use it as a landmark. From the top of the Fencelands you can see it from every side.',
      'Joke: the smoke leaves the chimney and the gnomes leave the smoke. The chimney sees all of it and says nothing.',
    ],
    parts: [
      bx([4, 3, 4], [0, 1.5, 0], BRICK_D), bx([3.2, 20, 3.2], [0, 13, 0], BRICK),
      ...[7, 12, 17, 21].map((y) => bx([3.3, 0.25, 3.3], [0, y, 0], BRICK_D)),
      bx([3.6, 0.6, 3.6], [0, 23.3, 0], BRICK_D), bx([4, 2.4, 4], [0, 24.8, 0], BRICK), bx([2, 0.1, 2], [0, 26.0, 0], SOOT),
      bx([0.8, 8, 0.1], [0, 18, 1.64], SOOT),
    ],
  }),
  mk({
    id: 'gz3-kiln-core-shelves', name: 'The Tall Kiln Shelves', site: 'kiln',
    about: 'Core, OPEN 20x6x7: plank shelves of little clay figures (cones with ball heads), pots and balls, as the lore says.',
    tags: ['kiln', 'shelves', 'clay', 'figures', 'pots', 'core'],
    ex: [
      'Rows of little clay figures, all facing the door, each with a thumbprint on its back and the same patient stare.',
      'Saying: they were made before the Long Fence, and every one of them looks a bit like someone you know.',
      'Tip: do not rearrange them. Gnomes who did say the shelves were never the same, and neither were they.',
      'Joke: they are the quietest crowd in the Fencelands, and the only one that agrees with everything you say.',
    ],
    parts: [
      bx([0.6, 7, 5.4], [9.7, 3.5, 0], 'wood-dark', { mirror: true }), bx([20, 7, 0.3], [0, 3.5, -2.8], 'wood'),
      bx([20, 0.4, 6], [0, 1.0, 0], 'wood'), bx([20, 0.4, 6], [0, 3.3, 0], 'wood'), bx([20, 0.4, 6], [0, 5.6, 0], 'wood'), bx([20.4, 0.4, 6.4], [0, 6.8, 0], 'wood-dark'),
      ...figure(-6, 1.2, 0.5), ...figure(-2, 1.2, 0.5), ...figure(2, 1.2, 0.5, 'clay', true), ...figure(6, 1.2, 0.5, 'clay', true),
      ...figure(-6.5, 3.5, 0.5, 'clay-dark'), ...figure(-3, 3.5, 0.5, 'clay-dark'), ...figure(3, 3.5, 0.5, 'terracotta', true), ...figure(6.5, 3.5, 0.5, 'terracotta', true),
      pot(-6, 5.8, 0.5), pot(-2.5, 5.8, 0.5, 'clay-dark'), pot(2.5, 5.8, 0.5, 'terracotta', 0.6, 0.9, true), pot(6, 5.8, 0.5, 'clay', 0.6, 0.9, true),
    ],
  }),

  // ===================================================================== POOL: gz3-glasshouse-wings (14x10x8)
  mk({
    id: 'gz3-glasshouse-wings-1', name: 'Glasshouse Wing: Potting Lean-to', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-wings, OPEN 14x10x8: a brick-backed lean-to with a sloping glass roof, a potting bench and stacked pots.',
    tags: ['wing', 'pool', 'potting', 'lean-to'],
    ex: [
      'A lean-to against a brick wall, with a bench of pots and a glass roof that slopes like a hillside of ice.',
      'Saying: the Tall Ones started everything here in small pots, and moved it out when it got too big for them.',
      'Tip: the bench has spare pots, and sometimes a seed. Gnomes call it stock-taking; the Hatless call it dessert.',
      'Joke: a hundred empty pots and not one full. The Tall Ones were great at finishing and terrible at starting.',
    ],
    parts: [
      bx([13, 0.15, 9], [0, 0.08, 0], 'stone'), bx([14, 8, 0.8], [0, 4, -4.6], BRICK), bx([0.4, 5, 0.4], [6.8, 2.5, 4.8], ALU, { mirror: true }),
      glass([14.4, 0.2, 10.45], [0, 6.5, 0], { rot: [16.7, 0, 0] }), bx([0.3, 0.3, 10.45], [6.8, 6.5, 0], ALU, { rot: [16.7, 0, 0], mirror: true }),
      bx([0.3, 0.3, 10.45], [0, 6.5, 0], ALU, { rot: [16.7, 0, 0] }), bx([14.4, 0.3, 0.3], [0, 5.1, 4.9], ALU),
      bx([12, 0.5, 2.4], [0, 3.0, -3.2], 'wood-light'), bx([0.5, 2.8, 0.5], [5.6, 1.4, -3.2], 'wood', { mirror: true }),
      pot(-4, 3.25, -3.2), pot(-1.5, 3.25, -3.2, 'clay'), pot(1.5, 3.25, -3.2, 'terracotta', 0.7, 1.1, true), pot(4, 3.25, -3.2, 'clay-dark', 0.5, 0.8, true),
      ba(1.4, [-3, 0.58, 2], 'dirt', { scale: [1.4, 0.4, 1] }), pot(3, 0, 2), pot(3, 0.9, 2, 'clay', 0.55, 0.8), sack(-5.5, 3.2),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-wings-2', name: 'Glasshouse Wing: Cold Frame Row', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-wings, OPEN 14x10x8: three low cold frames with propped glass lids, a rain tub and a tall bean wigwam.',
    tags: ['wing', 'pool', 'cold-frame', 'beans'],
    ex: [
      'Three low boxes of soil under tilting glass lids, with a wigwam of canes taller than a barn behind them.',
      'Saying: a lid propped open is a seedling saved, and a lid propped shut is a gnome who knows better.',
      'Tip: the lids are glass, and glass breaks. Lift by the frame, and never by the pane.',
      'Joke: the beans grew up the canes and over the roof. They are the only part of the garden still working.',
    ],
    parts: [
      bx([14, 0.06, 10], [0, 0.03, 0], 'dirt'),
      ...[-4.5, 0, 4.5].flatMap((x): Part[] => [
        bx([4, 1, 2.6], [x, 0.5, -2.5], 'wood-dark'), bx([3.6, 0.2, 2.2], [x, 1.0, -2.5], 'dirt'),
        glass([3.9, 0.12, 2.8], [x, 1.9, -2.5], { rot: [-20, 0, 0] }), ba(0.4, [x, 1.3, -2.5], 'leaf', { scale: [1.4, 0.7, 1] }),
      ]),
      cy(0.1, 0.15, 8.2, [0.45, 4.1, 2.8], 'wood-light', { rot: [0, 0, 6.4], seg: 5, mirror: true }), cy(0.1, 0.15, 8.2, [0, 4.1, 2.35], 'wood-light', { rot: [6.4, 0, 0], seg: 5 }),
      ba(0.7, [0, 2.0, 2.8], 'leaf-dark', { scale: [1, 1.5, 1] }), ba(0.6, [0, 4.5, 2.8], 'leaf', { scale: [1, 1.6, 1] }), ba(0.4, [0, 6.8, 2.8], 'leaf', { scale: [1, 1.4, 1] }),
      cy(1.5, 1.4, 1.5, [5.5, 0.75, 3], 'wood-dark', { seg: 10 }), cy(1.35, 1.35, 0.1, [5.5, 1.45, 3], 'water', { seg: 10 }),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-wings-3', name: 'Glasshouse Wing: Collapsed Panes', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-wings, OPEN 14x10x8: a collapsed wing with broken posts, a fallen roof panel, leaning panes and glass shards on the ground.',
    tags: ['wing', 'pool', 'collapsed', 'broken', 'glass'],
    ex: [
      'The roof of this wing came down in one piece and lies on the ground like a frozen pond, with the shards sprinkled around.',
      'Saying: a broken pane is bad luck for the whole Fencelands. This one is a field of bad luck.',
      'Tip: watch your feet. The shards are thin, and glass remembers every gnome who stepped on it.',
      'Joke: the weeds love it here. Free skylights, and no landlord.',
    ],
    parts: [
      bx([0.4, 8, 0.4], [6.8, 4, -4.8], ALU, { mirror: true }), bx([0.4, 3, 0.4], [6.8, 1.5, 4.8], ALU, { mirror: true }),
      bx([0.4, 4, 0.4], [-2, 0.5, 3], ALU, { rot: [0, 20, 82] }), bx([14, 0.3, 0.3], [0, 7.8, -4.8], ALU, { rot: [0, 0, 4] }),
      glass([6, 5, 0.15], [-3, 2.4, -4.4], { rot: [-18, 0, 0] }), glass([8, 0.2, 5], [1, 0.95, 0.5], { rot: [8, 10, 5] }),
      bx([0.3, 0.3, 6], [0, 1.05, 0.5], ALU, { rot: [8, 10, 5] }),
      glass([0.8, 0.05, 0.5], [-4, 0.05, 3], { rot: [0, 30, 0] }), glass([0.7, 0.05, 0.5], [4.5, 0.05, 2], { rot: [0, -20, 0] }),
      glass([0.9, 0.05, 0.4], [-1, 0.05, -2], { rot: [0, 70, 0] }), glass([0.6, 0.05, 0.6], [5, 0.05, -2.5], { rot: [0, 10, 0] }),
      co(0.5, 1.5, [-5, 0.75, 1], 'leaf-dark', { seg: 5 }), co(0.4, 1.2, [3, 0.6, -3], 'leaf', { seg: 5 }),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-wings-4', name: 'Glasshouse Wing: Vine Corner', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-wings, OPEN 14x10x8: a timber trellis with climbing vines and purple grapes, and a plank bench.',
    tags: ['wing', 'pool', 'vine', 'trellis', 'grapes'],
    ex: [
      'A timber trellis grown thick with vines, with grapes the size of gnome heads hanging in the shade.',
      'Saying: the Tall Ones kept their sweet things under glass, and the sweet things kept growing.',
      'Tip: pick the dark ones. The green ones are sour, and sour grapes make for sour company.',
      'Joke: the vine has taken over the wing, the bench and one very patient gnome.',
    ],
    parts: [
      bx([14, 0.06, 10], [0, 0.03, 0], 'stone'),
      bx([0.4, 8, 0.4], [6.8, 4, -4.8], 'wood-dark', { mirror: true }), bx([14, 0.4, 0.4], [0, 7.8, -4.8], 'wood-dark'),
      bx([14, 0.2, 0.2], [0, 5.5, -4.8], 'wood'), bx([14, 0.2, 0.2], [0, 3.0, -4.8], 'wood'),
      ...[-4.5, 0, 4.5].flatMap((x): Part[] => [
        cy(0.25, 0.25, 7, [x, 3.5, -4.5], 'bark', { seg: 6 }), ba(1.1, [x, 6.2, -4.4], 'leaf-dark', { scale: [1.6, 1, 0.8] }), ba(0.9, [x, 3.4, -4.4], 'leaf', { scale: [1.4, 1, 0.8] }),
      ]),
      ba(0.35, [-4.5, 4.5, -3.8], 'purple'), ba(0.35, [-4.2, 4.2, -3.7], 'purple'), ba(0.35, [0, 5.0, -3.8], 'purple'), ba(0.35, [4.5, 4.6, -3.8], 'purple'),
      bx([5, 0.4, 1.6], [0, 1.5, -1.5], 'wood'), bx([0.4, 1.3, 0.4], [2.3, 0.65, -1.5], 'wood-dark', { mirror: true }),
    ],
  }),

  // ===================================================================== POOL: gz3-glasshouse-vignettes (3x3x2)
  mk({
    id: 'gz3-glasshouse-vignettes-1', name: 'Glasshouse Scene: Toppled Barrow', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-vignettes, vignette 3x3x2: a toppled wheelbarrow with one tomato spilled out of it.',
    tags: ['vignette', 'pool', 'barrow', 'tomato'],
    ex: [
      'A little barrow on its side, with one red tomato rolled out and nobody to say sorry.',
      'Saying: the barrow went over and the tomato went on, as is the way with ripe things.',
      'Tip: a tomato that has been on the ground a day is still a tomato. Wash it and tell no one.',
      'Joke: it was a good barrow once. It was always going to end this way, on its side, next to the evidence.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      bx([1.6, 0.7, 1.2], [-0.2, 0.85, 0], 'iron', { rot: [0, 20, 80] }), cy(0.5, 0.5, 0.2, [0.5, 0.55, 0.8], 'iron-dark', { rot: [0, 0, 90], seg: 8 }),
      bx([0.12, 0.12, 1.4], [-0.8, 0.3, -0.7], 'wood', { rot: [0, 20, 0] }), bx([0.12, 0.12, 1.4], [-0.5, 0.15, -0.9], 'wood', { rot: [0, 20, 0] }),
      ba(0.4, [0.9, 0.4, 0.5], TOMATO), ba(0.1, [0.9, 0.78, 0.5], 'leaf-dark'),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-vignettes-2', name: 'Glasshouse Scene: Gnome-sized Boot', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-vignettes, vignette 3x3x2: a single gnome-sized leather boot left standing in the dirt.',
    tags: ['vignette', 'pool', 'boot', 'leather'],
    ex: [
      'A single boot, leather and laced, standing in the dirt. The other one is not here, and neither is the owner.',
      'Saying: a boot left behind means a gnome who went somewhere in a hurry, or somewhere with no need of boots.',
      'Tip: look inside. There is sometimes a coin, a note, or a very surprised spider.',
      'Joke: it is a good boot. It deserves a better story than this one.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      cy(0.55, 0.6, 1.2, [0, 1.0, -0.3], 'leather'), bx([0.9, 0.5, 1.6], [0, 0.35, 0.3], 'leather'), bx([1.0, 0.15, 1.8], [0, 0.08, 0.3], 'leather-dark'),
      bx([1.0, 0.25, 0.4], [0, 1.65, -0.3], 'leather-dark'), bx([0.5, 0.05, 0.05], [0, 0.75, 0.1], 'cloth'), ba(0.9, [0.5, 0.14, -1.0], 'dirt', { scale: [1.2, 0.15, 0.8] }),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-vignettes-3', name: 'Glasshouse Scene: Cracked Pane', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-vignettes, vignette 3x3x2: a big glass pane lying on the ground with a cracked corner and a bit of frame.',
    tags: ['vignette', 'pool', 'glass', 'pane', 'cracked'],
    ex: [
      'A big pane lying flat on the grass, cracked across one corner like a frozen lake in spring.',
      'Saying: step on a cracked pane and the whole house hears. Step round it and nobody knows.',
      'Tip: the crack points toward where it fell from. Follow it and you will find the missing pieces.',
      'Joke: the pane fell, and the whole Fencelands felt the luck go. Then it picked itself up and went back to work.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      glass([2.6, 0.08, 2.2], [0, 0.05, 0]), bx([0.05, 0.1, 1.8], [0.4, 0.1, 0.1], 'iron-dark', { rot: [0, 25, 0] }), bx([0.05, 0.1, 1.0], [-0.4, 0.1, 0.5], 'iron-dark', { rot: [0, -35, 0] }),
      glass([0.6, 0.06, 0.5], [1.1, 0.1, -0.9], { rot: [0, 30, 4] }), bx([2.8, 0.15, 0.12], [0, 0.1, 1.15], ALU), bx([0.12, 0.15, 2.4], [-1.4, 0.1, 0], ALU),
    ],
  }),
  mk({
    id: 'gz3-glasshouse-vignettes-4', name: 'Glasshouse Scene: Lantern and Bedroll', site: 'glasshouse',
    about: 'Pool gz3-glasshouse-vignettes, vignette 3x3x2: a rolled bedroll and a lantern left by a traveller.',
    tags: ['vignette', 'pool', 'lantern', 'bedroll', 'camp'],
    ex: [
      'A bedroll tied with string and a lantern beside it, cold, with a soft dent in the grass where somebody slept.',
      'Saying: every glass house has a squatter, and every squatter says they were just passing through.',
      'Tip: the lantern is empty, but the bedroll is warm. The owner is not far.',
      'Joke: it is a perfect campsite, if you do not mind the glass, the Hatless, or the dew.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      cy(0.45, 0.45, 2.2, [-0.5, 0.45, 0.2], 'cloth', { rot: [0, 0, 90], seg: 8 }), cy(0.47, 0.47, 0.15, [-0.9, 0.45, 0.2], 'leather', { rot: [0, 0, 90], seg: 8 }),
      cy(0.47, 0.47, 0.15, [0.0, 0.45, 0.2], 'leather', { rot: [0, 0, 90], seg: 8 }),
      cy(0.3, 0.35, 0.1, [0.9, 0.05, -0.6], 'iron-dark', { seg: 6 }), bx([0.45, 0.55, 0.45], [0.9, 0.4, -0.6], 'glass', { alpha: 0.5 }),
      cy(0.3, 0.2, 0.1, [0.9, 0.75, -0.6], 'iron-dark', { seg: 6 }), rg(0.2, 0.04, [0.9, 0.95, -0.6], 'iron-dark', { rot: [0, 0, 0] }), ba(0.1, [0.9, 0.4, -0.6], 'spark'),
    ],
  }),

  // ===================================================================== POOL: gz3-shed-annexes (10x8x6)
  mk({
    id: 'gz3-shed-annexes-1', name: 'Shed Annex: Coal Bunker', site: 'shed',
    about: 'Pool gz3-shed-annexes, OPEN 10x8x6: a timber coal bunker with a propped lid, a heap of black coal and a shovel.',
    tags: ['annex', 'pool', 'coal', 'bunker'],
    ex: [
      'A plank bunker full of black lumps, with a lid propped open and a shovel leaning on the front.',
      'Saying: the Tall Ones burned black stones for warmth, and gnomes learned to burn them for spite.',
      'Tip: coal is heavy and dirty. It also burns hotter than any wood a gnome can carry.',
      'Joke: there is enough coal here to heat the Fencelands, and the person who stacked it is still looking for matches.',
    ],
    parts: [
      bx([10, 2, 0.4], [0, 1, 3.8], 'wood'), bx([10, 4.5, 0.4], [0, 2.25, -3.8], 'wood'), bx([0.4, 4.5, 7.6], [4.8, 2.25, 0], 'wood-dark', { mirror: true }),
      bx([10, 0.2, 7.6], [0, 0.1, 0], 'wood-dark'), bx([10.4, 0.3, 5], [0, 5.35, -1.6], 'wood-light', { rot: [-20, 0, 0] }),
      ba(2.3, [0, 1.85, 0], 0x1d1d22, { scale: [1.9, 0.8, 1.3] }), ba(0.5, [-2, 2.9, 0.5], 0x2c2c33), ba(0.5, [1.5, 3.0, -0.5], 0x2c2c33), ba(0.4, [3.5, 0.4, 4.3], 0x1d1d22),
      cy(0.12, 0.12, 4, [-3.5, 2.2, 4.2], 'wood-light', { rot: [0, 0, 8], seg: 6 }), bx([0.9, 0.9, 0.15], [-3.8, 0.52, 4.4], 'iron', { rot: [0, 0, 8] }),
    ],
  }),
  mk({
    id: 'gz3-shed-annexes-2', name: 'Shed Annex: Sack Lean-to', site: 'shed',
    about: 'Pool gz3-shed-annexes, OPEN 10x8x6: a lean-to roof on posts sheltering stacked sacks and a barrel.',
    tags: ['annex', 'pool', 'sacks', 'lean-to'],
    ex: [
      'A lean-to roof on four posts, sheltering a heap of sacks of something that smells of old earth and mild disappointment.',
      'Saying: keep it dry, keep it dark, and never ask what is in the sack.',
      'Tip: the sacks at the bottom are the oldest. The ones at the top are the most likely to fall.',
      'Joke: forty sacks, thirty-nine of them empty, and one stubborn rat that has never once opened the right one.',
    ],
    parts: [
      bx([0.5, 5.5, 0.5], [4.5, 2.75, 3.5], 'wood-dark', { mirror: true }), bx([0.5, 6, 0.5], [4.5, 3, -3.5], 'wood-dark', { mirror: true }),
      bx([10, 0.3, 8.4], [0, 5.65, 0], FELT, { rot: [-6, 0, 0] }), bx([10, 0.3, 0.3], [0, 5.3, -3.5], 'wood'),
      sack(-3, 1.5), sack(-1.5, 1.5, 20), sack(-2.2, 1.5), sack(-3, -0.5, 30), sack(-1.5, -0.5), sack(-2.5, 0.5),
      ba(0.9, [-2.4, 2.4, 0.5], 'burlap', { scale: [1, 1.1, 0.8] }), cy(1.5, 1.4, 2.6, [3, 1.3, -1.5], 'wood-dark', { seg: 10 }), rg(1.45, 0.1, [3, 1.8, -1.5], 'iron-dark', { rot: [90, 0, 0] }),
    ],
  }),
  mk({
    id: 'gz3-shed-annexes-3', name: 'Shed Annex: Barrow Rack', site: 'shed',
    about: 'Pool gz3-shed-annexes, OPEN 10x8x6: a timber rack holding two wheelbarrows nose-up, with a hanging spade.',
    tags: ['annex', 'pool', 'wheelbarrow', 'rack'],
    ex: [
      'A timber rack holding two barrows nose-up like sleeping beasts, with their wheels turned to the sky.',
      'Saying: a rack of barrows is a rack of hands, if you only have the gnomes to push them.',
      'Tip: take the left one. The wheel on the right squeaks, and a squeak wakes the Hatless.',
      'Joke: the Tall Ones had a place for everything, and then lost the key to the place.',
    ],
    parts: [
      bx([10, 0.06, 8], [0, 0.03, 0], 'dirt'),
      bx([0.5, 6, 0.5], [4, 3, -3], 'wood-dark', { mirror: true }), bx([8.5, 0.5, 0.5], [0, 4.6, -3], 'wood-dark'), bx([8.5, 0.5, 0.5], [0, 2.0, -3], 'wood-dark'),
      ...[-2, 2].flatMap((x): Part[] => [
        bx([1.8, 0.8, 2.4], [x, 3.0, -1.8], 'iron', { rot: [-40, 0, 0] }), cy(0.6, 0.6, 0.3, [x, 2.0, -0.2], 'iron-dark', { rot: [0, 0, 90], seg: 8 }),
        bx([0.15, 0.15, 3], [x - 0.7, 1.6, -3.8], 'wood', { rot: [20, 0, 0] }), bx([0.15, 0.15, 3], [x + 0.7, 1.6, -3.8], 'wood', { rot: [20, 0, 0] }),
      ]),
      cy(0.12, 0.12, 4, [0, 3.2, -2.4], 'wood-light', { seg: 6 }), bx([1.1, 1.4, 0.15], [0, 1.0, -2.4], 'steel'),
    ],
  }),
  mk({
    id: 'gz3-shed-annexes-4', name: 'Shed Annex: Compost Bin', site: 'shed',
    about: 'Pool gz3-shed-annexes, OPEN 10x8x6: a slatted square compost bin with a rotting heap and a fork stuck in it.',
    tags: ['annex', 'pool', 'compost', 'bin'],
    ex: [
      'A square bin of slats, brimming with something brown and warm that is never quite what it was last week.',
      'Saying: the Tall Ones put their leftovers here, and the leftovers turned into the good dirt the glasshouse still grows in.',
      'Tip: the heap is warm in the middle. Good for hands, bad for noses.',
      'Joke: the only thing that grows faster than the pile is the number of gnomes who say they will turn it tomorrow.',
    ],
    parts: [
      bx([10, 0.06, 8], [0, 0.03, 0], 'dirt'),
      ...[0.4, 1.4, 2.4, 3.4].map((y) => bx([6, 0.7, 0.2], [0, y, 3], 'wood-dark')), ...[0.4, 1.4, 2.4, 3.4].map((y) => bx([6, 0.7, 0.2], [0, y, -3], 'wood-dark')),
      ...[0.4, 1.4, 2.4, 3.4].map((y) => bx([0.2, 0.7, 6], [3, y, 0], 'wood-dark', { mirror: true })),
      bx([0.5, 4, 0.5], [3, 2, 3], 'wood', { mirror: true }), bx([0.5, 4, 0.5], [3, 2, -3], 'wood', { mirror: true }),
      ba(2.7, [0, 2.4, 0], 'dirt', { scale: [1.1, 0.8, 1.1] }), ba(0.9, [1, 4.1, 0], 'leaf-dark', { scale: [1.2, 0.5, 1] }),
      cy(0.1, 0.1, 5, [-1, 4.2, 0.5], 'wood-light', { rot: [0, 0, -10], seg: 6 }), bx([1.4, 0.2, 0.2], [-1.4, 2.0, 0.5], 'iron'),
    ],
  }),

  // ===================================================================== POOL: gz3-shed-vignettes (3x3x2)
  mk({
    id: 'gz3-shed-vignettes-1', name: 'Shed Scene: Nail-sack Heap', site: 'shed',
    about: 'Pool gz3-shed-vignettes, vignette 3x3x2: a slumped burlap sack with a spill of iron nails around it.',
    tags: ['vignette', 'pool', 'nails', 'sack'],
    ex: [
      'A slumped sack, split down one side, with a heap of iron nails fanned out like a spilled treasure.',
      'Saying: a nail is a small spear, and a heap of nails is a very small army.',
      'Tip: scrap steel is scrap steel. Gather it in a cloth, not a pocket.',
      'Joke: a hundred nails and not one hammer. This is the origin of every gnome argument about carpentry.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      ba(0.8, [-0.4, 0.8, -0.5], 'burlap', { scale: [1, 1.0, 0.8] }), ba(0.8, [-0.6, 0.5, 0.5], 'burlap', { scale: [1.1, 0.6, 0.8] }),
      ba(0.8, [0.6, 0.2, 0.4], 'iron', { scale: [1.4, 0.25, 1.1] }),
      ...[[0.3, 0.1], [0.8, 0.5], [1.0, 0.0], [0.6, 0.9], [0.9, -0.6]].map(([x, z], i): Part => cy(0.05, 0.05, 0.7, [x, 0.3, z], 'iron-dark', { rot: [80, i * 40, 0], seg: 4 })),
    ],
  }),
  mk({
    id: 'gz3-shed-vignettes-2', name: 'Shed Scene: Spade in the Ground', site: 'shed',
    about: 'Pool gz3-shed-vignettes, vignette 3x3x2: a spade driven into a mound of dirt, handle up, leaning slightly.',
    tags: ['vignette', 'pool', 'spade', 'dirt'],
    ex: [
      'A spade stuck upright in a small mound of turned earth, as if the digger had gone for lunch and not come back.',
      'Saying: a spade in the ground is a claim, and a spade in the hand is a threat.',
      'Tip: pull it out slowly. Whatever the digger found is still down there, and it is not shy.',
      'Joke: it has the best view in the whole Shed, and it has never had a break.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      ba(1.2, [0, 0.37, 0], 'dirt', { scale: [1.2, 0.3, 1.1] }), cy(0.1, 0.1, 1.8, [0, 1.1, 0], 'wood-light', { rot: [0, 0, 6], seg: 6 }),
      bx([0.7, 0.2, 0.2], [-0.2, 2.0, 0], 'wood-light', { rot: [0, 0, 6] }), bx([0.7, 0.9, 0.1], [0.05, 0.5, 0], 'steel', { rot: [0, 0, 6] }),
      ba(0.3, [0.9, 0.2, 0.5], 'dirt', { scale: [1, 0.5, 1] }),
    ],
  }),
  mk({
    id: 'gz3-shed-vignettes-3', name: 'Shed Scene: Camp Stool and Lantern', site: 'shed',
    about: 'Pool gz3-shed-vignettes, vignette 3x3x2: a three-legged camp stool with a lantern beside it.',
    tags: ['vignette', 'pool', 'stool', 'lantern', 'camp'],
    ex: [
      'A three-legged stool with a worn cloth seat, and a lantern on the ground beside it. Somebody keeps watch here.',
      'Saying: a gnome on a stool is a sentry, and a sentry on a stool is a gnome who stopped trying.',
      'Tip: the lantern is the last thing lit and the first thing seen. Move it, or move yourself.',
      'Joke: the stool has three legs and the lantern has none, and the lantern is the one still standing.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      cy(0.6, 0.6, 0.12, [-0.5, 0.85, 0], 'cloth', { seg: 8 }),
      cy(0.07, 0.07, 0.85, [-0.5, 0.42, 0.4], 'wood', { rot: [-15, 0, 0], seg: 5 }), cy(0.07, 0.07, 0.85, [-0.9, 0.42, -0.3], 'wood', { rot: [10, 0, 15], seg: 5 }),
      cy(0.07, 0.07, 0.85, [-0.1, 0.42, -0.3], 'wood', { rot: [10, 0, -15], seg: 5 }),
      cy(0.3, 0.35, 0.1, [0.9, 0.05, 0.3], 'iron-dark', { seg: 6 }), bx([0.45, 0.55, 0.45], [0.9, 0.4, 0.3], 'glass', { alpha: 0.5 }),
      cy(0.3, 0.2, 0.1, [0.9, 0.75, 0.3], 'iron-dark', { seg: 6 }), ba(0.1, [0.9, 0.4, 0.3], 'spark'),
    ],
  }),
  mk({
    id: 'gz3-shed-vignettes-4', name: 'Shed Scene: Scattered Toolbox', site: 'shed',
    about: 'Pool gz3-shed-vignettes, vignette 3x3x2: a tipped metal toolbox with its lid open and spanners, a hammer and a screwdriver spilled out.',
    tags: ['vignette', 'pool', 'toolbox', 'tools'],
    ex: [
      'A red metal toolbox lying on its side, lid open, with spanners and a hammer spilled across the floor like a lost argument.',
      'Saying: a Tall toolbox holds the whole day\'s work, and every gnome in the Shed has had a go at it.',
      'Tip: take the spanners, leave the box. The box is what the owner will come back for.',
      'Joke: it is a toolbox with no tools in it, which is a lunchbox.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      bx([1.6, 0.8, 0.9], [-0.4, 0.6, -0.3], 'red', { rot: [0, 15, 12] }), bx([1.6, 0.1, 0.9], [-0.5, 0.9, -0.9], 'iron-dark', { rot: [60, 15, 0] }),
      bx([0.2, 0.2, 0.9], [-0.4, 0.95, -0.3], 'iron-dark'), bx([1.0, 0.08, 0.2], [0.9, 0.05, 0.6], 'steel', { rot: [0, 40, 0] }),
      bx([0.8, 0.08, 0.15], [0.2, 0.05, 0.9], 'steel', { rot: [0, -20, 0] }), bx([0.6, 0.1, 0.1], [1.0, 0.1, -0.4], 'wood', { rot: [0, 70, 0] }),
      bx([0.35, 0.3, 0.3], [1.35, 0.15, -0.6], 'iron'),
    ],
  }),

  // ===================================================================== POOL: gz3-water-butt-annexes (8x8x5)
  mk({
    id: 'gz3-water-butt-annexes-1', name: 'Butt Annex: Second Small Butt', site: 'water-butt',
    about: 'Pool gz3-water-butt-annexes, OPEN 8x8x5: a smaller green barrel on a brick plinth with a lid and a little tap.',
    tags: ['annex', 'pool', 'butt', 'barrel'],
    ex: [
      'A smaller green barrel on bricks, a cousin to the great Butt, with a tap at the front and a lid dented by weather.',
      'Saying: the little butt is the first to dry and the first to freeze, and the first to be forgiven for it.',
      'Tip: it is not connected to anything. Fill it yourself, or it will stay as empty as a promise.',
      'Joke: a small butt, a big opinion about the weather, and no one to share it with.',
    ],
    parts: [
      bx([8, 0.06, 8], [0, 0.03, 0], 'stone'),
      bx([5, 0.8, 5], [0, 0.4, 0], BRICK), cy(2.3, 2.5, 3.6, [0, 2.6, 0], PLASTIC), cy(2.5, 2.5, 0.4, [0, 4.6, 0], PLASTIC_D),
      rg(2.55, 0.2, [0, 1.9, 0], PLASTIC_D, { rot: [90, 0, 0] }), rg(2.45, 0.2, [0, 3.4, 0], PLASTIC_D, { rot: [90, 0, 0] }),
      cy(0.3, 0.3, 1.0, [0, 1.4, 2.8], 'brass', { rot: [90, 0, 0], seg: 6 }), bx([0.8, 0.2, 0.2], [0, 1.9, 2.5], 'brass'), ba(0.12, [0, 1.0, 3.3], 'water'),
      bx([2, 0.15, 2], [0, 0.08, 3.2], 'stone'),
    ],
  }),
  mk({
    id: 'gz3-water-butt-annexes-2', name: 'Butt Annex: Standpipe', site: 'water-butt',
    about: 'Pool gz3-water-butt-annexes, OPEN 8x8x5: a free-standing standpipe with a wheel valve on a concrete block and a drain grate.',
    tags: ['annex', 'pool', 'standpipe', 'valve'],
    ex: [
      'An iron pipe with a wheel on top, rising from a block of grey stone. It gurgles when nobody is near.',
      'Saying: it is a second spring, the one the Tall Ones planted in the ground in case the first one failed.',
      'Tip: give the wheel a quarter turn. Anything more, and the pipe will argue with you for the rest of the day.',
      'Joke: it has been dripping since before the Fence, and it is still the most reliable thing in the region.',
    ],
    parts: [
      bx([8, 0.06, 8], [0, 0.03, 0], 'stone'),
      bx([3, 0.8, 3], [0, 0.4, 0], 'stone'), cy(0.5, 0.6, 3.4, [0, 2.5, 0], 'iron'), cy(0.7, 0.7, 0.5, [0, 4.4, 0], 'iron-dark'),
      rg(1.0, 0.15, [0, 4.8, 0], 'brass', { rot: [90, 0, 0] }), bx([2, 0.25, 0.25], [0, 4.8, 0], 'brass'), bx([0.25, 0.25, 2], [0, 4.8, 0], 'brass'),
      cy(0.3, 0.3, 1.3, [0, 3, 1.1], 'iron', { rot: [90, 0, 0], seg: 6 }), bx([2.6, 0.1, 2], [0, 0.05, 2.4], 'iron-dark'), ba(0.2, [0, 2.4, 1.8], 'water'),
    ],
  }),
  mk({
    id: 'gz3-water-butt-annexes-3', name: 'Butt Annex: Watering Can Rack', site: 'water-butt',
    about: 'Pool gz3-water-butt-annexes, OPEN 8x8x5: a timber rack of three upturned watering cans.',
    tags: ['annex', 'pool', 'watering-can', 'rack'],
    ex: [
      'A timber rack of three upturned watering cans, each with a long nose and a rose like a sieve. Water drips from the last one.',
      'Saying: the Tall Ones had a can for every plant, and every plant was a little different.',
      'Tip: the green one leaks, the blue one is heavy, and the red one is the only one worth the trip.',
      'Joke: a rack for watering cans, in a place that has never run dry. Planning for success is not a Tall virtue.',
    ],
    parts: [
      bx([8, 0.06, 8], [0, 0.03, 0], 'dirt'),
      bx([0.5, 5, 0.5], [3.5, 2.5, -2], 'wood-dark', { mirror: true }), bx([7.5, 0.4, 0.5], [0, 3.5, -2], 'wood-dark'), bx([7.5, 0.4, 0.5], [0, 1.4, -2], 'wood-dark'),
      ...[[-2.4, 'green'], [0, 'blue'], [2.4, 'red']].flatMap(([x, c]): Part[] => [
        cy(0.9, 0.8, 1.6, [x as number, 2.6, -1.2], c as C, { seg: 8 }), cy(0.15, 0.2, 1.8, [x as number, 3.0, -0.2], c as C, { rot: [60, 0, 0], seg: 5 }),
        rg(0.55, 0.1, [x as number, 3.0, -1.9], c as C, { rot: [0, 90, 0] }),
      ]),
      ba(0.12, [2.4, 0.4, 0.8], 'water'),
    ],
  }),
  mk({
    id: 'gz3-water-butt-annexes-4', name: 'Butt Annex: Reed Marsh Patch', site: 'water-butt',
    about: 'Pool gz3-water-butt-annexes, OPEN 8x8x5: a small marsh patch where the overflow collects, with reeds, cattails and shallow water.',
    tags: ['annex', 'pool', 'reeds', 'marsh'],
    ex: [
      'A patch of shallow water and mud where the overflow pools, thick with reeds taller than a barn and cattails like torches.',
      'Saying: wherever water leaks, something grows, and wherever something grows, someone hides.',
      'Tip: the mud is deeper than it looks. Feel the ground with a stick before the foot.',
      'Joke: a swamp this size ought to have a name, and a mayor. It has frogs, and they are not helping.',
    ],
    parts: [
      bx([8, 0.06, 8], [0, 0.03, 0], 'dirt'),
      cy(3.2, 3.4, 0.15, [0, 0.08, 0], 'dirt', { seg: 10 }), cy(2.6, 2.6, 0.12, [0, 0.12, 0], 'water', { seg: 10, alpha: 0.7 }),
      ...[[-2, -1.5, 4.5], [-1.2, -2.2, 3.6], [2.2, -1.0, 4.8], [1.5, 1.8, 3.4], [-2.3, 1.3, 3.0], [0.2, -0.3, 4.0], [3, 1, 3.2]].map(([x, z, h]): Part =>
        co(0.35, h, [x, h / 2, z], 'leaf-dark', { seg: 4 })),
      cy(0.08, 0.08, 3.4, [-0.8, 1.7, 1.2], 'leaf', { seg: 4 }), cy(0.2, 0.2, 0.8, [-0.8, 3.6, 1.2], 'bark', { seg: 6 }),
      cy(0.08, 0.08, 3.0, [1.2, 1.5, -1.8], 'leaf', { seg: 4 }), cy(0.2, 0.2, 0.7, [1.2, 3.3, -1.8], 'bark', { seg: 6 }),
      ba(0.4, [0.5, 0.3, 1.8], 'moss', { scale: [1.4, 0.4, 1] }),
    ],
  }),

  // ===================================================================== POOL: gz3-kiln-wings (14x10x8)
  mk({
    id: 'gz3-kiln-wings-1', name: 'Kiln Wing: Drying Shed', site: 'kiln',
    about: 'Pool gz3-kiln-wings, OPEN 14x10x8: a roofed timber frame with plank racks of unfired pots drying.',
    tags: ['wing', 'pool', 'drying', 'racks', 'pots'],
    ex: [
      'A roof on posts with racks of grey, unfired pots, each waiting for fire and none of them in a hurry.',
      'Saying: a pot dried slow is a pot fired well, and a gnome in a hurry is a gnome with a hole in him.',
      'Tip: do not touch them. Wet clay keeps your fingerprint, and a fingerprint tells whose pot it was.',
      'Joke: they are cooler than the kiln, drier than the well, and more patient than any gnome in the Fencelands.',
    ],
    parts: [
      bx([0.5, 8, 0.5], [6.5, 4, 4.5], 'wood-dark', { mirror: true }), bx([0.5, 8, 0.5], [6.5, 4, -4.5], 'wood-dark', { mirror: true }),
      bx([14.4, 0.4, 10], [0, 7.8, 0], 'straw', { rot: [-5, 0, 0] }), bx([13, 0.3, 2.4], [0, 1.8, -3.5], 'wood'), bx([13, 0.3, 2.4], [0, 3.8, -3.5], 'wood'),
      bx([13, 0.3, 2.4], [0, 5.8, -3.5], 'wood'), bx([0.4, 6, 0.4], [6.3, 3, -3.5], 'wood', { mirror: true }),
      ...[-5, -2.5, 0, 2.5, 5].map((x) => pot(x, 2.0, -3.5, 'clay', 0.7, 1.1)), ...[-4, -1, 2, 5].map((x) => pot(x, 4.0, -3.5, 'terracotta', 0.7, 1.1)),
      pot(-3, 6.0, -3.5, 'clay-dark', 0.7, 1.1), pot(2, 6.0, -3.5, 'terracotta', 0.7, 1.1), pot(-4, 0, 2.5, 'clay', 1.0, 1.6), pot(3, 0, 3, 'terracotta', 0.9, 1.4),
    ],
  }),
  mk({
    id: 'gz3-kiln-wings-2', name: 'Kiln Wing: Clay Pit', site: 'kiln',
    about: 'Pool gz3-kiln-wings, OPEN 14x10x8: a ringed clay pit with a pool of slip, a spade and a barrow, and a drying board.',
    tags: ['wing', 'pool', 'clay', 'pit'],
    ex: [
      'A wide pit rimmed with dug earth, filled with orange-grey clay and a puddle of slip that sucks at your boots.',
      'Saying: the kiln does not make gnomes, only the clay does, and the clay has been here a long time.',
      'Tip: the best clay is under the wet. Dig slow, and keep your feet on the rim.',
      'Joke: a pit that is mostly mud, with a barrow in it. Even the Hatless find it undignified.',
    ],
    parts: [
      cy(4.9, 5.2, 0.4, [0, 0.2, 0], 'dirt', { seg: 14 }), cy(4.0, 4.0, 0.3, [0, 0.3, 0], 'clay', { seg: 14 }), cy(2.2, 2.2, 0.12, [-0.5, 0.4, 0.5], 'clay-dark', { seg: 10, alpha: 0.85 }),
      ba(1.5, [4.8, 0.75, -2], 'dirt', { scale: [1.5, 0.5, 1] }), ba(1.2, [-5, 0.6, 1.5], 'dirt', { scale: [1.5, 0.5, 1] }),
      cy(0.1, 0.1, 4, [3.5, 2.4, 3.8], 'wood-light', { rot: [0, 0, 12], seg: 6 }), bx([1, 1.2, 0.15], [3.1, 0.7, 3.8], 'steel', { rot: [0, 0, 12] }),
      bx([1.8, 0.8, 2.4], [-4.5, 1.0, -3], 'iron', { rot: [0, 20, 0] }), cy(0.6, 0.6, 0.3, [-4.1, 0.6, -1.4], 'iron-dark', { rot: [0, 20, 90], seg: 8 }),
      bx([6, 0.3, 1.6], [0, 0.3, -4.5], 'wood'), bx([0.4, 8, 0.4], [-6.5, 4, -4.5], 'wood-dark'), bx([3, 0.3, 0.3], [-5, 7.6, -4.5], 'wood-dark'), pot(-1, 0.45, -4.5, 'clay-dark', 0.5, 0.7), pot(1.5, 0.45, -4.5, 'clay', 0.5, 0.7),
    ],
  }),
  mk({
    id: 'gz3-kiln-wings-3', name: 'Kiln Wing: Wood Stack Lean-to', site: 'kiln',
    about: 'Pool gz3-kiln-wings, OPEN 14x10x8: a sloped roof over a tall stack of split logs, with a chopping block and an axe.',
    tags: ['wing', 'pool', 'wood', 'stack', 'logs'],
    ex: [
      'A lean-to roof over a stack of split logs, stacked as neat as a wall and nearly as tall as the roof.',
      'Saying: a kiln is as hungry as the woodpile is high, and a woodpile is as safe as the man who guards it.',
      'Tip: the dry logs are on top. The wet ones at the bottom will only make smoke.',
      'Joke: a pile of wood the size of a house, and a block with an axe in it. Someone started this job very bravely.',
    ],
    parts: [
      bx([14, 8, 0.8], [0, 4, -4.6], 'wood-dark'), bx([0.5, 5, 0.5], [6.8, 2.5, 4.8], 'wood-dark', { mirror: true }),
      bx([14.4, 0.4, 10.4], [0, 6.6, 0], 'straw', { rot: [14, 0, 0] }),
      ...[0.5, 1.5, 2.5, 3.5, 4.5].flatMap((y, i): Part[] => [-5, -3, -1, 1, 3, 5].filter((_, j) => (i + j) % 7 !== 6).map((x): Part => cy(0.45, 0.45, 3.2, [x, y, -2.5], i % 2 ? 'wood' : 'wood-light', { rot: [90, 0, 0], seg: 6 }))).slice(0, 20),
      cy(0.8, 0.8, 1.2, [3.5, 0.6, 3.2], 'wood-dark', { seg: 8 }), cy(0.07, 0.07, 2.2, [3.7, 2.0, 3.2], 'wood-light', { rot: [0, 0, 20], seg: 5 }), bx([0.8, 0.5, 0.1], [3.2, 1.5, 3.2], 'steel'),
    ],
  }),
  mk({
    id: 'gz3-kiln-wings-4', name: 'Kiln Wing: Ruined Annex', site: 'kiln',
    about: 'Pool gz3-kiln-wings, OPEN 14x10x8: two broken brick walls, a fallen lintel and a heap of rubble where a wing once stood.',
    tags: ['wing', 'pool', 'ruin', 'brick', 'rubble'],
    ex: [
      'Two broken brick walls, a lintel on the ground, and a heap of rubble where a firing room once stood.',
      'Saying: the kiln has outlived every room built to serve it, and it will outlive this one.',
      'Tip: watch the wall that leans. It has leaned for a century, and it still has not fallen.',
      'Joke: a ruin, a rubble heap, and a very tidy rat. Someone is still holding the lease.',
    ],
    parts: [
      bx([14, 6, 0.8], [0, 3, -4.6], BRICK), bx([6, 2, 0.8], [-4, 7.0, -4.6], BRICK_D), bx([0.8, 4, 6], [-6.6, 2, 0.5], BRICK_D),
      bx([0.8, 8, 1.4], [6.6, 4, -3.8], BRICK), bx([5, 0.7, 0.9], [2.5, 0.55, 2], BRICK_D, { rot: [0, 25, 4] }),
      ba(2.0, [-2, 1.0, 1.5], BRICK, { scale: [1.8, 0.5, 1.2] }), ba(1.1, [3.5, 0.55, -1], 'stone-dark', { scale: [1.4, 0.5, 1] }),
      bx([0.8, 0.5, 0.4], [0.5, 0.55, 3.8], BRICK), bx([0.8, 0.4, 0.4], [1.5, 0.2, 4.1], BRICK_D, { rot: [0, 40, 0] }), ba(0.6, [-5, 0.3, 3.5], 'moss', { scale: [1.5, 0.4, 1] }),
    ],
  }),

  // ===================================================================== POOL: gz3-kiln-vignettes (3x3x2)
  mk({
    id: 'gz3-kiln-vignettes-1', name: 'Kiln Scene: Fired Pot with a Note', site: 'kiln',
    about: 'Pool gz3-kiln-vignettes, vignette 3x3x2: a fired terracotta pot with a folded note tucked under its rim.',
    tags: ['vignette', 'pool', 'pot', 'note'],
    ex: [
      'A fired pot, glazed on one side, with a folded scrap of paper under the rim. Nobody has dared to read it.',
      'Saying: a pot with a note is a pot that remembers, and a note that is read is a promise kept.',
      'Tip: read the note. It is probably an order for something that will never be made.',
      'Joke: it says "return when fired". The pot is fired. The returning is the hard part.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      cy(0.9, 0.6, 1.4, [0, 0.7, 0], 'terracotta', { seg: 10 }), rg(0.9, 0.12, [0, 1.4, 0], 'clay-dark', { rot: [90, 0, 0] }), cy(0.6, 0.6, 0.1, [0, 0.8, 0.7], 'glaze-blue', { rot: [90, 0, 0], seg: 8, scale: [1, 0.9, 1] }),
      bx([0.6, 0.05, 0.8], [0.9, 0.03, 0.7], 'paper', { rot: [0, 25, 0] }), ba(0.4, [-1.0, 0.15, -0.8], 'ink', { scale: [1.2, 0.3, 1] }),
    ],
  }),
  mk({
    id: 'gz3-kiln-vignettes-2', name: 'Kiln Scene: Figures in a Ring', site: 'kiln',
    about: 'Pool gz3-kiln-vignettes, vignette 3x3x2: six little clay figures standing in a ring, facing in.',
    tags: ['vignette', 'pool', 'figures', 'clay', 'ring'],
    ex: [
      'Six little clay figures in a ring, all facing in, each with one arm raised as if to say something to the middle.',
      'Saying: they are waiting for the seventh, and the seventh is the one who comes through the door.',
      'Tip: step inside the ring only if you mean it. They remember who stood in the middle.',
      'Joke: six clay gnomes in a circle, saying nothing. The best committee in the Fencelands.',
    ],
    parts: [
      ...[0, 60, 120, 180, 240, 300].flatMap((a, i): Part[] => {
        const x = Math.sin((a * Math.PI) / 180) * 1.0; const z = Math.cos((a * Math.PI) / 180) * 1.0;
        return [co(0.3, 0.9, [x, 0.45, z], i % 2 ? 'clay' : 'terracotta', { seg: 6 }), ba(0.22, [x, 1.0, z], i % 2 ? 'clay' : 'terracotta', { seg: 6 })];
      }),
      cy(1.4, 1.4, 0.05, [0, 0.03, 0], 'ink', { seg: 14, alpha: 0.3 }),
    ],
  }),
  mk({
    id: 'gz3-kiln-vignettes-3', name: 'Kiln Scene: Cracked Saggar', site: 'kiln',
    about: 'Pool gz3-kiln-vignettes, vignette 3x3x2: a clay saggar (a firing box) split by a crack, with shards beside it.',
    tags: ['vignette', 'pool', 'saggar', 'cracked'],
    ex: [
      'A round clay box split down one side, with the pieces lying where they fell. It looks like a giant biscuit that went wrong.',
      'Saying: goblins say it is where the cracked ones go, and they say it very quietly.',
      'Tip: a cracked saggar is a good saggar, once. Take the pieces, leave the sadness.',
      'Joke: it spent years protecting a pot from the fire and cracked the moment the fire was out.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      cy(1.1, 1.2, 1.4, [0, 0.7, 0], 'clay-dark', { seg: 10 }), cy(0.9, 0.9, 0.1, [0, 1.42, 0], SOOT, { seg: 10 }),
      bx([0.08, 1.4, 0.1], [0.5, 0.75, 1.0], SOOT, { rot: [0, 0, 8] }), bx([0.9, 0.5, 0.5], [1.1, 0.33, 0.4], 'clay-dark', { rot: [0, 30, 10] }),
      bx([0.6, 0.3, 0.3], [-1.0, 0.15, 0.9], 'clay', { rot: [0, -20, 0] }),
    ],
  }),
  mk({
    id: 'gz3-kiln-vignettes-4', name: 'Kiln Scene: Pot Shrine', site: 'kiln',
    about: 'Pool gz3-kiln-vignettes, vignette 3x3x2: a small shrine of stacked pots with a candle stub on top.',
    tags: ['vignette', 'pool', 'shrine', 'pots', 'candle'],
    ex: [
      'A little stack of pots, three at the bottom, two in the middle, one at the top, and a candle stub in the last.',
      'Saying: gnomes leave a pot for every gnome they remember, and the shrine keeps the count.',
      'Tip: do not move the stack. It balances better than it looks, and it means more than it says.',
      'Joke: it is the only shrine in the Fencelands that is built entirely out of leftovers and affection.',
    ],
    parts: [
      bx([3, 0.06, 3], [0, 0.03, 0], 'dirt'),
      pot(-0.7, 0, 0, 'clay', 0.55, 0.8), pot(0, 0, 0.1, 'terracotta', 0.55, 0.8), pot(0.7, 0, 0, 'clay-dark', 0.55, 0.8),
      pot(-0.35, 0.8, 0.05, 'terracotta', 0.5, 0.7), pot(0.35, 0.8, 0.05, 'clay', 0.5, 0.7), cy(0.1, 0.1, 0.35, [0, 1.65, 0.05], 'wax', { seg: 6 }), ba(0.07, [0, 1.95, 0.05], 'flame', { glow: true, scale: [1, 1.6, 1] }),
    ],
  }),
];
