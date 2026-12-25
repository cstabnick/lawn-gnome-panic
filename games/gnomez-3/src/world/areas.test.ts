import { describe, expect, it } from 'vitest';
import { areaAt, AREA_CELL_TILES, AREA_KINDS, nearestSettlement, type AreaKind } from './areas';
import type { MacroWorld, SettlementNode } from './types';

const WORDS = ['Thimble', 'Kettle', 'Bucket', 'Twine', 'Peg', 'Button', 'Ladle', 'Sorrel', 'Cobble', 'Nettle',
  'Wick', 'Spindle', 'Crock', 'Mallow', 'Bramble', 'Pipkin', 'Tallow', 'Hob', 'Dibber', 'Trug'];
const NOUNS = ['Pines', 'Pinewood', 'Birches', 'Silverwood', 'Oaks', 'Oakhanger', 'Orchard', 'Apple Rows', 'Meadow', 'Lea',
  'Heath', 'Furze', 'Greywood', 'Deadwood', 'Toadstools', 'Capfield', 'Stones', 'Crags'];

describe('wild areas', () => {
  it('is deterministic: the same tile gives the same area', () => {
    for (const [x, y] of [[0, 0], [123, -456], [3999, 1500]]) {
      expect(areaAt(7, x, y)).toEqual(areaAt(7, x, y));
    }
  });

  it('neighbouring tiles are almost always in the same area', () => {
    let same = 0;
    let total = 0;
    for (let y = 0; y < 200; y += 3) {
      for (let x = 0; x < 200; x += 3) {
        total++;
        if (areaAt(7, x, y).id === areaAt(7, x + 1, y).id) same++;
      }
    }
    expect(same / total).toBeGreaterThan(0.97);
  });

  it('over a 4000 x 4000 tile square: at least 7 kinds, areas about 150-300 tiles across', () => {
    const kinds = new Set<AreaKind>();
    const ids = new Set<number>();
    for (let y = 0; y < 4000; y += 10) {
      for (let x = 0; x < 4000; x += 10) {
        const a = areaAt(7, x, y);
        kinds.add(a.kind);
        ids.add(a.id);
      }
    }
    expect(kinds.size).toBeGreaterThanOrEqual(7);
    const across = Math.sqrt((4000 * 4000) / ids.size);
    expect(across).toBeGreaterThan(150);
    expect(across).toBeLessThan(300);
    expect(AREA_CELL_TILES).toBe(200);
  });

  it('names are "Word Noun" from the gnome word lists', () => {
    for (let y = 0; y < 2000; y += 100) {
      for (let x = 0; x < 2000; x += 100) {
        const { name } = areaAt(7, x, y);
        const word = WORDS.find((w) => name.startsWith(`${w} `));
        expect(word, name).toBeDefined();
        expect(NOUNS.includes(name.slice(word!.length + 1)), name).toBe(true);
      }
    }
  });

  it('is fast: 1e6 calls under 2 s', () => {
    const t0 = performance.now();
    let sink = 0;
    for (let i = 0; i < 1e6; i++) sink ^= areaAt(7, (i * 37) % 4000, (i * 91) % 4000).id;
    const ms = performance.now() - t0;
    expect(sink).toBeDefined();
    expect(ms).toBeLessThan(2000);
    expect(AREA_KINDS.length).toBe(9);
  });
});

/** Two-node world; node index = id (what nodesInRect expects). */
function world(nodes: SettlementNode[]): MacroWorld {
  return { nodes } as unknown as MacroWorld;
}

describe('nearestSettlement', () => {
  const w = world([
    { id: 0, x: 0, y: 0, kind: 'hamlet', radius: 10 },
    { id: 1, x: 5000, y: 5000, kind: 'town', radius: 40 },
  ]);

  it('a point due east of a node sees it to the West, at its edge distance in metres', () => {
    const r = nearestSettlement(w, 100, 0);
    expect(r).toEqual({ nodeId: 0, kind: 'hamlet', distM: 180, bearing: 'W' });
  });

  it('bearings: N = -y, E = +x, the eight sectors', () => {
    expect(nearestSettlement(w, 0, 100)?.bearing).toBe('N');
    expect(nearestSettlement(w, -100, 0)?.bearing).toBe('E');
    expect(nearestSettlement(w, 0, -100)?.bearing).toBe('S');
    expect(nearestSettlement(w, 100, -100)?.bearing).toBe('SW');
  });

  it('inside a node: distance 0', () => {
    expect(nearestSettlement(w, 3, 0)?.distM).toBe(0);
  });

  it('a far point takes the nearest node in the world, not the first one', () => {
    const r = nearestSettlement(w, 3000, 3000);
    expect(r?.nodeId).toBe(1);
    expect(r?.kind).toBe('town');
    expect(r?.bearing).toBe('SE');
  });

  it('no nodes: null', () => {
    expect(nearestSettlement(world([]), 0, 0)).toBeNull();
  });
});
