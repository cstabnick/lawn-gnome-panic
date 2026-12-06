import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Streaming ABI (part b): agent and base export/import through the staging buffer.
interface AgentKernel extends Kernel {
  getAgUidPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getStagingPtr(): number;
  getStagingBytes(): number;
  getBaseKindPtr(): number;
  getBaseXPtr(): number;
  getBaseYPtr(): number;
  getBaseHpPtr(): number;
  getBasePopPtr(): number;
  getBaseOwnerPtr(): number;
  exportAgentsInRect(x0: number, y0: number, x1: number, y1: number, max: number): number;
  importAgents(n: number, ox: number, oy: number): number;
  exportBasesInRect(x0: number, y0: number, x1: number, y1: number): number;
  importBases(n: number, ox: number, oy: number): number;
}

const N = 1024;
const MAX_AGENTS = 262144;
const MAX_BASES = 512;
const AGENT_REC = 56;
const BASE_REC = 24;
const KIND_DEAD = 0;
const KIND_ANIMAL = 3;
const SOC_SOLO = 0;
const SOC_GROUP = 1;
const SOC_SOCIETY = 2;
const BASE_NONE = 0;
const BASE_GROUP_BASE = 3;
// Tile types that isPassable() rejects in assembly/sim.ts (TILE_WATER, TILE_MOUNTAIN, TILE_WALL).
const IMPASSABLE = new Set([0, 6, 13]);
const ST_HUMANS = 2;
const ST_ZOMBIES = 3;
const ST_ANIMALS = 4;

async function kernel(): Promise<AgentKernel> {
  return (await instantiate()) as unknown as AgentKernel;
}

interface Live {
  uid: number;
  x: number;
  y: number;
  kind: number;
  sub: number;
  social: number;
  group: number;
}

// uid -> live agent, read from the kernel arrays.
function live(ex: AgentKernel): Map<number, Live> {
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const uid = new Uint32Array(b, ex.getAgUidPtr(), MAX_AGENTS);
  const x = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const y = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  const sub = new Uint8Array(b, ex.getAgSubkindPtr(), MAX_AGENTS);
  const soc = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
  const grp = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
  const out = new Map<number, Live>();
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (kind[i] === KIND_DEAD) continue;
    out.set(uid[i], { uid: uid[i], x: x[i], y: y[i], kind: kind[i], sub: sub[i], social: soc[i], group: grp[i] });
  }
  return out;
}

// Number of live slots (not distinct uids): a duplicated uid shows up as a difference from live().size.
function slotCount(ex: AgentKernel): number {
  const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), MAX_AGENTS);
  let n = 0;
  for (let i = 0; i < MAX_AGENTS; i++) if (kind[i] !== KIND_DEAD) n++;
  return n;
}

function agentStats(ex: AgentKernel): number {
  const s = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
  return s[ST_HUMANS] + s[ST_ZOMBIES] + s[ST_ANIMALS];
}

interface AgentRec {
  uid: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  group: number;
  homeBase: number;
  kind: number;
  sub: number;
  social: number;
  missionFac: number;
}

// Decodes the 56-byte agent records of a copied staging batch (layout from the streaming contract).
function decodeAgents(c: Uint8Array): AgentRec[] {
  const out: AgentRec[] = [];
  for (let off = 0; off < c.length; off += AGENT_REC) {
    const dv = new DataView(c.buffer, c.byteOffset + off, AGENT_REC);
    out.push({
      uid: dv.getUint32(0, true),
      x: dv.getFloat32(4, true),
      y: dv.getFloat32(8, true),
      tx: dv.getInt16(20, true),
      ty: dv.getInt16(22, true),
      group: dv.getUint16(24, true),
      homeBase: dv.getInt16(30, true),
      kind: dv.getUint8(32),
      sub: dv.getUint8(33),
      social: dv.getUint8(44),
      missionFac: dv.getUint8(51),
    });
  }
  return out;
}

interface Batch {
  n: number;
  bytes: Uint8Array;
}

// Copies the first `len` staged bytes out (the staging buffer is reused by the next call).
function stagingCopy(ex: AgentKernel, len: number): Uint8Array {
  return new Uint8Array(ex.memory.buffer, ex.getStagingPtr(), len).slice();
}

