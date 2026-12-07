// Yards and courtyards (R2-FX04, D60): the blocks no lane cuts were still lawn. Each is now shut in by garden walls with one
// gate ajar, and filled with somebody's own little corner of the town.
//   - Left Bank: walled backyards (three blocks), each split into three to five yards of different owners, grass broken
//     by beds and gravel paths.
//   - Old Town: shared courtyards (three blocks) laid in gravel or worn setts: washing lines, benches, a pump or a bird
//     bath, bicycles against the walls, pots on the steps.
// Pure data (../plan.ts). Walls and gates come from ../yardKit.ts; every piece is an existing prefab.
import type { AmbientGnomeDef } from '../../npc/ambientGnomes';
import { PI, yardKit, type YardKit } from '../yardKit';
import type { DistrictPlan } from '../plan';

const SOLID_BENCH = { w: 1.6, d: 0.6, h: 0.9 } as const;

/** A bench turned to face (tx, tz) from (x, z). */
const facing = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);

// ================================================================================================================
// LEFT BANK
// ================================================================================================================

/** Block 1 (block-lb): between the Rue Ouest's backs and the Boulevard's, z -152..-68, behind the Radio Adagio lay-by. */
function lbBlockOne(k: YardKit): void {
  const { prop, sign, patch, wall } = k;
  const X0 = -1753.2, X1 = -1713;
  // The street edge: the lay-by's west side (x -1732.4, z -74..-128) is a garden wall with one gate ajar and one arch.
  wall([-1732.4, -74], [-1732.4, -128], { gaps: [{ at: 25, w: 2.4, gate: 'ajar' }, { at: 38, w: 2, gate: 'arch' }] });
  sign('plaque', 'JARDINS PARTICULIERS\nThe gate is for looking.', -1732.05, -93, PI / 2, { y: 1.35, w: 1.5, h: 0.55 });
  // The dividers (low stone), each with a gap where the gravel path goes through.
  wall([X0, -129.2], [X1, -129.2], { kind: 'low', gaps: [{ at: 9, w: 2.4 }] });
  wall([X0, -104.2], [-1732.6, -104.2], { kind: 'low', gaps: [{ at: 9, w: 2.4 }] });
  wall([X0, -82.2], [-1732.6, -82.2], { kind: 'low', gaps: [{ at: 9, w: 2.4 }] });
  wall([-1729.8, -152], [-1729.8, -130], { kind: 'low', gaps: [{ at: 11, w: 2.4 }] });
  // Gravel: the long path down the middle and the branches to the gate, the arch and the vegetable plot's cross walk.
  patch('gravel', -1741.9, -1740.1, -151.5, -68.5);
  patch('gravel', -1740.1, -1731.4, -99.9, -98.1);
  patch('gravel', -1740.1, -1731.4, -112.9, -111.1);
  patch('gravel', -1740.1, -1714, -141.4, -139.6);

  // Yard A1: the vegetable plot, in rows, with its scarecrow.
  for (const z of [-151.2, -147.7, -144.2, -137, -133.5]) {
    prop('allotment-bed', -1737.5, z);
    prop('allotment-bed', -1733.5, z);
    prop('allotment-bed', -1746, z);
    prop('allotment-bed', -1750.2, z);
  }
  prop('scarecrow', -1744, -140.3, { yaw: 0.4, solid: { r: 0.3, h: 2.5 } });
  prop('wheelbarrow', -1731.2, -148.5, { yaw: 1.2 });
  prop('pl-marrow', -1736.4, -146.3, { y: 0.02, yaw: 0.7 });
  prop('pl-marrow', -1744.8, -143.2, { y: 0.02, yaw: 2.1 });
  // Yard A2: the compost heap and its notice.
  prop('compost-heap', -1721, -147, { scale: 1.6, yaw: 0.5 });
  prop('compost-bin', -1725.5, -150.5, { solid: { r: 0.4, h: 1 } });
  prop('euro-water-butt', -1714.8, -150.2, { solid: { r: 0.35, h: 1.1 }, tint: 0x4f7a5a });
  prop('pl-produce-crate', -1717.5, -143.4, { yaw: 0.3, tint: 0x8aa84a });
  prop('euro-geranium-pot', -1728, -139.1, { tint: 0xd93636 });
  prop('euro-geranium-pot', -1728, -142.7, { tint: 0xd6459f });
  sign('menu', 'THE HEAP\nDo not feed after noon.\nIt is resting.', -1721, -143.4, 0);

  // Yard B: the espaliered pears on the dividing wall, a shed with its butt, a cold frame.
  prop('euro-espalier-pear', -1746.2, -105.2, { yaw: PI });
  prop('euro-espalier-pear', -1736.5, -105.2, { yaw: PI });
  prop('pl-allotment-shed', -1748.4, -125.4, { yaw: PI / 2, solid: { w: 1.7, d: 1.4, h: 2.3 } });
  prop('cold-frame', -1737.5, -126.4, { yaw: 0 });
  prop('wheelbarrow', -1744.5, -121.5, { yaw: 1 });
  prop('euro-geranium-pot', -1747, -122.8, { tint: 0xf2c230 });
  prop('euro-geranium-pot', -1747, -121.4, { tint: 0xd93636 });
  prop('park-bench', -1733.6, -119.5, { yaw: -PI / 2, solid: SOLID_BENCH });
  prop('euro-box-hedge', -1745, -108, { yaw: 0 });
  prop('euro-box-hedge', -1737.5, -108, { yaw: 0 });

  // Yard C: the gate yard, with the table laid for one under the vine.
  prop('euro-vine-pergola', -1736, -93.2, { yaw: 0 });
  prop('euro-cafe-table', -1736, -93.2, { yaw: 0.2 });
  prop('euro-cafe-chair', -1736, -92.4, { yaw: PI });                       // the sitter's chair, pulled out
  prop('euro-cafe-chair', -1736, -94.1, { yaw: PI });                       // the other, turned to the wall
  prop('pl-espresso-cup', -1736.1, -93.1, { y: 0.78 });
  prop('pl-croissant', -1735.7, -93.35, { y: 0.78, yaw: 0.8 });
  prop('pl-newspaper', -1736.3, -93.6, { y: 0.78, yaw: 0.4 });
  prop('euro-topiary-spiral', -1746, -99, { solid: { r: 0.4, h: 2.2 } });   // what the gate looks at
  prop('euro-geranium-bed', -1747.5, -90.5, { yaw: 0, tint: 0xd93636 });
  prop('euro-geranium-bed', -1745, -86.5, { yaw: 0, tint: 0xff9a3c });
  k.plan.vignettes.push({
    id: 'pl-lb-table-for-one', name: 'The table laid for one', x: -1736, z: -93.2,
    story: 'A garden table under a vine, laid for one: a cup, a croissant, the paper folded to the crossword. The second chair has been turned to face the wall, so that nobody can ask what the answer is.',
  });

  // Yard D: the hammock and the painter who is painting it.
  prop('fennel-hammock', -1745, -75, { yaw: 0 });
  prop('pl-easel', -1737.5, -75.5, { yaw: PI / 2 });
  prop('stool', -1735.2, -75.5, { yaw: 0 });
  prop('pl-espresso-cup', -1734.4, -76.5, { y: 0.02 });
  prop('euro-flower-trough', -1741.5, -70, { yaw: 0, solid: { w: 1.6, d: 0.5, h: 0.6 } });
}

