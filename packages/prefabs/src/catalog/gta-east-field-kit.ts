// Gnome Theft Auto (FX14, the east): Rootwell Field Station, Rootwell Field's apron and the Rutbottom Dirt Bowl kit.
// All life-size metres, front +z, standing on y 0. Placed by the game (FX14 epic B), scaled by the placement.
import type { Part, PrefabDef } from '../types';

const RAD = Math.PI / 180;
// A point on a circle of radius r around the y axis at `deg`, and the matching y rotation for a part lying along +x.
const ring = (r: number, deg: number): [number, number] => [Math.cos(deg * RAD) * r, -Math.sin(deg * RAD) * r];

// ---- Rootwell Field Station ----

const FIELD_STATION_HUT: PrefabDef = {
  id: 'field-station-hut', name: 'Field Station Hut', category: 'prop', uses: ['place'],
  tags: ['hut', 'field', 'station', 'shed', 'weather', 'research', 'gta', 'rootwell'], emoji: [],
  tint: 0x7d9a6a, trim: 0xe8e0c8,
  footprint: { r: 2.4, h: 3 },
  about: 'Gnome Theft Auto: the Rootwell Field Station hut. About 4 x 3 x 3 m (w x h x d), plank walls in tint (default weathered green), a pent roof high at -x, a door and step on +z, a rain barrel at the +x corner. Part "window" is the dark pane on the +z wall. Life-size metres.',
  examine: [
    'A little plank hut painted the green of something that gave up arguing with the weather. The paint is peeling in a very scientific pattern.',
    'The rain barrel at the corner is the station\'s most trusted instrument. It has never once been wrong about whether it rained.',
    'A clipboard hangs by the door on a hook. The last entry reads "damp", underlined, and then "still damp".',
    'Saying: the Field Station knows the weather a day after everyone else, but writes it down much more neatly.',
    'Tip: knock first. The student inside is on a very important break, and has been since Tuesday.',
  ],
  parts: [
    { s: 'box', d: [4.1, 0.15, 3.1], at: [0, 0.075, 0], c: 'stone-dark' },                                   // plinth
    { s: 'box', d: [4, 2.4, 3], at: [0, 1.35, 0], c: 'tint' },                                              // plank walls
    { s: 'wedge', d: [3, 0.3, 4], at: [0, 2.7, 0], rot: [0, -90, 0], c: 'tint' },                           // gable fill under the pent roof
    { s: 'box', d: [4.6, 0.12, 3.6], at: [0, 2.76, 0], rot: [0, 0, -4.3], c: 'slate' },                     // pent roof, high at -x
    { s: 'box', d: [0.1, 0.1, 3.4], at: [2.28, 2.5, 0], c: 'iron-dark' },                                   // gutter
    { s: 'box', d: [0.06, 2.4, 0.03], at: [-1.7, 1.35, 1.515], c: 'wood-dark' },                            // battens, front
    { s: 'box', d: [0.06, 2.4, 0.03], at: [-0.35, 1.35, 1.515], c: 'wood-dark' },
    { s: 'box', d: [0.06, 2.4, 0.03], at: [1.75, 1.35, 1.515], c: 'wood-dark' },
    { s: 'box', d: [0.03, 2.4, 0.06], at: [-2.015, 1.35, -0.7], c: 'wood-dark' },                           // battens, -x end
    { s: 'box', d: [0.03, 2.4, 0.06], at: [-2.015, 1.35, 0.7], c: 'wood-dark' },
    { s: 'box', d: [1.1, 2.0, 0.04], at: [1.1, 1.15, 1.52], c: 'trim' },                                    // door frame
    { s: 'box', d: [0.9, 1.85, 0.05], at: [1.1, 1.08, 1.545], c: 'wood' },                                  // door
    { s: 'ball', d: [0.045], at: [0.78, 1.05, 1.59], c: 'brass', seg: 6 },                                  // knob
    { s: 'box', d: [1.1, 0.3, 0.45], at: [1.1, 0.15, 1.78], c: 'wood-light' },                              // step
    { s: 'box', d: [1.1, 0.95, 0.05], at: [-0.95, 1.75, 1.525], c: 'trim' },                                // window frame
    { s: 'box', d: [0.9, 0.75, 0.04], at: [-0.95, 1.75, 1.55], c: 0x2a3a45, name: 'window' },               // window pane (dark)
    { s: 'box', d: [1.2, 0.06, 0.18], at: [-0.95, 1.22, 1.6], c: 'wood' },                                  // sill
    { s: 'cyl', d: [0.32, 0.28, 0.8], at: [2.45, 0.4, 1.0], c: 'wood-dark', seg: 10 },                      // rain barrel
    { s: 'cyl', d: [0.335, 0.335, 0.04], at: [2.45, 0.22, 1.0], c: 'iron-dark', seg: 10 },                  // hoops
    { s: 'cyl', d: [0.335, 0.335, 0.04], at: [2.45, 0.6, 1.0], c: 'iron-dark', seg: 10 },
    { s: 'cyl', d: [0.29, 0.29, 0.02], at: [2.45, 0.79, 1.0], c: 'water', seg: 10 },                        // water in the top
    { s: 'cyl', d: [0.04, 0.04, 2.0], at: [2.3, 1.55, 1.0], c: 'iron-dark', seg: 6 },                       // downpipe
    { s: 'box', d: [0.22, 0.3, 0.02], at: [1.88, 1.6, 1.52], c: 'wood-light' },                             // clipboard
    { s: 'box', d: [0.18, 0.24, 0.01], at: [1.88, 1.58, 1.54], c: 'paper' },
    { s: 'ball', d: [0.025], at: [1.88, 1.78, 1.53], c: 'iron', seg: 6 },                                   // hook
  ],
};

