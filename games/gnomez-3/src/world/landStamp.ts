// Land-use tile stamping (world revamp 2): turns the natural tiles of farmland, pasture, golf, allotment and common
// areas into fields (FARM), hedgerows (TREE), farm tracks (ROAD), mown grass (PARK), bunkers (BEACH) and ponds (WATER).
// Only GRASS, FOREST and HILL tiles change; 'wild' and 'suburb' blocks are skipped. Pure in (w, world tile).
import { fieldAt, FIELD_TILES, golfCourse, golfPartAt, placeAt, PLOT_TILES, type FieldCell, type LandUse } from './landuse';
import { hash2, mixSeed } from './rng';
import { T } from './tiles';
import type { MacroWorld, RegionTiles } from './types';

/** Land use is looked up once per block of BLOCK x BLOCK tiles (at the block centre). */
const BLOCK = 4;
/** Standing water depth set on pond tiles (matches the terrain's water values). */
const POND_WATER = 60;
/** Tree clumps in common land: one in this many 8x8 blocks keeps its natural tiles. */
const COMMON_CLUMP_CHANCE = 0.12;
/** Forest clumps kept inside a golf course's rough. */
const ROUGH_CLUMP_CHANCE = 0.06;
/** Field edges (tile kinds). */
const EDGE_HEDGE = 1;
const EDGE_TRACK = 2;
const EDGE_BOUNDARY = 3;
const TRACK_COND = 120;
const FARM_COND = 160;

function isNatural(t: number): boolean {
  return t === T.GRASS || t === T.FOREST || t === T.HILL;
}

/** Stamps one natural tile for a farmland field. Hedgerow tiles are trees, added to out.trees. */
function stampFarm(out: RegionTiles, i: number, wx: number, wy: number, f: FieldCell): void {
  if (f.edge === EDGE_HEDGE) {
    if ((wx + wy) % 2 === 0) setTree(out, i, wx, wy);
    else setTile(out, i, T.GRASS, 0);
  } else if (f.edge === EDGE_TRACK) {
    setTile(out, i, T.ROAD, TRACK_COND);
  } else if (f.edge === EDGE_BOUNDARY) {
    setTile(out, i, T.GRASS, 0);
  } else {
    // Field interior: every crop reads as cultivated land (hay and fallow included).
    setTile(out, i, T.FARM, FARM_COND);
  }
}

function setTile(out: RegionTiles, i: number, tile: number, cond: number): void {
  out.tile[i] = tile;
  out.roadCond[i] = cond;
  out.water[i] = 0;
}

function setTree(out: RegionTiles, i: number, wx: number, wy: number): void {
  setTile(out, i, T.TREE, 0);
  out.trees.push({ x: wx - out.originX, y: wy - out.originY, species: 2 });
}

/**
 * Stamps land use into chunk `out` (WORLD origin out.originX/originY, size out.size). Called by materializeChunk after
 * homesteads and before placeTrees. Only touches natural tiles (GRASS, FOREST, HILL); never roads, lots or sites.
 */
export function stampLandUse(w: MacroWorld, out: RegionTiles): void {
  const seed = w.spec.seed;
  const size = out.size;
  const clumpSalt = mixSeed(seed, 0x1a4d);
  const roughSalt = mixSeed(seed, 0x1a4e);
  for (let by = 0; by < size; by += BLOCK) {
    for (let bx = 0; bx < size; bx += BLOCK) {
      const cwx = out.originX + bx + BLOCK / 2;
      const cwy = out.originY + by + BLOCK / 2;
      const place = placeAt(w, cwx, cwy);
      const use: LandUse = place.use;
      if (use === 'wild' || use === 'suburb') continue;
      const golf = use === 'golf' ? golfCourse(seed, place) : null;
      for (let ly = by; ly < Math.min(by + BLOCK, size); ly++) {
        for (let lx = bx; lx < Math.min(bx + BLOCK, size); lx++) {
          const i = ly * size + lx;
          const t = out.tile[i];
          if (!isNatural(t)) continue;
          const wx = out.originX + lx;
          const wy = out.originY + ly;
          switch (use) {
            case 'farmland':
              stampFarm(out, i, wx, wy, fieldAt(seed, wx, wy, FIELD_TILES));
              break;
            case 'pasture': {
              const f = fieldAt(seed, wx, wy, FIELD_TILES);
              if (f.edge === EDGE_TRACK) setTile(out, i, T.ROAD, TRACK_COND);
              else setTile(out, i, T.GRASS, 0);
              break;
            }
            case 'golf': {
              const part = golfPartAt(golf!, wx, wy);
              if (part === 'rough') {
                if (t === T.FOREST && hash2(wx >> 3, wy >> 3, roughSalt) < ROUGH_CLUMP_CHANCE) continue; // whole 8-tile clumps, not scattered trees
                setTile(out, i, T.GRASS, 0);
              } else if (part === 'bunker') {
                setTile(out, i, T.BEACH, 0);
              } else if (part === 'pond') {
                setTile(out, i, T.WATER, 0);
                out.water[i] = POND_WATER;
              } else {
                setTile(out, i, T.PARK, 0); // fairway, green, tee
              }
              break;
            }
            case 'allotments': {
              const f = fieldAt(seed, wx, wy, PLOT_TILES);
              if (f.edge === 0) setTile(out, i, T.FARM, FARM_COND);
              else setTile(out, i, T.PARK, 0);
              break;
            }
            case 'common': {
              if (hash2(wx >> 3, wy >> 3, clumpSalt) < COMMON_CLUMP_CHANCE) continue;
              setTile(out, i, T.PARK, 0);
              break;
            }
          }
        }
      }
    }
  }
}
