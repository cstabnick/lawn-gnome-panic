// The Unmown landforms (region document the-unmown.level.json, data.terrain): an unmown corner, rolling ground with
// small tussocky hummocks. Paint (FX15, D16): bare dirt on the steep bits, forest floor under Oldroot Wood and in olive
// patches, moss on Reedmere's wet rim, and straw long grass everywhere else (never the Commons' bright
// meadow). Mirrored in assembly/kernel.ts evalRegionPaint (reg 12): keep the two in step.
import { fbm } from './noise';
import type { GroundFacts, Landform, LandformInput, PaintKind } from './types';

/** Oldroot Wood's floor (FX15 pulls the wood's south edge to z -1360). */
const OLDROOT = { x0: -1800, x1: -1540, z0: -1730, z1: -1340 };

const DEFAULTS = { swell: 3, swellScale: 200, hummocks: 1.2, hummockScale: 40 };

function param(input: LandformInput, name: keyof typeof DEFAULTS): number {
  return input.params[name] ?? DEFAULTS[name];
}

export const landform: Landform = {
  id: 'gta-preserve-relief',
  version: 1,
  relief(x, z, input) {
    const swell = param(input, 'swell') * fbm(x / param(input, 'swellScale'), z / param(input, 'swellScale'), 111, 3);
    const hummocks = param(input, 'hummocks') * fbm(x / param(input, 'hummockScale'), z / param(input, 'hummockScale'), 113, 2);
    return swell + hummocks;
  },
  paint(x, z, g: GroundFacts): PaintKind | null {
    if (g.slope > 0.35) return 'dirt';
    if (x > OLDROOT.x0 && x < OLDROOT.x1 && z > OLDROOT.z0 && z < OLDROOT.z1) return 'forest';
    if (g.waterDist < 6) return 'moss';
    return fbm(x / 150, z / 150, 115, 2) > 0.55 ? 'forest' : 'straw';
  },
};
