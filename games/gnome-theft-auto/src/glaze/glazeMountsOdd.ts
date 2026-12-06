// Pay 'n' Glaze mounts for the odd rides, the golf cart and the dirt bike: where lamps, fittings and decals go on each prefab.
// Hand-tuned data (prefab-local, before the vehicle's root scale), like glazeMounts.ts. Numbers come from a probe of each built
// prefab (Box3 of the meshes and the pivot positions). Fields left out (wheels) fall back to @lawn/glaze deriveMounts, which reads the
// wheel-0..3 pivots. `steer: null` on every one: the driver's control and grips come from driveGrips.ts DRIVE_CONTROLS (its body
// variants), never from a derived steer mount. G7#3.
import { defineMounts } from '@lawn/glaze';

/** defineMounts for every odd-ride prefab, the golf cart and the dirt bike. Called once from glazeMounts.ts registerGlazeMounts. */
export function registerOddMounts(): void {
  // Pot Rod: a tapered 10-sided clay pot on a plank. No lamps of its own: they bolt onto the chassis nose (the pot is round). The pot's
  // flat flanks (x 0.307) are the side panels; the back of the pot is a corner, so the tail decal goes on the chassis end.
  defineMounts('gta-pot-rod', {
    width: 0.77,
    length: 1.09,
    height: 0.607,
    points: {
      hood: [0, 0.225, 0.39],
      front: [0, 0.2, 0.5],
      rear: [0, 0.2, -0.5],
      seat: [0, 0.26, -0.05],
      dash: [0, 0.55, 0.2],
      top: [0, 0.607, -0.1],
      side: [0.31, 0.42, -0.1],
    },
    lamps: [[0.2, 0.2, 0.5], [-0.2, 0.2, 0.5]],
    steer: null,
    panels: [
      { id: 'left', at: [0.311, 0.42, -0.1], size: [0.2, 0.14], rot: [0, 90, 0] },
      { id: 'right', at: [-0.311, 0.42, -0.1], size: [0.2, 0.14], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.229, 0.39], size: [0.4, 0.18], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.2, -0.504], size: [0.3, 0.04], rot: [0, 180, 0] },
    ],
  });

  // Lawn Roller: the drum is the front wheel, the engine sits behind it, the seat on a post at the back. No lamps of its own: they go on
  // the drum's front rim at hub height. Side and hood decals are on the engine block (clear of the drum and the rear wheels).
  defineMounts('gta-lawn-roller', {
    width: 0.96,
    length: 1.22,
    height: 0.92,
    points: {
      hood: [0, 0.52, 0],
      front: [0, 0.28, 0.7],
      rear: [0, 0.42, -0.49],
      seat: [0, 0.47, -0.3],
      dash: [0, 0.5, 0],
      top: [0, 0.92, -0.25],
      side: [0.25, 0.37, 0],
    },
    lamps: [[0.3, 0.28, 0.7], [-0.3, 0.28, 0.7]],
    steer: null,
    panels: [
      { id: 'left', at: [0.254, 0.37, 0], size: [0.26, 0.26], rot: [0, 90, 0] },
      { id: 'right', at: [-0.254, 0.37, 0], size: [0.26, 0.26], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.524, 0], size: [0.4, 0.2], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.42, -0.494], size: [0.44, 0.08], rot: [0, 180, 0] },
    ],
  });

  // Teacup Trundler: a round, tapered 12-sided cup on a saucer. Lamps bolt onto the cup's front flank (no lamps of its own). Side decals are
  // small and sit on the flat facets of the back quarters (clear of the +x handle); the tea surface is the hood.
  defineMounts('gta-teacup-trundler', {
    width: 1,
    length: 1,
    height: 0.542,
    points: {
      hood: [0, 0.514, 0.15],
      front: [0, 0.3, 0.376],
      rear: [0, 0.3, -0.376],
      seat: [0, 0.2, 0],
      dash: [0, 0.4, 0.2],
      top: [0, 0.542, 0],
      side: [0.376, 0.3, 0],
    },
    lamps: [[0.16, 0.35, 0.335], [-0.16, 0.35, 0.335]],
    steer: null,
    panels: [
      { id: 'left', at: [0.2595, 0.35, -0.2595], size: [0.16, 0.12], rot: [0, 135, 0] },
      { id: 'right', at: [-0.2595, 0.35, -0.2595], size: [0.16, 0.12], rot: [0, -135, 0] },
      { id: 'hood', at: [0, 0.514, 0.15], size: [0.35, 0.2], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.3, -0.368], size: [0.1, 0.1], rot: [0, 180, 0] },
    ],
  });

  // Barrow Buggy: a wheelbarrow tray with the engine at the front and the handles trailing behind (so length includes them). Lamps on the
  // tray's front wall; decals on the tray walls, above the handles.
  defineMounts('gta-barrow-buggy', {
    width: 0.68,
    length: 1.88,
    height: 0.522,
    points: {
      hood: [0, 0.484, 0.21],
      front: [0, 0.4, 0.395],
      rear: [0, 0.4, -0.395],
      seat: [0, 0.32, -0.1],
      dash: [0, 0.5, 0.33],
      top: [0, 0.522, 0],
      side: [0.315, 0.4, 0],
    },
    lamps: [[0.17, 0.4, 0.395], [-0.17, 0.4, 0.395]],
    steer: null,
    panels: [
      { id: 'left', at: [0.319, 0.4, 0], size: [0.6, 0.18], rot: [0, 90, 0] },
      { id: 'right', at: [-0.319, 0.4, 0], size: [0.6, 0.18], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.484, 0.21], size: [0.22, 0.16], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.42, -0.399], size: [0.3, 0.14], rot: [0, 180, 0] },
    ],
  });

  // Golf cart: width and length are the tub and hood (not the wheels); height includes the canopy, and `top` is the canopy roof. Lamps on
  // the cream hood's front; decals on the tub's flank between the wheels, the hood top and the tub's tail.
  defineMounts('golf-cart', {
    width: 1.3,
    length: 2.25,
    height: 2.1,
    points: {
      hood: [0, 0.55, 0.75],
      front: [0, 0.45, 1.15],
      rear: [0, 0.4, -1.1],
      seat: [0, 0.75, -0.25],
      dash: [0, 0.57, 0.4],
      top: [0, 2.1, -0.25],
      side: [0.65, 0.4, -0.1],
    },
    lamps: [[0.3, 0.45, 1.15], [-0.3, 0.45, 1.15]],
    steer: null,
    panels: [
      { id: 'left', at: [0.654, 0.38, -0.1], size: [0.9, 0.24], rot: [0, 90, 0] },
      { id: 'right', at: [-0.654, 0.38, -0.1], size: [0.9, 0.24], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.554, 0.75], size: [0.8, 0.6], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.4, -1.104], size: [1.1, 0.3], rot: [0, 180, 0] },
    ],
  });

  // Knobbly Dirt-Mower: a slim bike (two wheels on the centre line, no wheel-2/3). Lamps flank the front fork's top; decals on the tank
  // (sides and top) and the saddle's tail.
  defineMounts('dirt-mower-bike', {
    width: 0.48,
    length: 1.148,
    height: 0.643,
    points: {
      hood: [0, 0.5, 0.12],
      front: [0, 0.4, 0.3],
      rear: [0, 0.4, -0.404],
      seat: [0, 0.43, -0.2],
      dash: [0, 0.6, 0.15],
      top: [0, 0.643, -0.1],
      side: [0.1, 0.42, 0.12],
    },
    lamps: [[0.08, 0.55, 0.3], [-0.08, 0.55, 0.3]],
    steer: null,
    panels: [
      { id: 'left', at: [0.104, 0.42, 0.12], size: [0.24, 0.14], rot: [0, 90, 0] },
      { id: 'right', at: [-0.104, 0.42, 0.12], size: [0.24, 0.14], rot: [0, -90, 0] },
      { id: 'hood', at: [0, 0.504, 0.12], size: [0.16, 0.24], rot: [-90, 0, 0] },
      { id: 'rear', at: [0, 0.4, -0.404], size: [0.14, 0.05], rot: [0, 180, 0] },
    ],
  });
}