const guy = (deg: number): Part => {
  const [x, z] = ring(1, deg);
  return { s: 'box', d: [0.02, 4.92, 0.02], at: [x, 2.25, z], rot: [0, deg, 24], c: 'iron' };
};
const guyPeg = (deg: number): Part => {
  const [x, z] = ring(2, deg);
  return { s: 'cyl', d: [0.04, 0.04, 0.3], at: [x, 0.15, z], c: 'iron-dark', seg: 6 };
};
const mastArm = (deg: number): Part => {
  const [x, z] = ring(0.1, deg);
  return { s: 'box', d: [0.2, 0.02, 0.02], at: [x, 6.15, z], rot: [0, deg, 0], c: 'iron-dark' };
};
const mastCup = (deg: number, c: Part['c']): Part => {
  const [x, z] = ring(0.22, deg);
  return { s: 'cyl', d: [0.05, 0.05, 0.09], at: [x, 6.15, z], c, seg: 8, name: 'anemometer' };
};

const WEATHER_MAST: PrefabDef = {
  id: 'weather-mast', name: 'Weather Mast', category: 'prop', uses: ['place'],
  tags: ['mast', 'weather', 'anemometer', 'vane', 'stevenson', 'screen', 'station', 'gta', 'rootwell'], emoji: [],
  footprint: { r: 0.5, h: 6.2 },
  about: 'Gnome Theft Auto: a 6 m galvanised pole weather mast on a plate, with three guy wires pegged 2 m out, a three-cup anemometer on top (parts "anemometer"), a wind vane on a bracket at y 5.7 (part "vane", arrow part "vane-arrow" points +z) and a white Stevenson screen on legs at its foot (part "screen", at x -0.9, z 0.5). Life-size metres.',
  examine: [
    'A tall grey pole with three cups spinning on top. It measures the wind, and the wind has never once thanked it.',
    'The vane points where the wind comes from, which the students say with great confidence and then check on a phone.',
    'The white box at its foot is a Stevenson screen. The thermometer inside is kept out of the sun and the gossip.',
    'Saying: the mast is guyed so it can stand up to a gale, which only means it will be the last thing standing and the most embarrassed.',
    'Tip: do not climb it for a better view. The view is the same as the one from the ground, but windier.',
  ],
  parts: [
    { s: 'cyl', d: [0.25, 0.25, 0.1], at: [0, 0.05, 0], c: 'stone', seg: 10 },                              // base plate
    { s: 'cyl', d: [0.06, 0.06, 5.9], at: [0, 3.05, 0], c: 'steel', seg: 8 },                               // pole
    { s: 'cyl', d: [0.08, 0.08, 0.06], at: [0, 2.0, 0], c: 'iron-dark', seg: 8 },                           // collars
    { s: 'cyl', d: [0.08, 0.08, 0.06], at: [0, 3.5, 0], c: 'iron-dark', seg: 8 },
    { s: 'cyl', d: [0.09, 0.09, 0.08], at: [0, 4.5, 0], c: 'iron-dark', seg: 8 },                           // guy collar
    guy(0), guy(120), guy(240),
    guyPeg(0), guyPeg(120), guyPeg(240),
    { s: 'cyl', d: [0.04, 0.04, 0.2], at: [0, 6.1, 0], c: 'iron-dark', seg: 6, name: 'anemometer' },        // anemometer hub
    mastArm(0), mastArm(120), mastArm(240),
    mastCup(0, 'red'), mastCup(120, 'white'), mastCup(240, 'white'),
    { s: 'box', d: [0.5, 0.03, 0.03], at: [0.25, 5.5, 0], c: 'iron-dark' },                                 // vane bracket
    { s: 'cyl', d: [0.012, 0.012, 0.2], at: [0.5, 5.6, 0], c: 'iron-dark', seg: 6 },                        // spindle
    { s: 'box', d: [0.025, 0.025, 0.7], at: [0.5, 5.72, 0], c: 'iron-dark', name: 'vane' },                 // vane rod
    { s: 'cone', d: [0.06, 0.18], at: [0.5, 5.72, 0.44], rot: [90, 0, 0], c: 'red', seg: 6, name: 'vane-arrow' }, // arrow, points +z
    { s: 'box', d: [0.02, 0.2, 0.22], at: [0.5, 5.72, -0.3], c: 'red', name: 'vane' },                      // tail fin
    { s: 'box', d: [0.05, 0.8, 0.05], at: [-1.12, 0.4, 0.35], c: 'wood' },                                  // screen legs
    { s: 'box', d: [0.05, 0.8, 0.05], at: [-0.68, 0.4, 0.35], c: 'wood' },
    { s: 'box', d: [0.05, 0.8, 0.05], at: [-1.12, 0.4, 0.65], c: 'wood' },
    { s: 'box', d: [0.05, 0.8, 0.05], at: [-0.68, 0.4, 0.65], c: 'wood' },
    { s: 'box', d: [0.5, 0.4, 0.35], at: [-0.9, 1.0, 0.5], c: 'white', name: 'screen' },                    // Stevenson screen
    { s: 'box', d: [0.58, 0.05, 0.44], at: [-0.9, 1.225, 0.5], c: 'chalk' },                                // lid
    { s: 'box', d: [0.46, 0.025, 0.02], at: [-0.9, 0.9, 0.685], c: 'cloth' },                               // louvres
    { s: 'box', d: [0.46, 0.025, 0.02], at: [-0.9, 1.0, 0.685], c: 'cloth' },
    { s: 'box', d: [0.46, 0.025, 0.02], at: [-0.9, 1.1, 0.685], c: 'cloth' },
  ],
};

