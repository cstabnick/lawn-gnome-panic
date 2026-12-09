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
const FAC_LEVEL = 0x0008620;
const FAC_ETHOS = 0x0008640;
const FAC_COLOR = 0x00088a0;
const FAC_REL = 0x0008a20;
const FAC_WAR_TARGET = 0x000b7e0;
const AG_SKILL = 0x5420000;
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
// Agent planes the near tier, player agent, HUD and politics read and write.
const SCENT_HEAT = 0x1810000;
const AG_HP = 0x2290000;
const AG_HUNGER = 0x22d0000;
const AG_THIRST = 0x2310000;
const AG_ENERGY = 0x2350000;
const AG_INV_FOOD = 0x2390000;
const AG_INV_WATER = 0x23d0000;
const AG_INV_GEAR = 0x2410000;
const AG_INV_MEDS = 0x2450000;
const AG_INV_MATS = 0x2490000;
const AG_STATE = 0x24d0000;
const AG_PERSONALITY = 0x2690000;
const AG_AGE = 0x2710000;
const AG_TARGET_X = 0x2790000;
const AG_TARGET_Y = 0x2810000;
const AG_VX = 0x2a90000;
const AG_VY = 0x2b90000;
const AG_PD_MEM = 0x50d0000;
const AG_MISSION_FAC = 0x5150000;
const FAC_FOOD = 0x0008720;
const FAC_WATER = 0x00087a0;
const FAC_MATS = 0x0008820;
// GnomeZ 3 planes (E1).
const AG_CTRL = 0x5460000;
const AG_FOLK = 0x54a0000;
const AG_STANDING = 0x54e0000;
const AG_RANK = 0x5520000;
const AG_SERUM = 0x5560000;
const AG_ORDER = 0x55a0000;
const AG_LOYAL = 0x55e0000;
const REPEL = 0x56e0000;
const FAC_POLICY = 0x5ae0000;
const FAC_LEADER = 0x5ae0400;
const FAC_APPROVAL = 0x5ae0480;
const ORDERS = 0x5ae0500;
const BASE_SITE = 0x5ae0900;
const SITE_DEF = 0x5ae0b00;
/** Body parts: 16 planes of MAX_AGENTS u8 (layout in src/game/bodyParts.ts). */
const AG_BODY = 0x5b00000;

const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const MAX_BASES = 512;
const MAX_GRID_N = 4194304;
const ST_ACTIVE_AG = 22;
/** The kernel window is WINDOW_N x WINDOW_N tiles. */
const WINDOW_N = 2048;

/** Agent record, 64 B (was 56 in Dead Grid): bytes 55 folk, 56 standing, 57 rank, 58 serum, 59 order, 60 u32 loyal uid. */
const AGENT_REC_BYTES = 64;
const BASE_REC_BYTES = 24;
/** Faction record, 256 B (was 192): 192..223 policy, 224 u32 leader uid, 228 u8 approval. */
const FACTION_REC_BYTES = 256;

