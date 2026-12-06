// The average RGB colour of each ground texture (src/terrain/textures.ts), measured in headless Edge by
// `node tools/gta-ground-average.mjs <dev-server-url>` (the textures are canvas drawings, so node cannot sample them).
// Re-run the tool and paste the result here when a texture changes. Not a region colour: the map palette is src/map/palette.ts.
import type { GroundKind } from '../terrain/textures';

export const GROUND_AVERAGE: Readonly<Record<GroundKind, readonly [number, number, number]>> = {
  grass: [96, 171, 75], asphalt: [84, 84, 89], pavement: [197, 187, 164], sand: [215, 183, 122], forest: [66, 123, 62],
  snow: [229, 237, 243], farm: [138, 181, 76], moss: [48, 102, 88], meadow: [180, 214, 77], rock: [135, 130, 125],
  dirt: [158, 120, 78], gravel: [153, 148, 139], mud: [105, 80, 51], ice: [192, 227, 242], straw: [168, 159, 82],
};