const RAIN_GAUGE: PrefabDef = {
  id: 'rain-gauge', name: 'Rain Gauge', category: 'prop', uses: ['place'],
  tags: ['rain', 'gauge', 'copper', 'funnel', 'weather', 'station', 'stake', 'gta', 'rootwell'], emoji: [],
  about: 'Gnome Theft Auto: a rain gauge. A 0.35 m copper funnel cylinder (part "funnel") on a 0.45 m wooden stake, 0.8 m in all. Life-size metres.',
  examine: [
    'A copper funnel on a stake, set out in the open to be rained on. It has one job and does it with great dignity.',
    'The funnel holds a thimbleful of water and a great deal of scientific hope.',
    'Saying: a gauge that never fills has a very long and very boring career.',
    'Tip: read it in the morning, before the birds start using it as a birdbath, a drinking cup and a hat.',
    'Joke: the students log "0.0 mm" every day with the proud air of people who have measured nothing carefully.',
  ],
  parts: [
    { s: 'box', d: [0.05, 0.45, 0.05], at: [0, 0.225, 0], c: 'wood' },                                      // stake
    { s: 'box', d: [0.11, 0.03, 0.11], at: [0, 0.46, 0], c: 'iron-dark' },                                 // clamp strap
    { s: 'cyl', d: [0.085, 0.07, 0.34], at: [0, 0.63, 0], c: 'copper', seg: 10, name: 'funnel' },          // funnel body
    { s: 'ring', d: [0.088, 0.012], at: [0, 0.79, 0], rot: [90, 0, 0], c: 'copper', seg: 10 },             // rim
    { s: 'cyl', d: [0.084, 0.084, 0.02], at: [0, 0.78, 0], c: 'water', seg: 10 },                          // water
  ],
};

const tube = (x: number, low: Part['c'], high: Part['c']): Part[] => [
  { s: 'cyl', d: [0.034, 0.034, 0.2], at: [x, 0.67, 0], c: low, seg: 8 },
  { s: 'cyl', d: [0.034, 0.034, 0.2], at: [x, 0.87, 0], c: high, seg: 8 },
  { s: 'cyl', d: [0.04, 0.04, 0.5], at: [x, 0.82, 0], c: 'glass', alpha: 0.3, seg: 8 },
];
const TUBE_X = [-0.595, -0.425, -0.255, -0.085, 0.085, 0.255, 0.425, 0.595];
const TUBE_BANDS: [Part['c'], Part['c']][] = [
  ['dirt', 'bark'], ['sand', 'dirt'], ['bark', 'sand'], ['dirt', 'sand'],
  ['bark', 'dirt'], ['sand', 'bark'], ['dirt', 'bark'], ['bark', 'sand'],
];

const SOIL_CORE_RACK: PrefabDef = {
  id: 'soil-core-rack', name: 'Soil Core Rack', category: 'prop', uses: ['place'],
  tags: ['soil', 'core', 'rack', 'tubes', 'samples', 'field', 'station', 'gta', 'rootwell'], emoji: [],
  footprint: { r: 0.9, h: 1.2 },
  about: 'Gnome Theft Auto: a soil core rack. A wooden A-frame about 1.6 m wide and 1.2 m tall holding eight clear tubes of layered brown, dark brown and sand soil, each with a paper tag on the front (+z). Life-size metres.',
  examine: [
    'Eight glass tubes of the same garden, sliced into layers like a very dull cake. Each has a paper tag with a number and a worried look.',
    'The dark band is old compost, the pale band is sand, and the brown band is whatever the students would rather not discuss.',
    'Saying: dig deep enough and the ground always tells the truth, usually in brown.',
    'Tip: do not shake the tubes. The layers took a decade to settle and the students have strong feelings about it.',
    'Joke: tube six is labelled "worm?" and nobody has dared to look closer.',
  ],
  parts: [
    { s: 'box', d: [0.06, 1.2, 0.06], at: [-0.78, 0.575, 0.175], rot: [-16.9, 0, 0], c: 'wood' },           // A-frame legs
    { s: 'box', d: [0.06, 1.2, 0.06], at: [-0.78, 0.575, -0.175], rot: [16.9, 0, 0], c: 'wood' },
    { s: 'box', d: [0.06, 1.2, 0.06], at: [0.78, 0.575, 0.175], rot: [-16.9, 0, 0], c: 'wood' },
    { s: 'box', d: [0.06, 1.2, 0.06], at: [0.78, 0.575, -0.175], rot: [16.9, 0, 0], c: 'wood' },
    { s: 'box', d: [1.66, 0.05, 0.06], at: [0, 1.15, 0], c: 'wood-dark' },                                  // top rail
    { s: 'box', d: [1.5, 0.04, 0.34], at: [0, 0.55, 0], c: 'wood-light' },                                 // tube shelf
    ...TUBE_X.flatMap((x, i) => tube(x, TUBE_BANDS[i][0], TUBE_BANDS[i][1])),
    ...TUBE_X.map((x): Part => ({ s: 'box', d: [0.06, 0.07, 0.006], at: [x, 1.0, 0.046], c: 'paper' })),   // tags
  ],
};

const PLOT_STAKE: PrefabDef = {
  id: 'plot-stake', name: 'Plot Stake', category: 'prop', uses: ['place'],
  tags: ['stake', 'plot', 'label', 'test', 'field', 'marker', 'gta', 'rootwell'], emoji: [],
  tint: 0xc8352f,
  footprint: { r: 0.08, h: 0.7 },
  about: 'Gnome Theft Auto: a plot stake. A 0.7 m wooden stake with a painted top (tint) and a blank white label tag on its +z face (part "label", about 0.2 x 0.12 m) for the game to print a plot number on. Life-size metres.',
  examine: [
    'A wooden stake with a paper-white label, hammered in at the exact corner of a patch of ordinary dirt. The dirt is now Plot Seven.',
    'The painted top is red so the students do not step on the experiment, and step on it anyway.',
    'Saying: a labelled plot is an experiment, and an unlabelled plot is a lawn.',
    'Tip: do not move the stake. The plot is where the stake is, and the students will find this out the hard way.',
    'Joke: every plot has a stake and a label, and none has a result.',
  ],
  parts: [
    { s: 'box', d: [0.04, 0.7, 0.04], at: [0, 0.35, 0], c: 'wood' },                                       // stake
    { s: 'box', d: [0.046, 0.06, 0.046], at: [0, 0.67, 0], c: 'tint' },                                    // painted top
    { s: 'box', d: [0.2, 0.12, 0.015], at: [0, 0.5, 0.03], c: 'white', name: 'label' },                    // label tag (face +z)
  ],
};