export interface KernelViews {
  tile: Uint8Array; elevation: Uint8Array; lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array;
  claim: Uint8Array; roadCond: Uint8Array; waterDepth: Uint8Array; fireHeat: Uint8Array; burnCooldown: Uint8Array;
  agUid: Uint32Array; agKind: Uint8Array; agSubkind: Uint8Array; agX: Float32Array; agY: Float32Array;
  agGroup: Uint16Array; agSocial: Uint8Array; agInfection: Uint8Array;
  facActive: Uint8Array; facFounded: Uint32Array; facX: Uint16Array; facY: Uint16Array; facPop: Uint16Array;
  baseKind: Uint8Array; baseOwner: Int32Array;
  scent: Uint8Array;
  agHp: Uint8Array; agHunger: Uint8Array; agThirst: Uint8Array; agEnergy: Uint8Array;
  agInvFood: Uint8Array; agInvWater: Uint8Array; agInvGear: Uint8Array; agInvMeds: Uint8Array; agInvMats: Uint8Array;
  agState: Uint8Array; agPersonality: Uint16Array; agAge: Uint16Array;
  agTargetX: Uint16Array; agTargetY: Uint16Array; agVx: Float32Array; agVy: Float32Array;
  agPdMem: Uint8Array; agMissionFac: Uint8Array;
  facFood: Float32Array; facWater: Float32Array; facMats: Float32Array;
  /** E10: faction level, ethos (0 cooperative, 1 fortified, 2 raider), colour (u32), relations (i8, index f * 32 + other), war target (255 = peace); agent skill bits (1 handler, 2 trader, 4 chemist, 8 engineer). */
  facLevel: Uint8Array; facEthos: Uint8Array; facColor: Uint32Array; facRel: Int8Array; facWarTarget: Uint8Array; agSkill: Uint8Array;
  // GnomeZ 3
  /** 0 kernel, 1 near tier, 2 player. */
  ctrl: Uint8Array;
  /** 0 gnome, 1 goblin. */
  folk: Uint8Array;
  standing: Uint8Array;
  /** 0 member .. 4 leader. */
  rank: Uint8Array;
  /** Sourdraught freeze left, 8-tick units. */
  serum: Uint8Array;
  /** 0 none, else order slot + 1. */
  order: Uint8Array;
  /** Uid this agent is loyal to (0 = its faction). */
  loyal: Uint32Array;
  /** Citronella repel strength per window tile. */
  repel: Uint8Array;
  /** 32 policy records of 32 B (see the policy record layout in the roadmap). */
  facPolicy: Uint8Array;
  facLeader: Uint32Array;
  facApproval: Uint8Array;
  /** 64 order records of 16 B. */
  orders: Uint8Array;
  /** Per base slot: 0 not a site, else site def index + 1. */
  baseSite: Uint8Array;
  /** Body parts of every agent: 16 planes of MAX_AGENTS u8, index plane * MAX_AGENTS + slot (src/game/bodyParts.ts). */
  body: Uint8Array;
  /** 16 site defs of 16 B. */
  siteDef: Uint8Array;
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
  /** Host: gives the agent in `slot` a dose of `units` (8-tick units); costs hunger and thirst, repeat doses are worth less. */
  setSerum(slot: number, units: number): void;
  /** Host: stamps repel `strength` (0..255) in a disc of `radiusTiles` round window tile (x, y); the field decays by itself. */
  placeRepel(x: number, y: number, radiusTiles: number, strength: number): void;
  setUidCounter(v: number): void;
  /** Host: puts the kernel clock at world tick `t` (E12: resume and new windows). */
  setTick(t: number): void;
  /** Host: writes site def `s` (survives clearWindow). */
  setSiteDef(s: number, siteId: number, bonusKind: number, bonusPerDay: number, warWeight: number, hatlessPull: number): void;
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
  setSerum?(i: number, units: number): void;
  placeRepel?(x: number, y: number, r: number, strength: number, gridW: number, gridH: number): void;
  setUidCounter?(v: number): void;
  setTick?(t: number): void;
  setSiteDef?(s: number, siteId: number, bonusKind: number, bonusPerDay: number, warWeight: number, hatlessPull: number): void;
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
    scent: new Uint8Array(buf, SCENT_HEAT, MAX_GRID_N),
    agHp: new Uint8Array(buf, AG_HP, MAX_AGENTS),
    agHunger: new Uint8Array(buf, AG_HUNGER, MAX_AGENTS),
    agThirst: new Uint8Array(buf, AG_THIRST, MAX_AGENTS),
    agEnergy: new Uint8Array(buf, AG_ENERGY, MAX_AGENTS),
    agInvFood: new Uint8Array(buf, AG_INV_FOOD, MAX_AGENTS),
    agInvWater: new Uint8Array(buf, AG_INV_WATER, MAX_AGENTS),
    agInvGear: new Uint8Array(buf, AG_INV_GEAR, MAX_AGENTS),
    agInvMeds: new Uint8Array(buf, AG_INV_MEDS, MAX_AGENTS),
    agInvMats: new Uint8Array(buf, AG_INV_MATS, MAX_AGENTS),
    agState: new Uint8Array(buf, AG_STATE, MAX_AGENTS),
    agPersonality: new Uint16Array(buf, AG_PERSONALITY, MAX_AGENTS),
    agAge: new Uint16Array(buf, AG_AGE, MAX_AGENTS),
    agTargetX: new Uint16Array(buf, AG_TARGET_X, MAX_AGENTS),
    agTargetY: new Uint16Array(buf, AG_TARGET_Y, MAX_AGENTS),
    agVx: new Float32Array(buf, AG_VX, MAX_AGENTS),
    agVy: new Float32Array(buf, AG_VY, MAX_AGENTS),
    agPdMem: new Uint8Array(buf, AG_PD_MEM, MAX_AGENTS),
    agMissionFac: new Uint8Array(buf, AG_MISSION_FAC, MAX_AGENTS),
    facFood: new Float32Array(buf, FAC_FOOD, MAX_FACTIONS),
    facWater: new Float32Array(buf, FAC_WATER, MAX_FACTIONS),
    facMats: new Float32Array(buf, FAC_MATS, MAX_FACTIONS),
    facLevel: new Uint8Array(buf, FAC_LEVEL, MAX_FACTIONS),
    facEthos: new Uint8Array(buf, FAC_ETHOS, MAX_FACTIONS),
    facColor: new Uint32Array(buf, FAC_COLOR, MAX_FACTIONS),
    facRel: new Int8Array(buf, FAC_REL, MAX_FACTIONS * MAX_FACTIONS),
    facWarTarget: new Uint8Array(buf, FAC_WAR_TARGET, MAX_FACTIONS),
    agSkill: new Uint8Array(buf, AG_SKILL, MAX_AGENTS),
    ctrl: new Uint8Array(buf, AG_CTRL, MAX_AGENTS),
    folk: new Uint8Array(buf, AG_FOLK, MAX_AGENTS),
    standing: new Uint8Array(buf, AG_STANDING, MAX_AGENTS),
    rank: new Uint8Array(buf, AG_RANK, MAX_AGENTS),
    serum: new Uint8Array(buf, AG_SERUM, MAX_AGENTS),
    order: new Uint8Array(buf, AG_ORDER, MAX_AGENTS),
    loyal: new Uint32Array(buf, AG_LOYAL, MAX_AGENTS),
    repel: new Uint8Array(buf, REPEL, MAX_GRID_N),
    facPolicy: new Uint8Array(buf, FAC_POLICY, MAX_FACTIONS * 32),
    facLeader: new Uint32Array(buf, FAC_LEADER, MAX_FACTIONS),
    facApproval: new Uint8Array(buf, FAC_APPROVAL, MAX_FACTIONS),
    orders: new Uint8Array(buf, ORDERS, 64 * 16),
    baseSite: new Uint8Array(buf, BASE_SITE, MAX_BASES),
    body: new Uint8Array(buf, AG_BODY, 16 * MAX_AGENTS),
    siteDef: new Uint8Array(buf, SITE_DEF, 16 * 16),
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
      if (recs.length % AGENT_REC_BYTES !== 0) throw new Error(`importAgents: length is not a multiple of ${AGENT_REC_BYTES}`);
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
      if (rec.length !== FACTION_REC_BYTES) throw new Error(`importFaction: record must be ${FACTION_REC_BYTES} bytes`);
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

    setTick(t) {
      req(ex, 'setTick')(Math.max(0, Math.round(t)));
    },

    setSerum(slot, units) {
      req(ex, 'setSerum')(slot, Math.max(0, Math.round(units)));
    },

    placeRepel(x, y, radiusTiles, strength) {
      req(ex, 'placeRepel')(Math.round(x), Math.round(y), Math.round(radiusTiles), Math.round(strength), WINDOW_N, WINDOW_N);
    },

    setSiteDef(s, siteId, bonusKind, bonusPerDay, warWeight, hatlessPull) {
      req(ex, 'setSiteDef')(s, siteId, bonusKind, bonusPerDay, warWeight, hatlessPull);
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
