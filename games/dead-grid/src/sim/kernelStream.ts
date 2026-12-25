// Typed glue over the streaming ABI of the WASM kernel (assembly/sim.ts).
// The stream exports are optional here: they do not exist until E3a-c add them.
// Calling a method whose export is missing throws `kernel export <name> missing`;
// creating the glue itself never throws, so the sim still instantiates.

// Offsets copied from the constants at the top of assembly/sim.ts. Keep in sync.
const TILE_TYPE = 0x0010000;
const ELEVATION = 0x0410000;
const LOOT_FOOD = 0x0810000;
const LOOT_WATER = 0x0c10000;
const LOOT_GEAR = 0x1010000;
const FACTION_CLAIM = 0x1410000;
const FAC_ACTIVE = 0x0008600;
const FAC_X = 0x0008660;
const FAC_Y = 0x00086a0;
const FAC_POP = 0x00086e0;
const FAC_FOUNDED = 0x00089a0;
const AG_KIND = 0x2210000;
const AG_SUBKIND = 0x2250000;
const AG_SOCIAL = 0x2510000;
const AG_INFECTION = 0x25d0000;
const AG_GROUP = 0x2610000;
const AG_X = 0x2890000;
const AG_Y = 0x2990000;
const ROAD_COND = 0x3c90000;
const WATER_DEPTH = 0x4090000;
const FIRE_HEAT = 0x4890000;
const BURN_COOLDOWN = 0x4c90000;
const BASE_KIND = 0x5190000;
const BASE_OWNER = 0x5192000;
const AG_UID = 0x52e0000;

const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const MAX_BASES = 512;
const MAX_GRID_N = 4194304;
const ST_ACTIVE_AG = 22;

const AGENT_REC_BYTES = 56;
const BASE_REC_BYTES = 24;
const FACTION_REC_BYTES = 192;

export interface KernelViews {
  tile: Uint8Array; elevation: Uint8Array; lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array;
  claim: Uint8Array; roadCond: Uint8Array; waterDepth: Uint8Array; fireHeat: Uint8Array; burnCooldown: Uint8Array;
  agUid: Uint32Array; agKind: Uint8Array; agSubkind: Uint8Array; agX: Float32Array; agY: Float32Array;
  agGroup: Uint16Array; agSocial: Uint8Array; agInfection: Uint8Array;
  facActive: Uint8Array; facFounded: Uint32Array; facX: Uint16Array; facY: Uint16Array; facPop: Uint16Array;
  baseKind: Uint8Array; baseOwner: Int32Array;
}

export interface StreamKernel {
  readonly views: KernelViews;
  /** Upper bound of agent slots to scan (the kernel's active agent count, from the stats block). */
  readonly activeAgents: number;
  shiftWindow(dx: number, dy: number): number;
  /** Kills every agent and clears bases, groups, factions and republics. Call only after eviction. */
  clearWindow(): void;
  exportAgents(x0: number, y0: number, x1: number, y1: number): Uint8Array;
  importAgents(recs: Uint8Array, ox: number, oy: number): number;
  exportBases(x0: number, y0: number, x1: number, y1: number): Uint8Array;
  importBases(recs: Uint8Array, ox: number, oy: number): number;
  exportFaction(slot: number, ox: number, oy: number): Uint8Array | null;
  importFaction(rec: Uint8Array, ox: number, oy: number): number;
  seedLootRect(x0: number, y0: number, w: number, h: number, salt: number): void;
  getRngState(): number;
  setRngState(s: number): void;
  getUidCounter(): number;
  setUidCounter(v: number): void;
  takeUid(): number;
  activeFactionSlots(): number[];
}

