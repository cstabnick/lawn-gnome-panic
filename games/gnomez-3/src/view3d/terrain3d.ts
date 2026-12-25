// Pure terrain geometry for the low-detail 3D view. No DOM, no three.js import: the arrays
// feed a BufferGeometry in view3d.ts and the tests read them directly.
//
// One vertex per `cell x cell` tiles. Height comes from elevation (0..8 units), colour from
// the tile type, and claimed land is mixed toward its owner's colour. Claims are vertex colours,
// so there are no overlay planes to z-fight with the ground.

/** Vertex height range in world units (elevation 0..255 maps to 0..MAX_HEIGHT). */
export const MAX_HEIGHT = 8;
/** Share of the owner colour mixed into a claimed cell. */
export const CLAIM_MIX = 0.3;

/** Tile colours by tile type id (0..19). Unknown ids use the fallback grey. */
export const TILE_RGB: Record<number, [number, number, number]> = {
  0: [38, 92, 150], // Water
  1: [214, 196, 140], // Coast / Beach
  2: [82, 104, 62], // Swamp / Marsh
  3: [96, 152, 70], // Grassland
  4: [44, 110, 52], // Forest
  5: [132, 124, 110], // Hill / Ridge
  6: [150, 150, 156], // Mountain Peak
  7: [58, 58, 62], // Asphalt Road
  8: [176, 150, 120], // Town
  9: [150, 140, 130], // City
  10: [92, 98, 70], // Military Base
  11: [180, 170, 84], // Farmland
  12: [110, 100, 104], // Industrial
  13: [120, 116, 110], // Fortified Wall
  14: [36, 96, 44], // Tree
  15: [140, 84, 64], // Building (red-brown)
  16: [84, 84, 88], // Street
  17: [112, 176, 96], // Park
  18: [160, 110, 60], // Bridge (wood)
  19: [106, 122, 138], // Fence (GnomeZ 3)
};

const FALLBACK_RGB: [number, number, number] = [128, 128, 128];

/** Owner colour for a claim slot, 0..255 per channel. Distinct for neighbouring slots. */
export function claimRgb(slot: number): [number, number, number] {
  const s = Math.max(0, Math.floor(slot));
  return [(s * 67) % 255, (s * 113 + 60) % 255, (s * 151 + 120) % 255];
}

export interface HeightfieldData {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  /** Vertices along each side of the grid (for a 2048 grid with cell 16: 128). */
  cells: number;
}

export interface TerrainStats {
  vertices: number;
  indices: number;
  triangles: number;
  cells: number;
}

/** Vertices per side for a grid of `size` tiles sampled every `cell` tiles. */
function sideCount(size: number, cell: number): number {
  return Math.max(2, Math.ceil(size / cell));
}

/**
 * Builds the heightfield. `tiles`, `elevation` and `claim` are row-major (index = y * gridW + x)
 * and at least gridW * gridH long. Each vertex samples the tile at its cell origin.
 */
export function buildHeightfield(
  tiles: Uint8Array,
  elevation: Uint8Array,
  claim: Uint8Array,
  gridW: number,
  gridH: number,
  cell: number,
): HeightfieldData {
  const step = Math.max(1, Math.floor(cell));
  const nx = sideCount(gridW, step);
  const ny = sideCount(gridH, step);
  const vertexCount = nx * ny;

  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array((nx - 1) * (ny - 1) * 6);

  for (let vy = 0; vy < ny; vy++) {
    const ty = Math.min(gridH - 1, vy * step);
    for (let vx = 0; vx < nx; vx++) {
      const tx = Math.min(gridW - 1, vx * step);
      const i = ty * gridW + tx;
      const v = vy * nx + vx;

      const e = elevation[i] ?? 0;
      // One unit per vertex (cell tiles); x and z stay on the vertex grid.
      positions[v * 3] = vx;
      positions[v * 3 + 1] = (e / 255) * MAX_HEIGHT;
      positions[v * 3 + 2] = vy;

      const [r, g, b] = TILE_RGB[tiles[i] ?? -1] ?? FALLBACK_RGB;
      let cr = r / 255;
      let cg = g / 255;
      let cb = b / 255;
      const owner = claim[i] ?? 0;
      if (owner !== 0) {
        const [or, og, ob] = claimRgb(owner);
        cr = cr * (1 - CLAIM_MIX) + (or / 255) * CLAIM_MIX;
        cg = cg * (1 - CLAIM_MIX) + (og / 255) * CLAIM_MIX;
        cb = cb * (1 - CLAIM_MIX) + (ob / 255) * CLAIM_MIX;
      }
      colors[v * 3] = cr;
      colors[v * 3 + 1] = cg;
      colors[v * 3 + 2] = cb;
    }
  }

  let k = 0;
  for (let vy = 0; vy < ny - 1; vy++) {
    for (let vx = 0; vx < nx - 1; vx++) {
      const a = vy * nx + vx;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = d;
    }
  }

  return { positions, colors, indices, cells: nx };
}

export interface BaseBox {
  x: number;
  y: number;
  /** Box height in world units; grows with the base kind. */
  h: number;
}

/** One box per base with a non-zero kind. Only the first `count` slots are read. */
export function baseBoxes(baseKind: Uint8Array, baseX: Uint16Array, baseY: Uint16Array, count: number): BaseBox[] {
  const out: BaseBox[] = [];
  const n = Math.min(count, baseKind.length, baseX.length, baseY.length);
  for (let b = 0; b < n; b++) {
    const kind = baseKind[b];
    if (kind === 0) continue;
    out.push({ x: baseX[b], y: baseY[b], h: 1.5 + Math.min(kind, 4) * 0.75 });
  }
  return out;
}

/** Vertex and index counts for a grid, without building the arrays. */
export function terrainStats(gridW: number, gridH: number, cell: number): TerrainStats {
  const step = Math.max(1, Math.floor(cell));
  const nx = sideCount(gridW, step);
  const ny = sideCount(gridH, step);
  const triangles = (nx - 1) * (ny - 1) * 2;
  return { vertices: nx * ny, indices: triangles * 3, triangles, cells: nx };
}