/** Block 2: z -284..-182 between the Rue Ouest's east row and the Boulevard's west row, shut off from the Rue E by a wall. */
function lbBlockTwo(k: YardKit): void {
  const { prop, sign, patch, wall } = k;
  const X0 = -1747, X1 = -1715;
  // The street edge: the Rue E side, a garden wall facing south with a gate ajar.
  wall([X0, -181.2], [X1, -181.2], { gaps: [{ at: 16, w: 2.4, gate: 'ajar' }] });
  wall([X0, -262.4], [X1, -262.4], { kind: 'low', gaps: [{ at: 16, w: 2.4 }] });
  wall([X0, -237.4], [X1, -237.4], { kind: 'low', gaps: [{ at: 16, w: 2.4 }] });
  wall([X0, -209.6], [X1, -209.6], { kind: 'low', gaps: [{ at: 16, w: 2.4 }] });
  patch('gravel', -1731.9, -1730.1, -283.5, -238.5);
  patch('gravel', -1731.9, -1730.1, -208.5, -182);

  // Yard 1: the painter's yard: an easel, a chair and a sitter who has left.
  prop('pl-easel', -1738.5, -273, { yaw: PI / 2 });
  prop('euro-cafe-chair', -1733.6, -273, { yaw: -PI / 2 });
  prop('pl-espresso-cup', -1733.6, -273, { y: 0.45 });
  prop('pl-prints-rack', -1743.5, -279, { yaw: 0.3 });
  prop('pl-sheet-music', -1739.6, -271.4, { y: 0.02, yaw: 0.6 });
  prop('euro-geranium-bed', -1726, -280.5, { yaw: 0, tint: 0x8a4fb3 });
  prop('euro-geranium-bed', -1721, -280.5, { yaw: 0, tint: 0xf2c230 });
  prop('euro-water-butt', -1744.5, -267.5, { solid: { r: 0.35, h: 1.1 } });
  prop('euro-topiary-lollipop', -1719, -270, { solid: { r: 0.3, h: 1.6 } });
  k.plan.vignettes.push({
    id: 'pl-lb-empty-sitter', name: 'The sitter who left', x: -1736, z: -273,
    story: 'An easel faces an empty chair. The canvas shows the chair, finished; the espresso on its seat has long since gone cold, so the sitter left before the second coat.',
  });

  // Yard 2: the boules court and the grudge about it.
  prop('euro-boules-court', -1739, -250, { yaw: 0 });
  prop('pl-boule', -1738, -249.4, { y: 0.02 });
  prop('pl-boule', -1740.6, -250.8, { y: 0.02 });
  prop('pl-boule', -1736.2, -251, { y: 0.02 });
  prop('euro-cafe-chair', -1733.2, -252, { yaw: PI / 2 });
  prop('euro-cafe-chair', -1733.2, -247.5, { yaw: PI / 2 });
  prop('euro-bistro-set', -1723, -246, { yaw: 1.2, tint: 0x2f64c9 });
  prop('euro-box-hedge', -1745, -241, { yaw: 0 });
  prop('euro-box-hedge', -1722, -258, { yaw: 0 });
  sign('menu', 'BOULES\nThe score is disputed.\nThe boules are fine.', -1727, -259.4, 0);

  // Yard 3: the hammock, the bird bath and the pears on the street wall.
  prop('euro-espalier-pear', -1741, -182.2, { yaw: PI });
  prop('euro-espalier-pear', -1721, -182.2, { yaw: PI });
  prop('birdbath', -1731, -191, { solid: { r: 0.6, h: 0.8 } });
  prop('fennel-hammock', -1739.5, -198, { yaw: 0 });
  prop('euro-geranium-pot', -1744.5, -195, { tint: 0xd93636 });
  prop('euro-geranium-pot', -1718, -196, { tint: 0xd6459f });
  prop('park-bench', -1722.5, -201, { yaw: PI, solid: SOLID_BENCH });
  prop('euro-water-butt', -1717.5, -186, { solid: { r: 0.35, h: 1.1 }, tint: 0x4f7a5a });
}

