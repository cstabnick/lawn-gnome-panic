// Pay 'n' Glaze mounts for the European rides (E29) and the E31 rides: where lamps, fittings and decals go on each prefab.
// Hand-tuned data (prefab-local, before the vehicle's root scale), like glazeMounts.ts. Numbers come from a probe of each built
// prefab (Box3 of its meshes and the positions of its named parts). Wheels are left out (derived from the wheel-N pivots).
// `steer: null` on every one: the driver's control and grips come from driveGrips.ts DRIVE_CONTROLS (its body variants),
// never from a derived steer mount. Closed cabs have no seat or dash point. G7#3.
import { defineMounts } from '@lawn/glaze';

/** defineMounts for every European / E31 ride prefab. Called once from glazeMounts.ts registerGlazeMounts. */
export function registerEuroMounts(): void {
  // Petit Pois: a closed hatchback. Round lamps flank the nose at z 0.57; the bonnet is a wedge (high at the windscreen, so the hood
  // decal sits on its rear edge); the roof slab has a sunroof and the pea pod, so `top` is behind both; the spare sits on the tailgate.
  defineMounts('gta-euro-hatch', {
    width: 0.7,
    length: 1.1,
    height: 0.62,
    points: {
      hood: [0, 0.42, 0.24],
      front: [0, 0.22, 0.55],
      rear: [0, 0.22, -0.55],
      top: [0, 0.62, -0.38],
      side: [0.35, 0.22, -0.33],
    },
    lamps: [[0.2, 0.26, 0.57], [-0.2, 0.26, 0.57]],
    steer: null,
    panels: [
      { id: 'left', at: [0.354, 0.255, -0.33], size: [0.3, 0.12], rot: [0, 90, 0] },
      { id: 'right', at: [-0.354, 0.255, -0.33], size: [0.3, 0.12], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.424, 0.24], size: [0.4, 0.08], rot: [-90, 0, 0] },
      { id: 'rear', at: [0.17, 0.22, -0.554], size: [0.2, 0.12], rot: [0, 180, 0] },
    ],
  });

  // Deux-Pots: an open tin car. Lamps on stalks (x 0.24, y 0.76); the ribbed bonnet's top is at 0.65; the canvas roll sits behind the bench.
  defineMounts('gta-deux-pots', {
    width: 0.76,
    length: 1.3,
    height: 0.85,
    points: {
      hood: [0, 0.65, 0.45],
      front: [0, 0.52, 0.65],
      rear: [0, 0.58, -0.65],
      seat: [0, 0.52, -0.41],
      dash: [0, 0.57, 0.24],
      top: [0, 0.85, -0.54],
      side: [0.31, 0.33, -0.05],
    },
    lamps: [[0.24, 0.76, 0.5], [-0.24, 0.76, 0.5]],
    steer: null,
    panels: [
      { id: 'left', at: [0.314, 0.33, -0.05], size: [0.4, 0.14], rot: [0, 90, 0] },
      { id: 'right', at: [-0.314, 0.33, -0.05], size: [0.4, 0.14], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.654, 0.45], size: [0.3, 0.3], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.58, -0.654], size: [0.5, 0.2], rot: [0, 180, 0] },
    ],
  });

  // Wespa: a scooter, open, on two wheels. One headlamp on the steering head (x 0), so the two lamps sit either side of it.
  // The hood decal goes on the floorboard (the leg shield is tilted); the rear decal on the crate's back.
  defineMounts('gta-wespa', {
    width: 0.48,
    length: 0.96,
    height: 0.84,
    points: {
      hood: [0, 0.16, 0.125],
      front: [0, 0.4, 0.275],
      rear: [0, 0.43, -0.48],
      seat: [0, 0.36, -0.1],
      dash: [0, 0.6, 0.28],
      top: [0, 0.49, -0.42],
      side: [0.15, 0.2, -0.28],
    },
    lamps: [[0.04, 0.68, 0.34], [-0.04, 0.68, 0.34]],
    steer: null,
    panels: [
      { id: 'left', at: [0.154, 0.2, -0.28], size: [0.12, 0.14], rot: [0, 90, 0] },
      { id: 'right', at: [-0.154, 0.2, -0.28], size: [0.12, 0.14], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.164, 0.125], size: [0.2, 0.18], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.43, -0.484], size: [0.14, 0.08], rot: [0, 180, 0] },
    ],
  });

  // Baguette Trike: a cargo trike with a striped canopy. The left decal goes on the sign board (the cargo side is covered by it);
  // the hood decal sits on the canopy, above its stripes. Lamps flank the steering head (the prefab has none of its own).
  defineMounts('gta-baguette-trike', {
    width: 0.78,
    length: 1.22,
    height: 1.06,
    points: {
      hood: [0, 1.056, -0.35],
      front: [0, 0.27, 0.5],
      rear: [0, 0.4, -0.61],
      seat: [0, 0.4, 0.08],
      dash: [0, 0.6, 0.28],
      top: [0, 1.056, -0.35],
      side: [0.35, 0.4, -0.35],
    },
    lamps: [[0.08, 0.55, 0.3], [-0.08, 0.55, 0.3]],
    steer: null,
    panels: [
      { id: 'left', at: [0.399, 0.42, -0.35], size: [0.28, 0.12], rot: [0, 90, 0] },
      { id: 'right', at: [-0.354, 0.4, -0.35], size: [0.4, 0.16], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 1.059, -0.35], size: [0.3, 0.4], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.4, -0.614], size: [0.5, 0.18], rot: [0, 180, 0] },
    ],
  });

  // Crepe Van: a closed ribbed van with a snub nose. Lamps at z 0.725; the cab roof (y 0.77) takes the hood decal; the serving hatch
  // is on the -x side, so the right decal sits behind it; `top` is the roof strip, clear of the menu board.
  defineMounts('gta-crepe-van', {
    width: 0.94,
    length: 1.56,
    height: 0.85,
    points: {
      hood: [0, 0.774, 0.54],
      front: [0, 0.31, 0.71],
      rear: [0, 0.5, -0.75],
      top: [0, 0.854, -0.55],
      side: [0.47, 0.5, -0.4],
    },
    lamps: [[0.28, 0.32, 0.725], [-0.28, 0.32, 0.725]],
    steer: null,
    panels: [
      { id: 'left', at: [0.474, 0.5, -0.4], size: [0.5, 0.3], rot: [0, 90, 0] },
      { id: 'right', at: [-0.474, 0.5, -0.46], size: [0.36, 0.3], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.774, 0.54], size: [0.6, 0.35], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.5, -0.754], size: [0.7, 0.4], rot: [0, 180, 0] },
    ],
  });

  // Unmown Ranger Buggy: an open two-seater with a roll bar. Lamps at (0.2, 0.38, 0.6); the bonnet top is y 0.41; the rear face
  // is mostly the spare wheel, so its decal sits beside it.
  defineMounts('gta-ranger-buggy', {
    width: 0.82,
    length: 1.28,
    height: 0.82,
    points: {
      hood: [0, 0.41, 0.42],
      front: [0, 0.35, 0.6],
      rear: [0, 0.25, -0.55],
      seat: [0, 0.31, -0.06],
      dash: [0, 0.47, 0.2],
      top: [0, 0.815, -0.03],
      side: [0.3, 0.25, 0],
    },
    lamps: [[0.2, 0.38, 0.6], [-0.2, 0.38, 0.6]],
    steer: null,
    panels: [
      { id: 'left', at: [0.304, 0.25, 0], size: [0.5, 0.1], rot: [0, 90, 0] },
      { id: 'right', at: [-0.304, 0.25, 0], size: [0.5, 0.1], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.414, 0.42], size: [0.4, 0.3], rot: [-90, 0, 0] },
      { id: 'rear', at: [0.19, 0.24, -0.554], size: [0.18, 0.1], rot: [0, 180, 0] },
    ],
  });

  // Snail-Shell Camper: a closed teal cab with a spiral shell behind it. The low chassis carries the side and rear decals; the cab
  // roof takes the hood decal; `top` is the shell's top (the apex knob sits behind it). Lamps at (0.28, 0.32, 0.8).
  defineMounts('gta-shell-camper', {
    width: 0.9,
    length: 1.8,
    height: 1.27,
    points: {
      hood: [0, 0.974, 0.5],
      front: [0, 0.19, 0.8],
      rear: [0, 0.19, -0.8],
      top: [0, 1.267, -0.35],
      side: [0.42, 0.19, 0],
    },
    lamps: [[0.28, 0.32, 0.8], [-0.28, 0.32, 0.8]],
    steer: null,
    panels: [
      { id: 'left', at: [0.424, 0.22, 0], size: [0.6, 0.08], rot: [0, 90, 0] },
      { id: 'right', at: [-0.424, 0.22, 0], size: [0.6, 0.08], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.974, 0.5], size: [0.7, 0.4], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.19, -0.804], size: [0.7, 0.14], rot: [0, 180, 0] },
    ],
  });

  // Ninety-Nine Cone Van: the Crepe Van's body with a big cone on the roof. Height is the body's (not the cone's) so fittings stay
  // small; `top` is the roof strip behind the cone; the hood decal is on the cab roof ahead of the speaker; the hatch is on -x.
  defineMounts('gta-cone-van', {
    width: 0.94,
    length: 1.56,
    height: 0.85,
    points: {
      hood: [0, 0.774, 0.4],
      front: [0, 0.31, 0.71],
      rear: [0, 0.6, -0.75],
      top: [0, 0.854, -0.6],
      side: [0.43, 0.6, -0.3],
    },
    lamps: [[0.28, 0.32, 0.725], [-0.28, 0.32, 0.725]],
    steer: null,
    panels: [
      { id: 'left', at: [0.434, 0.6, -0.3], size: [0.6, 0.2], rot: [0, 90, 0] },
      { id: 'right', at: [-0.434, 0.6, -0.55], size: [0.3, 0.2], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.774, 0.4], size: [0.6, 0.12], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.6, -0.754], size: [0.7, 0.2], rot: [0, 180, 0] },
    ],
  });
}
