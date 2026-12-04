// Gnome Theft Auto (FX14, the east): the campus and Anthill kit (the gate arch, the Clod's turnstile and posters, the
// quad's games and rugs, the mound's vents and grit). Filled by FX14 epic A.
import type { Part, PrefabDef } from '../types';

const RAD = 180 / Math.PI;

/** A thin box lying in the ground plane from (ax, az) to (bx, bz) at height y, `t` thick: a frame tube, an arm. */
function bar(ax: number, az: number, bx: number, bz: number, y: number, t: number, c: Part['c'], name?: string): Part {
  const len = Math.hypot(bx - ax, bz - az);
  const part: Part = {
    s: 'box', d: [len, t, t], at: [(ax + bx) / 2, y, (az + bz) / 2], rot: [0, -Math.atan2(bz - az, bx - ax) * RAD, 0], c,
  };
  if (name) part.name = name;
  return part;
}

// Rootwell's college colours: red 0xb02a2a, gold 0xd4af37.
const GOLD = 0xd4af37;
const COLLEGE_RED = 0xb02a2a;
const GLASS_DARK = 0x1b2430;

// A three-armed turnstile at (cx, cz): a pedestal, a hub head and three arms 120 degrees apart at waist height.
function turnstile(cx: number): Part[] {
  const parts: Part[] = [
    { s: 'box', d: [0.2, 0.95, 0.2], at: [cx, 0.475, 0], c: 'iron-dark' },                // pedestal
    { s: 'cyl', d: [0.09, 0.09, 0.16], at: [cx, 1.02, 0], c: 'iron', seg: 8 },            // hub head
    { s: 'ball', d: [0.07], at: [cx, 1.13, 0], c: GOLD, seg: 6 },                         // hub cap
  ];
  for (const a of [0, 120, 240]) {
    const r = (a * Math.PI) / 180;
    parts.push(bar(cx + Math.cos(r) * 0.09, Math.sin(r) * 0.09, cx + Math.cos(r) * 0.5, Math.sin(r) * 0.5, 1.02, 0.045, 'iron'));
  }
  return parts;
}

// One sash window on a flat wall, centred on x: sill, frame, dark glass, meeting rail, muntin, lintel (all within z 0..0.12).
function sash(x: number): Part[] {
  return [
    { s: 'box', d: [1.3, 0.1, 0.12], at: [x, 0.05, 0.06], c: 'stone' },                      // sill
    { s: 'box', d: [1.0, 1.55, 0.06], at: [x, 0.875, 0.03], c: 'white' },                    // frame
    { s: 'box', d: [0.8, 1.3, 0.04], at: [x, 0.875, 0.07], c: GLASS_DARK, name: 'window' },  // glass
    { s: 'box', d: [0.8, 0.04, 0.04], at: [x, 0.95, 0.1], c: 'white' },                      // meeting rail
    { s: 'box', d: [0.03, 1.3, 0.04], at: [x, 0.875, 0.1], c: 'white' },                     // muntin
    { s: 'box', d: [1.3, 0.14, 0.12], at: [x, 1.73, 0.06], c: 'stone' },                     // lintel
  ];
}