/** Block 3: x -1677..-1647, z -400..-320 east of the Boulevard, shut off from the open lawn to its north by a wall. */
function lbBlockThree(k: YardKit): void {
  const { prop, sign, patch, wall } = k;
  const X0 = -1677, X1 = -1648;
  // The street edge: the north wall (the open lawn beyond), travelling west so the street is on the right.
  wall([X1, -402.5], [X0, -402.5], { gaps: [{ at: 14, w: 2.4, gate: 'ajar' }] });
  wall([X0, -376], [X1, -376], { kind: 'low', gaps: [{ at: 16, w: 2.4 }] });
  wall([X0, -351], [X1, -351], { kind: 'low', gaps: [{ at: 16, w: 2.4 }] });
  patch('gravel', -1661.9, -1660.1, -402, -321);

  // Yard 1: Madame's lunch under the vine.
  prop('euro-vine-pergola', -1668, -390, { yaw: 0 });
  prop('euro-bistro-set', -1668, -390, { yaw: 0.5, tint: 0xd9a066 });
  prop('pl-bread-basket', -1666.4, -388.8, { yaw: 0.4, y: 0.02, solid: { w: 0.6, d: 0.5, h: 0.5 } });
  prop('euro-geranium-pot', -1673, -398, { tint: 0xd93636 });
  prop('euro-geranium-pot', -1673, -396.4, { tint: 0xf2c230 });
  prop('euro-box-hedge', -1655, -396, { yaw: 0 });
  prop('euro-box-hedge', -1653, -396, { yaw: 0 });
  prop('euro-espalier-pear', -1669, -377.2, { yaw: PI });
  prop('euro-water-butt', -1651.5, -381, { solid: { r: 0.35, h: 1.1 } });

  // Yard 2: the bird bath that three neighbours pretend is theirs.
  prop('birdbath', -1653, -363, { solid: { r: 0.6, h: 0.8 } });
  prop('park-bench', -1653, -358, { yaw: PI, solid: SOLID_BENCH });
  prop('park-bench', -1657, -363, { yaw: PI / 2, solid: SOLID_BENCH });
  prop('bird-pigeon', -1651.4, -362, { yaw: 1.7 });
  prop('bird-pigeon', -1654.3, -364.4, { yaw: 4.4 });
  prop('bird-pigeon', -1652.2, -365, { yaw: 3.1 });
  prop('pl-bread-basket', -1655.6, -359.6, { yaw: 0.6, y: 0.02 });
  prop('euro-rose-arch', -1670, -363, { yaw: PI / 2 });
  prop('euro-geranium-bed', -1673, -356, { yaw: 0, tint: 0xd6459f });
  sign('menu', 'BIRD BATH\nPublic. Probably.\nThe pigeons have asked.', -1650.2, -366, -PI / 2);

  // Yard 3: the bicycle that is for sale.
  prop('workbench', -1670, -333, { yaw: 0, solid: { w: 1.8, d: 0.8, h: 0.9 } });
  prop('fallen-bicycle', -1668, -337, { yaw: 0.5 });
  prop('euro-bike-rack', -1652, -332, { yaw: PI, solid: { w: 1.8, d: 0.6, h: 1 } });
  prop('euro-bike-rack', -1652, -326, { yaw: PI, solid: { w: 1.8, d: 0.6, h: 1 } });
  prop('fallen-bicycle', -1657, -341, { yaw: 0.9 });
  prop('wheelbarrow', -1673, -343, { yaw: 2 });
  prop('euro-geranium-pot', -1649.5, -346, { tint: 0xd93636 });
  sign('menu', 'BICYCLE FOR SALE\nOne careful owner.\nWheels extra.', -1664.6, -337.5, 0);
  k.plan.vignettes.push({
    id: 'pl-lb-bicycle-for-sale', name: 'The bicycle for sale', x: -1668, z: -336,
    story: 'A bicycle on a workbench with a hand-painted notice: one careful owner, wheels extra. A second bicycle on its side nearby says the owner already bought the wheels.',
  });
}