// ---- Rootwell Field's apron ----

const WHEEL_CHOCKS: PrefabDef = {
  id: 'wheel-chocks', name: 'Wheel Chocks', category: 'prop', uses: ['place'],
  tags: ['chock', 'wheel', 'wedge', 'apron', 'plane', 'yellow', 'rope', 'gta', 'rootwell'], emoji: [],
  about: 'Gnome Theft Auto: a pair of yellow wheel chocks 0.7 m apart (centres x +-0.3), each a 0.35 m wedge tall at +z, joined by a sagging rope. A plane wheel sits against the +z faces. Life-size metres.',
  examine: [
    'Two yellow wedges tied together with a rope, shoved against a wheel to explain to it that it is staying put.',
    'The rope is there so the chocks can be carried as a pair, and so the pilot has something to trip on.',
    'Saying: a plane with no chocks is a suggestion, and a plane with chocks is a plan.',
    'Tip: put them on the downhill side. Rootwell Field has no downhill, which makes the chocks mostly decorative.',
    'Joke: the wedges are painted bright yellow so the pilot can see them, and still it is the aeroplane that steps on them.',
  ],
  parts: [
    { s: 'wedge', d: [0.16, 0.14, 0.35], at: [0.3, 0.07, 0], c: 'yellow', mirror: true },                  // the chocks
    { s: 'box', d: [0.164, 0.025, 0.05], at: [0.3, 0.09, 0.07], rot: [-22, 0, 0], c: 'black', mirror: true },  // stripe on the slope
    { s: 'ring', d: [0.03, 0.008], at: [0.3, 0.1, 0.18], c: 'iron-dark', seg: 6, mirror: true },            // eyebolt
    { s: 'box', d: [0.3, 0.012, 0.012], at: [0.15, 0.06, 0.19], rot: [0, 0, 15], c: 'burlap' },             // rope, sagging
    { s: 'box', d: [0.3, 0.012, 0.012], at: [-0.15, 0.06, 0.19], rot: [0, 0, -15], c: 'burlap' },
  ],
};

const TIE_DOWN_PEG: PrefabDef = {
  id: 'tie-down-peg', name: 'Tie-Down Peg', category: 'prop', uses: ['place'],
  tags: ['tie', 'down', 'peg', 'ring', 'rope', 'coil', 'apron', 'plane', 'gta', 'rootwell'], emoji: [],
  about: 'Gnome Theft Auto: a tie-down peg. A steel ground peg with a flat ring on top at x 0 and a coil of rope beside it (x +0.28) with a tail tied through the ring. About 0.5 x 0.2 x 0.2 m. Life-size metres.',
  examine: [
    'A steel peg hammered into the ground with a ring on top and a coil of rope beside it. Every plane has to be tied to something.',
    'The rope is coiled so neatly that it will, on its first day of use, be tied in a knot nobody can name.',
    'Saying: a plane tied down is a plane that stays; a plane not tied down is a kite with opinions.',
    'Tip: tie to the wing, not to the wheel. Gnomes who tie to the wheel learn about wheels.',
    'Joke: the peg has held every plane that ever landed here. It is still waiting for someone to say thank you.',
  ],
  parts: [
    { s: 'cyl', d: [0.09, 0.09, 0.02], at: [0, 0.01, 0], c: 'iron-dark', seg: 8 },                          // washer
    { s: 'cyl', d: [0.025, 0.025, 0.17], at: [0, 0.095, 0], c: 'steel', seg: 8 },                          // peg
    { s: 'ring', d: [0.06, 0.012], at: [0, 0.19, 0], rot: [90, 0, 0], c: 'steel', seg: 8 },                // eye, lying flat
    { s: 'ring', d: [0.09, 0.02], at: [0.28, 0.02, 0], rot: [90, 0, 0], c: 'burlap', seg: 8 },             // coil
    { s: 'ring', d: [0.095, 0.02], at: [0.28, 0.055, 0], rot: [90, 0, 0], c: 'burlap', seg: 8 },
    { s: 'ring', d: [0.09, 0.02], at: [0.28, 0.09, 0], rot: [90, 0, 0], c: 'burlap', seg: 8 },
    { s: 'box', d: [0.21, 0.016, 0.016], at: [0.125, 0.11, 0], rot: [0, 0, -51], c: 'burlap' },            // tail, up to the eye
  ],
};