/** Raw kernel exports. Stream exports are optional until E3a-c add them. */
export interface StreamExports {
  memory: WebAssembly.Memory;
  getStatsPtr(): number;
  getAgUidPtr?(): number;
  getAgTamePtr?(): number;
  getAgSkillPtr?(): number;
  getStagingPtr?(): number;
  getStagingBytes?(): number;
  getUidCounter?(): number;
  setUidCounter?(v: number): void;
  getRngState?(): number;
  setRngState?(s: number): void;
  shiftWindow?(dx: number, dy: number): number;
  clearWindow?(): void;
  seedLootRect?(x0: number, y0: number, w: number, h: number, salt: number): void;
  exportAgentsInRect?(x0: number, y0: number, x1: number, y1: number, max: number): number;
  importAgents?(n: number, ox: number, oy: number): number;
  exportBasesInRect?(x0: number, y0: number, x1: number, y1: number): number;
  importBases?(n: number, ox: number, oy: number): number;
  exportFaction?(slot: number, ox: number, oy: number): number;
  importFaction?(ox: number, oy: number): number;
  getFacIndChemPtr?(): number;
  getFacIndMetalPtr?(): number;
  getFacGunpowderPtr?(): number;
  getFacAmmoPtr?(): number;
  getFacResChemPtr?(): number;
  getFacResMetalPtr?(): number;
  getFacKnowPtr?(): number;
}

type ExportName = Exclude<keyof StreamExports, 'memory'>;

function req<K extends ExportName>(ex: StreamExports, name: K): NonNullable<StreamExports[K]> {
  const f = ex[name];
  if (typeof f !== 'function') throw new Error(`kernel export ${name} missing`);
  return f as NonNullable<StreamExports[K]>;
}