/** Props the yards could not place because a building or road stood there (read by the probe test). */
export const YARD_SKIPS: string[] = [];

export function addLeftBankYards(plan: DistrictPlan): string[] {
  const k = yardKit(plan);
  lbBlockOne(k);
  lbBlockTwo(k);
  lbBlockThree(k);
  YARD_SKIPS.push(...k.skipped.map((s) => `lb ${s}`));
  return k.skipped;
}

// ================================================================================================================
// OLD TOWN
// ================================================================================================================

/** Court A (the washing court): x -1556..-1540, z -146..-108 behind the Rue A's west row, in worn setts. */
function otCourtA(k: YardKit, residents: AmbientGnomeDef[]): void {
  const { prop, sign, patch, wall } = k;
  patch('setts', -1556, -1540, -146, -108);
  patch('setts', -1563.6, -1556, -115.6, -110.4);
  // The gap in the west row at z -116..-110: a gate ajar.
  wall([-1561.8, -116.4], [-1561.8, -109.6], { gaps: [{ at: 3.4, w: 2.4, gate: 'ajar' }] });
  // The pump and the benches round it.
  prop('village-pump', -1548, -121, { solid: { r: 0.3, h: 1.4 } });
  prop('park-bench', -1553.8, -124, { yaw: PI / 2, solid: SOLID_BENCH });
  prop('park-bench', -1542.3, -124, { yaw: -PI / 2, solid: SOLID_BENCH });
  prop('euro-geranium-pot', -1551.2, -118.5, { tint: 0xd93636 });
  prop('euro-geranium-pot', -1544.8, -118.5, { tint: 0xf2c230 });
  // Bicycles against the walls, a flower trough under each window.
  prop('euro-bike-rack', -1555.2, -113.5, { yaw: PI / 2, solid: { w: 1.8, d: 0.6, h: 1 } });
  prop('euro-bike-rack', -1555.2, -128.5, { yaw: PI / 2, solid: { w: 1.8, d: 0.6, h: 1 } });
  prop('euro-flower-trough', -1540.8, -133, { yaw: -PI / 2, solid: { w: 1.6, d: 0.5, h: 0.6 } });
  prop('euro-flower-trough', -1540.8, -115, { yaw: -PI / 2, solid: { w: 1.6, d: 0.5, h: 0.6 } });
  prop('euro-geranium-pot', -1540.9, -131, { tint: 0xd6459f });
  prop('euro-geranium-pot', -1540.9, -129.5, { tint: 0xd93636 });
  // The laundry quarrel: two lines strung across the same corner, crossed over one sock.
  prop('euro-washing-line', -1549.2, -139.4, { yaw: 0.18 });
  prop('euro-washing-line', -1546.6, -138.4, { yaw: -0.5 });
  prop('wicker-basket', -1553.2, -141.3, { y: 0.03, yaw: 0.4 });
  prop('wicker-basket', -1543.6, -135.5, { y: 0.03, yaw: 2.4 });
  sign('poster', 'THE SOCK IS MINE\n(since March)', -1554.4, -137.8, PI / 2);
  sign('poster', 'THE SOCK IS MINE\n(since before March)', -1542, -139.6, -PI / 2);
  k.plan.vignettes.push({
    id: 'pl-ot-laundry-quarrel', name: 'The laundry quarrel', x: -1548, z: -139,
    story: 'Two washing lines, one from each side of the court, have been strung across each other, and one sock hangs pegged to both. Each neighbour has pinned a notice saying it is theirs, and neither will unpeg first.',
  });
  residents.push(
    {
      id: 'pl-ot-peglin', name: 'Clothilde Peglin', x: -1551.4, z: -140.6, yaw: facing(-1551.4, -140.6, -1547.6, -138.8), idle: 'argue',
      look: { hat: 0xd6459f, shirt: 0xf3d6cf, pants: 0x4a4f57, beard: null, dress: true, hair: { color: 0x8a5a2b, style: 'pigtails' } },
      bubble: 'That sock has my mother\'s darn in it. It was on my line first.',
    },
    {
      id: 'pl-ot-hemming', name: 'Ysolde Hemming', x: -1544.2, z: -137.6, yaw: facing(-1544.2, -137.6, -1547.6, -138.8), idle: 'argue',
      look: { hat: 0x3466b8, shirt: 0xe9e3d5, pants: 0x6b4a2e, beard: null, dress: true, hair: { color: 0xd9d0b8, style: 'bun' } },
      bubble: 'That darn is MINE. I darned it. Count the stitches, it is a mess.',
    },
  );
}