const AERO_TOOL_CART: PrefabDef = {
  id: 'aero-tool-cart', name: 'Hangar Tool Cart', category: 'prop', uses: ['place'],
  tags: ['tool', 'cart', 'toolbox', 'drawers', 'wrench', 'hangar', 'apron', 'gta', 'rootwell'], emoji: [],
  tint: 0xc8352f, trim: 0xa8261f,
  footprint: { r: 0.5, h: 1.0 },
  about: 'Gnome Theft Auto: a red rolling tool cart, about 0.9 x 1.0 x 0.5 m (w x h x d), three drawers on +z, a push bar at the back and a wrench lying on top. Tint is the body, trim the drawer fronts. Life-size metres.',
  examine: [
    'A red tool cart with three drawers and one wheel that squeaks louder than the other three together.',
    'The wrench on top has been there so long that the cart has started to think of it as its own.',
    'Saying: the tool you need is always in the drawer you did not open, and so is the one after that.',
    'Tip: do not open the bottom drawer. It contains one sock, forty-one bolts and the reason the plane is late.',
    'Joke: the hangar crew calls it "the pit stop", because that is where every plan ends up.',
  ],
  parts: [
    { s: 'box', d: [0.88, 0.6, 0.46], at: [0, 0.45, 0], c: 'tint' },                                       // body
    { s: 'box', d: [0.92, 0.04, 0.5], at: [0, 0.77, 0], c: 'iron-dark' },                                  // top plate
    { s: 'box', d: [0.8, 0.15, 0.02], at: [0, 0.27, 0.235], c: 'trim' },                                   // drawers
    { s: 'box', d: [0.8, 0.15, 0.02], at: [0, 0.45, 0.235], c: 'trim' },
    { s: 'box', d: [0.8, 0.15, 0.02], at: [0, 0.63, 0.235], c: 'trim' },
    { s: 'box', d: [0.25, 0.025, 0.03], at: [0, 0.27, 0.26], c: 'steel' },                                 // handles
    { s: 'box', d: [0.25, 0.025, 0.03], at: [0, 0.45, 0.26], c: 'steel' },
    { s: 'box', d: [0.25, 0.025, 0.03], at: [0, 0.63, 0.26], c: 'steel' },
    { s: 'cyl', d: [0.07, 0.07, 0.05], at: [0.4, 0.07, 0.17], rot: [0, 0, 90], c: 'black', seg: 8, mirror: true }, // front wheels
    { s: 'cyl', d: [0.07, 0.07, 0.05], at: [0.4, 0.07, -0.17], rot: [0, 0, 90], c: 'black', seg: 8, mirror: true }, // back wheels
    { s: 'box', d: [0.03, 0.22, 0.03], at: [0.38, 0.9, -0.22], c: 'steel', mirror: true },                 // push-bar posts
    { s: 'box', d: [0.8, 0.03, 0.03], at: [0, 1.0, -0.22], c: 'steel' },                                   // push bar
    { s: 'box', d: [0.26, 0.025, 0.035], at: [0.15, 0.8, 0.05], rot: [0, 20, 0], c: 'steel' },             // wrench handle
    { s: 'ring', d: [0.03, 0.01], at: [0.27, 0.8, 0.0], rot: [90, 0, 0], c: 'steel', seg: 6 },             // wrench jaw
    { s: 'ring', d: [0.025, 0.01], at: [0.03, 0.8, 0.1], rot: [90, 0, 0], c: 'steel', seg: 6 },            // wrench ring end
  ],
};

const FUEL_BOWSER: PrefabDef = {
  id: 'fuel-bowser', name: 'Fuel Bowser', category: 'prop', uses: ['place'],
  tags: ['fuel', 'bowser', 'tank', 'trailer', 'avgas', 'hose', 'apron', 'hangar', 'gta', 'rootwell'], emoji: [],
  tint: 0xe9e9e4, trim: 0xc8352f,
  footprint: { r: 2, h: 2 },
  about: 'Gnome Theft Auto: a small aviation fuel bowser trailer, about 1.7 x 2 x 4.1 m (w x h x d), tow eye at +z and hose reel at the back (-z). The tank is tint (default white), the stripe trim (red). Part "band" is the blank painted band round the tank at z -0.3 for the game to print AVGAS on. Life-size metres.',
  examine: [
    'A little fuel bowser on two wheels, a white tank with a red stripe, towed by anything with a hook and a bad attitude.',
    'The big blank band on the side is for the fuel grade. Someone painted it over, and nobody dares to say what it was before.',
    'Saying: never ask a bowser if it is full. It will lie, and then it will leak.',
    'Tip: do not smoke near it. Do not stand near it either, if the pilot has been at the sugar.',
    'Joke: it carries just enough fuel for any plane to land, take off again and then complain about the price.',
  ],
  parts: [
    { s: 'box', d: [1.3, 0.15, 2.8], at: [0, 0.55, -0.3], c: 'iron-dark' },                                 // chassis
    { s: 'cyl', d: [0.6, 0.6, 2.8], at: [0, 1.22, -0.3], rot: [90, 0, 0], c: 'tint', seg: 14 },            // tank
    { s: 'ball', d: [0.6], at: [0, 1.22, 1.1], scale: [1, 1, 0.3], c: 'tint', seg: 10 },                    // dome, front
    { s: 'ball', d: [0.6], at: [0, 1.22, -1.7], scale: [1, 1, 0.3], c: 'tint', seg: 10 },                   // dome, back
    { s: 'cyl', d: [0.61, 0.61, 0.9], at: [0, 1.22, -0.3], rot: [90, 0, 0], c: 'trim', seg: 14, name: 'band' }, // blank band
    { s: 'cyl', d: [0.2, 0.2, 0.1], at: [0, 1.85, 0.2], c: 'iron', seg: 8 },                                // hatch
    { s: 'cyl', d: [0.12, 0.12, 0.05], at: [0, 1.93, 0.2], c: 'iron-dark', seg: 8 },                        // hatch lid
    { s: 'cyl', d: [0.4, 0.4, 0.25], at: [0.83, 0.4, -0.3], rot: [0, 0, 90], c: 'black', seg: 12, mirror: true }, // wheels
    { s: 'cyl', d: [0.15, 0.15, 0.27], at: [0.83, 0.4, -0.3], rot: [0, 0, 90], c: 'steel', seg: 8, mirror: true }, // hubs
    { s: 'box', d: [0.34, 0.04, 1.0], at: [0.83, 0.88, -0.3], c: 'trim', mirror: true },                   // mudguards
    { s: 'box', d: [0.12, 0.12, 0.9], at: [0, 0.6, 1.55], c: 'iron-dark' },                                 // towbar
    { s: 'ring', d: [0.12, 0.03], at: [0, 0.6, 2.05], rot: [90, 0, 0], c: 'iron', seg: 8 },                 // tow eye
    { s: 'box', d: [0.08, 0.55, 0.08], at: [0, 0.275, 1.3], c: 'iron', seg: 6 },                            // prop leg
    { s: 'box', d: [0.05, 0.7, 0.35], at: [0.28, 0.9, -1.78], c: 'iron-dark', mirror: true },               // reel brackets
    { s: 'cyl', d: [0.3, 0.3, 0.4], at: [0, 1.05, -1.78], rot: [0, 0, 90], c: 'black', seg: 12 },           // hose wound on the reel
    { s: 'cyl', d: [0.38, 0.38, 0.03], at: [0.215, 1.05, -1.78], rot: [0, 0, 90], c: 'iron', seg: 12, mirror: true }, // flanges
    { s: 'box', d: [0.06, 0.06, 0.3], at: [0.4, 0.75, -1.9], c: 'brass', name: 'nozzle' },                  // nozzle on its bracket
    { s: 'box', d: [0.1, 0.1, 0.04], at: [0.55, 0.55, -1.72], c: 'red', mirror: true },                     // tail lamps
  ],
};