function stage(ex: AgentKernel, bytes: Uint8Array): void {
  new Uint8Array(ex.memory.buffer, ex.getStagingPtr(), bytes.length).set(bytes);
}

// Exports the rect in calls of at most the staging capacity until one returns 0.
function drainAgents(ex: AgentKernel, x0: number, y0: number, x1: number, y1: number): Batch[] {
  const out: Batch[] = [];
  for (;;) {
    const n = ex.exportAgentsInRect(x0, y0, x1, y1, 1 << 30);
    if (n === 0) break;
    out.push({ n, bytes: stagingCopy(ex, n * AGENT_REC) });
  }
  return out;
}

function importBatches(ex: AgentKernel, batches: Batch[], ox: number, oy: number): number {
  let total = 0;
  for (const b of batches) {
    stage(ex, b.bytes);
    total += ex.importAgents(b.n, ox, oy);
  }
  return total;
}

// Position an agent gets when it is imported at an offset (clamped to the playable interior).
function clampPos(v: number): number {
  return Math.min(Math.max(v, 1), N - 2);
}

function inLeftStrip(a: Live): boolean {
  return Math.floor(a.x) >= 0 && Math.floor(a.x) < 512 && Math.floor(a.y) >= 0 && Math.floor(a.y) < N;
}

interface BaseLive {
  kind: number;
  x: number;
  y: number;
  hp: number;
  pop: number;
  ownerUid: number;
}

function liveBases(ex: AgentKernel): BaseLive[] {
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getBaseKindPtr(), MAX_BASES);
  const x = new Uint16Array(b, ex.getBaseXPtr(), MAX_BASES);
  const y = new Uint16Array(b, ex.getBaseYPtr(), MAX_BASES);
  const hp = new Uint8Array(b, ex.getBaseHpPtr(), MAX_BASES);
  const pop = new Uint16Array(b, ex.getBasePopPtr(), MAX_BASES);
  const owner = new Int32Array(b, ex.getBaseOwnerPtr(), MAX_BASES);
  const uid = new Uint32Array(b, ex.getAgUidPtr(), MAX_AGENTS);
  const out: BaseLive[] = [];
  for (let i = 0; i < MAX_BASES; i++) {
    if (kind[i] === BASE_NONE) continue;
    const o = owner[i];
    const ownerUid = kind[i] === BASE_GROUP_BASE || o < 0 ? 0 : uid[o];
    out.push({ kind: kind[i], x: x[i], y: y[i], hp: hp[i], pop: pop[i], ownerUid });
  }
  return out;
}

