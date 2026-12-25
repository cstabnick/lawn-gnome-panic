// The Brim Gap Road (E33): the pass road over the Hatbrim. It leaves the north band road just east of Mittenholt, climbs
// the west face of Old Pate in hairpins to Brim Gap (the col between Old Pate and the Bobble, where the Top Hat café and
// lookout stand), drops down the east side to the High Tarn's west shore and runs back south to the north band road.
// A two-way asphalt road in the road graph. Data only; createTrack (../../raceTrack/trackDef.ts) does the geometry.
// Hand-laid on the real land (E33 G1), then re-fitted to the smoothed terrain (W3-1b): the road leaves the band road at x 648, switchbacks up the west face of Old Pate
// (the control points hug the contours; `lift` lets a leg ride a little above the slope where the face is steep), levels
// out over the col, then drops down the east side in two more hairpins (six in all) to the tarn basin and runs back south. The
// geometry test (hatbrim.geometry.test.ts) holds every rule: grade, curvature, hairpins, cut and fill, clearances.
import type { RouteDef, RouteSpot } from '../types';

export const BRIM_GAP_ROAD: RouteDef = {
  id: 'brim-gap-road',
  name: 'the Brim Gap Road',
  blurb: 'Pass road over the Hatbrim: hairpins, the Top Hat café at Brim Gap, down to the High Tarn.',
  kind: 'road',
  closed: false,
  width: 7,
  shoulder: 1.5,
  fade: 9,
  barrierOffset: 5,
  surface: 'asphalt',
  relief: 'ribbon',
  maxGrade: 0.088,
  smooth: 24,
  gates: 2,
  startOffset: 10,
  finishPad: 10,
  jumps: [],
  control: [
    { x: 648, z: -1301 }, { x: 646, z: -1340, lift: -0.8 }, { x: 643.4, z: -1366.1 }, { x: 650.1, z: -1378.5 },
    { x: 651.5, z: -1390.8, lift: 0.1 }, { x: 653.8, z: -1421.8, lift: 1 }, { x: 658.1, z: -1454.4, lift: 0.9 }, { x: 658.8, z: -1457, lift: 0.8 },
    { x: 683.8, z: -1471.9, lift: 0.9 }, { x: 686.8, z: -1491.5, lift: 0.9 }, { x: 679.3, z: -1499.3, lift: 0.9 }, { x: 649, z: -1497.3, lift: 0.9 },
    { x: 617.9, z: -1500.7, lift: 4 }, { x: 615.5, z: -1504.4, lift: 3.9 }, { x: 609, z: -1508.2, lift: 3.2 }, { x: 604.2, z: -1521.9, lift: 1.3 },
    { x: 614.2, z: -1533, lift: 0.1 }, { x: 631.8, z: -1528.7, lift: 1.8 }, { x: 632, z: -1528.7, lift: 1.9 }, { x: 641.8, z: -1526.5, lift: 1.6 },
    { x: 665, z: -1528.8, lift: 1.2 }, { x: 670.2, z: -1534.7, lift: 1.2 }, { x: 671.2, z: -1541.4, lift: 1.2 }, { x: 663.6, z: -1552.8, lift: 1.2 },
    { x: 616.9, z: -1557.3, lift: 1.4 }, { x: 600, z: -1576.3, lift: 1.4 }, { x: 587.7, z: -1586.1, lift: 1.9 }, { x: 592.8, z: -1606.1, lift: 1.9 },
    { x: 618.5, z: -1604.8, lift: 2 }, { x: 628.1, z: -1583.2, lift: 2.1 }, { x: 662.2, z: -1580.8, lift: 2.2 }, { x: 671.5, z: -1582.9, lift: 2.2 },
    { x: 713.5, z: -1569.4, lift: -0.4 }, { x: 731.1, z: -1583.3, lift: -0.5 }, { x: 739.9, z: -1583.3, lift: -1.1 }, { x: 757.9, z: -1585.4, lift: -1.1 },
    { x: 780.4, z: -1618.4, lift: -1.1 }, { x: 802, z: -1662.9, lift: -2.5 }, { x: 819.4, z: -1731.9, lift: -2.6 }, { x: 832.8, z: -1734.3, lift: -2.5 },
    { x: 841.9, z: -1723.7, lift: -2.5 }, { x: 836.2, z: -1694.5, lift: -2.2 }, { x: 838, z: -1659.7, lift: -1.3 }, { x: 832.4, z: -1644.5 },
    { x: 818.5, z: -1624.5, lift: 0.6 }, { x: 820.8, z: -1585.9, lift: 0.5 }, { x: 837.1, z: -1571.2, lift: -2.3 }, { x: 849.8, z: -1574.1, lift: -2.3 },
    { x: 855.2, z: -1586.6, lift: -2.2 }, { x: 846.1, z: -1604.9, lift: -2.2 }, { x: 867.5, z: -1660, lift: -2.2 }, { x: 865.9, z: -1679, lift: -0.1 },
    { x: 871.2, z: -1705.9 }, { x: 897, z: -1710, lift: 0.1 }, { x: 905.1, z: -1697.8, lift: 0.2 }, { x: 896, z: -1664.9, lift: 0.2 },
    { x: 886.9, z: -1621.6 }, { x: 876.9, z: -1601.8 }, { x: 897.2, z: -1543.5 }, { x: 922, z: -1510.6, lift: -0.1 },
    { x: 962.4, z: -1500.4, lift: -0.1 }, { x: 1026.5, z: -1513.8, lift: -0.1 }, { x: 1028.9, z: -1430.4, lift: 0.1 }, { x: 959.2, z: -1376.6, lift: -0.1 },
    { x: 958.7, z: -1340.9, lift: -0.1 }, { x: 950, z: -1320 }, { x: 950, z: -1298 },
  ],
};

/**
 * Named spots along the road: x, z and the way the thing there faces (yaw 0 = +z, south). `start` and `end` face the
 * way you drive; `hairpinN` stands on the apex of the Nth hairpin and faces the OUTSIDE of the turn (the drop side);
 * `cafe` is where the Top Hat café stands on its pad (on the flat just south of the road at the gap) and `lookout` the
 * railing on the pad's south-west edge, both facing south-west out over Mittenholt and the plain; the picnic and camper spots stand on the outside verge of the hairpins with the most room.
 */
export const BRIM_GAP_SPOTS: Readonly<Record<string, RouteSpot>> = {
  start: { x: 648, z: -1301, yaw: -3.04 },
  end: { x: 950, z: -1298, yaw: 0.13 },
  hairpin1: { x: 683.2, z: -1497.0, yaw: 2.43 },
  hairpin2: { x: 612.4, z: -1532.2, yaw: -2.64 },
  hairpin3: { x: 670.5, z: -1535.5, yaw: 1.19 },
  hairpin4: { x: 587.7, z: -1586.0, yaw: -1.22 },
  hairpin5: { x: 822.1, z: -1733.8, yaw: -2.68 },
  hairpin6: { x: 855.2, z: -1585.3, yaw: 1.49 },
  cafe: { x: 699, z: -1560, yaw: -0.93 },
  lookout: { x: 692, z: -1551, yaw: -0.93 },
  picnicHairpin: { x: 687.8, z: -1502.3, yaw: 2.43 },
  camperHairpin: { x: 609.8, z: -1537.0, yaw: -1.96 },
  tarnLayby: { x: 895, z: -1625, yaw: -0.12 },
};