// ---- The Rutbottom Dirt Bowl ----

const stack = (x: number, z: number, h: number): Part[] => [
  { s: 'cyl', d: [0.3, 0.3, h], at: [x, h / 2, z], c: 'tint', seg: 10 },                                    // tyres lying in a stack
  { s: 'cyl', d: [0.31, 0.31, 0.05], at: [x, h * 0.45, z], c: 'iron-dark', seg: 10 },                       // seam between tyres
  { s: 'cyl', d: [0.301, 0.301, 0.2], at: [x, h - 0.1, z], c: 'trim', seg: 10 },                            // painted top tyre
];
const WALL_A = [-1.6, -0.96, -0.32, 0.32, 0.96, 1.6];
const WALL_B = [-1.28, -0.64, 0, 0.64, 1.28];

const TYRE_WALL: PrefabDef = {
  id: 'tyre-wall', name: 'Tyre Wall', category: 'prop', uses: ['place'],
  tags: ['tyre', 'tire', 'wall', 'barrier', 'stack', 'lip', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  tint: 0x1d1d1d, trim: 0xf4f4f0,
  footprint: { r: 2, h: 1.2 },
  about: 'Gnome Theft Auto: a tyre wall. About 3.9 m long (x) x 1.2 m tall x 0.7 m deep: two staggered rows of tyre stacks, tint is the rubber (default black) and trim the painted band on the top tyre of each stack (default white). Marks a lip of the Dirt Bowl. Life-size metres.',
  examine: [
    'Eleven stacks of old tyres, bolted into a wall so that anyone who hits it will think carefully about the bolts.',
    'The top tyre of each stack is painted white, so you can see what you are about to hit from further away.',
    'Saying: the tyres are there to soften the corner, and the corner is there to soften the driver\'s opinion of it.',
    'Tip: they will not stop you. They will only make a very dramatic noise about it.',
    'Joke: every tyre in the wall used to belong to a different car, and every one of them has a story that ends in a ditch.',
  ],
  parts: [
    ...WALL_A.flatMap((x) => stack(x, -0.2, 1.2)),
    ...WALL_B.flatMap((x) => stack(x, 0.2, 1.0)),
  ],
};

const MARSHAL_POST: PrefabDef = {
  id: 'marshal-post', name: 'Marshal Post', category: 'prop', uses: ['place'],
  tags: ['marshal', 'post', 'flag', 'platform', 'stool', 'rail', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  footprint: { r: 0.9, h: 3.5 },
  about: 'Gnome Theft Auto: a marshal post. A 1.2 m timber platform 1.5 x 1.5 m on four posts, steps up at +z, a hand rail on three sides, a stool and a flag pole in a holder with a yellow flag (part "flag") at the back right. About 1.6 x 3.5 x 2 m. Life-size metres.',
  examine: [
    'A timber platform on stilts with a rail, a stool and a yellow flag. The marshal sits here to see everything and be responsible for none of it.',
    'The yellow flag means "careful". The marshal waves it so often it has started to mean "hello".',
    'Saying: a marshal sees the whole track, and a marshal on a stool sees the whole track and a very good sandwich.',
    'Tip: the steps are steep. The marshal says that is on purpose, to keep the fans off the stool.',
    'Joke: the stool is the best seat in the Dirt Bowl, and it has a rule: whoever sits on it is wrong.',
  ],
  parts: [
    { s: 'box', d: [1.5, 0.1, 1.5], at: [0, 1.15, 0], c: 'wood-light' },                                   // platform
    { s: 'box', d: [0.12, 2.15, 0.12], at: [0.65, 1.075, 0.65], c: 'wood-dark', mirror: true },           // front posts
    { s: 'box', d: [0.12, 2.15, 0.12], at: [0.65, 1.075, -0.65], c: 'wood-dark', mirror: true },          // back posts
    { s: 'box', d: [1.5, 0.06, 0.06], at: [0, 2.1, -0.65], c: 'wood' },                                    // rails: back
    { s: 'box', d: [0.06, 0.06, 1.3], at: [0.65, 2.1, 0], c: 'wood', mirror: true },                       // sides
    { s: 'box', d: [1.3, 0.05, 0.05], at: [0, 1.65, -0.65], c: 'wood' },                                   // mid rails
    { s: 'box', d: [0.05, 0.05, 1.3], at: [0.65, 1.65, 0], c: 'wood', mirror: true },
    { s: 'box', d: [1.5, 0.5, 0.03], at: [0, 0.9, -0.72], c: 'wood-dark' },                                // skirt boards under the floor
    { s: 'box', d: [0.03, 0.5, 1.4], at: [0.72, 0.9, 0], c: 'wood-dark', mirror: true },
    { s: 'box', d: [0.8, 0.8, 0.35], at: [0, 0.4, 0.92], c: 'wood' },                                      // steps, upper
    { s: 'box', d: [0.8, 0.4, 0.35], at: [0, 0.2, 1.3], c: 'wood-light' },                                 // steps, lower
    { s: 'cyl', d: [0.17, 0.17, 0.05], at: [-0.3, 1.6, -0.2], c: 'wood-light', seg: 8 },                   // stool seat
    { s: 'box', d: [0.04, 0.4, 0.04], at: [-0.38, 1.4, -0.14], c: 'wood-dark' },                           // stool legs
    { s: 'box', d: [0.04, 0.4, 0.04], at: [-0.22, 1.4, -0.14], c: 'wood-dark' },
    { s: 'box', d: [0.04, 0.4, 0.04], at: [-0.3, 1.4, -0.28], c: 'wood-dark' },
    { s: 'cyl', d: [0.05, 0.05, 0.25], at: [0.45, 1.325, -0.5], c: 'iron-dark', seg: 8 },                 // pole holder
    { s: 'cyl', d: [0.02, 0.02, 2.2], at: [0.45, 2.4, -0.5], c: 'wood-light', seg: 6 },                    // pole
    { s: 'box', d: [0.55, 0.35, 0.01], at: [0.725, 3.3, -0.5], c: 'yellow', name: 'flag' },                // yellow flag
  ],
};

const COW_PAT: PrefabDef = {
  id: 'cow-pat', name: 'Cow Pat', category: 'prop', uses: ['place'],
  tags: ['cow', 'pat', 'dung', 'poo', 'cowpat', 'corner', 'flat', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  about: 'Gnome Theft Auto: a cow pat. A flat brown splat about 0.9 m across and 0.08 m tall: three squashed dark brown lumps. Lies flat on the ground: give it a draw layer, not just a lift. Life-size metres.',
  examine: [
    'A cow pat, round and brown and enormous, warm in the way only a morning can be. A single fly has claimed it as a country.',
    'Saying: look where you step, because the Dirt Bowl has a corner named for this and it is not being polite.',
    'Tip: go round. Cars that go through it come out looking like they lost a very ambitious argument.',
    'Joke: it is the only thing in the Dirt Bowl that is not at all in a hurry.',
    'The cow responsible has been identified, interviewed and let go, as the evidence was the whole thing.',
  ],
  parts: [
    { s: 'ball', d: [0.45], at: [0, 0.04, 0], scale: [1, 0.09, 0.95], c: 0x4f3a1f, seg: 8 },
    { s: 'ball', d: [0.28], at: [0.2, 0.05, 0.12], scale: [1, 0.18, 1], c: 0x5a4224, seg: 7 },
    { s: 'ball', d: [0.2], at: [-0.15, 0.05, -0.1], scale: [1, 0.2, 1], c: 0x452f19, seg: 7 },
    { s: 'ball', d: [0.018], at: [0.25, 0.1, 0.12], c: 'ink', seg: 5 },                                      // the fly
  ],
};

const MUD_CLOD: PrefabDef = {
  id: 'mud-clod', name: 'Mud Clod', category: 'prop', uses: ['place'],
  tags: ['mud', 'clod', 'dirt', 'lump', 'wet', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  about: 'Gnome Theft Auto: a lump of wet mud about 0.35 m across: two squashed dark brown balls and a shiny spot. Throw a handful about the track. Life-size metres.',
  examine: [
    'A lump of wet mud thrown off a tyre. It is still warm, and has already made up its mind to ruin somebody\'s day.',
    'Saying: a clod is just a hill that got tired of waiting.',
    'Tip: do not pick it up. It has been picked up before, and it has plans.',
    'Joke: the Dirt Bowl makes a hundred clods an hour and sells none of them, which is why nobody has got rich yet.',
    'It sits very still, in a way that suggests it is considering becoming a boulder.',
  ],
  parts: [
    { s: 'ball', d: [0.18], at: [0, 0.14, 0], scale: [1, 0.8, 0.9], c: 0x3b2a1c, seg: 7 },
    { s: 'ball', d: [0.12], at: [0.17, 0.09, 0.06], scale: [1, 0.75, 1], c: 0x4b3624, seg: 6 },
    { s: 'ball', d: [0.05], at: [-0.04, 0.2, 0.06], scale: [1, 0.5, 1], c: 0x6b4a2f, seg: 5 },             // wet shine
  ],
};

const flag = (x: number, c: Part['c']): Part => (
  { s: 'box', d: [0.22, 0.22, 0.01], at: [x, 4.85, 0.0], rot: [0, 0, 45], c }
);

const RUTBOTTOM_GATE_FRAME: PrefabDef = {
  id: 'rutbottom-gate-frame', name: 'Dirt Bowl Gate Frame', category: 'prop', uses: ['place'],
  tags: ['gate', 'frame', 'arch', 'timber', 'board', 'entrance', 'flags', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  footprint: { r: 0.05, h: 0.05 }, // token size (the catalog test needs one for a life-size prop): do not make it solid, the lane stays open
  about: 'Gnome Theft Auto: the Dirt Bowl gate frame over a 6.8 m lane (clear between the posts), front +z. Two 4.5 m timber posts at x +-3.6, a crossbeam at y 4.35 with outside knee braces, flag masts above and a string of three flags at y 4.85. The blank board (part "board", 6.2 x 1.2 m, both faces at z +-0.08, centre y 3.65) is for the game to print RUTBOTTOM DIRT BOWL on. The footprint is a token 5 cm: do not make it solid, give the two posts their own colliders so the lane stays open. About 9.2 x 5.2 x 0.7 m. Life-size metres.',
  examine: [
    'A rough timber frame over the lane, with a board hanging off it like a sign that wants to be believed.',
    'The knee braces are knocked in at an angle that suggests the builder did the sums in the pub.',
    'Saying: a gate with a board is an entrance, and a gate without a board is a pair of posts that got ideas.',
    'Tip: the bunting is for the fans and the board is for the marshal. Neither is for the drivers, who will not look up.',
    'Joke: the board has been repainted every year since the track opened, and the spelling has been wrong for exactly as long.',
  ],
  parts: [
    { s: 'box', d: [0.7, 0.3, 0.7], at: [3.6, 0.15, 0], c: 'stone-dark', mirror: true },                    // post footings
    { s: 'box', d: [0.4, 4.5, 0.4], at: [3.6, 2.25, 0], c: 'wood-dark', mirror: true },                     // posts
    { s: 'box', d: [9.2, 0.3, 0.4], at: [0, 4.35, 0], c: 'wood' },                                         // crossbeam
    { s: 'box', d: [0.2, 1.08, 0.2], at: [4.1, 3.75, 0], rot: [0, 0, -33.7], c: 'wood', mirror: true },    // knee braces, outside
    { s: 'box', d: [6.2, 1.2, 0.16], at: [0, 3.65, 0], c: 'wood-light', name: 'board' },                   // blank board
    { s: 'box', d: [6.4, 0.08, 0.2], at: [0, 4.28, 0], c: 'wood-dark' },                                   // board trim, top
    { s: 'box', d: [6.4, 0.08, 0.2], at: [0, 3.02, 0], c: 'wood-dark' },                                   // board trim, bottom
    { s: 'box', d: [0.04, 0.3, 0.04], at: [2.8, 4.15, 0], c: 'burlap', mirror: true },                     // hangers
    { s: 'cyl', d: [0.03, 0.03, 0.6], at: [3.6, 4.8, 0], c: 'wood-light', seg: 6, mirror: true },          // flag masts
    { s: 'box', d: [7.2, 0.02, 0.02], at: [0, 5.1, 0], c: 'burlap' },                                      // flag string
    flag(-1.6, 'red'), flag(0, 'yellow'), flag(1.6, 'blue'),
  ],
};

const TICKET_BARREL: PrefabDef = {
  id: 'ticket-barrel', name: 'Ticket Barrel', category: 'prop', uses: ['place'],
  tags: ['barrel', 'ticket', 'cash', 'tin', 'flag', 'gate', 'dirt', 'bowl', 'gta', 'rutbottom'], emoji: [],
  footprint: { r: 0.45, h: 1.6 },
  about: 'Gnome Theft Auto: the Dirt Bowl ticket barrel. A 0.9 m barrel with a slotted lid, a steel cash tin on top, a ticket stub plate on the front (+z) and a small striped flag on a pole. Life-size metres.',
  examine: [
    'A barrel with a slot in the lid and a cash tin on top. You put the money in the slot and the tin makes a noise about it.',
    'The striped flag says "OPEN". It has said "OPEN" all week, including on the days of the rain.',
    'Saying: the ticket barrel never sleeps, because nobody has ever come back to ask for change.',
    'Tip: tickets are free if you are small enough to stand behind the barrel. The barrel has not figured out how to check.',
    'Joke: the slot takes coins, tickets, leaves and one very determined acorn, and gives back nothing.',
  ],
  parts: [
    { s: 'cyl', d: [0.4, 0.35, 0.3], at: [0, 0.15, 0], c: 'wood', seg: 12 },                               // barrel, lower
    { s: 'cyl', d: [0.4, 0.4, 0.3], at: [0, 0.45, 0], c: 'wood', seg: 12 },                                // middle
    { s: 'cyl', d: [0.35, 0.4, 0.3], at: [0, 0.75, 0], c: 'wood', seg: 12 },                               // upper
    { s: 'cyl', d: [0.395, 0.395, 0.035], at: [0, 0.15, 0], c: 'iron-dark', seg: 12 },                     // hoops
    { s: 'cyl', d: [0.42, 0.42, 0.035], at: [0, 0.45, 0], c: 'iron-dark', seg: 12 },
    { s: 'cyl', d: [0.395, 0.395, 0.035], at: [0, 0.75, 0], c: 'iron-dark', seg: 12 },
    { s: 'cyl', d: [0.35, 0.35, 0.04], at: [0, 0.92, 0], c: 'wood-light', seg: 12 },                       // lid
    { s: 'box', d: [0.2, 0.01, 0.03], at: [0, 0.943, 0.12], c: 'black' },                                  // slot
    { s: 'box', d: [0.3, 0.1, 0.2], at: [0.1, 1.0, -0.08], c: 'steel' },                                   // cash tin
    { s: 'box', d: [0.31, 0.02, 0.21], at: [0.1, 1.06, -0.08], c: 'red' },                                 // tin lid
    { s: 'box', d: [0.28, 0.14, 0.02], at: [0, 0.5, 0.405], c: 'paper' },                                  // ticket stub plate
    { s: 'cyl', d: [0.012, 0.012, 0.55], at: [-0.22, 1.215, -0.1], c: 'wood-dark', seg: 6 },               // flag pole
    { s: 'box', d: [0.28, 0.04, 0.008], at: [-0.08, 1.45, -0.1], c: 'red' },                               // striped flag
    { s: 'box', d: [0.28, 0.04, 0.008], at: [-0.08, 1.41, -0.1], c: 'white' },
    { s: 'box', d: [0.28, 0.04, 0.008], at: [-0.08, 1.37, -0.1], c: 'red' },
  ],
};

export const GTA_EAST_FIELD_KIT: readonly PrefabDef[] = [
  FIELD_STATION_HUT, WEATHER_MAST, RAIN_GAUGE, SOIL_CORE_RACK, PLOT_STAKE,
  WHEEL_CHOCKS, TIE_DOWN_PEG, AERO_TOOL_CART, FUEL_BOWSER,
  TYRE_WALL, MARSHAL_POST, COW_PAT, MUD_CLOD, RUTBOTTOM_GATE_FRAME, TICKET_BARREL,
];