function buildViews(buf: ArrayBufferLike): KernelViews {
  return {
    tile: new Uint8Array(buf, TILE_TYPE, MAX_GRID_N),
    elevation: new Uint8Array(buf, ELEVATION, MAX_GRID_N),
    lootFood: new Uint8Array(buf, LOOT_FOOD, MAX_GRID_N),
    lootWater: new Uint8Array(buf, LOOT_WATER, MAX_GRID_N),
    lootGear: new Uint8Array(buf, LOOT_GEAR, MAX_GRID_N),
    claim: new Uint8Array(buf, FACTION_CLAIM, MAX_GRID_N),
    roadCond: new Uint8Array(buf, ROAD_COND, MAX_GRID_N),
    waterDepth: new Uint8Array(buf, WATER_DEPTH, MAX_GRID_N),
    fireHeat: new Uint8Array(buf, FIRE_HEAT, MAX_GRID_N),
    burnCooldown: new Uint8Array(buf, BURN_COOLDOWN, MAX_GRID_N),
    agUid: new Uint32Array(buf, AG_UID, MAX_AGENTS),
    agKind: new Uint8Array(buf, AG_KIND, MAX_AGENTS),
    agSubkind: new Uint8Array(buf, AG_SUBKIND, MAX_AGENTS),
    agX: new Float32Array(buf, AG_X, MAX_AGENTS),
    agY: new Float32Array(buf, AG_Y, MAX_AGENTS),
    agGroup: new Uint16Array(buf, AG_GROUP, MAX_AGENTS),
    agSocial: new Uint8Array(buf, AG_SOCIAL, MAX_AGENTS),
    agInfection: new Uint8Array(buf, AG_INFECTION, MAX_AGENTS),
    facActive: new Uint8Array(buf, FAC_ACTIVE, MAX_FACTIONS),
    facFounded: new Uint32Array(buf, FAC_FOUNDED, MAX_FACTIONS),
    facX: new Uint16Array(buf, FAC_X, MAX_FACTIONS),
    facY: new Uint16Array(buf, FAC_Y, MAX_FACTIONS),
    facPop: new Uint16Array(buf, FAC_POP, MAX_FACTIONS),
    baseKind: new Uint8Array(buf, BASE_KIND, MAX_BASES),
    baseOwner: new Int32Array(buf, BASE_OWNER, MAX_BASES),
  };
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export function createStreamKernel(ex: StreamExports): StreamKernel {
  let cachedBuf: ArrayBufferLike | null = null;
  let cachedViews: KernelViews | null = null;

  const views = (): KernelViews => {
    const buf = ex.memory.buffer;
    if (cachedViews === null || cachedBuf !== buf) {
      cachedBuf = buf;
      cachedViews = buildViews(buf);
    }
    return cachedViews;
  };

  // Fresh view of the staging region each call (cheap; always matches current memory).
  const staging = (): { bytes: Uint8Array; size: number } => {
    const ptr = req(ex, 'getStagingPtr')();
    const size = req(ex, 'getStagingBytes')();
    return { bytes: new Uint8Array(ex.memory.buffer, ptr, size), size };
  };

  const stats = (): Int32Array => new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);

  return {
    get views(): KernelViews {
      return views();
    },

    get activeAgents(): number {
      return stats()[ST_ACTIVE_AG];
    },

    shiftWindow(dx, dy) {
      return req(ex, 'shiftWindow')(dx, dy);
    },

    clearWindow() {
      req(ex, 'clearWindow')();
    },

    exportAgents(x0, y0, x1, y1) {
      const exp = req(ex, 'exportAgentsInRect');
      const { size } = staging();
      const per = Math.floor(size / AGENT_REC_BYTES);
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const n = exp(x0, y0, x1, y1, per);
        if (n <= 0) break;
        const { bytes } = staging();
        chunks.push(bytes.slice(0, n * AGENT_REC_BYTES));
        total += n * AGENT_REC_BYTES;
        if (n < per) break;
      }
      return concat(chunks, total);
    },

    importAgents(recs, ox, oy) {
      if (recs.length % AGENT_REC_BYTES !== 0) throw new Error('importAgents: length is not a multiple of 56');
      const imp = req(ex, 'importAgents');
      const { size } = staging();
      const per = Math.floor(size / AGENT_REC_BYTES);
      let imported = 0;
      for (let off = 0; off < recs.length; off += per * AGENT_REC_BYTES) {
        const count = Math.min(per, (recs.length - off) / AGENT_REC_BYTES);
        const { bytes } = staging();
        bytes.set(recs.subarray(off, off + count * AGENT_REC_BYTES), 0);
        imported += imp(count, ox, oy);
      }
      return imported;
    },

    exportBases(x0, y0, x1, y1) {
      // No max argument: the kernel writes every base in the rect. MAX_BASES records always fit in staging.
      const n = req(ex, 'exportBasesInRect')(x0, y0, x1, y1);
      if (n <= 0) return new Uint8Array(0);
      const { bytes, size } = staging();
      if (n * BASE_REC_BYTES > size) throw new Error('exportBases: staging too small');
      return bytes.slice(0, n * BASE_REC_BYTES);
    },

    importBases(recs, ox, oy) {
      if (recs.length % BASE_REC_BYTES !== 0) throw new Error('importBases: length is not a multiple of 24');
      const imp = req(ex, 'importBases');
      const { size } = staging();
      const per = Math.floor(size / BASE_REC_BYTES);
      let imported = 0;
      for (let off = 0; off < recs.length; off += per * BASE_REC_BYTES) {
        const count = Math.min(per, (recs.length - off) / BASE_REC_BYTES);
        const { bytes } = staging();
        bytes.set(recs.subarray(off, off + count * BASE_REC_BYTES), 0);
        imported += imp(count, ox, oy);
      }
      return imported;
    },

    exportFaction(slot, ox, oy) {
      const r = req(ex, 'exportFaction')(slot, ox, oy);
      if (r === 0) return null;
      const { bytes } = staging();
      return bytes.slice(0, FACTION_REC_BYTES);
    },

    importFaction(rec, ox, oy) {
      if (rec.length !== FACTION_REC_BYTES) throw new Error('importFaction: record must be 192 bytes');
      const imp = req(ex, 'importFaction');
      const { bytes } = staging();
      bytes.set(rec, 0);
      return imp(ox, oy);
    },

    seedLootRect(x0, y0, w, h, salt) {
      req(ex, 'seedLootRect')(x0, y0, w, h, salt >>> 0);
    },

    getRngState() {
      return req(ex, 'getRngState')() >>> 0;
    },

    setRngState(s) {
      req(ex, 'setRngState')(s >>> 0);
    },

    getUidCounter() {
      return req(ex, 'getUidCounter')() >>> 0;
    },

    setUidCounter(v) {
      req(ex, 'setUidCounter')(v >>> 0);
    },

    takeUid() {
      const c = req(ex, 'getUidCounter')() >>> 0;
      req(ex, 'setUidCounter')((c + 1) >>> 0);
      return c;
    },

    activeFactionSlots() {
      const active = views().facActive;
      const out: number[] = [];
      for (let i = 0; i < MAX_FACTIONS; i++) if (active[i] !== 0) out.push(i);
      return out;
    },
  };
}