describe('kernel agent and base streaming (E3b)', () => {
  it('export drains the left strip and the stats drop by the same count', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 11, { agents: 3000 });
    ex.stepTicks(200);
    const before = live(ex);
    const expected = [...before.values()].filter(inLeftStrip);
    expect(expected.length).toBeGreaterThan(100);
    const statsBefore = agentStats(ex);

    const batches = drainAgents(ex, 0, 0, 512, N);
    const recs = batches.flatMap((b) => decodeAgents(b.bytes.subarray(0, b.n * AGENT_REC)));
    expect(recs.length).toBe(expected.length);
    expect(new Set(recs.map((r) => r.uid))).toEqual(new Set(expected.map((a) => a.uid)));
    for (const r of recs) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x).toBeLessThan(512);
      expect(r.y).toBeLessThan(N);
    }

    const after = live(ex);
    for (const a of expected) expect(after.has(a.uid)).toBe(false);
    expect(statsBefore - agentStats(ex)).toBe(recs.length);
    expect(ex.exportAgentsInRect(0, 0, 512, N, 1 << 30)).toBe(0);
  });

  it('import at the same place restores every uid once, with its position, kind and subkind', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 11, { agents: 3000 });
    ex.stepTicks(200);
    const before = live(ex);
    const batches = drainAgents(ex, 0, 0, 512, N);
    const total = batches.reduce((s, b) => s + b.n, 0);
    expect(importBatches(ex, batches, 0, 0)).toBe(total);

    const after = live(ex);
    expect(after.size).toBe(before.size);
    expect(slotCount(ex)).toBe(after.size);
    for (const a of before.values()) {
      const b = after.get(a.uid);
      expect(b).toBeDefined();
      if (!b) continue;
      expect(b.kind).toBe(a.kind);
      expect(b.sub).toBe(a.sub);
      expect(Math.abs(b.x - clampPos(a.x))).toBeLessThan(1e-3);
      expect(Math.abs(b.y - clampPos(a.y))).toBeLessThan(1e-3);
    }
  });

  it('import at ox = 512 after exporting the left strip moves the agents by 512 tiles', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 11, { agents: 3000 });
    ex.stepTicks(200);
    const before = live(ex);
    const left = [...before.values()].filter(inLeftStrip);
    // Tiles are not changed by export, so the target tiles can be read before the import.
    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N).slice();
    const batches = drainAgents(ex, 0, 0, 512, N);
    expect(importBatches(ex, batches, 512, 0)).toBe(left.length);

    const after = live(ex);
    for (const a of left) {
      const b = after.get(a.uid);
      expect(b).toBeDefined();
      if (!b) continue;
      const tx = clampPos(a.x + 512);
      const ty = clampPos(a.y);
      const target = tiles[Math.floor(ty) * N + Math.floor(tx)];
      if (IMPASSABLE.has(target)) {
        // An agent that had to leave an impassable tile lands on a passable one nearby.
        expect(IMPASSABLE.has(tiles[Math.floor(b.y) * N + Math.floor(b.x)])).toBe(false);
        expect(Math.abs(b.x - tx)).toBeLessThanOrEqual(16);
        expect(Math.abs(b.y - ty)).toBeLessThanOrEqual(16);
        continue;
      }
      expect(Math.abs(b.x - tx)).toBeLessThan(1e-3);
      expect(Math.abs(b.y - ty)).toBeLessThan(1e-3);
    }
  });

  it('max is respected and repeated calls drain the rect', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 5, { agents: 3000 });
    ex.stepTicks(200);
    const leftCount = [...live(ex).values()].filter(inLeftStrip).length;
    expect(leftCount).toBeGreaterThan(10);

    expect(ex.exportAgentsInRect(0, 0, 512, N, 10)).toBe(10);
    let total = 10;
    for (;;) {
      const n = ex.exportAgentsInRect(0, 0, 512, N, 10);
      if (n === 0) break;
      expect(n).toBeLessThanOrEqual(10);
      total += n;
    }
    expect(total).toBe(leftCount);
  });

  it('society members keep group and social, group members become solo', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 11, { agents: 3000 });
    ex.stepTicks(600);
    const before = live(ex);
    const batches = drainAgents(ex, 0, 0, N, N);
    const recs = batches.flatMap((b) => decodeAgents(b.bytes.subarray(0, b.n * AGENT_REC)));
    expect(recs.length).toBe(before.size);

    let society = 0;
    let group = 0;
    for (const r of recs) {
      const pre = before.get(r.uid);
      expect(pre).toBeDefined();
      if (!pre) continue;
      if (pre.social === SOC_SOCIETY) {
        society++;
        expect(r.social).toBe(SOC_SOCIETY);
        expect(r.group).toBe(pre.group);
      } else if (pre.social === SOC_GROUP) {
        group++;
        expect(r.social).toBe(SOC_SOLO);
        expect(r.group).toBe(0xffff);
      }
      expect(r.homeBase).toBe(-1);
      expect(r.missionFac).toBe(255);
    }
    expect(society + group).toBeGreaterThan(0);
  });

  it('bases: export count, silent removal, import restores count, positions and owners', async () => {
    const ex = await kernel();
    ex.generateWorld(4242, 512, 0);
    ex.stepTicks(600);
    const before = liveBases(ex);
    expect(before.length).toBeGreaterThan(0);

    const nB = ex.exportBasesInRect(0, 0, N, N);
    expect(nB).toBe(before.length);
    const baseBytes = stagingCopy(ex, nB * BASE_REC);
    expect(liveBases(ex).length).toBe(0);

    // Owners must be alive when the bases come back: re-import all agents first.
    const agentBatches = drainAgents(ex, 0, 0, N, N);
    const aliveBefore = agentBatches.reduce((s, b) => s + b.n, 0);
    expect(importBatches(ex, agentBatches, 0, 0)).toBe(aliveBefore);
    const aliveUids = new Set(live(ex).keys());

    stage(ex, baseBytes);
    expect(ex.importBases(nB, 0, 0)).toBe(nB);

    const after = liveBases(ex);
    expect(after.length).toBe(before.length);
    const byPos = new Map<string, BaseLive>();
    for (const b of after) byPos.set(`${b.x},${b.y}`, b);
    for (const a of before) {
      const b = byPos.get(`${a.x},${a.y}`);
      expect(b).toBeDefined();
      if (!b) continue;
      expect(b.kind).toBe(a.kind);
      expect(b.hp).toBe(a.hp);
      if (a.kind === BASE_GROUP_BASE) {
        expect(b.ownerUid).toBe(0);
      } else if (a.ownerUid !== 0 && aliveUids.has(a.ownerUid)) {
        expect(b.ownerUid).toBe(a.ownerUid);
        expect(b.pop).toBe(1);
      } else {
        expect(b.ownerUid).toBe(0);
      }
    }
  });

  it('1,500 ticks after an export and import cycle, nothing leaves the grid', async () => {
    const ex = await kernel();
    ex.generateWorld(4242, 512, 0);
    ex.stepTicks(600);
    const nB = ex.exportBasesInRect(0, 0, 512, N);
    const baseBytes = stagingCopy(ex, nB * BASE_REC);
    const batches = drainAgents(ex, 0, 0, 512, N);
    importBatches(ex, batches, 0, 0);
    stage(ex, baseBytes);
    ex.importBases(nB, 0, 0);

    ex.stepTicks(1500);
    const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), MAX_AGENTS);
    const x = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS);
    const y = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS);
    for (let i = 0; i < MAX_AGENTS; i++) {
      if (kind[i] === KIND_DEAD) continue;
      expect(kind[i]).toBeLessThanOrEqual(KIND_ANIMAL);
      expect(x[i]).toBeGreaterThanOrEqual(0);
      expect(x[i]).toBeLessThan(N);
      expect(y[i]).toBeGreaterThanOrEqual(0);
      expect(y[i]).toBeLessThan(N);
    }
    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
    let maxTile = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] > maxTile) maxTile = tiles[i];
    expect(maxTile).toBeLessThan(18);
  });

  it('determinism: the same seed gives byte-equal staged records', async () => {
    const runSequence = async (): Promise<Uint8Array> => {
      const ex = await kernel();
      loadGrassWindow(ex, 33, { agents: 3000 });
      ex.stepTicks(200);
      const batches = drainAgents(ex, 0, 0, 512, N);
      const total = batches.reduce((s, b) => s + b.n * AGENT_REC, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const b of batches) {
        out.set(b.bytes, off);
        off += b.bytes.length;
      }
      return out;
    };
    const a = await runSequence();
    const b = await runSequence();
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBe(b.length);
    expect(a.every((v, i) => v === b[i])).toBe(true);
  });

  it('import into the middle of a lake wider than the short search places every agent on land', async () => {
    const ex = await kernel();
    loadGrassWindow(ex, 23, { agents: 400 });
    const batches = drainAgents(ex, 0, 0, N, N);
    const total = batches.reduce((s, b) => s + b.n, 0);
    expect(total).toBeGreaterThan(0);
    // A 400 x 400 lake around the centre: the nearest shore is 200 tiles from (512, 512), past the 52-tile search.
    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
    for (let y = 312; y < 712; y++) tiles.fill(0, y * N + 312, y * N + 712);
    for (const b of batches) {
      const dv = new DataView(b.bytes.buffer, b.bytes.byteOffset, b.bytes.byteLength);
      for (let i = 0; i < b.n; i++) {
        dv.setFloat32(i * AGENT_REC + 4, 512.5, true);
        dv.setFloat32(i * AGENT_REC + 8, 512.5, true);
      }
    }
    expect(importBatches(ex, batches, 0, 0)).toBe(total);
    const after = live(ex);
    expect(after.size).toBe(total);
    for (const a of after.values()) {
      expect(IMPASSABLE.has(tiles[Math.floor(a.y) * N + Math.floor(a.x)])).toBe(false);
    }
  });
});
