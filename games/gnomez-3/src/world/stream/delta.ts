// Delta codec for streamed chunks (E4b). A chunk that leaves the window is stored as the
// difference from its seed-derived baseline. Pure functions: same input, identical output.
import type { RegionTiles } from '../types';
import { CHUNK, LOOT_BLOCK, LOOT_BLOCKS, type ChunkDelta, type ChunkId, type ChunkPlanes } from './types';

const N = CHUNK * CHUNK;
const ROAD = 7;
const STREET = 16;

/** Run-length encode as (u8 value, u16 LE runLength) pairs; runs longer than 65535 are split. */
export function rleEncode(a: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < a.length) {
    const v = a[i];
    let run = 1;
    while (i + run < a.length && a[i + run] === v && run < 65535) run++;
    out.push(v, run & 0xff, (run >>> 8) & 0xff);
    i += run;
  }
  return Uint8Array.from(out);
}

/** Inverse of rleEncode. Throws when the decoded length is not outLen. */
export function rleDecode(a: Uint8Array, outLen: number): Uint8Array {
  if (a.length % 3 !== 0) throw new Error('rleDecode: truncated run');
  const out = new Uint8Array(outLen);
  let pos = 0;
  for (let p = 0; p < a.length; p += 3) {
    const v = a[p];
    const run = a[p + 1] | (a[p + 2] << 8);
    if (run === 0 || pos + run > outLen) throw new Error('rleDecode: length mismatch');
    out.fill(v, pos, pos + run);
    pos += run;
  }
  if (pos !== outLen) throw new Error('rleDecode: length mismatch');
  return out;
}

export function encodeDelta(
  base: RegionTiles,
  live: ChunkPlanes,
  meta: { id: ChunkId; tick: number; slotToWid: (slot: number) => number; bases: Uint8Array; factions: number[] },
): ChunkDelta {
  // tile XOR
  const xor = new Uint8Array(N);
  for (let i = 0; i < N; i++) xor[i] = base.tile[i] ^ live.tile[i];
  const tileDiff = rleEncode(xor);

  // sparse road condition, only where the live tile is a road or street
  const road: number[] = [];
  for (let i = 0; i < N; i++) {
    const t = live.tile[i];
    if ((t === ROAD || t === STREET) && live.roadCond[i] !== base.roadCond[i]) {
      const v = live.roadCond[i];
      road.push(i & 0xff, (i >>> 8) & 0xff, (i >>> 16) & 0xff, (i >>> 24) & 0xff, v);
    }
  }
  const roadCond = Uint8Array.from(road);

  // loot: LOOT_BLOCK x LOOT_BLOCK block means, three planes
  const loot = new Uint8Array(3 * LOOT_BLOCKS * LOOT_BLOCKS);
  const planes = [live.lootFood, live.lootWater, live.lootGear];
  for (let p = 0; p < 3; p++) {
    const src = planes[p];
    for (let by = 0; by < LOOT_BLOCKS; by++) {
      for (let bx = 0; bx < LOOT_BLOCKS; bx++) {
        let sum = 0;
        for (let dy = 0; dy < LOOT_BLOCK; dy++) {
          const row = (by * LOOT_BLOCK + dy) * CHUNK + bx * LOOT_BLOCK;
          for (let dx = 0; dx < LOOT_BLOCK; dx++) sum += src[row + dx];
        }
        loot[p * LOOT_BLOCKS * LOOT_BLOCKS + by * LOOT_BLOCKS + bx] = Math.floor(sum / (LOOT_BLOCK * LOOT_BLOCK));
      }
    }
  }

  // claim: palette of world faction ids in first-seen order, index = position + 1
  const byteToIdx = new Uint8Array(256); // claim byte -> palette index (0 = unclaimed)
  const seen = new Uint8Array(256);
  const claimWids: number[] = [];
  for (let i = 0; i < N; i++) {
    const b = live.claim[i];
    if (b === 0 || seen[b]) continue;
    seen[b] = 1;
    const wid = meta.slotToWid(b - 1);
    if (wid === -1) continue;
    let idx = claimWids.indexOf(wid);
    if (idx === -1) {
      claimWids.push(wid);
      idx = claimWids.length - 1;
    }
    byteToIdx[b] = idx + 1;
  }
  const claimIdx = new Uint8Array(N);
  for (let i = 0; i < N; i++) claimIdx[i] = byteToIdx[live.claim[i]];
  const claim = rleEncode(claimIdx);

  return {
    v: 1,
    id: meta.id,
    tick: meta.tick,
    tileDiff,
    roadCond,
    loot: rleEncode(loot), // most block means are 0: run-length encoded (decoded in applyDeltaLoot)
    claim,
    claimWids,
    bases: meta.bases,
    factions: meta.factions,
  };
}

/** Writes tile, roadCond and claim of the chunk into `out`. */
export function applyDeltaTiles(base: RegionTiles, d: ChunkDelta, out: ChunkPlanes, widToSlot: (wid: number) => number): void {
  const diff = rleDecode(d.tileDiff, N);
  for (let i = 0; i < N; i++) out.tile[i] = base.tile[i] ^ diff[i];

  out.roadCond.set(base.roadCond.subarray(0, N));
  for (let p = 0; p + 5 <= d.roadCond.length; p += 5) {
    const idx = (d.roadCond[p] | (d.roadCond[p + 1] << 8) | (d.roadCond[p + 2] << 16) | (d.roadCond[p + 3] << 24)) >>> 0;
    out.roadCond[idx] = d.roadCond[p + 4];
  }

  const idxToByte = new Uint8Array(d.claimWids.length + 1);
  for (let k = 1; k <= d.claimWids.length; k++) {
    const slot = widToSlot(d.claimWids[k - 1]);
    idxToByte[k] = slot === -1 ? 0 : slot + 1;
  }
  const claimIdx = rleDecode(d.claim, N);
  for (let i = 0; i < N; i++) out.claim[i] = idxToByte[claimIdx[i]];
}

/** Scales freshly seeded loot down to the saved block means. Never raises a cell. */
export function applyDeltaLoot(seeded: { lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array }, d: ChunkDelta): void {
  const planes = [seeded.lootFood, seeded.lootWater, seeded.lootGear];
  const means = rleDecode(d.loot, 3 * LOOT_BLOCKS * LOOT_BLOCKS);
  for (let p = 0; p < 3; p++) {
    const arr = planes[p];
    for (let by = 0; by < LOOT_BLOCKS; by++) {
      for (let bx = 0; bx < LOOT_BLOCKS; bx++) {
        const cells: number[] = [];
        let sum = 0;
        for (let dy = 0; dy < LOOT_BLOCK; dy++) {
          const row = (by * LOOT_BLOCK + dy) * CHUNK + bx * LOOT_BLOCK;
          for (let dx = 0; dx < LOOT_BLOCK; dx++) {
            cells.push(row + dx);
            sum += arr[row + dx];
          }
        }
        const m = Math.floor(sum / (LOOT_BLOCK * LOOT_BLOCK));
        const t = means[p * LOOT_BLOCKS * LOOT_BLOCKS + by * LOOT_BLOCKS + bx];
        if (m > 0 && t < m) {
          for (const i of cells) arr[i] = Math.floor((arr[i] * t) / m);
        }
      }
    }
  }
}