export const GTA_EAST_KIT: readonly PrefabDef[] = [
  {
    id: 'rootwell-gate-arch', name: 'Rootwell Gate Arch', category: 'prop', uses: ['place'],
    tags: ['gate', 'arch', 'iron', 'wrought', 'sign', 'entrance', 'rootwell', 'campus', 'gta'], emoji: [],
    footprint: { r: 0.05, h: 6.4 },
    about: 'Gnome Theft Auto: the Rootwell gate arch. Two slim wrought-iron posts at x +-5.0 (just inside the 1.2 m stone pillars at +-5.5) joined by two rails and a stepped, scrolled top; a blank black name board (part "name-board", 6.4 x 0.9, centre y 5.0, faces at z +-0.06) for gold letters. Life-size metres, about 10.3 wide x 6.5 tall. Thin parts only, nothing in the drive.',
    examine: [
      'A wrought-iron arch over the drive, all curls and spear tips, with a long black board across the middle waiting for its name.',
      'Saying: a university is only as good as its front gate, which is why Rootwell spent the whole budget on this one.',
      'Tip: the gap between the posts is exactly one delivery lorry wide. The Dean measured. Twice. Then billed the lorry.',
      'Joke: the arch is very welcoming. The padlock on the pedestrian gate is less so.',
      'The finial on top is real gold leaf. The maintenance gnome says it is also the only thing on campus that is never late.',
    ],
    parts: [
      { s: 'box', d: [0.16, 5.2, 0.16], at: [5, 2.6, 0], c: 'iron-dark', mirror: true },          // post
      { s: 'box', d: [0.3, 0.3, 0.3], at: [5, 0.15, 0], c: 'iron-dark', mirror: true },           // post foot
      { s: 'ball', d: [0.12], at: [5, 5.3, 0], c: GOLD, seg: 6, mirror: true },                   // post cap
      { s: 'cone', d: [0.07, 0.34], at: [5, 5.59, 0], c: GOLD, seg: 6, mirror: true },           // post spear
      { s: 'box', d: [10, 0.1, 0.1], at: [0, 4.5, 0], c: 'iron-dark' },                           // lower rail
      { s: 'box', d: [10, 0.12, 0.1], at: [0, 5.55, 0], c: 'iron-dark' },                         // top rail
      { s: 'box', d: [0.05, 1.0, 0.05], at: [3.5, 5.0, 0], c: 'iron-dark', mirror: true },        // upright bar
      { s: 'box', d: [0.05, 1.0, 0.05], at: [4.6, 5.0, 0], c: 'iron-dark', mirror: true },        // upright bar
      { s: 'ring', d: [0.4, 0.03], at: [4.05, 5.0, 0], c: 'iron-dark', seg: 8, mirror: true },    // scroll
      { s: 'ring', d: [0.2, 0.025], at: [4.05, 5.0, 0], c: GOLD, seg: 8, mirror: true },          // scroll eye
      { s: 'box', d: [6.4, 0.9, 0.12], at: [0, 5.0, 0], c: 'black', name: 'name-board' },         // name board
      { s: 'box', d: [6.4, 0.1, 0.1], at: [0, 5.95, 0], c: 'iron-dark' },                         // stepped top rail
      { s: 'box', d: [0.05, 0.4, 0.05], at: [3.2, 5.75, 0], c: 'iron-dark', mirror: true },       // step riser
      { s: 'ring', d: [0.14, 0.02], at: [0.9, 5.75, 0], c: 'iron-dark', seg: 8, mirror: true },   // crest scroll
      { s: 'ring', d: [0.14, 0.02], at: [2.1, 5.75, 0], c: 'iron-dark', seg: 8, mirror: true },   // crest scroll
      { s: 'cone', d: [0.06, 0.28], at: [3.2, 6.14, 0], c: GOLD, seg: 6, mirror: true },         // step spear
      { s: 'cyl', d: [0.04, 0.07, 0.3], at: [0, 6.15, 0], c: GOLD, seg: 6 },                      // finial stem
      { s: 'ball', d: [0.11], at: [0, 6.38, 0], c: GOLD, seg: 6 },                                // finial
    ],
  },
  {
    id: 'rootwell-gate-leaf', name: 'Rootwell Gate Leaf', category: 'prop', uses: ['place'],
    tags: ['gate', 'leaf', 'iron', 'wrought', 'spear', 'entrance', 'rootwell', 'campus', 'gta'], emoji: [],
    footprint: { r: 0.2, h: 2.0 },
    about: 'Gnome Theft Auto: one wrought-iron gate leaf, 4.4 m wide x 2.0 m tall. Hinge edge at local x -2.2, free edge at +2.2, centred. Vertical bars with brass spear tips, two rails, scrolls. Place two and swing them open against the pillars.',
    examine: [
      'A wrought-iron gate leaf, vertical bars all tipped with little brass spears, hung on two hinges as thick as a gnome\'s wrist.',
      'Saying: a gate that is always open is a hole in the fence with a hobby.',
      'Tip: the bars are exactly a gnome apart, if the gnome is hungry enough. Do not test this.',
      'Joke: the spear tips are decorative. Nobody has told the pigeons, who avoid them anyway.',
      'The hinges squeak in B flat. The music faculty has asked that this be left alone.',
    ],
    parts: [
      { s: 'box', d: [0.08, 1.8, 0.08], at: [2.16, 0.9, 0], c: 'iron-dark', mirror: true },       // stile
      { s: 'ball', d: [0.06], at: [2.16, 1.86, 0], c: 'brass', seg: 6, mirror: true },            // stile cap
      { s: 'box', d: [4.4, 0.07, 0.05], at: [0, 1.6, 0], c: 'iron-dark' },                        // top rail
      { s: 'box', d: [4.4, 0.07, 0.05], at: [0, 0.25, 0], c: 'iron-dark' },                       // bottom rail
      { s: 'box', d: [0.04, 1.75, 0.04], at: [0.1375, 0.875, 0], c: 'iron-dark', mirror: true },  // bar
      { s: 'box', d: [0.04, 1.75, 0.04], at: [0.4125, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [0.6875, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [0.9625, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [1.2375, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [1.5125, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [1.7875, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'box', d: [0.04, 1.75, 0.04], at: [2.0625, 0.875, 0], c: 'iron-dark', mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [0.1375, 1.875, 0], c: 'brass', seg: 4, mirror: true },  // spear tip
      { s: 'cone', d: [0.045, 0.25], at: [0.4125, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [0.6875, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [0.9625, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [1.2375, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [1.5125, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [1.7875, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'cone', d: [0.045, 0.25], at: [2.0625, 1.875, 0], c: 'brass', seg: 4, mirror: true },
      { s: 'ring', d: [0.28, 0.025], at: [0.95, 1.1, 0.04], c: 'iron-dark', seg: 8, mirror: true }, // scroll
      { s: 'ring', d: [0.4, 0.03], at: [0, 0.95, 0.04], c: 'iron-dark', seg: 10 },                 // roundel
      { s: 'ball', d: [0.07], at: [0, 0.95, 0.04], c: 'brass', seg: 6 },                          // roundel boss
      { s: 'cyl', d: [0.05, 0.05, 0.14], at: [-2.18, 0.4, 0], c: 'iron', seg: 6 },                // hinge knuckle
      { s: 'cyl', d: [0.05, 0.05, 0.14], at: [-2.18, 1.4, 0], c: 'iron', seg: 6 },                // hinge knuckle
    ],
  },
  {
    id: 'clod-turnstile', name: 'Clod Turnstiles', category: 'prop', uses: ['place'],
    tags: ['turnstile', 'gate', 'iron', 'stadium', 'entrance', 'clod', 'rootwell', 'gta'], emoji: [],
    footprint: { r: 1.1, h: 2.3 },
    about: 'Gnome Theft Auto: a pair of stadium turnstiles in a short iron frame, about 2.2 m wide x 2.3 m tall x 1.0 deep. Two posts, a divider, a top rail, two three-armed turnstiles at waist height and a blank plate (part "in-plate", centre x 0, y 1.85, front z 0.09) for the word IN. Front +z.',
    examine: [
      'Two iron turnstiles side by side, each with three arms at waist height, bolted into a frame with a little plate that says where to go.',
      'Saying: the turnstile counts everyone in and nobody out, which is why the Clod always seems full.',
      'Tip: push, step, wait. The arm lets you through one gnome at a time and judges you on the way.',
      'Joke: it clicks once for every visitor. The grandstand says it has had a crowd of four thousand. It has had a few hundred clicks.',
      'The paint on the arms is worn bright where thousands of hands have pushed. The rest of the frame is only rust and good intentions.',
    ],
    parts: [
      { s: 'box', d: [0.12, 2.3, 0.12], at: [1.05, 1.15, 0], c: 'iron-dark', mirror: true },       // post
      { s: 'box', d: [0.12, 2.3, 0.12], at: [0, 1.15, 0], c: 'iron-dark' },                       // divider post
      { s: 'box', d: [2.22, 0.14, 0.14], at: [0, 2.23, 0], c: 'iron-dark' },                      // top rail
      { s: 'box', d: [0.56, 0.28, 0.04], at: [0, 1.85, 0.08], c: 'black' },                       // plate frame
      { s: 'box', d: [0.5, 0.22, 0.02], at: [0, 1.85, 0.11], c: 'white', name: 'in-plate' },      // IN plate, blank
      { s: 'box', d: [0.5, 0.06, 0.5], at: [0.555, 0.03, 0], c: 'stone-dark' },                   // floor plate
      { s: 'box', d: [0.5, 0.06, 0.5], at: [-0.555, 0.03, 0], c: 'stone-dark' },                  // floor plate
      ...turnstile(0.555),
      ...turnstile(-0.555),
    ],
  },
  {
    id: 'rootwell-window-row', name: 'Rootwell Window Row', category: 'prop', uses: ['place'], mount: 'wall',
    tags: ['window', 'sash', 'row', 'wall', 'stone', 'facade', 'rootwell', 'campus', 'gta'], emoji: [],
    footprint: { r: 0.05, h: 1.8 },
    about: 'Gnome Theft Auto: a row of five tall sash windows for a blank wall, 9 m wide x 1.8 m tall, flat (all parts within z 0..0.12; stand it 0.03 m off the wall). Stone sills and lintels, white frames, dark glass panes each named "window" (x -3.6, -1.8, 0, 1.8, 3.6; y 0.875, z 0.07) so the game can light them at night. Back (z 0) is flat. Wall-mounted: its sills start at y 0, set the height in the game.',
    examine: [
      'Five tall sash windows in a row, white frames, stone sills, and glass so dark that whatever is inside has clearly decided not to be looked at.',
      'Saying: a window is a wall with ambitions.',
      'Tip: the lower sash goes up, the upper sash goes down, and the middle bit is where the draught lives.',
      'Joke: the lecturers keep the blinds half drawn so you cannot tell if the lecture has started or the lecturer has given up.',
      'There is a faint chalk smudge on the third sill. Student tradition says it is a lucky smudge. It is a lucky smudge.',
    ],
    parts: [
      ...sash(-3.6), ...sash(-1.8), ...sash(0), ...sash(1.8), ...sash(3.6),
    ],
  },
  {
    id: 'coal-chute', name: 'Coal Chute', category: 'prop', uses: ['place'],
    tags: ['coal', 'chute', 'hatch', 'brick', 'iron', 'cellar', 'rootwell', 'campus', 'gta'], emoji: [],
    footprint: { r: 0.6, h: 0.8 },
    about: 'Gnome Theft Auto: an iron coal hatch at the foot of a wall: a small brick box (1.2 x 0.6 x 0.8 m, back toward -z, against the wall) with a stone coping, a sloped iron lid, a little door and a spill of coal at the front. Life-size metres. Front +z.',
    examine: [
      'A small brick box with a sloped iron lid and a ring to lift it by, tucked at the foot of the wall like a very low door.',
      'Saying: coal goes in, warmth comes out, and the sums are done by someone else in a cellar.',
      'Tip: the spill on the ground is not decoration. Mind the step or it will mind you.',
      'Joke: the hall has not burned coal in forty years. The chute is still used, for storing the bits nobody will admit to.',
      'The lid rattles when the boiler is on. The boiler has not been on since the grant ran out.',
    ],
    parts: [
      { s: 'box', d: [1.2, 0.5, 0.8], at: [0, 0.25, 0], c: 'clay-dark' },                         // brick box
      { s: 'box', d: [1.3, 0.08, 0.9], at: [0, 0.54, 0], c: 'stone' },                           // coping
      { s: 'box', d: [1.04, 0.04, 0.84], at: [0, 0.72, 0], rot: [14, 0, 0], c: 'iron-dark' },     // sloped lid
      { s: 'box', d: [1.08, 0.06, 0.04], at: [0, 0.76, -0.4], c: 'iron' },                        // lid hinge bar
      { s: 'ring', d: [0.07, 0.015], at: [0, 0.78, 0.12], rot: [76, 0, 0], c: 'iron', seg: 8 },    // lift ring
      { s: 'box', d: [0.5, 0.3, 0.03], at: [0, 0.25, 0.415], c: 'iron-dark' },                    // little door
      { s: 'ball', d: [0.035], at: [0.15, 0.25, 0.44], c: 'iron', seg: 6 },                       // door knob
      { s: 'ball', d: [0.07], at: [0.2, 0.05, 0.62], scale: [1.3, 0.7, 1], c: 'black', seg: 5 },   // coal spill
      { s: 'ball', d: [0.06], at: [-0.1, 0.04, 0.7], scale: [1.2, 0.7, 1], c: 'black', seg: 5 },
      { s: 'ball', d: [0.05], at: [0.35, 0.04, 0.72], scale: [1.2, 0.7, 1], c: 'black', seg: 5 },
      { s: 'ball', d: [0.05], at: [0.05, 0.035, 0.55], scale: [1.2, 0.7, 1], c: 'black', seg: 5 },
      { s: 'ball', d: [0.045], at: [-0.35, 0.03, 0.6], scale: [1.2, 0.7, 1], c: 'black', seg: 5 },
    ],
  },
  {
    id: 'bike-shed', name: 'Bike Shed', category: 'prop', uses: ['place'],
    tags: ['bike', 'shed', 'shelter', 'lean-to', 'corrugated', 'rack', 'rootwell', 'campus', 'gta'], emoji: [],
    footprint: { r: 2.5, h: 2.2 },
    about: 'Gnome Theft Auto: a lean-to bike shelter, 6.2 m long x 2.2 m tall x 2.1 m deep. Iron posts, a sloped corrugated roof (high at the back, -z), a red fascia and three Sheffield hoops for bikes. No bikes included. Front +z.',
    examine: [
      'A lean-to with a corrugated roof and three little iron hoops to lock a bicycle to, in case the bicycle has plans.',
      'Saying: a bike is only ever stolen from a shed that was locked, because that is the only time anyone checks.',
      'Tip: lock the frame and the wheel. Gnomes do not need a lock for the saddle. Nobody has ever wanted a saddle.',
      'Joke: the shed holds three bikes and about forty abandoned ones. Rootwell calls this a bicycle library.',
      'The roof drums beautifully in rain. The rain does not know it is being rehearsed against.',
    ],
    tint: COLLEGE_RED,
    parts: [
      { s: 'box', d: [6.2, 0.05, 2.1], at: [0, 0.025, 0], c: 'stone-dark' },                      // slab
      { s: 'box', d: [0.1, 1.8, 0.1], at: [3, 0.95, 1], c: 'iron-dark', mirror: true },          // front post
      { s: 'box', d: [0.1, 1.8, 0.1], at: [1, 0.95, 1], c: 'iron-dark', mirror: true },          // front post
      { s: 'box', d: [0.1, 2.2, 0.1], at: [3, 1.15, -1], c: 'iron-dark', mirror: true },         // back post
      { s: 'box', d: [0.1, 2.2, 0.1], at: [1, 1.15, -1], c: 'iron-dark', mirror: true },         // back post
      { s: 'box', d: [6.2, 0.05, 2.1], at: [0, 2.0, 0], rot: [11.3, 0, 0], c: 0x7f9aa0 },         // corrugated roof sheet
      { s: 'box', d: [0.07, 0.05, 2.1], at: [0.3, 2.04, 0], rot: [11.3, 0, 0], c: 0x6a8890, mirror: true }, // ribs
      { s: 'box', d: [0.07, 0.05, 2.1], at: [0.9, 2.04, 0], rot: [11.3, 0, 0], c: 0x6a8890, mirror: true },
      { s: 'box', d: [0.07, 0.05, 2.1], at: [1.5, 2.04, 0], rot: [11.3, 0, 0], c: 0x6a8890, mirror: true },
      { s: 'box', d: [0.07, 0.05, 2.1], at: [2.1, 2.04, 0], rot: [11.3, 0, 0], c: 0x6a8890, mirror: true },
      { s: 'box', d: [0.07, 0.05, 2.1], at: [2.7, 2.04, 0], rot: [11.3, 0, 0], c: 0x6a8890, mirror: true },
      { s: 'box', d: [6.2, 0.14, 0.04], at: [0, 1.86, 1.05], c: 'tint' },                          // fascia
      { s: 'box', d: [6.0, 0.9, 0.04], at: [0, 1.55, -1.02], c: 0x7f9aa0 },                       // back cladding
      { s: 'ring', d: [0.3, 0.02, 180], at: [0, 0.52, 0.3], c: 'steel', seg: 8 },                  // hoop
      { s: 'box', d: [0.03, 0.5, 0.03], at: [0.3, 0.27, 0.3], c: 'steel', mirror: true },          // hoop legs
      { s: 'ring', d: [0.3, 0.02, 180], at: [1.8, 0.52, 0.3], c: 'steel', seg: 8, mirror: true },  // hoops
      { s: 'box', d: [0.03, 0.5, 0.03], at: [2.1, 0.27, 0.3], c: 'steel', mirror: true },
      { s: 'box', d: [0.03, 0.5, 0.03], at: [1.5, 0.27, 0.3], c: 'steel', mirror: true },
    ],
  },
  {
    id: 'croquet-hoop', name: 'Croquet Hoop', category: 'prop', uses: ['place'],
    tags: ['croquet', 'hoop', 'wicket', 'lawn', 'game', 'wire', 'quad', 'rootwell', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a white wire croquet hoop, 0.4 m wide x 0.27 m tall, two legs pushed into the grass. Faces +z (the ball goes through along z). Not solid.',
    examine: [
      'A white wire hoop pushed into the lawn, just wide enough for a ball, and a good deal narrower for an argument.',
      'Saying: the hoop is never where the ball is, only where the ball ought to be.',
      'Tip: lined up straight and hit softly, a ball goes through. This has never once been how it went.',
      'Joke: the hoops were set out by the Dean, which is why they are all slightly too narrow.',
      'There are six of them on the quad and one in the shrubbery. The one in the shrubbery is winning.',
    ],
    parts: [
      { s: 'ring', d: [0.2, 0.012, 180], at: [0, 0.12, 0], scale: [1, 0.7, 1], c: 'white', seg: 8 },  // arch
      { s: 'box', d: [0.024, 0.12, 0.024], at: [0.2, 0.06, 0], c: 'white', mirror: true },            // legs
    ],
  },
  {
    id: 'croquet-mallet', name: 'Croquet Mallet', category: 'prop', uses: ['place'],
    tags: ['croquet', 'mallet', 'lawn', 'game', 'wood', 'quad', 'rootwell', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a croquet mallet lying on its side along x, 0.9 m long: a wooden shaft with a red grip and a banded head at the -x end. Not solid.',
    examine: [
      'A wooden mallet left lying in the grass, red tape on the grip and a head the colour of a well-kept conker.',
      'Saying: whoever put the mallet down first is the one who was winning.',
      'Tip: hold it low, swing it like a pendulum, and aim at where the hoop was a moment ago.',
      'Joke: a mallet is a very good argument, which is why the Dean is not allowed one.',
      'The head has a red band for team Red. Nobody has found team Blue. The team Blue mallet is in the pond.',
    ],
    parts: [
      { s: 'cyl', d: [0.015, 0.015, 0.8], at: [0.1, 0.045, 0], rot: [0, 0, 90], c: 'wood-light', seg: 6 },   // shaft
      { s: 'cyl', d: [0.045, 0.045, 0.2], at: [-0.32, 0.045, 0], rot: [90, 0, 0], c: 'wood-dark', seg: 8 },  // head
      { s: 'cyl', d: [0.047, 0.047, 0.03], at: [-0.32, 0.045, 0.07], rot: [90, 0, 0], c: 'red', seg: 8 },    // head band
      { s: 'cyl', d: [0.02, 0.02, 0.2], at: [0.4, 0.045, 0], rot: [0, 0, 90], c: 'red', seg: 6 },            // grip tape
    ],
  },
  {
    id: 'croquet-ball', name: 'Croquet Ball', category: 'prop', uses: ['place'],
    tags: ['croquet', 'ball', 'lawn', 'game', 'quad', 'rootwell', 'gta'], emoji: [], tint: 'red',
    about: 'Gnome Theft Auto: a croquet ball, radius 0.1 m, sitting on the grass. Takes a tint (default red). Not solid.',
    examine: [
      'A solid wooden ball, painted in one bold colour and hit so many times it has stopped caring.',
      'Saying: the ball always goes where the other player wants, and never where you do.',
      'Tip: a ball hit against another is called a roquet. A ball hit into the pond is called a Tuesday.',
      'Joke: it has been struck by the Dean eleven times and by the Dean\'s mallet twice more. It still prefers the Dean.',
      'There is a small chip in one side. The chip, the groundsman says, is a good luck charm.',
    ],
    parts: [
      { s: 'ball', d: [0.1], at: [0, 0.1, 0], c: 'tint', seg: 10 },
    ],
  },
  {
    id: 'croquet-peg', name: 'Croquet Peg', category: 'prop', uses: ['place'],
    tags: ['croquet', 'peg', 'stake', 'lawn', 'game', 'striped', 'quad', 'rootwell', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a croquet peg, 0.5 m tall, banded blue, red, black and yellow from the top down, white foot and cap. Not solid.',
    examine: [
      'A short post painted in bands: blue, red, black, yellow. It looks like a very small, very formal barber\'s pole.',
      'Saying: the peg is where the game ends, and where the arguments begin.',
      'Tip: the bands are the order the balls play in. Nobody knows why, except the person who made the rule, and he is not telling.',
      'Joke: you hit the peg to win. This is the only sport where touching the wood is the point.',
      'It leans a little to the left. The groundsman says it is the lawn that leans.',
    ],
    parts: [
      { s: 'cyl', d: [0.035, 0.04, 0.1], at: [0, 0.05, 0], c: 'white', seg: 8 },    // foot
      { s: 'cyl', d: [0.034, 0.035, 0.1], at: [0, 0.15, 0], c: 'yellow', seg: 8 },  // yellow band
      { s: 'cyl', d: [0.033, 0.034, 0.1], at: [0, 0.25, 0], c: 'black', seg: 8 },   // black band
      { s: 'cyl', d: [0.032, 0.033, 0.1], at: [0, 0.35, 0], c: 'red', seg: 8 },     // red band
      { s: 'cyl', d: [0.03, 0.032, 0.1], at: [0, 0.45, 0], c: 'blue', seg: 8 },     // blue band
      { s: 'ball', d: [0.03], at: [0, 0.5, 0], c: 'white', seg: 6 },                // cap
    ],
  },
  {
    id: 'rolling-hoop', name: 'Rolling Hoop', category: 'prop', uses: ['place'],
    tags: ['hoop', 'toy', 'wood', 'stick', 'play', 'quad', 'rootwell', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a wooden play hoop about 0.94 m across standing upright (faces +z), with its pushing stick leaning on the right (+x). Not solid.',
    examine: [
      'A big wooden hoop stood on its edge, with a stick leaning beside it for pushing it along the path.',
      'Saying: a hoop goes as straight as the gnome behind it, which is to say, not very.',
      'Tip: tap, do not hit. A hoop wants to be rolled, not argued with.',
      'Joke: the only student sport at Rootwell with no league table, because nobody could agree which end the hoop starts.',
      'It has been rolled round the quad so often the grass has a hoop-shaped groove in it.',
    ],
    parts: [
      { s: 'ring', d: [0.45, 0.02], at: [0, 0.47, 0], c: 'wood-light', seg: 10 },                          // hoop
      { s: 'cyl', d: [0.012, 0.012, 0.9], at: [0.62, 0.41, 0.05], rot: [0, 0, 25], c: 'wood-dark', seg: 5 }, // stick
    ],
  },
  {
    id: 'fallen-bicycle', name: 'Fallen Bicycle', category: 'prop', uses: ['place'],
    tags: ['bicycle', 'bike', 'fallen', 'books', 'basket', 'quad', 'rootwell', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a bicycle lying on its side on the grass, 1.74 m long (along x, front wheel at +x), with a basket of books on the handlebars. About 0.5 m of "up" is toward -z. Not solid.',
    examine: [
      'A bicycle on its side, front wheel still turning in a lazy sort of way, a basket of books spilled in the grass beside it.',
      'Saying: nobody falls off a bicycle by accident. The bicycle always has a plan.',
      'Tip: lean it on something sturdier than yourself. Lean it on a wall. Do not lean it on the Dean.',
      'Joke: the books in the basket are all overdue. They do not seem to mind, and neither does the bicycle.',
      'The bell is still going. Every gnome who passes it gives it a ring. It has never once been the owner.',
    ],
    parts: [
      { s: 'ring', d: [0.33, 0.03], at: [-0.52, 0.03, 0], rot: [90, 0, 0], c: 'black', seg: 10 },     // rear tyre
      { s: 'ring', d: [0.33, 0.03], at: [0.52, 0.03, 0], rot: [90, 0, 0], c: 'black', seg: 10 },      // front tyre
      { s: 'ring', d: [0.3, 0.008], at: [-0.52, 0.04, 0], rot: [90, 0, 0], c: 'steel', seg: 8 },      // rear rim
      { s: 'ring', d: [0.3, 0.008], at: [0.52, 0.04, 0], rot: [90, 0, 0], c: 'steel', seg: 8 },       // front rim
      { s: 'cyl', d: [0.03, 0.03, 0.08], at: [-0.52, 0.04, 0], c: 'iron', seg: 6 },                    // rear hub
      { s: 'cyl', d: [0.03, 0.03, 0.08], at: [0.52, 0.04, 0], c: 'iron', seg: 6 },                     // front hub
      bar(-0.82, 0, -0.22, 0, 0.04, 0.008, 'steel'),                                                    // rear spokes
      bar(-0.52, -0.3, -0.52, 0.3, 0.04, 0.008, 'steel'),
      bar(0.22, 0, 0.82, 0, 0.04, 0.008, 'steel'),                                                      // front spokes
      bar(0.52, -0.3, 0.52, 0.3, 0.04, 0.008, 'steel'),
      bar(-0.52, 0, 0, -0.12, 0.05, 0.035, 'glaze-green'),                                              // chain stay
      bar(-0.52, 0, -0.18, -0.4, 0.05, 0.03, 'glaze-green'),                                            // seat stay
      bar(0, -0.12, -0.18, -0.4, 0.05, 0.035, 'glaze-green'),                                           // seat tube
      bar(-0.18, -0.4, 0.4, -0.38, 0.05, 0.035, 'glaze-green'),                                         // top tube
      bar(0, -0.12, 0.4, -0.38, 0.05, 0.04, 'glaze-green'),                                             // down tube
      bar(0.52, 0, 0.4, -0.38, 0.05, 0.03, 'iron'),                                                     // fork
      { s: 'box', d: [0.2, 0.05, 0.1], at: [-0.2, 0.05, -0.46], c: 'leather-dark' },                    // saddle
      { s: 'box', d: [0.03, 0.3, 0.03], at: [0.4, 0.15, -0.4], c: 'iron' },                             // handlebar, standing
      { s: 'box', d: [0.12, 0.04, 0.04], at: [0.4, 0.3, -0.4], c: 'black' },                            // grip
      { s: 'box', d: [0.26, 0.2, 0.24], at: [0.38, 0.1, -0.56], c: 'straw' },                           // basket
      { s: 'box', d: [0.2, 0.05, 0.16], at: [0.38, 0.225, -0.56], c: 'red' },                           // book in basket
      { s: 'box', d: [0.18, 0.04, 0.13], at: [0.7, 0.02, -0.5], rot: [0, 20, 0], c: 'blue' },           // spilled book
      { s: 'box', d: [0.17, 0.035, 0.12], at: [0.62, 0.0175, -0.72], rot: [0, -30, 0], c: 'leaf-dark' }, // spilled book
    ],
  },
];