/** Court B (the bicycle court): x -1499..-1483, z -144..-96 in gravel. */
function otCourtB(k: YardKit): void {
  const { prop, sign, patch, wall } = k;
  patch('gravel', -1500, -1482, -144, -97);
  patch('setts', -1493.2, -1488.8, -117.2, -112.8, true);
  // The street edge on the south: a garden wall with a gate ajar.
  wall([-1502, -94.6], [-1480, -94.6], { gaps: [{ at: 11, w: 2.4, gate: 'ajar' }] });
  prop('birdbath', -1491, -115, { solid: { r: 0.6, h: 0.8 } });
  prop('bird-pigeon', -1489.5, -114, { yaw: 2.2 });
  for (const z of [-137, -131, -125, -119, -105, -101]) prop('euro-bike-rack', -1500.6, z, { yaw: PI / 2, solid: { w: 1.8, d: 0.6, h: 1 } });
  prop('fallen-bicycle', -1494, -123, { yaw: 0.5 });
  prop('fallen-bicycle', -1486.5, -128, { yaw: 2.4 });
  prop('park-bench', -1484, -111, { yaw: -PI / 2, solid: SOLID_BENCH });
  prop('park-bench', -1484, -119, { yaw: -PI / 2, solid: SOLID_BENCH });
  prop('euro-geranium-pot', -1481.8, -135, { tint: 0xd93636 });
  prop('euro-geranium-pot', -1481.8, -133.4, { tint: 0xf2c230 });
  prop('euro-geranium-pot', -1481.8, -104, { tint: 0xd6459f });
  prop('euro-lamp-post', -1491, -140, { solid: { r: 0.2, h: 4.2 } });
  sign('menu', 'COUR DES VÉLOS\nEvery bike is locked\nto another bike.', -1489, -140.4, PI);
  k.plan.vignettes.push({
    id: 'pl-ot-bike-chain', name: 'The chain of bicycles', x: -1493, z: -124,
    story: 'Every bicycle in the court is locked to another bicycle, and the last one is locked to the first. A bike on its side in the gravel says somebody pulled the wrong one.',
  });
}

/** Court C (the draughts court): x -1445..-1425, z -162..-92, shared by the Rue Haute's east row and the back row. */
function otCourtC(k: YardKit): void {
  const { prop, sign, patch, wall } = k;
  patch('gravel', -1446, -1424, -162, -93);
  patch('flags', -1457, -1419, -181, -166.2);
  patch('setts', -1438.6, -1431.4, -129.6, -122.4, true);
  // The street edge on the north: the Rue Haute's dead-end cross street ends in a garden wall with a gate ajar and an arch.
  wall([-1421, -165.4], [-1448, -165.4], { gaps: [{ at: 11, w: 2.4, gate: 'ajar' }, { at: 21, w: 2, gate: 'arch' }] });
  prop('birdbath', -1435, -126, { solid: { r: 0.6, h: 0.8 } });
  for (const [x, z, yaw] of [[-1435, -131.4, 0], [-1435, -120.6, PI], [-1440.4, -126, PI / 2], [-1429.6, -126, -PI / 2]] as const) {
    prop('park-bench', x, z, { yaw, solid: SOLID_BENCH });
  }
  // The draughts: a table, two chairs, two cups, and a game nobody won.
  prop('euro-cafe-table', -1435, -152, { yaw: 0 });
  prop('euro-cafe-chair', -1435, -150.9, { yaw: PI });
  prop('euro-cafe-chair', -1435, -153.1, { yaw: 0 });
  prop('pl-espresso-cup', -1435.25, -151.9, { y: 0.78 });
  prop('pl-espresso-cup', -1434.75, -152.1, { y: 0.78 });
  prop('pl-newspaper', -1434.9, -151.6, { y: 0.78, yaw: 1 });
  k.plan.vignettes.push({
    id: 'pl-ot-drawn-game', name: 'The drawn game', x: -1435, z: -152,
    story: 'A game of draughts at a round table, two chairs facing and two cups drained. A chalk note under the saucer says Draw (contested), and neither player has been back to collect it.',
  });
  // Washing lines, bicycles on the back wall, pots on the steps.
  prop('euro-washing-line', -1441, -143, { yaw: 0 });
  prop('euro-washing-line', -1431, -140, { yaw: 0.1 });
  for (const z of [-157, -151, -143, -135, -113, -107, -101]) prop('euro-bike-rack', -1425.4, z, { yaw: -PI / 2, solid: { w: 1.8, d: 0.6, h: 1 } });
  for (const z of [-158, -150, -142, -134, -118, -110, -102]) prop('euro-geranium-pot', -1445.4, z, { tint: z % 2 === 0 ? 0xd93636 : 0xf2c230 });
  prop('euro-flower-trough', -1445.4, -146.5, { yaw: PI / 2, solid: { w: 1.6, d: 0.5, h: 0.6 } });
  prop('euro-lamp-post', -1435, -160, { solid: { r: 0.2, h: 4.2 } });
  prop('euro-lamp-post', -1435, -96.5, { solid: { r: 0.2, h: 4.2 } });
  prop('euro-bistro-set', -1431, -106, { yaw: 0.6, tint: 0x2f64c9 });
  prop('pl-baguette', -1431.6, -105.4, { y: 0.8, yaw: 0.7 });
  sign('menu', 'COUR DES VOISINS\nQuiet after nine.\nBefore nine, also quiet.', -1435, -164.4, 0);
}

export function addOldTownCourts(plan: DistrictPlan): string[] {
  const k = yardKit(plan);
  otCourtA(k, plan.residents);
  otCourtB(k);
  otCourtC(k);
  YARD_SKIPS.push(...k.skipped.map((s) => `ot ${s}`));
  return k.skipped;
}
