// Forked from games/dead-grid/assembly/sim.ts (GnomeZ 3 owns this copy; Dead Grid is not kept in step).
// Dead Grid WASM Simulation Kernel (AssemblyScript, --runtime stub -O3)
// Supports dynamic grids (512, 768, 1024), up to 262,144 (256k) agents, 32 societies, 256 roving groups/packs.
// Zero heap allocations: every buffer and scratch array sits at a fixed linear memory address (< 25 MB = 400 pages).

export const MAX_GRID_DIM: i32 = 2048;
export const MAX_GRID_N: i32 = 4194304; // 2048 * 2048
export const MAX_HASH_DIM: i32 = 512;
export const MAX_HASH_N: i32 = 262144;  // 512 * 512
export const MAX_AGENTS: i32 = 262144;  // 256k
export const MAX_FACTIONS: i32 = 32;
export const MAX_REPUBLICS: i32 = 8;
export const MAX_GROUPS: i32 = 256;
export const MAX_BASES: i32 = 512;
export const MAX_EVENTS: i32 = 64;

// ---- Fixed Linear Memory Map (0x000000 .. 0x5AE0C00; 1536 pages = 96 MB, never grows) ----
// Free from 0x5AE0C00 to 0x6000000. Streaming: SCENT_SCRATCH doubles as the host staging buffer
// between stepTicks calls (only updateScentAndLoot and resetWorldState write it).
const CFG_PTR: usize = 0x0008000; // 64 * f32 (256 B)
const STATS_PTR: usize = 0x0008100; // 32 * i32 (128 B)
const EVENTS_PTR: usize = 0x0008200; // 64 * 16 B (1024 B)

const FAC_ACTIVE: usize = 0x0008600; // 32 * u8
const FAC_LEVEL: usize = 0x0008620; // 32 * u8
const FAC_ETHOS: usize = 0x0008640; // 32 * u8
const FAC_X: usize = 0x0008660; // 32 * u16 (64 B)
const FAC_Y: usize = 0x00086A0; // 32 * u16 (64 B)
const FAC_POP: usize = 0x00086E0; // 32 * u16 (64 B)
const FAC_FOOD: usize = 0x0008720; // 32 * f32 (128 B)
const FAC_WATER: usize = 0x00087A0; // 32 * f32 (128 B)
const FAC_MATS: usize = 0x0008820; // 32 * f32 (128 B)
const FAC_COLOR: usize = 0x00088A0; // 32 * u32 (128 B)
const FAC_KILLS: usize = 0x0008920; // 32 * u32 (128 B)
const FAC_FOUNDED: usize = 0x00089A0; // 32 * u32 (128 B)
const FAC_REL: usize = 0x0008A20; // 1024 * i8 (1024 B)

const GRP_ACTIVE: usize = 0x0008E20; // 256 * u8
const GRP_KIND: usize = 0x0008F20; // 256 * u8 (1=human group, 2=zombie pack, 3=wolf pack)
const GRP_X: usize = 0x0009020; // 256 * u16 (512 B)
const GRP_Y: usize = 0x0009220; // 256 * u16 (512 B)
const GRP_POP: usize = 0x0009420; // 256 * u16 (512 B)
const GRP_FOOD: usize = 0x0009620; // 256 * f32 (1024 B)
const GRP_WATER: usize = 0x0009A20; // 256 * f32 (1024 B)

const SCR_FAC_COUNTS: usize = 0x0009E20; // 32 * i32 (128 B)
const SCR_GRP_COUNTS: usize = 0x0009EA0; // 256 * i32 (1024 B)
const SCR_GRP_SX: usize = 0x000A2A0; // 256 * f32 (1024 B)
const SCR_GRP_SY: usize = 0x000A6A0; // 256 * f32 (1024 B)
const SCR_HUB_X: usize = 0x000AAA0; // 96 * i32 (384 B)
const SCR_HUB_Y: usize = 0x000AC20; // 96 * i32 (384 B)

// Republic & Road Infrastructure tables (0x00B000 .. 0x00B600)
const REP_ACTIVE: usize = 0x000B000; // 8 * u8
const REP_CAPITAL: usize = 0x000B010; // 8 * u8
const REP_MEMBERS: usize = 0x000B020; // 8 * u8
const REP_COLOR: usize = 0x000B040; // 8 * u32 (32 B)
const REP_POP: usize = 0x000B060; // 8 * u32 (32 B)
const REP_TREASURY: usize = 0x000B080; // 8 * f32 (32 B)
const REP_FOUNDED: usize = 0x000B0A0; // 8 * u32 (32 B)

const FAC_REPUBLIC: usize = 0x000B100; // 32 * u8 (255 = independent)
const FAC_ROAD_ACTIVE: usize = 0x000B120; // 32 * u8
const FAC_ROAD_TX: usize = 0x000B140; // 32 * u16 (64 B)
const FAC_ROAD_TY: usize = 0x000B180; // 32 * u16 (64 B)
const FAC_ROAD_CX: usize = 0x000B1C0; // 32 * u16 (64 B)
const FAC_ROAD_CY: usize = 0x000B200; // 32 * u16 (64 B)

// Economy & Loot Table (0x00B400 .. 0x00BE00)
const FAC_WEALTH: usize = 0x000B400; // 32 * f32 (128 B)
const FAC_PRICE_FOOD: usize = 0x000B480; // 32 * f32 (128 B)
const FAC_PRICE_WATER: usize = 0x000B500; // 32 * f32 (128 B)
const FAC_PRICE_GEAR: usize = 0x000B580; // 32 * f32 (128 B)
const FAC_PRICE_MATS: usize = 0x000B600; // 32 * f32 (128 B)
const FAC_TRADE_VOL: usize = 0x000B680; // 32 * u32 (128 B)
const FAC_IND_WATER: usize = 0x000B700; // 32 * u8 (32 B) - Water Purifiers / Wells
const FAC_IND_WORKSHOP: usize = 0x000B720; // 32 * u8 (32 B) - Scrap Workshops / Forges
const FAC_IND_CLINIC: usize = 0x000B740; // 32 * u8 (32 B) - Field Clinics
const FAC_IND_POWER: usize = 0x000B760; // 32 * u8 (32 B) - Generators / Mills
const FAC_IND_TOWER: usize = 0x000B780; // 32 * u8 (32 B) - Watchtowers
const FAC_IND_RADIO: usize = 0x000B7A0; // 32 * u8 (32 B) - Radio Towers
const FAC_IND_GREENHOUSE: usize = 0x000B7C0; // 32 * u8 (32 B) - Greenhouses
const FAC_WAR_TARGET: usize = 0x000B7E0; // 32 * u8 (32 B, 255 = at peace)
const FAC_UNDER_SIEGE: usize = 0x000B800; // 32 * u8 (32 B)
const FAC_CARAVAN_CD: usize = 0x000B820; // 32 * u8 (32 B)
const FAC_IND_CHEM: usize = 0x000B840; // 32 * u8 (chemical works count)
const FAC_IND_METAL: usize = 0x000B860; // 32 * u8 (metal works count)
const FAC_GUNPOWDER: usize = 0x000B880; // 32 * f32 (128 B)
const FAC_AMMO: usize = 0x000B900; // 32 * f32 (128 B)
const FAC_RES_CHEM: usize = 0x000B980; // 32 * f32 (128 B): chemistry research points (E6)
const FAC_RES_METAL: usize = 0x000BA00; // 32 * f32 (128 B): metallurgy research points (E6)
const FAC_KNOW: usize = 0x000BA80; // 32 * u8: bit 1 = chemical process known, bit 2 = metal process known (E6)
const LOOT_TABLE_PTR: usize = 0x000BC00; // 18 tile rows * 4 f32 (food, water, gear, respawn); rows 14..17 = TREE, BUILDING, STREET, PARK (host-written, 288 B)

const TILE_TYPE: usize = 0x0010000; // 4194304 * u8 (4 MB)
const ELEVATION: usize = 0x0410000; // 4194304 * u8 (4 MB)
const LOOT_FOOD: usize = 0x0810000; // 4194304 * u8 (4 MB)
const LOOT_WATER: usize = 0x0C10000; // 4194304 * u8 (4 MB)
const LOOT_GEAR: usize = 0x1010000; // 4194304 * u8 (4 MB)
const FACTION_CLAIM: usize = 0x1410000; // 4194304 * u8 (4 MB)
const SCENT_HEAT: usize = 0x1810000; // 4194304 * u8 (4 MB)
const SCENT_SCRATCH: usize = 0x1C10000; // 4194304 * u8 (4 MB)

const HASH_HEAD: usize = 0x2010000; // 262144 * i32 (1 MB)
const AG_NEXT: usize = 0x2110000; // 262144 * i32 (1 MB)

const AG_KIND: usize = 0x2210000; // 262144 * u8 (256 KB)
const AG_SUBKIND: usize = 0x2250000; // 262144 * u8
const AG_HP: usize = 0x2290000; // 262144 * u8
const AG_HUNGER: usize = 0x22D0000; // 262144 * u8
const AG_THIRST: usize = 0x2310000; // 262144 * u8
const AG_ENERGY: usize = 0x2350000; // 262144 * u8
const AG_INV_FOOD: usize = 0x2390000; // 262144 * u8
const AG_INV_WATER: usize = 0x23D0000; // 262144 * u8
const AG_INV_GEAR: usize = 0x2410000; // 262144 * u8
const AG_INV_MEDS: usize = 0x2450000; // 262144 * u8
const AG_INV_MATS: usize = 0x2490000; // 262144 * u8
const AG_STATE: usize = 0x24D0000; // 262144 * u8
const AG_SOCIAL: usize = 0x2510000; // 262144 * u8 (0=solo, 1=group/pack, 2=society)
const AG_REP: usize = 0x2550000; // 262144 * i8
const AG_COOLDOWN: usize = 0x2590000; // 262144 * u8
const AG_INFECTION: usize = 0x25D0000; // 262144 * u8
const AG_GROUP: usize = 0x2610000; // 262144 * u16 (512 KB)
const AG_PERSONALITY: usize = 0x2690000; // 262144 * u16 (512 KB)
const AG_AGE: usize = 0x2710000; // 262144 * u16 (512 KB)
const AG_TARGET_X: usize = 0x2790000; // 262144 * u16 (512 KB)
const AG_TARGET_Y: usize = 0x2810000; // 262144 * u16 (512 KB)
const AG_X: usize = 0x2890000; // 262144 * f32 (1 MB)
const AG_Y: usize = 0x2990000; // 262144 * f32 (1 MB)
const AG_VX: usize = 0x2A90000; // 262144 * f32 (1 MB)
const AG_VY: usize = 0x2B90000; // 262144 * f32 (1 MB)

const FRAME_RGBA: usize = 0x2C90000; // 4194304 * u32 (16 MB)
const ROAD_COND: usize = 0x3C90000; // 4194304 * u8 (16 MB)
const WATER_DEPTH: usize = 0x4090000; // 4194304 * u8 (16 MB)
const WATER_SCRATCH: usize = 0x4490000; // 4194304 * u8 (16 MB)
const FIRE_HEAT: usize = 0x4890000; // 4194304 * u8 (16 MB)
const BURN_COOLDOWN: usize = 0x4C90000; // 4194304 * u8 (16 MB)
const AG_PD_STRATEGY: usize = 0x5090000; // 262144 * u8 (256 KB)
const AG_PD_MEM: usize = 0x50D0000; // 262144 * u8 (256 KB)
const AG_ADAPT_TRUST: usize = 0x5110000; // 262144 * i8 (256 KB)
const AG_MISSION_FAC: usize = 0x5150000; // 262144 * u8 (256 KB)

// Non-city individual & small-group bases/stashes + child lifecycle (0x1DD0000 .. 0x1EC0000 < 512 pages)
const BASE_KIND: usize = 0x5190000; // 512 * u8
const BASE_HP: usize = 0x5190200; // 512 * u8
const BASE_X: usize = 0x5190400; // 512 * u16
const BASE_Y: usize = 0x5190800; // 512 * u16
const BASE_FOOD: usize = 0x5190C00; // 512 * u16
const BASE_WATER: usize = 0x5191000; // 512 * u16
const BASE_GEAR: usize = 0x5191400; // 512 * u16
const BASE_MATS: usize = 0x5191800; // 512 * u16
const BASE_POP: usize = 0x5191C00; // 512 * u16
const BASE_OWNER: usize = 0x5192000; // 512 * i32 (2 KB)
const GRP_BASE: usize = 0x5192800; // 256 * i16 (512 B)
const AG_HOME_BASE: usize = 0x51A0000; // 262144 * i16 (512 KB)
const BASE_CELL: usize = 0x5220000; // 262144 * i16 (512 KB)
const AG_BIRTH_CD: usize = 0x52A0000; // 262144 * u8 (256 KB)
const AG_UID: usize = 0x52E0000; // 262144 * u32 (1 MB); stable agent id, 0 = none
const AG_TAME: usize = 0x53E0000; // 262144 * u8: 0 = wild, else owner faction slot + 1
const AG_SKILL: usize = 0x5420000; // 262144 * u8: bit 1 = handler, bit 2 = trader (reserved)
// GnomeZ 3 additions (E1). The hook modules in assembly/*.ts copy the offsets they use; src/sim/kernelLayout.test.ts
// checks every same-named offset agrees.
const AG_CTRL: usize = 0x5460000;     // 262144 * u8: 0 kernel, 1 near tier, 2 player (never exported)
const AG_FOLK: usize = 0x54A0000;     // 262144 * u8: 0 gnome, 1 goblin
const AG_STANDING: usize = 0x54E0000; // 262144 * u8: standing in own faction, 0..255
const AG_RANK: usize = 0x5520000;     // 262144 * u8: 0 member, 1 trusted, 2 officer, 3 council, 4 leader
const AG_SERUM: usize = 0x5560000;    // 262144 * u8: Sourdraught freeze left, in 8-tick units (0 = none)
const AG_ORDER: usize = 0x55A0000;    // 262144 * u8: 0 none, else order slot + 1
const AG_LOYAL: usize = 0x55E0000;    // 262144 * u32: uid this agent is loyal to (0 = faction)
const REPEL: usize = 0x56E0000;       // 4194304 * u8: citronella repel strength per tile (window plane, shifted)
const FAC_POLICY: usize = 0x5AE0000;  // 32 * 32 B policy records (layout in docs/roadmaps/gnomez-3.md)
const FAC_LEADER: usize = 0x5AE0400;  // 32 * u32 leader uid (0 = none)
const FAC_APPROVAL: usize = 0x5AE0480; // 32 * u8 0..100
const ORDERS: usize = 0x5AE0500;      // 64 * 16 B order records
const BASE_SITE: usize = 0x5AE0900;   // 512 * u8: 0 not a site, else site def index + 1
const SITE_DEF: usize = 0x5AE0B00;    // 16 * 16 B site defs, host-written
// Body parts (assembly/body.ts owns them): AG_BODY 0x5B00000, 16 planes * 262144 * u8, end 0x5F00000.
// end 0x5F00000 = 99,614,720 B < 100,663,296 B

import { rngState, randU32, randF, randInt } from './rng';
import { ctrlOf } from './control';
import { assignFolk, folkInfectionMul, folkPdTrustBias, onFactionFounded } from './folk';
import { repelAt, stepRepel, serumFrozen, stepSerum } from './citronella';
import { stepSites, siteWarWeight } from './sites';
import { policyAllowsRecruit, policyWorkWeight, policyWarAllowed, orderTargetX, orderTargetY, stepOrders } from './policy';
import { deed, stepLoyalty } from './standing';
export { placeRepel, setSerum } from './citronella';
export { setSiteDef, markSiteBase, siteOwner, siteWarWeight } from './sites';
export { setCtrl } from './control';
export { setGoblinShare, factionFolk } from './folk';
export { deed, noteGift, noteSave } from './standing';
export { getBodyPtr, bodyInit, bodyHit, bodyBlast, bodyMeds, bodyBandage, bodyDentist, bodyBleed, hasToothache, canHear, canSpeak, sightMul, moveMul, strikeMul, bodyLostMask, bodyRestore } from './body';

// Deed kinds (same values as standing.ts and DEED_* in src/game/types.ts)
const DEED_GIVE: i32 = 1;
const DEED_TAKE: i32 = 2;
const DEED_PUT_DOWN: i32 = 3;
const DEED_RECRUIT: i32 = 6;
const DEED_DEFEND: i32 = 8;
const DEED_DEFECT_MEMBER: i32 = 10;

// Open-world herd hints (0x00C000 .. 0x00C180, low area unused in classic): 64 * { u16 x, u16 y, u8 species, u8 count }
const HERD_HINT_PTR: usize = 0x000C000;

// ---- Tile types ----
const TILE_WATER: u8      = 0;
const TILE_BEACH: u8      = 1;
const TILE_SWAMP: u8      = 2;
const TILE_GRASS: u8      = 3;
const TILE_FOREST: u8     = 4;
const TILE_HILL: u8       = 5;
const TILE_MOUNTAIN: u8   = 6;
const TILE_ROAD: u8       = 7;
const TILE_TOWN: u8       = 8;
const TILE_CITY: u8       = 9;
const TILE_MILITARY: u8   = 10;
const TILE_FARM: u8       = 11;
const TILE_INDUSTRIAL: u8 = 12;
const TILE_WALL: u8       = 13;
const TILE_TREE: u8       = 14; // open world: woodland (movement/habitat/fire like FOREST)
const TILE_BUILDING: u8   = 15; // open world: built-up block (settlement like TOWN, never converts)
const TILE_STREET: u8     = 16; // open world: paved street (ROAD-like bonus, never decays or burns)
const TILE_PARK: u8       = 17; // open world: park (GRASS-like)
const TILE_BRIDGE: u8     = 18; // open world: road over shallow water (passable, mirrors T.BRIDGE)
const TILE_FENCE: u8      = 19; // GnomeZ 3: the Fence (impassable, never burns, floods or converts; mirrors T.FENCE)

// ---- Agent kinds & subkinds ----
const KIND_DEAD: u8     = 0;
const KIND_HUMAN: u8    = 1;
const KIND_ZOMBIE: u8   = 2;
const KIND_ANIMAL: u8   = 3;

// Human archetypes (subkind)
const ARCH_SCAVENGER: u8 = 0;
const ARCH_BUILDER: u8   = 1;
const ARCH_GUARD: u8     = 2;
const ARCH_TRADER: u8    = 3;
const ARCH_RAIDER: u8    = 4;
const ARCH_NOMAD: u8     = 5;

// Zombie subkinds
const ZOM_WALKER: u8 = 0;
const ZOM_RUNNER: u8 = 1;
const ZOM_ALPHA: u8  = 2;

// Animal subkinds
const ANI_DEER: u8 = 0;
const ANI_WOLF: u8 = 1;
const ANI_BOAR: u8 = 2;

// Social tiers
const SOC_SOLO: u8    = 0;
const SOC_GROUP: u8   = 1;
const SOC_SOCIETY: u8 = 2;

// Non-city base kinds
const BASE_NONE: u8       = 0;
const BASE_STASH: u8      = 1;
const BASE_SOLO_BASE: u8  = 2;
const BASE_GROUP_BASE: u8 = 3;
const BASE_KIND_SITE: u8  = 4; // GnomeZ 3: a key site; claimable, never destroyed, only changes owner (BASE_SITE plane = def)

// Clock: 1 tick = 1 real second, 1440 ticks per day. Rules written for Dead Grid's 200-tick day keep
// their per-day rate by firing with probability RATE_SCALE on each eligible tick (see stepTicks table).
const DAY_TICKS: i32 = 1440;
const RATE_SCALE: f32 = 200.0 / 1440.0;
// Balance pass (after E2): movement, scans and cooldowns stay per tick (the design keeps agents' ground speed per second),
// so contacts per day are about 7x Dead Grid's and an unscaled sim wipes the humans out on day 1. These are the
// per-contact knobs that bring day 1-5 human and zombie counts back to Dead Grid's (200-tick day), calibrated
// headless on 4 seeds (see clock.test.ts). Change them together, with RATE_SCALE in mind.
const ZOMBIE_DETECT: f32 = 0.08;     // chance per scan (every other tick) that an idle zombie looks for prey; a chasing zombie always looks
const BITE_CHANCE: f32 = 0.5;        // chance per tick that a zombie in reach with its cooldown at 0 bites
const STRIKE_CHANCE: f32 = 0.06;     // same for a human striking a zombie (cooldown 6)
const ANIMAL_BITE_CHANCE: f32 = 0.25; // zombie biting an animal (animals regrow only per day)
const FIGHT_COOLDOWN_SCALE: i32 = 7;   // human attacks on caravans and enemy humans (cooldown 8 ticks * 7), about 1 / RATE_SCALE
const ENCOUNTER_SCALE: i32 = 10;     // human-human encounter (prisoner's dilemma) cooldown: 16 ticks * 10 (u8: keep base * scale <= 255)
const INFECTION_STEP_TICKS: i32 = 7; // infection rises 2 every 7th tick, about RATE_SCALE (Exposed to turning: about 900 s without serum)
const CHILD_MATURITY_AGE: u16 = 250; // 250 age = 5 days (age +1 on a gated 4-tick slot = 50 per day)

// Agent states
const STATE_ROAM: u8     = 0;
const STATE_SCAVENGE: u8 = 1;
const STATE_FLEE: u8     = 2;
const STATE_FIGHT: u8    = 3;
const STATE_RETURN: u8   = 4;
const STATE_GUARD: u8    = 5;
const STATE_RAID: u8     = 6;
const STATE_SHAMBLE: u8  = 7;
const STATE_CHASE: u8    = 8;
const SKILL_HANDLER: u8  = 1; // bit 1: can tame deer and boar near its faction's base
const SKILL_CHEMIST: u8  = 4; // bit 4: dedicated to chemistry research (E6)
const SKILL_ENGINEER: u8 = 8; // bit 8: dedicated to metallurgy research (E6)
const STATE_GRAZE: u8    = 9;
const STATE_HUNT: u8     = 10;
const STATE_TRADE: u8    = 11;

// Faction Ethos
const ETHOS_COOP: u8   = 0;
const ETHOS_FORT: u8   = 1;
const ETHOS_RAIDER: u8 = 2;

// Prisoner's Dilemma Genetic Strategies
const STRAT_TFT: u8         = 0;
const STRAT_GEN_TFT: u8     = 1;
const STRAT_PAVLOV: u8      = 2;
const STRAT_GRUDGER: u8     = 3;
const STRAT_OPPORTUNIST: u8 = 4;
const STRAT_ALTRUIST: u8    = 5;

// Config indices (f32[64])
const CFG_ZOMBIE_SPEED: i32      = 0;
const CFG_HUMAN_SPEED: i32       = 1;
const CFG_ANIMAL_SPEED: i32      = 2;
const CFG_INFECTION_CHANCE: i32  = 3;
const CFG_HUNGER_RATE: i32       = 4;
const CFG_THIRST_RATE: i32       = 5;
const CFG_LOOT_RESPAWN: i32      = 6;
const CFG_HORDE_HEARING: i32     = 7;
const CFG_SETTLEMENT_GROWTH: i32 = 8;
const CFG_BANDITRY: i32          = 9;
const CFG_COOP_BIAS: i32         = 10;
const CFG_ZOMBIE_MIGRATION: i32  = 11;
const CFG_INIT_HUMANS: i32       = 12;
const CFG_INIT_ZOMBIES: i32      = 13;
const CFG_INIT_ANIMALS: i32      = 14;
const CFG_CITY_DENSITY: i32      = 15;
const CFG_ROAD_DECAY: i32        = 16;
const CFG_ROAD_COST: i32         = 17;
const CFG_WATER_FLOW: i32        = 18;
const CFG_DISASTER_RATE: i32     = 19;
const CFG_FIRE_SPREAD: i32       = 20;
const CFG_GENETIC_MUTATION: i32  = 21;
const CFG_WEALTH_BANDITRY: i32   = 22;
const CFG_SEASONS: i32           = 23;
const CFG_WAR_INTENSITY: i32     = 24;
const CFG_BIRTH_RATE: i32        = 25;

// Stats indices (i32[48])
const ST_TICK: i32           = 0;
const ST_DAY: i32            = 1;
const ST_HUMANS: i32         = 2;
const ST_ZOMBIES: i32        = 3;
const ST_ANIMALS: i32        = 4;
const ST_INFECTED: i32       = 5;
const ST_SOLO_HUMANS: i32    = 6;
const ST_GROUP_HUMANS: i32   = 7;
const ST_SOC_HUMANS: i32     = 8;
const ST_SETTLEMENTS: i32    = 9;
const ST_ZOMBIE_PACKS: i32   = 10;
const ST_DEATHS: i32         = 11;
const ST_ZKILLS: i32         = 12;
const ST_TURNED: i32         = 13;
const ST_PD_COOPS: i32       = 14;
const ST_PD_DEFECTS: i32     = 15;
const ST_PD_MUTUAL_COOP: i32 = 16;
const ST_PD_BETRAYALS: i32   = 17;
const ST_AVG_FOOD: i32       = 18;
const ST_AVG_WATER: i32      = 19;
const ST_AVG_GEAR: i32       = 20;
const ST_EVENT_IDX: i32      = 21;
const ST_ACTIVE_AG: i32      = 22;
const ST_GRID_W: i32         = 23;
const ST_GRID_H: i32         = 24;
const ST_REPUBLICS: i32      = 25;
const ST_ROAD_TILES: i32     = 26;
const ST_ROADS_BUILT: i32    = 27;
const ST_TERRITORY_TILES: i32 = 28;
const ST_FARMS_BUILT: i32    = 29;
const ST_TERRAFORMS: i32     = 30;
const ST_DISASTERS: i32      = 31;
const ST_TRADE_VOL: i32      = 32;
const ST_GLOBAL_WEALTH: i32  = 33;
const ST_AVG_P_FOOD: i32     = 34;
const ST_AVG_P_WATER: i32    = 35;
const ST_AVG_P_GEAR: i32     = 36;
const ST_AVG_P_MATS: i32     = 37;
const ST_AVG_ADAPT_TRUST: i32 = 38;
const ST_STRAT_COOP: i32      = 39;
const ST_STRAT_RECIP: i32     = 40;
const ST_STRAT_DEFECT: i32    = 41;
const ST_ACTIVE_FIRES: i32    = 42;
const ST_IND_WATER: i32       = 43;
const ST_IND_WORKSHOPS: i32   = 44;
const ST_IND_CLINICS: i32     = 45;
const ST_IND_GENERATORS: i32  = 46;
const ST_IND_OUTPUT: i32      = 47;
const ST_SEASON: i32          = 48;
const ST_CARAVANS_ACTIVE: i32 = 49;
const ST_CARAVANS_COMPLETED: i32 = 50;
const ST_CARAVANS_AMBUSHED: i32 = 51;
const ST_IND_TOWERS: i32      = 52;
const ST_IND_RADIOS: i32      = 53;
const ST_IND_GREENHOUSES: i32 = 54;
const ST_WARS_ACTIVE: i32     = 55;
const ST_BATTLES_WON: i32     = 56;
const ST_ALLIED_DISPATCH: i32 = 57;
const ST_STASHES: i32         = 58;
const ST_GROUP_BASES: i32     = 59;
const ST_CHILDREN: i32        = 60;
const ST_BIRTHS: i32          = 61;

// Event types
const EVT_FOUNDED: i32         = 1;
const EVT_UPGRADED: i32        = 2;
const EVT_FALLEN: i32          = 3;
const EVT_HORDE_BREACH: i32    = 4;
const EVT_RAID: i32            = 5;
const EVT_GROUP_FORMED: i32    = 6;
const EVT_ROAD_BUILT: i32      = 7;
const EVT_REPUBLIC_FORMED: i32 = 8;
const EVT_REPUBLIC_JOINED: i32 = 9;
const EVT_DISASTER: i32        = 10;
const EVT_TERRAFORM: i32       = 11;
const EVT_INDUSTRY: i32        = 12;
const EVT_CARAVAN: i32         = 13;
const EVT_CARAVAN_AMBUSH: i32  = 14;
const EVT_WAR_DECLARED: i32    = 15;
const EVT_ALLIES_SENT: i32     = 16;
const EVT_BASE_BUILT: i32      = 17;
const EVT_CHILD_BORN: i32      = 18;

// ---- Pointer getters ----
export function getCfgPtr(): usize { return CFG_PTR; }
export function getStatsPtr(): usize { return STATS_PTR; }
export function getEventsPtr(): usize { return EVENTS_PTR; }
export function getTileTypePtr(): usize { return TILE_TYPE; }
export function getElevationPtr(): usize { return ELEVATION; }
export function getLootFoodPtr(): usize { return LOOT_FOOD; }
export function getLootWaterPtr(): usize { return LOOT_WATER; }
export function getLootGearPtr(): usize { return LOOT_GEAR; }
export function getFactionClaimPtr(): usize { return FACTION_CLAIM; }
export function getScentHeatPtr(): usize { return SCENT_HEAT; }
export function getFrameRgbaPtr(): usize { return FRAME_RGBA; }
export function getRoadCondPtr(): usize { return ROAD_COND; }
export function getWaterDepthPtr(): usize { return WATER_DEPTH; }
export function getFireHeatPtr(): usize { return FIRE_HEAT; }
export function getBurnCooldownPtr(): usize { return BURN_COOLDOWN; }

export function getRepActivePtr(): usize { return REP_ACTIVE; }
export function getRepCapitalPtr(): usize { return REP_CAPITAL; }
export function getRepMembersPtr(): usize { return REP_MEMBERS; }
export function getRepColorPtr(): usize { return REP_COLOR; }
export function getRepPopPtr(): usize { return REP_POP; }
export function getRepTreasuryPtr(): usize { return REP_TREASURY; }
export function getRepFoundedPtr(): usize { return REP_FOUNDED; }
export function getFacRepublicPtr(): usize { return FAC_REPUBLIC; }

export function getFacActivePtr(): usize { return FAC_ACTIVE; }
export function getFacLevelPtr(): usize { return FAC_LEVEL; }
export function getFacEthosPtr(): usize { return FAC_ETHOS; }
export function getFacXPtr(): usize { return FAC_X; }
export function getFacYPtr(): usize { return FAC_Y; }
export function getFacPopPtr(): usize { return FAC_POP; }
export function getFacFoodPtr(): usize { return FAC_FOOD; }
export function getFacWaterPtr(): usize { return FAC_WATER; }
export function getFacMatsPtr(): usize { return FAC_MATS; }
export function getFacColorPtr(): usize { return FAC_COLOR; }
export function getFacKillsPtr(): usize { return FAC_KILLS; }
export function getFacFoundedPtr(): usize { return FAC_FOUNDED; }
export function getLootTablePtr(): usize { return LOOT_TABLE_PTR; }
export function getFacWealthPtr(): usize { return FAC_WEALTH; }
export function getFacTradeVolPtr(): usize { return FAC_TRADE_VOL; }
export function getFacPriceFoodPtr(): usize { return FAC_PRICE_FOOD; }
export function getFacPriceWaterPtr(): usize { return FAC_PRICE_WATER; }
export function getFacPriceGearPtr(): usize { return FAC_PRICE_GEAR; }
export function getFacPriceMatsPtr(): usize { return FAC_PRICE_MATS; }
export function getFacIndWaterPtr(): usize { return FAC_IND_WATER; }
export function getFacIndWorkshopPtr(): usize { return FAC_IND_WORKSHOP; }
export function getFacIndClinicPtr(): usize { return FAC_IND_CLINIC; }
export function getFacIndPowerPtr(): usize { return FAC_IND_POWER; }
export function getFacIndTowerPtr(): usize { return FAC_IND_TOWER; }
export function getFacIndRadioPtr(): usize { return FAC_IND_RADIO; }
export function getFacIndGreenhousePtr(): usize { return FAC_IND_GREENHOUSE; }
export function getFacIndChemPtr(): usize { return FAC_IND_CHEM; }
export function getFacIndMetalPtr(): usize { return FAC_IND_METAL; }
export function getFacGunpowderPtr(): usize { return FAC_GUNPOWDER; }
export function getFacAmmoPtr(): usize { return FAC_AMMO; }
export function getFacResChemPtr(): usize { return FAC_RES_CHEM; }
export function getFacResMetalPtr(): usize { return FAC_RES_METAL; }
export function getFacKnowPtr(): usize { return FAC_KNOW; }
export function getFacWarTargetPtr(): usize { return FAC_WAR_TARGET; }
export function getFacRelPtr(): usize { return FAC_REL; }

export function getAgKindPtr(): usize { return AG_KIND; }
export function getAgSubkindPtr(): usize { return AG_SUBKIND; }
export function getAgHpPtr(): usize { return AG_HP; }
export function getAgHungerPtr(): usize { return AG_HUNGER; }
export function getAgThirstPtr(): usize { return AG_THIRST; }
export function getAgEnergyPtr(): usize { return AG_ENERGY; }
export function getAgInvFoodPtr(): usize { return AG_INV_FOOD; }
export function getAgInvWaterPtr(): usize { return AG_INV_WATER; }
export function getAgInvGearPtr(): usize { return AG_INV_GEAR; }
const AG_INV_MEDS_EXP: usize = AG_INV_MEDS;
export function getAgInvMedsPtr(): usize { return AG_INV_MEDS_EXP; }
export function getAgInvMatsPtr(): usize { return AG_INV_MATS; }
export function getAgStatePtr(): usize { return AG_STATE; }
export function getAgSocialPtr(): usize { return AG_SOCIAL; }
export function getAgGroupPtr(): usize { return AG_GROUP; }
export function getAgPersonalityPtr(): usize { return AG_PERSONALITY; }
export function getAgRepPtr(): usize { return AG_REP; }
export function getAgInfectionPtr(): usize { return AG_INFECTION; }
export function getAgAgePtr(): usize { return AG_AGE; }
export function getAgXPtr(): usize { return AG_X; }
export function getAgYPtr(): usize { return AG_Y; }
export function getAgPdStrategyPtr(): usize { return AG_PD_STRATEGY; }
export function getAgPdMemPtr(): usize { return AG_PD_MEM; }
export function getAgAdaptTrustPtr(): usize { return AG_ADAPT_TRUST; }
export function getBaseKindPtr(): usize { return BASE_KIND; }
export function getBaseHpPtr(): usize { return BASE_HP; }
export function getBaseXPtr(): usize { return BASE_X; }
export function getBaseYPtr(): usize { return BASE_Y; }
export function getBaseFoodPtr(): usize { return BASE_FOOD; }
export function getBaseWaterPtr(): usize { return BASE_WATER; }
export function getBaseGearPtr(): usize { return BASE_GEAR; }
export function getBaseMatsPtr(): usize { return BASE_MATS; }
export function getBasePopPtr(): usize { return BASE_POP; }
export function getBaseOwnerPtr(): usize { return BASE_OWNER; }
export function getAgHomeBasePtr(): usize { return AG_HOME_BASE; }

// ---- Streaming ABI (part a): uids, staging, RNG state, loot rect seeding, window shift ----
export function getAgUidPtr(): usize { return AG_UID; }
export function getAgTamePtr(): usize { return AG_TAME; }
export function getAgSkillPtr(): usize { return AG_SKILL; }
export function getUidCounter(): u32 { return uidNext; }
export function setUidCounter(v: u32): void { uidNext = v; }
export function getStagingPtr(): usize { return SCENT_SCRATCH; }
export function getStagingBytes(): i32 { return 1048576; }
export function getRngState(): u32 { return rngState; }
export function setRngState(s: u32): void { rngState = s; }

// ---- Global runtime state ----
let gridW: i32 = 512;
let gridH: i32 = 512;
let gridN: i32 = 262144;
let hashW: i32 = 128;
let hashH: i32 = 128;
let hashN: i32 = 16384;

let worldSeed: u32 = 1337;
let activeLimit: i32 = 0;
let freeCursor: i32 = 0;
let uidNext: u32 = 1; // next agent uid (spawnAgent stores uidNext++ in AG_UID)

@inline function cfg(idx: i32): f32 {
  return load<f32>(CFG_PTR + (<usize>idx << 2));
}

@inline function wealthPressure(): f32 {
  return clampF(<f32>stat(ST_GLOBAL_WEALTH) / 8000.0, 0.0, 1.0);
}

@inline function effectiveBanditry(): f32 {
  const wb = cfg(CFG_WEALTH_BANDITRY);
  const mult = wb > 0.0 ? wb : 0.0;
  return clampF(cfg(CFG_BANDITRY) + mult * wealthPressure() * 0.45, 0.0, 0.95);
}

@inline function currentSeason(tick: i32): i32 {
  return cfg(CFG_SEASONS) > 0.01 ? ((tick / (DAY_TICKS * 7)) & 3) : 0;
}

@inline function stat(idx: i32): i32 {
  return load<i32>(STATS_PTR + (<usize>idx << 2));
}

@inline function setStat(idx: i32, val: i32): void {
  store<i32>(STATS_PTR + (<usize>idx << 2), val);
}

@inline function addStat(idx: i32, delta: i32): void {
  const ptr = STATS_PTR + (<usize>idx << 2);
  store<i32>(ptr, load<i32>(ptr) + delta);
}

function pushEvent(type: i32, argA: i32, argB: i32): void {
  const idx = stat(ST_EVENT_IDX);
  const slot = idx & (MAX_EVENTS - 1);
  const base = EVENTS_PTR + (<usize>slot << 4);
  store<i32>(base, stat(ST_TICK));
  store<i32>(base + 4, type);
  store<i32>(base + 8, argA);
  store<i32>(base + 12, argB);
  setStat(ST_EVENT_IDX, idx + 1);
}

@inline function clampI(v: i32, lo: i32, hi: i32): i32 {
  return v < lo ? lo : (v > hi ? hi : v);
}

@inline function clampF(v: f32, lo: f32, hi: f32): f32 {
  return v < lo ? lo : (v > hi ? hi : v);
}

@inline function tileAt(tx: i32, ty: i32): u8 {
  return load<u8>(TILE_TYPE + <usize>(ty * gridW + tx));
}

@inline function setTile(tx: i32, ty: i32, t: u8): void {
  store<u8>(TILE_TYPE + <usize>(ty * gridW + tx), t);
}

@inline function elevAt(tx: i32, ty: i32): i32 {
  return <i32>load<u8>(ELEVATION + <usize>(ty * gridW + tx));
}

@inline function isPassable(t: u8): bool {
  return t != TILE_WATER && t != TILE_WALL && t != TILE_MOUNTAIN && t != TILE_FENCE;
}

function factionPalette(slot: i32): u32 {
  switch (slot & 15) {
    case 0:  return 0xFFF59B53;
    case 1:  return 0xFF53C2E6;
    case 2:  return 0xFF83D167;
    case 3:  return 0xFFE582B0;
    case 4:  return 0xFF6BA8FF;
    case 5:  return 0xFFD4CC4D;
    case 6:  return 0xFF9C72F2;
    case 7:  return 0xFF6EE0C9;
    case 8:  return 0xFFE6B08E;
    case 9:  return 0xFF7094D9;
    case 10: return 0xFFC4E096;
    case 11: return 0xFFD990CC;
    case 12: return 0xFF78D6E6;
    case 13: return 0xFFA38CE6;
    case 14: return 0xFF88D4A8;
    default: return 0xFFF0D4A8;
  }
}

// ---- Noise & Topography ----
@inline function hash2(ix: i32, iy: i32, seed: u32): f32 {
  let h: u32 = (<u32>ix * 374761393) + (<u32>iy * 668265263) + seed * 1442695041;
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return <f32>(h & 0xFFFF) / 65535.0;
}

function valueNoise(x: f32, y: f32, seed: u32): f32 {
  const ix = <i32>Mathf.floor(x);
  const iy = <i32>Mathf.floor(y);
  const fx = x - <f32>ix;
  const fy = y - <f32>iy;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return (a * (1.0 - ux) + b * ux) * (1.0 - uy) + (c * (1.0 - ux) + d * ux) * uy;
}

function fbm(x: f32, y: f32, seed: u32): f32 {
  let sum: f32 = 0.0;
  let amp: f32 = 0.5;
  let freq: f32 = 1.0;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise(x * freq, y * freq, seed + <u32>(i * 97)) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function ridged(x: f32, y: f32, seed: u32): f32 {
  let sum: f32 = 0.0;
  let amp: f32 = 0.55;
  let freq: f32 = 1.0;
  for (let i = 0; i < 3; i++) {
    const n = valueNoise(x * freq, y * freq, seed + <u32>(i * 131));
    const r: f32 = 1.0 - Mathf.abs(n * 2.0 - 1.0);
    sum += r * r * amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

function stampZone(cx: i32, cy: i32, rx: i32, ry: i32, t: u8): void {
  const x0 = clampI(cx - rx, 1, gridW - 2);
  const x1 = clampI(cx + rx, 1, gridW - 2);
  const y0 = clampI(cy - ry, 1, gridH - 2);
  const y1 = clampI(cy + ry, 1, gridH - 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = y * gridW + x;
      const cur = load<u8>(TILE_TYPE + <usize>idx);
      if (cur == TILE_WATER || cur == TILE_MOUNTAIN) continue;
      const dx = <f32>(x - cx) / <f32>Mathf.max(1.0, <f32>rx);
      const dy = <f32>(y - cy) / <f32>Mathf.max(1.0, <f32>ry);
      if (dx * dx + dy * dy <= 1.0) {
        store<u8>(TILE_TYPE + <usize>idx, t);
      }
    }
  }
}

function drawRoad(x0: i32, y0: i32, x1: i32, y1: i32): void {
  const steps = <i32>Mathf.max(<f32>abs(x1 - x0), <f32>abs(y1 - y0)) + 1;
  for (let s = 0; s <= steps; s++) {
    const t = <f32>s / <f32>Mathf.max(1.0, <f32>steps);
    const wx = <i32>(<f32>x0 + <f32>(x1 - x0) * t + Mathf.sin(t * 6.283) * 4.0);
    const wy = <i32>(<f32>y0 + <f32>(y1 - y0) * t + Mathf.cos(t * 5.0) * 4.0);
    const cx = clampI(wx, 1, gridW - 2);
    const cy = clampI(wy, 1, gridH - 2);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (abs(dx) + abs(dy) > 1) continue;
        const nx = clampI(cx + dx, 1, gridW - 2);
        const ny = clampI(cy + dy, 1, gridH - 2);
        const cur = tileAt(nx, ny);
        if (cur != TILE_WATER && cur != TILE_CITY && cur != TILE_MILITARY && cur != TILE_MOUNTAIN) {
          setTile(nx, ny, TILE_ROAD);
          store<u8>(ROAD_COND + <usize>(ny * gridW + nx), 150);
        }
      }
    }
  }
}

function carveRiver(startX: i32, startY: i32, width: i32): void {
  let rx: f32 = <f32>startX;
  let ry: f32 = <f32>startY;
  for (let step = 0; step < gridH + 120; step++) {
    const cx = clampI(<i32>rx, 2, gridW - 3);
    const cy = clampI(<i32>ry, 2, gridH - 3);
    for (let dy = -width; dy <= width; dy++) {
      for (let dx = -width; dx <= width; dx++) {
        if (dx * dx + dy * dy > width * width) continue;
        const nx = clampI(cx + dx, 1, gridW - 2);
        const ny = clampI(cy + dy, 1, gridH - 2);
        setTile(nx, ny, TILE_WATER);
      }
    }
    // Flow downhill toward lowest neighbor or southward
    let bestDx: f32 = (randF() - 0.5) * 0.8;
    let bestDy: f32 = 0.85;
    let lowest = elevAt(cx, cy);
    for (let ndy = -1; ndy <= 2; ndy++) {
      for (let ndx = -2; ndx <= 2; ndx++) {
        const nx = clampI(cx + ndx, 1, gridW - 2);
        const ny = clampI(cy + ndy, 1, gridH - 2);
        const e = elevAt(nx, ny);
        if (e < lowest) {
          lowest = e;
          bestDx = <f32>ndx * 0.45;
          bestDy = <f32>ndy * 0.45 + 0.35;
        }
      }
    }
    rx += bestDx;
    ry += bestDy;
    if (ry >= <f32>(gridH - 3)) break;
  }
}

@inline function packPersonality(coop: i32, brave: i32, greed: i32, trust: i32): u16 {
  return <u16>((coop & 15) | ((brave & 15) << 4) | ((greed & 15) << 8) | ((trust & 15) << 12));
}

// Free-slot search shared by spawnAgent and importAgents. Returns -1 when the table is full.
function allocAgentSlot(): i32 {
  let slot = -1;
  // Fast cursor scan for dead slots
  for (let probe = 0; probe < 128 && freeCursor < activeLimit; probe++) {
    if (load<u8>(AG_KIND + <usize>freeCursor) == KIND_DEAD) {
      slot = freeCursor;
      freeCursor++;
      break;
    }
    freeCursor++;
  }
  if (slot < 0) {
    if (activeLimit < MAX_AGENTS) {
      slot = activeLimit++;
    } else {
      // Full scan fallback
      for (let i = 0; i < MAX_AGENTS; i++) {
        if (load<u8>(AG_KIND + <usize>i) == KIND_DEAD) {
          slot = i;
          break;
        }
      }
    }
  }
  return slot;
}

function spawnAgent(
  kind: u8,
  subkind: u8,
  x: f32,
  y: f32,
  hp: u8,
  hunger: u8,
  thirst: u8,
  food: u8,
  water: u8,
  gear: u8,
  meds: u8,
  mats: u8,
  social: u8,
  group: u16,
  personality: u16,
): i32 {
  const slot = allocAgentSlot();
  if (slot < 0) return -1;

  const u = <usize>slot;
  store<u32>(AG_UID + (u << 2), uidNext++);
  store<u8>(AG_KIND + u, kind);
  store<u8>(AG_SUBKIND + u, subkind);
  store<u8>(AG_HP + u, hp);
  store<u8>(AG_HUNGER + u, hunger);
  store<u8>(AG_THIRST + u, thirst);
  store<u8>(AG_ENERGY + u, 100);
  store<u8>(AG_INV_FOOD + u, food);
  store<u8>(AG_INV_WATER + u, water);
  store<u8>(AG_INV_GEAR + u, gear);
  store<u8>(AG_INV_MEDS + u, meds);
  store<u8>(AG_INV_MATS + u, mats);
  store<u8>(AG_STATE + u, kind == KIND_ZOMBIE ? STATE_SHAMBLE : (kind == KIND_ANIMAL ? STATE_GRAZE : STATE_ROAM));
  store<u8>(AG_SOCIAL + u, social);
  store<i8>(AG_REP + u, 0);
  store<u8>(AG_COOLDOWN + u, <u8>randInt(8));
  store<u8>(AG_INFECTION + u, 0);
  store<u16>(AG_GROUP + (u << 1), group);
  store<u16>(AG_PERSONALITY + (u << 1), personality);
  store<u16>(AG_AGE + (u << 1), 0);
  store<u16>(AG_TARGET_X + (u << 1), <u16>clampI(<i32>x, 0, gridW - 1));
  store<u16>(AG_TARGET_Y + (u << 1), <u16>clampI(<i32>y, 0, gridH - 1));
  store<f32>(AG_X + (u << 2), x);
  store<f32>(AG_Y + (u << 2), y);
  store<f32>(AG_VX + (u << 2), 0.0);
  store<f32>(AG_VY + (u << 2), 0.0);
  store<u8>(AG_PD_STRATEGY + u, <u8>randInt(6));
  store<u8>(AG_PD_MEM + u, 0);
  store<i8>(AG_ADAPT_TRUST + u, 0);
  store<u8>(AG_MISSION_FAC + u, 255);
  store<i16>(AG_HOME_BASE + (u << 1), -1);
  store<u8>(AG_BIRTH_CD + u, 0);
  store<u8>(AG_TAME + u, 0);
  // Handler skill: one human in six, by a hash of the slot so the rng stream (and every golden world) is unchanged.
  const skillHash: u32 = <u32>(slot + 1) * 2654435761;
  store<u8>(AG_SKILL + u, kind == KIND_HUMAN && (skillHash >> 16) % 6 == 0 ? SKILL_HANDLER : 0);
  // GnomeZ 3 planes: zeroed for the slot; folk is assigned for humans (stub: always a gnome).
  store<u8>(AG_CTRL + u, 0);
  store<u8>(AG_FOLK + u, 0);
  store<u8>(AG_STANDING + u, 0);
  store<u8>(AG_RANK + u, 0);
  store<u8>(AG_SERUM + u, 0);
  store<u8>(AG_ORDER + u, 0);
  store<u32>(AG_LOYAL + (u << 2), 0);
  if (kind == KIND_HUMAN) assignFolk(slot, <i32>x, <i32>y);
  return slot;
}

// ---- Streaming hand-off (E3b): agent and base records through the staging buffer ----
// Agent record, 64 B little endian (rect-relative x,y and targets; see the streaming contract):
// 0 u32 uid | 4 f32 x | 8 f32 y | 12 f32 vx | 16 f32 vy | 20 i16 targetX | 22 i16 targetY | 24 u16 group
// 26 u16 personality | 28 u16 age | 30 i16 homeBase | 32 u8 kind | 33 subkind | 34 hp | 35 hunger
// 36 thirst | 37 energy | 38 invFood | 39 invWater | 40 invGear | 41 invMeds | 42 invMats | 43 state
// 44 social | 45 i8 rep | 46 cooldown | 47 infection | 48 pdStrategy | 49 pdMem | 50 i8 adaptTrust
// 51 missionFac | 52 birthCd | 53 tame (0 wild, else owner faction + 1) | 54 skill (bit 1 handler)
// 55 folk (0 gnome, 1 goblin) | 56 standing | 57 rank | 58 serum | 59 order | 60 u32 loyalUid
// (ctrl is not part of the record: an imported agent always comes back with ctrl 0; the host must not let a
// ctrl != 0 agent be exported, see the streamer rule in docs/roadmaps/gnomez-3.md E2)
const AGENT_REC_BYTES: i32 = 64;
// Base record, 24 B: 0 u8 kind | 1 u8 hp | 2 u16 x | 4 u16 y | 6 food | 8 water | 10 gear | 12 mats
// 14 u16 pop | 16 u8 ownerKind (0 none, 1 agent, 2 group) | 17..19 zero | 20 u32 ownerUid
const BASE_REC_BYTES: i32 = 24;

function findAgentByUid(uid: u32): i32 {
  for (let i = 0; i < activeLimit; i++) {
    const u = <usize>i;
    if (load<u8>(AG_KIND + u) == KIND_DEAD) continue;
    if (load<u32>(AG_UID + (u << 2)) == uid) return i;
  }
  return -1;
}

// Removes every agent whose floor position is inside [x0,x1) x [y0,y1), writing up to `max` records
// to staging in ascending slot order. Deterministic; draws no RNG.
export function exportAgentsInRect(x0: i32, y0: i32, x1: i32, y1: i32, max: i32): i32 {
  const cap = getStagingBytes() / AGENT_REC_BYTES;
  const limit = max < cap ? max : cap;
  let n: i32 = 0;
  if (limit <= 0) return 0;
  for (let i = 0; i < activeLimit && n < limit; i++) {
    const u = <usize>i;
    if (load<u8>(AG_KIND + u) == KIND_DEAD) continue;
    const ax = <i32>Mathf.floor(load<f32>(AG_X + (u << 2)));
    const ay = <i32>Mathf.floor(load<f32>(AG_Y + (u << 2)));
    if (ax < x0 || ax >= x1 || ay < y0 || ay >= y1) continue;

    const r = SCENT_SCRATCH + (<usize>n * <usize>AGENT_REC_BYTES);
    const soc = load<u8>(AG_SOCIAL + u);
    const homeBase = <i32>load<i16>(AG_HOME_BASE + (u << 1));

    store<u32>(r, load<u32>(AG_UID + (u << 2)));
    store<f32>(r + 4, load<f32>(AG_X + (u << 2)) - <f32>x0);
    store<f32>(r + 8, load<f32>(AG_Y + (u << 2)) - <f32>y0);
    store<f32>(r + 12, load<f32>(AG_VX + (u << 2)));
    store<f32>(r + 16, load<f32>(AG_VY + (u << 2)));
    store<i16>(r + 20, <i16>clampI(<i32>load<u16>(AG_TARGET_X + (u << 1)) - x0, -32768, 32767));
    store<i16>(r + 22, <i16>clampI(<i32>load<u16>(AG_TARGET_Y + (u << 1)) - y0, -32768, 32767));
    store<u16>(r + 24, soc == SOC_GROUP ? <u16>0xFFFF : load<u16>(AG_GROUP + (u << 1)));
    store<u16>(r + 26, load<u16>(AG_PERSONALITY + (u << 1)));
    store<u16>(r + 28, load<u16>(AG_AGE + (u << 1)));
    store<i16>(r + 30, -1);
    store<u8>(r + 32, load<u8>(AG_KIND + u));
    store<u8>(r + 33, load<u8>(AG_SUBKIND + u));
    store<u8>(r + 34, load<u8>(AG_HP + u));
    store<u8>(r + 35, load<u8>(AG_HUNGER + u));
    store<u8>(r + 36, load<u8>(AG_THIRST + u));
    store<u8>(r + 37, load<u8>(AG_ENERGY + u));
    store<u8>(r + 38, load<u8>(AG_INV_FOOD + u));
    store<u8>(r + 39, load<u8>(AG_INV_WATER + u));
    store<u8>(r + 40, load<u8>(AG_INV_GEAR + u));
    store<u8>(r + 41, load<u8>(AG_INV_MEDS + u));
    store<u8>(r + 42, load<u8>(AG_INV_MATS + u));
    store<u8>(r + 43, load<u8>(AG_STATE + u));
    store<u8>(r + 44, soc == SOC_GROUP ? SOC_SOLO : soc);
    store<i8>(r + 45, load<i8>(AG_REP + u));
    store<u8>(r + 46, load<u8>(AG_COOLDOWN + u));
    store<u8>(r + 47, load<u8>(AG_INFECTION + u));
    store<u8>(r + 48, load<u8>(AG_PD_STRATEGY + u));
    store<u8>(r + 49, load<u8>(AG_PD_MEM + u));
    store<i8>(r + 50, load<i8>(AG_ADAPT_TRUST + u));
    store<u8>(r + 51, 255);
    store<u8>(r + 52, load<u8>(AG_BIRTH_CD + u));
    store<u8>(r + 53, load<u8>(AG_TAME + u));
    store<u8>(r + 54, load<u8>(AG_SKILL + u));
    store<u8>(r + 55, load<u8>(AG_FOLK + u));
    store<u8>(r + 56, load<u8>(AG_STANDING + u));
    store<u8>(r + 57, load<u8>(AG_RANK + u));
    store<u8>(r + 58, load<u8>(AG_SERUM + u));
    store<u8>(r + 59, load<u8>(AG_ORDER + u));
    store<u32>(r + 60, load<u32>(AG_LOYAL + (u << 2)));
    n++;

    // The agent leaves the kernel: release the base it owned (the base stays, unowned).
    if (homeBase >= 0 && homeBase < MAX_BASES && <i32>load<i32>(BASE_OWNER + (<usize>homeBase << 2)) == i) {
      store<i32>(BASE_OWNER + (<usize>homeBase << 2), -1);
      store<u16>(BASE_POP + (<usize>homeBase << 1), 0);
    }
    store<u8>(AG_KIND + u, KIND_DEAD);
    store<u16>(AG_GROUP + (u << 1), 0xFFFF);
    store<i16>(AG_HOME_BASE + (u << 1), -1);
  }
  freeCursor = 0;
  recountAll();
  return n;
}

// Writes records back at (ox,oy) offset. Keeps the record uid (fresh one when 0). No RNG, no events.
export function importAgents(n: i32, ox: i32, oy: i32): i32 {
  const cap = getStagingBytes() / AGENT_REC_BYTES;
  const count = n < cap ? n : cap;
  let made: i32 = 0;
  for (let i = 0; i < count; i++) {
    const r = SCENT_SCRATCH + (<usize>i * <usize>AGENT_REC_BYTES);
    const kind = load<u8>(r + 32);
    if (kind < KIND_HUMAN || kind > KIND_ANIMAL) continue;
    // Position: shifted, clamped to the playable interior, moved off impassable tiles. At 2 m tiles a lake or
    // the sea can be far wider than the short-range search, so this searches the whole grid; an agent with no
    // land anywhere is dropped rather than placed in water.
    let px: f32 = load<f32>(r + 4) + <f32>ox;
    let py: f32 = load<f32>(r + 8) + <f32>oy;
    px = px < 1.0 ? 1.0 : (px > <f32>(gridW - 2) ? <f32>(gridW - 2) : px);
    py = py < 1.0 ? 1.0 : (py > <f32>(gridH - 2) ? <f32>(gridH - 2) : py);
    if (!isPassable(tileAt(<i32>Mathf.floor(px), <i32>Mathf.floor(py)))) {
      const land = findLandFar(<i32>Mathf.floor(px), <i32>Mathf.floor(py));
      if (land < 0) continue;
      px = <f32>(land % gridW) + 0.5;
      py = <f32>(land / gridW) + 0.5;
    }

    const slot = allocAgentSlot();
    if (slot < 0) break;
    const u = <usize>slot;

    // Target: the record's target shifted by the same origin, clamped to the grid.
    const tx = clampI(<i32>load<i16>(r + 20) + ox, 0, gridW - 1);
    const ty = clampI(<i32>load<i16>(r + 22) + oy, 0, gridH - 1);

    // Social: group members become solo; society members stay only with an active faction.
    const rsoc = load<u8>(r + 44);
    const rgrp = load<u16>(r + 24);
    let soc: u8 = SOC_SOLO;
    let grp: u16 = 0xFFFF;
    if (rsoc == SOC_SOCIETY && <i32>rgrp < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>rgrp) != 0) {
      soc = SOC_SOCIETY;
      grp = rgrp;
    }

    let uid = load<u32>(r);
    if (uid == 0) uid = uidNext++;
    store<u32>(AG_UID + (u << 2), uid);
    store<u8>(AG_KIND + u, kind);
    store<u8>(AG_SUBKIND + u, load<u8>(r + 33));
    store<u8>(AG_HP + u, load<u8>(r + 34));
    store<u8>(AG_HUNGER + u, load<u8>(r + 35));
    store<u8>(AG_THIRST + u, load<u8>(r + 36));
    store<u8>(AG_ENERGY + u, load<u8>(r + 37));
    store<u8>(AG_INV_FOOD + u, load<u8>(r + 38));
    store<u8>(AG_INV_WATER + u, load<u8>(r + 39));
    store<u8>(AG_INV_GEAR + u, load<u8>(r + 40));
    store<u8>(AG_INV_MEDS + u, load<u8>(r + 41));
    store<u8>(AG_INV_MATS + u, load<u8>(r + 42));
    store<u8>(AG_STATE + u, load<u8>(r + 43));
    store<u8>(AG_SOCIAL + u, soc);
    store<i8>(AG_REP + u, load<i8>(r + 45));
    store<u8>(AG_COOLDOWN + u, load<u8>(r + 46));
    store<u8>(AG_INFECTION + u, load<u8>(r + 47));
    store<u8>(AG_PD_STRATEGY + u, load<u8>(r + 48));
    store<u8>(AG_PD_MEM + u, load<u8>(r + 49));
    store<i8>(AG_ADAPT_TRUST + u, load<i8>(r + 50));
    store<u8>(AG_BIRTH_CD + u, load<u8>(r + 52));
    store<u8>(AG_TAME + u, load<u8>(r + 53));
    store<u8>(AG_SKILL + u, load<u8>(r + 54));
    store<u8>(AG_CTRL + u, 0);
    store<u8>(AG_FOLK + u, load<u8>(r + 55));
    store<u8>(AG_STANDING + u, load<u8>(r + 56));
    store<u8>(AG_RANK + u, load<u8>(r + 57));
    store<u8>(AG_SERUM + u, load<u8>(r + 58));
    store<u8>(AG_ORDER + u, 0); // order slots are window-local: a record never carries one back in
    store<u32>(AG_LOYAL + (u << 2), load<u32>(r + 60));
    store<u16>(AG_GROUP + (u << 1), grp);
    store<u16>(AG_PERSONALITY + (u << 1), load<u16>(r + 26));
    store<u16>(AG_AGE + (u << 1), load<u16>(r + 28));
    store<u16>(AG_TARGET_X + (u << 1), <u16>tx);
    store<u16>(AG_TARGET_Y + (u << 1), <u16>ty);
    store<f32>(AG_X + (u << 2), px);
    store<f32>(AG_Y + (u << 2), py);
    store<f32>(AG_VX + (u << 2), load<f32>(r + 12));
    store<f32>(AG_VY + (u << 2), load<f32>(r + 16));
    store<i16>(AG_HOME_BASE + (u << 1), -1);
    store<u8>(AG_MISSION_FAC + u, 255);
    made++;
  }
  recountAll();
  return made;
}

// Removes every live base whose position is inside the rect, writing 24-byte records. Removal is
// silent (no loot spill, unlike destroyBase). Owners keep their uid in the record.
export function exportBasesInRect(x0: i32, y0: i32, x1: i32, y1: i32): i32 {
  const cap = getStagingBytes() / BASE_REC_BYTES;
  let n: i32 = 0;
  for (let b = 0; b < MAX_BASES && n < cap; b++) {
    const ub = <usize>b;
    const kind = load<u8>(BASE_KIND + ub);
    if (kind == BASE_NONE) continue;
    const bx = <i32>load<u16>(BASE_X + (ub << 1));
    const by = <i32>load<u16>(BASE_Y + (ub << 1));
    if (bx < x0 || bx >= x1 || by < y0 || by >= y1) continue;

    const owner = load<i32>(BASE_OWNER + (ub << 2));
    let ownerKind: u8 = 0;
    let ownerUid: u32 = 0;
    if (kind == BASE_GROUP_BASE) {
      ownerKind = 2;
    } else if (owner >= 0 && owner < MAX_AGENTS) {
      ownerKind = 1;
      ownerUid = load<u32>(AG_UID + (<usize>owner << 2));
    }

    const r = SCENT_SCRATCH + (<usize>n * <usize>BASE_REC_BYTES);
    store<u8>(r, kind);
    store<u8>(r + 1, load<u8>(BASE_HP + ub));
    store<u16>(r + 2, <u16>(bx - x0));
    store<u16>(r + 4, <u16>(by - y0));
    store<u16>(r + 6, load<u16>(BASE_FOOD + (ub << 1)));
    store<u16>(r + 8, load<u16>(BASE_WATER + (ub << 1)));
    store<u16>(r + 10, load<u16>(BASE_GEAR + (ub << 1)));
    store<u16>(r + 12, load<u16>(BASE_MATS + (ub << 1)));
    store<u16>(r + 14, load<u16>(BASE_POP + (ub << 1)));
    store<u8>(r + 16, ownerKind);
    store<u8>(r + 17, load<u8>(BASE_SITE + ub)); // site def index + 1 (0 = not a site)
    store<u8>(r + 18, 0);
    store<u8>(r + 19, 0);
    store<u32>(r + 20, ownerUid);
    n++;

    // Silent removal: clear the cell index entry, the kind, owner and population.
    const cell = (by >> 2) * hashW + (bx >> 2);
    if (cell >= 0 && cell < hashN && <i32>load<i16>(BASE_CELL + (<usize>cell << 1)) == b) {
      store<i16>(BASE_CELL + (<usize>cell << 1), -1);
    }
    store<u8>(BASE_KIND + ub, BASE_NONE);
    store<u8>(BASE_SITE + ub, 0);
    store<i32>(BASE_OWNER + (ub << 2), -1);
    store<u16>(BASE_POP + (ub << 1), 0);
  }
  if (n > 0) {
    // Drop home-base and group-base references to the bases just removed.
    for (let i = 0; i < activeLimit; i++) {
      const hb = <i32>load<i16>(AG_HOME_BASE + (<usize>i << 1));
      if (hb >= 0 && load<u8>(BASE_KIND + <usize>hb) == BASE_NONE) {
        store<i16>(AG_HOME_BASE + (<usize>i << 1), -1);
      }
    }
    for (let g = 0; g < MAX_GROUPS; g++) {
      const gb = <i32>load<i16>(GRP_BASE + (<usize>g << 1));
      if (gb >= 0 && load<u8>(BASE_KIND + <usize>gb) == BASE_NONE) {
        store<i16>(GRP_BASE + (<usize>g << 1), -1);
      }
    }
  }
  return n;
}

// Re-creates bases from records at (ox,oy). Owners are restored when the owner agent (by uid) is alive.
export function importBases(n: i32, ox: i32, oy: i32): i32 {
  const cap = getStagingBytes() / BASE_REC_BYTES;
  const count = n < cap ? n : cap;
  let made: i32 = 0;
  for (let i = 0; i < count; i++) {
    const r = SCENT_SCRATCH + (<usize>i * <usize>BASE_REC_BYTES);
    const kind = load<u8>(r);
    if (kind == BASE_NONE || kind > BASE_KIND_SITE) continue;
    const x = <i32>load<u16>(r + 2) + ox;
    const y = <i32>load<u16>(r + 4) + oy;
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) continue;
    const b = createBase(kind, x, y, -1,
      <i32>load<u16>(r + 6), <i32>load<u16>(r + 8), <i32>load<u16>(r + 10), <i32>load<u16>(r + 12));
    if (b < 0) continue;
    const ub = <usize>b;
    store<u8>(BASE_HP + ub, load<u8>(r + 1));
    store<u16>(BASE_POP + (ub << 1), load<u16>(r + 14));
    if (kind == BASE_KIND_SITE) store<u8>(BASE_SITE + ub, load<u8>(r + 17));
    const uid = load<u32>(r + 20);
    if (load<u8>(r + 16) == 1 && uid != 0) {
      const slot = findAgentByUid(uid);
      if (slot >= 0) {
        store<i32>(BASE_OWNER + (ub << 2), slot);
        store<i16>(AG_HOME_BASE + (<usize>slot << 1), <i16>b);
        store<u16>(BASE_POP + (ub << 1), 1);
      }
    }
    made++;
  }
  return made;
}

// ---- Streaming hand-off (E3c): one faction record through the staging buffer ----
// Faction record, 256 B little endian (slot-indexed warTarget/republic/relations; the host remaps):
// 0 u8 level | 1 u8 ethos | 2 u16 x | 4 u16 y | 6 u16 pop | 8 f32 food | 12 f32 water | 16 f32 mats
// 20 u32 color | 24 u32 kills | 28 u32 founded | 32 f32 wealth | 36 f32 priceFood | 40 f32 priceWater
// 44 f32 priceGear | 48 f32 priceMats | 52 u32 tradeVol | 56..62 u8 ind[7] (water, workshop, clinic,
// power, tower, radio, greenhouse) | 63 u8 know (bit 1 chemistry, bit 2 metallurgy) | 64 u8 warTarget | 65 u8 underSiege | 66 u8 caravanCd
// 67 u8 republic | 68 u8 roadActive | 69 zero | 70 u16 roadTx | 72 u16 roadTy | 74 u16 roadCx
// 76 u16 roadCy | 78 f32 gunpowder | 82 f32 ammo | 86 u8 chemWorks | 87 u8 metalWorks
// 88 f32 resChem | 92 f32 resMetal (E6 research points; byte 63 holds the known-process bits, see FAC_KNOW)
// 96..127 i8 relRow[32] | 128..159 i8 relCol[32] | 160..191 zero
// GnomeZ 3 (256 B): 192..223 policy record (32 B) | 224 u32 leaderUid | 228 u8 approval | 229..255 zero
const FACTION_REC_BYTES: i32 = 256;

// Republic bookkeeping as stepDiplomacyAndRepublics does it when a republic dies.
function dissolveRepublic(rep: i32): void {
  const ru = <usize>rep;
  store<u8>(REP_ACTIVE + ru, 0);
  for (let f = 0; f < MAX_FACTIONS; f++) {
    if (load<u8>(FAC_REPUBLIC + <usize>f) == <u8>rep) store<u8>(FAC_REPUBLIC + <usize>f, 255);
  }
}

@inline function recU16(v: i32): u16 {
  return <u16>(v < 0 ? 0 : v);
}

// Lifts faction `slot` out of the kernel into the staging record (x,y minus (ox,oy), clamped at 0)
// and frees the slot. Returns 1, or 0 when the slot is out of range or inactive. No RNG, no events.
export function exportFaction(slot: i32, ox: i32, oy: i32): i32 {
  if (slot < 0 || slot >= MAX_FACTIONS) return 0;
  const u = <usize>slot;
  if (load<u8>(FAC_ACTIVE + u) == 0) return 0;

  const r = SCENT_SCRATCH;
  memory.fill(r, 0, <usize>FACTION_REC_BYTES);
  store<u8>(r, load<u8>(FAC_LEVEL + u));
  store<u8>(r + 1, load<u8>(FAC_ETHOS + u));
  store<u16>(r + 2, recU16(<i32>load<u16>(FAC_X + (u << 1)) - ox));
  store<u16>(r + 4, recU16(<i32>load<u16>(FAC_Y + (u << 1)) - oy));
  store<u16>(r + 6, load<u16>(FAC_POP + (u << 1)));
  store<f32>(r + 8, load<f32>(FAC_FOOD + (u << 2)));
  store<f32>(r + 12, load<f32>(FAC_WATER + (u << 2)));
  store<f32>(r + 16, load<f32>(FAC_MATS + (u << 2)));
  store<u32>(r + 20, load<u32>(FAC_COLOR + (u << 2)));
  store<u32>(r + 24, load<u32>(FAC_KILLS + (u << 2)));
  store<u32>(r + 28, load<u32>(FAC_FOUNDED + (u << 2)));
  store<f32>(r + 32, load<f32>(FAC_WEALTH + (u << 2)));
  store<f32>(r + 36, load<f32>(FAC_PRICE_FOOD + (u << 2)));
  store<f32>(r + 40, load<f32>(FAC_PRICE_WATER + (u << 2)));
  store<f32>(r + 44, load<f32>(FAC_PRICE_GEAR + (u << 2)));
  store<f32>(r + 48, load<f32>(FAC_PRICE_MATS + (u << 2)));
  store<u32>(r + 52, load<u32>(FAC_TRADE_VOL + (u << 2)));
  store<u8>(r + 56, load<u8>(FAC_IND_WATER + u));
  store<u8>(r + 57, load<u8>(FAC_IND_WORKSHOP + u));
  store<u8>(r + 58, load<u8>(FAC_IND_CLINIC + u));
  store<u8>(r + 59, load<u8>(FAC_IND_POWER + u));
  store<u8>(r + 60, load<u8>(FAC_IND_TOWER + u));
  store<u8>(r + 61, load<u8>(FAC_IND_RADIO + u));
  store<u8>(r + 62, load<u8>(FAC_IND_GREENHOUSE + u));
  store<u8>(r + 64, load<u8>(FAC_WAR_TARGET + u));
  store<u8>(r + 65, load<u8>(FAC_UNDER_SIEGE + u));
  store<u8>(r + 66, load<u8>(FAC_CARAVAN_CD + u));
  store<u8>(r + 67, load<u8>(FAC_REPUBLIC + u));
  store<u8>(r + 68, load<u8>(FAC_ROAD_ACTIVE + u));
  store<f32>(r + 78, load<f32>(FAC_GUNPOWDER + (u << 2)));
  store<f32>(r + 82, load<f32>(FAC_AMMO + (u << 2)));
  store<u8>(r + 86, load<u8>(FAC_IND_CHEM + u));
  store<u8>(r + 87, load<u8>(FAC_IND_METAL + u));
  store<f32>(r + 88, load<f32>(FAC_RES_CHEM + (u << 2)));
  store<f32>(r + 92, load<f32>(FAC_RES_METAL + (u << 2)));
  store<u8>(r + 63, load<u8>(FAC_KNOW + u));
  memory.copy(r + 192, FAC_POLICY + (u << 5), 32);
  store<u32>(r + 224, load<u32>(FAC_LEADER + (u << 2)));
  store<u8>(r + 228, load<u8>(FAC_APPROVAL + u));
  store<u16>(r + 70, recU16(<i32>load<u16>(FAC_ROAD_TX + (u << 1)) - ox));
  store<u16>(r + 72, recU16(<i32>load<u16>(FAC_ROAD_TY + (u << 1)) - oy));
  store<u16>(r + 74, recU16(<i32>load<u16>(FAC_ROAD_CX + (u << 1)) - ox));
  store<u16>(r + 76, recU16(<i32>load<u16>(FAC_ROAD_CY + (u << 1)) - oy));
  for (let j = 0; j < MAX_FACTIONS; j++) {
    const uj = <usize>j;
    store<i8>(r + 96 + uj, load<i8>(FAC_REL + <usize>(slot * MAX_FACTIONS + j)));
    store<i8>(r + 128 + uj, load<i8>(FAC_REL + <usize>(j * MAX_FACTIONS + slot)));
  }

  // Free the slot.
  memory.fill(FAC_POLICY + (u << 5), 0, 32);
  store<u32>(FAC_LEADER + (u << 2), 0);
  store<u8>(FAC_APPROVAL + u, 0);
  store<u8>(FAC_ACTIVE + u, 0);
  store<u16>(FAC_POP + (u << 1), 0);
  store<u8>(FAC_WAR_TARGET + u, 255);
  for (let j = 0; j < MAX_FACTIONS; j++) {
    store<i8>(FAC_REL + <usize>(slot * MAX_FACTIONS + j), 0);
    store<i8>(FAC_REL + <usize>(j * MAX_FACTIONS + slot), 0);
  }
  for (let f = 0; f < MAX_FACTIONS; f++) {
    if (<i32>load<u8>(FAC_WAR_TARGET + <usize>f) == slot) store<u8>(FAC_WAR_TARGET + <usize>f, 255);
  }
  const claimTag = <u8>(slot + 1);
  for (let i = 0; i < gridN; i++) {
    if (load<u8>(FACTION_CLAIM + <usize>i) == claimTag) store<u8>(FACTION_CLAIM + <usize>i, 0);
  }
  for (let i = 0; i < activeLimit; i++) {
    const a = <usize>i;
    if (load<u8>(AG_SOCIAL + a) == SOC_SOCIETY && <i32>load<u16>(AG_GROUP + (a << 1)) == slot) {
      store<u8>(AG_SOCIAL + a, SOC_SOLO);
      store<u16>(AG_GROUP + (a << 1), 0xFFFF);
      store<u8>(AG_MISSION_FAC + a, 255);
    }
    if (<i32>load<u8>(AG_MISSION_FAC + a) == slot) store<u8>(AG_MISSION_FAC + a, 255);
  }

  // Republic: a member leaves (dissolving the republic if fewer than two members remain);
  // the capital takes the whole republic down.
  const rep = <i32>load<u8>(FAC_REPUBLIC + u);
  store<u8>(FAC_REPUBLIC + u, 255);
  if (rep < MAX_REPUBLICS && load<u8>(REP_ACTIVE + <usize>rep) != 0) {
    if (<i32>load<u8>(REP_CAPITAL + <usize>rep) == slot) {
      dissolveRepublic(rep);
    } else {
      let members: i32 = 0;
      for (let f = 0; f < MAX_FACTIONS; f++) {
        if (load<u8>(FAC_ACTIVE + <usize>f) != 0 && <i32>load<u8>(FAC_REPUBLIC + <usize>f) == rep) members++;
      }
      if (members < 2) {
        dissolveRepublic(rep);
      } else {
        store<u8>(REP_MEMBERS + <usize>rep, <u8>members);
      }
    }
  }
  recountAll();
  return 1;
}

// Writes the staging record into the first free slot (x,y plus (ox,oy), clamped to the grid).
// Relations are written only for active slots. Republic is always 255 (restore is out of scope).
// No claims, no RNG, no events. Returns the slot, or -1 when all slots are in use.
export function importFaction(ox: i32, oy: i32): i32 {
  let slot = -1;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    if (load<u8>(FAC_ACTIVE + <usize>f) == 0) { slot = f; break; }
  }
  if (slot < 0) return -1;

  const r = SCENT_SCRATCH;
  const u = <usize>slot;
  store<u8>(FAC_ACTIVE + u, 1);
  store<u8>(FAC_LEVEL + u, load<u8>(r));
  store<u8>(FAC_ETHOS + u, load<u8>(r + 1));
  store<u16>(FAC_X + (u << 1), <u16>clampI(<i32>load<u16>(r + 2) + ox, 0, gridW - 1));
  store<u16>(FAC_Y + (u << 1), <u16>clampI(<i32>load<u16>(r + 4) + oy, 0, gridH - 1));
  store<u16>(FAC_POP + (u << 1), load<u16>(r + 6));
  store<f32>(FAC_FOOD + (u << 2), load<f32>(r + 8));
  store<f32>(FAC_WATER + (u << 2), load<f32>(r + 12));
  store<f32>(FAC_MATS + (u << 2), load<f32>(r + 16));
  store<u32>(FAC_COLOR + (u << 2), load<u32>(r + 20));
  store<u32>(FAC_KILLS + (u << 2), load<u32>(r + 24));
  store<u32>(FAC_FOUNDED + (u << 2), load<u32>(r + 28));
  store<f32>(FAC_WEALTH + (u << 2), load<f32>(r + 32));
  store<f32>(FAC_PRICE_FOOD + (u << 2), load<f32>(r + 36));
  store<f32>(FAC_PRICE_WATER + (u << 2), load<f32>(r + 40));
  store<f32>(FAC_PRICE_GEAR + (u << 2), load<f32>(r + 44));
  store<f32>(FAC_PRICE_MATS + (u << 2), load<f32>(r + 48));
  store<u32>(FAC_TRADE_VOL + (u << 2), load<u32>(r + 52));
  store<u8>(FAC_IND_WATER + u, load<u8>(r + 56));
  store<u8>(FAC_IND_WORKSHOP + u, load<u8>(r + 57));
  store<u8>(FAC_IND_CLINIC + u, load<u8>(r + 58));
  store<u8>(FAC_IND_POWER + u, load<u8>(r + 59));
  store<u8>(FAC_IND_TOWER + u, load<u8>(r + 60));
  store<u8>(FAC_IND_RADIO + u, load<u8>(r + 61));
  store<u8>(FAC_IND_GREENHOUSE + u, load<u8>(r + 62));
  const wt = <i32>load<u8>(r + 64);
  store<u8>(FAC_WAR_TARGET + u, wt < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>wt) != 0 ? <u8>wt : 255);
  store<u8>(FAC_UNDER_SIEGE + u, load<u8>(r + 65));
  store<u8>(FAC_CARAVAN_CD + u, load<u8>(r + 66));
  store<f32>(FAC_GUNPOWDER + (u << 2), load<f32>(r + 78));
  store<f32>(FAC_AMMO + (u << 2), load<f32>(r + 82));
  store<u8>(FAC_IND_CHEM + u, load<u8>(r + 86));
  store<u8>(FAC_IND_METAL + u, load<u8>(r + 87));
  store<f32>(FAC_RES_CHEM + (u << 2), load<f32>(r + 88));
  store<f32>(FAC_RES_METAL + (u << 2), load<f32>(r + 92));
  store<u8>(FAC_KNOW + u, load<u8>(r + 63));
  memory.copy(FAC_POLICY + (u << 5), r + 192, 32);
  store<u32>(FAC_LEADER + (u << 2), load<u32>(r + 224));
  store<u8>(FAC_APPROVAL + u, load<u8>(r + 228));
  store<u8>(FAC_REPUBLIC + u, 255);
  store<u8>(FAC_ROAD_ACTIVE + u, load<u8>(r + 68));
  store<u16>(FAC_ROAD_TX + (u << 1), <u16>clampI(<i32>load<u16>(r + 70) + ox, 0, gridW - 1));
  store<u16>(FAC_ROAD_TY + (u << 1), <u16>clampI(<i32>load<u16>(r + 72) + oy, 0, gridH - 1));
  store<u16>(FAC_ROAD_CX + (u << 1), <u16>clampI(<i32>load<u16>(r + 74) + ox, 0, gridW - 1));
  store<u16>(FAC_ROAD_CY + (u << 1), <u16>clampI(<i32>load<u16>(r + 76) + oy, 0, gridH - 1));

  // Relations: the slot's row and column, only for active partners (the slot itself is active now).
  for (let j = 0; j < MAX_FACTIONS; j++) {
    const uj = <usize>j;
    const active = load<u8>(FAC_ACTIVE + uj) != 0;
    store<i8>(FAC_REL + <usize>(slot * MAX_FACTIONS + j), active ? load<i8>(r + 96 + uj) : <i8>0);
    store<i8>(FAC_REL + <usize>(j * MAX_FACTIONS + slot), active ? load<i8>(r + 128 + uj) : <i8>0);
  }
  return slot;
}

@inline function lootMult(t: u8, col: i32): f32 {
  const b = <i32>t;
  if (b < 0 || b >= 18) return 1.0;
  const v = load<f32>(LOOT_TABLE_PTR + (<usize>(b * 4 + col) << 2));
  return v >= 0.0 ? v : 1.0;
}

function seedTileLoot(i: i32, t: u8): void {
  let f: i32 = 0;
  let w: i32 = 0;
  let g: i32 = 0;
  const r = randU32() & 255;
  if (t == TILE_CITY) {
    if (r < 95) f = 18 + (r & 31);
    if (r < 80) w = 16 + (r & 31);
    if (r < 70) g = 14 + (r & 31);
  } else if (t == TILE_TOWN || t == TILE_BUILDING) {
    if (r < 90) f = 20 + (r & 31);
    if (r < 85) w = 18 + (r & 31);
    if (r < 48) g = 10 + (r & 15);
  } else if (t == TILE_FARM) {
    if (r < 140) f = 32 + (r & 31);
    if (r < 60) w = 15 + (r & 15);
  } else if (t == TILE_MILITARY) {
    if (r < 45) f = 15 + (r & 15);
    if (r < 150) g = 45 + (r & 63);
  } else if (t == TILE_INDUSTRIAL) {
    if (r < 100) g = 24 + (r & 31);
  } else if (t == TILE_BEACH || t == TILE_SWAMP) {
    if (r < 110) w = 25 + (r & 31);
    if (r < 25) f = 10;
  } else if ((t == TILE_FOREST || t == TILE_TREE) && r < 24) {
    f = 12;
  } else if (t == TILE_PARK) {
    if (r < 40) f = 10;
  }
  f = clampI(<i32>(<f32>f * lootMult(t, 0)), 0, 255);
  w = clampI(<i32>(<f32>w * lootMult(t, 1)), 0, 255);
  g = clampI(<i32>(<f32>g * lootMult(t, 2)), 0, 255);
  store<u8>(LOOT_FOOD + <usize>i, <u8>f);
  store<u8>(LOOT_WATER + <usize>i, <u8>w);
  store<u8>(LOOT_GEAR + <usize>i, <u8>g);
}
// Seeds loot for the half-open rect [x0,x1) x [y0,y1) (clamped to the grid) using a private RNG
// seeded from (worldSeed, salt): (worldSeed ^ salt * 2654435761) | 1 (Knuth's multiplicative mix,
// forced odd so the xorshift state is never 0). Water and road cells are skipped (no draws).
// The global rngState is saved and restored, so classic generation is unaffected.
export function seedLootRect(x0: i32, y0: i32, w: i32, h: i32, salt: u32): void {
  const xa = clampI(x0, 0, gridW);
  const ya = clampI(y0, 0, gridH);
  const xb = clampI(x0 + w, 0, gridW);
  const yb = clampI(y0 + h, 0, gridH);
  if (xb <= xa || yb <= ya) return;
  const saved = rngState;
  rngState = (worldSeed ^ (salt * 2654435761)) | 1;
  for (let y = ya; y < yb; y++) {
    for (let x = xa; x < xb; x++) {
      const i = y * gridW + x;
      const t = load<u8>(TILE_TYPE + <usize>i);
      if (t == TILE_WATER || t == TILE_ROAD) continue;
      seedTileLoot(i, t);
    }
  }
  rngState = saved;
}

@inline function isShiftStep(d: i32): bool {
  return d == 0 || d == 1024 || d == -1024;
}

// Moves one per-cell plane (stride gridW, gridH rows) so that new(x,y) = old(x+dx, y+dy).
// Cells with no source (the incoming strip) are zeroed. Rows are visited so that every source
// row is read before it is overwritten (ascending when dy >= 0, descending when dy < 0);
// memory.copy handles the overlap inside a row.
function shiftPlane(base: usize, dx: i32, dy: i32): void {
  const W = gridW;
  const H = gridH;
  const cols = W - (dx < 0 ? -dx : dx);
  const dstX = dx < 0 ? -dx : 0; // first new column that receives old data
  const srcX = dstX + dx;        // matching old column
  const inStart = dx > 0 ? W - dx : 0; // incoming columns, zeroed in every valid row
  const inEnd = dx > 0 ? W : -dx;
  for (let k = 0; k < H; k++) {
    const ny = dy < 0 ? H - 1 - k : k;
    const oy = ny + dy;
    const rowDst = base + <usize>(ny * W);
    if (oy < 0 || oy >= H) {
      memory.fill(rowDst, 0, <usize>W);
      continue;
    }
    const rowSrc = base + <usize>(oy * W);
    if (cols > 0) memory.copy(rowDst + <usize>dstX, rowSrc + <usize>srcX, <usize>cols);
    if (inEnd > inStart) memory.fill(rowDst + <usize>inStart, 0, <usize>(inEnd - inStart));
  }
}

@inline function shiftU16(ptr: usize, d: i32, lim: i32): void {
  store<u16>(ptr, <u16>clampI(<i32>load<u16>(ptr) - d, 0, lim));
}

// Slides the 2048x2048 window so that content moves by (-dx,-dy) (new local = old local - d).
// dx, dy in {-1024, 0, 1024} (one chunk); anything else returns -1 and changes nothing.
// Agents whose new position leaves the window die (returned count). Bases that leave are
// deactivated. The host exports the evicted strip first, so the count is normally 0.
// Per-cell planes, agent positions and window-local tables are moved; the host writes the
// incoming strip afterwards. Spatial hashes and the base cell index are rebuilt.
// Streaming visit (E7): empties the window so another 2x2 chunk block can be admitted. The host has
// already evicted every resident chunk (agents, bases and factions are frozen in the store first).
// Kills all agents, and clears bases, roving groups, factions and republics.
export function clearWindow(): void {
  for (let i = 0; i < activeLimit; i++) store<u8>(AG_KIND + <usize>i, KIND_DEAD);
  freeCursor = 0;
  memory.fill(BASE_KIND, BASE_NONE, MAX_BASES);
  memory.fill(GRP_ACTIVE, 0, MAX_GROUPS);
  memory.fill(FAC_ACTIVE, 0, MAX_FACTIONS);
  memory.fill(FAC_IND_CHEM, 0, MAX_FACTIONS);
  memory.fill(FAC_IND_METAL, 0, MAX_FACTIONS);
  memory.fill(FAC_GUNPOWDER, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_AMMO, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_RES_CHEM, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_RES_METAL, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_KNOW, 0, MAX_FACTIONS);
  memory.fill(REP_ACTIVE, 0, MAX_REPUBLICS);
  // GnomeZ 3: policies, leaders, approvals, orders and the base-site links go with the factions and bases.
  // SITE_DEF is host-written and survives (the host re-marks site bases when it admits their chunks).
  memory.fill(FAC_POLICY, 0, 0x400);
  memory.fill(FAC_LEADER, 0, 0x80);
  memory.fill(FAC_APPROVAL, 0, MAX_FACTIONS);
  memory.fill(ORDERS, 0, 0x400);
  memory.fill(BASE_SITE, 0, MAX_BASES);
  memory.fill(REPEL, 0, <usize>gridN);
}

export function shiftWindow(dx: i32, dy: i32): i32 {
  if (!isShiftStep(dx) || !isShiftStep(dy)) return -1;
  if (dx == 0 && dy == 0) return 0;
  const W = gridW;
  const H = gridH;

  shiftPlane(TILE_TYPE, dx, dy);
  shiftPlane(ELEVATION, dx, dy);
  shiftPlane(LOOT_FOOD, dx, dy);
  shiftPlane(LOOT_WATER, dx, dy);
  shiftPlane(LOOT_GEAR, dx, dy);
  shiftPlane(FACTION_CLAIM, dx, dy);
  shiftPlane(SCENT_HEAT, dx, dy);
  shiftPlane(ROAD_COND, dx, dy);
  shiftPlane(WATER_DEPTH, dx, dy);
  shiftPlane(FIRE_HEAT, dx, dy);
  shiftPlane(BURN_COOLDOWN, dx, dy);
  shiftPlane(REPEL, dx, dy);

  // Agents: position, shifted target (own tile if it leaves the window), death when off-window.
  let killed: i32 = 0;
  for (let i = 0; i < activeLimit; i++) {
    const u = <usize>i;
    if (load<u8>(AG_KIND + u) == KIND_DEAD) continue;
    const nx = load<f32>(AG_X + (u << 2)) - <f32>dx;
    const ny = load<f32>(AG_Y + (u << 2)) - <f32>dy;
    store<f32>(AG_X + (u << 2), nx);
    store<f32>(AG_Y + (u << 2), ny);
    const tx = <i32>load<u16>(AG_TARGET_X + (u << 1)) - dx;
    const ty = <i32>load<u16>(AG_TARGET_Y + (u << 1)) - dy;
    store<u16>(AG_TARGET_X + (u << 1), <u16>(tx >= 0 && tx < W ? tx : clampI(<i32>nx, 0, W - 1)));
    store<u16>(AG_TARGET_Y + (u << 1), <u16>(ty >= 0 && ty < H ? ty : clampI(<i32>ny, 0, H - 1)));
    if (nx < 0.0 || nx >= <f32>W || ny < 0.0 || ny >= <f32>H) {
      store<u8>(AG_KIND + u, KIND_DEAD);
      store<u16>(AG_GROUP + (u << 1), 0xFFFF);
      killed++;
    }
  }

  // Window-local tables: shifted and clamped, never deactivated.
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const uf = <usize>f;
    shiftU16(FAC_X + (uf << 1), dx, W - 1);
    shiftU16(FAC_Y + (uf << 1), dy, H - 1);
    shiftU16(FAC_ROAD_TX + (uf << 1), dx, W - 1);
    shiftU16(FAC_ROAD_TY + (uf << 1), dy, H - 1);
    shiftU16(FAC_ROAD_CX + (uf << 1), dx, W - 1);
    shiftU16(FAC_ROAD_CY + (uf << 1), dy, H - 1);
  }
  for (let g = 0; g < MAX_GROUPS; g++) {
    const ug = <usize>g;
    shiftU16(GRP_X + (ug << 1), dx, W - 1);
    shiftU16(GRP_Y + (ug << 1), dy, H - 1);
  }

  // Bases: deactivate the ones whose unshifted position leaves the window.
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    if (load<u8>(BASE_KIND + ub) == BASE_NONE) continue;
    const nx = <i32>load<u16>(BASE_X + (ub << 1)) - dx;
    const ny = <i32>load<u16>(BASE_Y + (ub << 1)) - dy;
    if (nx < 0 || nx >= W || ny < 0 || ny >= H) {
      store<u8>(BASE_KIND + ub, BASE_NONE);
      store<u8>(BASE_SITE + ub, 0);
      store<i32>(BASE_OWNER + (ub << 2), -1);
      store<u16>(BASE_POP + (ub << 1), 0);
    } else {
      store<u16>(BASE_X + (ub << 1), <u16>nx);
      store<u16>(BASE_Y + (ub << 1), <u16>ny);
    }
  }
  // Clear home-base and group-base references to bases that are no longer live.
  for (let i = 0; i < activeLimit; i++) {
    const hb = <i32>load<i16>(AG_HOME_BASE + (<usize>i << 1));
    if (hb >= 0 && load<u8>(BASE_KIND + <usize>hb) == BASE_NONE) {
      store<i16>(AG_HOME_BASE + (<usize>i << 1), -1);
    }
  }
  for (let g = 0; g < MAX_GROUPS; g++) {
    const gb = <i32>load<i16>(GRP_BASE + (<usize>g << 1));
    if (gb >= 0 && load<u8>(BASE_KIND + <usize>gb) == BASE_NONE) {
      store<i16>(GRP_BASE + (<usize>g << 1), -1);
    }
  }

  // Rebuild the base cell index from the live bases.
  memory.fill(BASE_CELL, 0xFF, MAX_HASH_N * 2);
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    if (load<u8>(BASE_KIND + ub) == BASE_NONE) continue;
    const bx = <i32>load<u16>(BASE_X + (ub << 1));
    const by = <i32>load<u16>(BASE_Y + (ub << 1));
    const cell = (by >> 2) * hashW + (bx >> 2);
    store<i16>(BASE_CELL + (<usize>cell << 1), <i16>b);
  }

  rebuildSpatialHash();
  recountAll();
  return killed;
}

function findNearestPassable(tx: i32, ty: i32): i32 {
  for (let ring = 0; ring < 10; ring++) {
    const r = ring == 0 ? 1 : (ring == 1 ? 2 : (ring == 2 ? 3 : (ring == 3 ? 4 : (ring == 4 ? 6 : (ring == 5 ? 9 : (ring == 6 ? 14 : (ring == 7 ? 22 : (ring == 8 ? 34 : 52))))))));
    for (let dir = 0; dir < 8; dir++) {
      const dx = (dir == 0 || dir == 4 || dir == 6) ? r : ((dir == 1 || dir == 5 || dir == 7) ? -r : 0);
      const dy = (dir == 2 || dir == 4 || dir == 5) ? r : ((dir == 3 || dir == 6 || dir == 7) ? -r : 0);
      const nx = clampI(tx + dx, 1, gridW - 2);
      const ny = clampI(ty + dy, 1, gridH - 2);
      if (isPassable(tileAt(nx, ny))) return ny * gridW + nx;
    }
  }
  return -1;
}

@inline function prefTile(t: u8): u8 {
  if (t == TILE_BUILDING) return TILE_CITY;
  if (t == TILE_STREET) return TILE_ROAD;
  if (t == TILE_PARK) return TILE_GRASS;
  if (t == TILE_TREE) return TILE_FOREST;
  return t;
}

function findSpawnTile(preferA: u8, preferB: u8): i32 {
  for (let attempt = 0; attempt < 36; attempt++) {
    const x = 4 + randInt(gridW - 8);
    const y = 4 + randInt(gridH - 8);
    const t = tileAt(x, y);
    if (!isPassable(t)) continue;
    const pt = prefTile(t);
    if (attempt < 24 && pt != preferA && pt != preferB) continue;
    return y * gridW + x;
  }
  for (let attempt = 0; attempt < 64; attempt++) {
    const x = 4 + randInt(gridW - 8);
    const y = 4 + randInt(gridH - 8);
    if (isPassable(tileAt(x, y))) return y * gridW + x;
  }
  const near = findLandFar(gridW >> 1, gridH >> 1);
  return near >= 0 ? near : (gridH >> 1) * gridW + (gridW >> 1);
}

// Placement only (spawns and imports), not per-tick movement: the short-range search first, then wider rings
// out to the grid size, then a coarse scan of the whole grid. -1 only when the grid has no passable tile.
function findLandFar(tx: i32, ty: i32): i32 {
  const near = findNearestPassable(tx, ty);
  if (near >= 0) return near;
  for (let r = 64; r < (gridW << 1); r += r >> 1) {
    for (let a = 0; a < 32; a++) {
      const ang = <f32>a * 0.19634954; // 2*pi / 32
      const nx = clampI(tx + <i32>(Mathf.cos(ang) * <f32>r), 1, gridW - 2);
      const ny = clampI(ty + <i32>(Mathf.sin(ang) * <f32>r), 1, gridH - 2);
      if (isPassable(tileAt(nx, ny))) return ny * gridW + nx;
    }
  }
  let best = -1;
  let bestD: i32 = 0x7FFFFFFF;
  for (let y = 2; y < gridH - 2; y += 8) {
    for (let x = 2; x < gridW - 2; x += 8) {
      if (!isPassable(tileAt(x, y))) continue;
      const d = (x - tx) * (x - tx) + (y - ty) * (y - ty);
      if (d < bestD) { bestD = d; best = y * gridW + x; }
    }
  }
  return best;
}

function resetWorldState(seed: u32, size: i32): void {
  const dim = size >= 2048 ? 2048 : (size >= 1024 ? 1024 : (size >= 768 ? 768 : (size <= 256 ? 256 : 512)));
  gridW = dim;
  gridH = dim;
  gridN = dim * dim;
  hashW = dim >> 2;
  hashH = dim >> 2;
  hashN = hashW * hashH;

  worldSeed = seed == 0 ? 1 : seed;
  rngState = worldSeed * 1664525 + 1013904223;
  if (rngState == 0) rngState = 0x9E3779B9;

  // Clear state tables
  memory.fill(STATS_PTR, 0, 256);
  memory.fill(EVENTS_PTR, 0, MAX_EVENTS * 16);
  memory.fill(FAC_ACTIVE, 0, 0x0820);
  memory.fill(GRP_ACTIVE, 0, 0x1000);
  memory.fill(REP_ACTIVE, 0, 0x0260);
  memory.fill(FAC_REPUBLIC, 255, MAX_FACTIONS);
  memory.fill(FAC_WEALTH, 0, 0x0440);
  memory.fill(FAC_WAR_TARGET, 255, MAX_FACTIONS);
  memory.fill(FAC_IND_CHEM, 0, MAX_FACTIONS);
  memory.fill(FAC_IND_METAL, 0, MAX_FACTIONS);
  memory.fill(FAC_GUNPOWDER, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_AMMO, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_RES_CHEM, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_RES_METAL, 0, MAX_FACTIONS << 2);
  memory.fill(FAC_KNOW, 0, MAX_FACTIONS);
  memory.fill(FACTION_CLAIM, 0, <usize>gridN);
  memory.fill(ROAD_COND, 0, <usize>gridN);
  memory.fill(WATER_DEPTH, 0, <usize>gridN);
  memory.fill(WATER_SCRATCH, 0, <usize>gridN);
  memory.fill(FIRE_HEAT, 0, <usize>gridN);
  memory.fill(BURN_COOLDOWN, 0, <usize>gridN);
  memory.fill(SCENT_HEAT, 0, <usize>gridN);
  memory.fill(SCENT_SCRATCH, 0, <usize>gridN);
  memory.fill(AG_KIND, 0, MAX_AGENTS);
  memory.fill(AG_PD_STRATEGY, 0, MAX_AGENTS);
  memory.fill(AG_PD_MEM, 0, MAX_AGENTS);
  memory.fill(AG_ADAPT_TRUST, 0, MAX_AGENTS);
  memory.fill(AG_MISSION_FAC, 255, MAX_AGENTS);
  memory.fill(BASE_KIND, 0, 0x2800);
  memory.fill(GRP_BASE, 0xFF, 512);
  memory.fill(AG_HOME_BASE, 0xFF, MAX_AGENTS * 2);
  memory.fill(BASE_CELL, 0xFF, MAX_HASH_N * 2);
  memory.fill(AG_BIRTH_CD, 0, MAX_AGENTS);
  memory.fill(AG_TAME, 0, MAX_AGENTS);
  memory.fill(AG_SKILL, 0, MAX_AGENTS);
  memory.fill(AG_CTRL, 0, MAX_AGENTS);
  memory.fill(AG_FOLK, 0, MAX_AGENTS);
  memory.fill(AG_STANDING, 0, MAX_AGENTS);
  memory.fill(AG_RANK, 0, MAX_AGENTS);
  memory.fill(AG_SERUM, 0, MAX_AGENTS);
  memory.fill(AG_ORDER, 0, MAX_AGENTS);
  memory.fill(AG_LOYAL, 0, MAX_AGENTS * 4);
  memory.fill(REPEL, 0, <usize>gridN);
  memory.fill(FAC_POLICY, 0, 0xC00); // policies, leaders, approvals, orders, base-site links and site defs
  memory.fill(AG_UID, 0, MAX_AGENTS * 4);
  uidNext = 1;
  activeLimit = 0;
  freeCursor = 0;

  setStat(ST_GRID_W, gridW);
  setStat(ST_GRID_H, gridH);
}

// Open world only: road builder places bridges over shallow water. Classic keeps its old rules.
let openWorldBridges: bool = false;

export function generateWorld(seed: u32, size: i32, waterStyle: i32): void {
  openWorldBridges = false;
  resetWorldState(seed, size);
  const dim = gridW;

  // 1. Topography + Water Style generation
  const scale = <f32>dim / 4.5;
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = y * gridW + x;
      const nx = <f32>x / scale;
      const ny = <f32>y / scale;
      let elev = fbm(nx, ny, worldSeed) * 0.65 + ridged(nx * 0.85, ny * 0.85, worldSeed + 313) * 0.35;
      const moisture = fbm(nx * 1.4 + 17.3, ny * 1.4 + 9.1, worldSeed + 777);

      let waterLevel: f32 = 0.30;
      if (waterStyle == 0) {
        // Coastal Mainland (Chernarus style south/east sea)
        const southDist = <f32>(gridH - 1 - y);
        const eastDist = <f32>(gridW - 1 - x);
        const coastDist = Mathf.min(southDist, eastDist) + (elev - 0.5) * 42.0;
        if (coastDist < 22.0) elev *= 0.25;
        waterLevel = 0.27;
      } else if (waterStyle == 1) {
        // River Valleys (inland basins + lakes)
        waterLevel = 0.34;
      } else if (waterStyle == 2) {
        // Archipelago (high water level, island chains)
        waterLevel = 0.48;
      } else {
        // Arid Basin (low water, rare oasis lakes)
        waterLevel = 0.20;
      }

      const elevByte = <u8>clampI(<i32>(elev * 255.0), 0, 255);
      store<u8>(ELEVATION + <usize>idx, elevByte);

      let tile: u8 = TILE_GRASS;
      if (elev < waterLevel) {
        tile = TILE_WATER;
      } else if (elev < waterLevel + 0.035) {
        tile = TILE_BEACH;
      } else if (elev < waterLevel + 0.085 && moisture > 0.58) {
        tile = TILE_SWAMP;
      } else if (elev > 0.79) {
        tile = TILE_MOUNTAIN;
      } else if (elev > 0.65) {
        tile = TILE_HILL;
      } else if (moisture > 0.54 || (elev > 0.52 && moisture > 0.46)) {
        tile = TILE_FOREST;
      }
      store<u8>(TILE_TYPE + <usize>idx, tile);
    }
  }

  // Carve rivers based on waterStyle
  const numRivers = waterStyle == 1 ? 3 : (waterStyle == 0 ? 2 : (waterStyle == 3 ? 1 : 0));
  for (let r = 0; r < numRivers; r++) {
    const sx = 24 + randInt(gridW - 48);
    carveRiver(sx, 2, 1 + (dim >= 768 ? 1 : 0));
  }

  // 2. Cities, towns, military bases, industrial & farms
  const density = clampF(cfg(CFG_CITY_DENSITY), 0.3, 2.0) * (<f32>dim / 512.0);
  const numCities = clampI(<i32>(6.0 * density), 3, 18);
  const numTowns = clampI(<i32>(14.0 * density), 6, 40);
  const numMil = clampI(<i32>(5.0 * density), 2, 16);

  let hubCount = 0;
  for (let i = 0; i < numCities; i++) {
    const pos = findSpawnTile(TILE_GRASS, TILE_BEACH);
    const cx = pos % gridW;
    const cy = pos / gridW;
    const rad = 11 + randInt(8);
    stampZone(cx, cy, rad, rad - 2 + randInt(4), TILE_CITY);
    stampZone(cx + rad - 2, cy + 3, 6, 5, TILE_INDUSTRIAL);
    if (hubCount < 96) {
      store<i32>(SCR_HUB_X + (<usize>hubCount << 2), cx);
      store<i32>(SCR_HUB_Y + (<usize>hubCount << 2), cy);
      hubCount++;
    }
  }

  for (let i = 0; i < numTowns; i++) {
    const pos = findSpawnTile(TILE_GRASS, TILE_FOREST);
    const cx = pos % gridW;
    const cy = pos / gridW;
    stampZone(cx, cy, 6 + randInt(4), 5 + randInt(4), TILE_TOWN);
    stampZone(cx + 7, cy - 4, 5, 4, TILE_FARM);
    if (hubCount < 96) {
      store<i32>(SCR_HUB_X + (<usize>hubCount << 2), cx);
      store<i32>(SCR_HUB_Y + (<usize>hubCount << 2), cy);
      hubCount++;
    }
  }

  for (let i = 0; i < numMil; i++) {
    const pos = findSpawnTile(TILE_HILL, TILE_FOREST);
    const cx = pos % gridW;
    const cy = pos / gridW;
    stampZone(cx, cy, 8 + randInt(3), 7 + randInt(3), TILE_MILITARY);
    if (hubCount < 96) {
      store<i32>(SCR_HUB_X + (<usize>hubCount << 2), cx);
      store<i32>(SCR_HUB_Y + (<usize>hubCount << 2), cy);
      hubCount++;
    }
  }

  // 3. Connect hubs with roads
  for (let i = 0; i < hubCount; i++) {
    const hx = load<i32>(SCR_HUB_X + (<usize>i << 2));
    const hy = load<i32>(SCR_HUB_Y + (<usize>i << 2));
    let bestA = -1;
    let bestDistA = 99999999;
    let bestB = -1;
    let bestDistB = 99999999;
    for (let j = 0; j < hubCount; j++) {
      if (i == j) continue;
      const dx = load<i32>(SCR_HUB_X + (<usize>j << 2)) - hx;
      const dy = load<i32>(SCR_HUB_Y + (<usize>j << 2)) - hy;
      const d = dx * dx + dy * dy;
      if (d < bestDistA) {
        bestDistB = bestDistA; bestB = bestA;
        bestDistA = d; bestA = j;
      } else if (d < bestDistB) {
        bestDistB = d; bestB = j;
      }
    }
    if (bestA >= 0) {
      drawRoad(hx, hy, load<i32>(SCR_HUB_X + (<usize>bestA << 2)), load<i32>(SCR_HUB_Y + (<usize>bestA << 2)));
    }
    if (bestB >= 0 && randInt(2) == 0) {
      drawRoad(hx, hy, load<i32>(SCR_HUB_X + (<usize>bestB << 2)), load<i32>(SCR_HUB_Y + (<usize>bestB << 2)));
    }
  }

  populateWorld(0);
}

// Loot, spawns, stashes and the final stat pass. herdCount > 0 (open world only) spawns animals at the herd hints first.
function populateWorld(herdCount: i32): void {
  // 4. Seed initial Food, Water, and Gear loot using LOOT_TABLE_PTR
  for (let i = 0; i < gridN; i++) {
    const t = load<u8>(TILE_TYPE + <usize>i);
    if (t == TILE_WATER) store<u8>(WATER_DEPTH + <usize>i, 85);
    else if (t == TILE_SWAMP) store<u8>(WATER_DEPTH + <usize>i, 14);
    else if (t == TILE_FARM) store<u8>(ROAD_COND + <usize>i, 160);
    seedTileLoot(i, t);
  }

  // 5. Spawn Zombies (with packs), Humans (with personalities & archetypes), and Wild Animals
  const initZ = clampI(<i32>cfg(CFG_INIT_ZOMBIES), 0, 220000);
  const initH = clampI(<i32>cfg(CFG_INIT_HUMANS), 0, 120000);
  const initA = clampI(<i32>cfg(CFG_INIT_ANIMALS), 0, 60000);

  const coopBias = cfg(CFG_COOP_BIAS);
  const banditProb = cfg(CFG_BANDITRY);

  for (let i = 0; i < initZ; i++) {
    const pos = i % 5 == 0
      ? findSpawnTile(TILE_GRASS, TILE_ROAD)
      : (i % 3 == 0 ? findSpawnTile(TILE_TOWN, TILE_INDUSTRIAL) : findSpawnTile(TILE_CITY, TILE_TOWN));
    const zx = <f32>(pos % gridW) + randF();
    const zy = <f32>(pos / gridW) + randF();
    const sub: u8 = i % 15 == 0 ? ZOM_ALPHA : (i % 4 == 0 ? ZOM_RUNNER : ZOM_WALKER);
    spawnAgent(KIND_ZOMBIE, sub, zx, zy, <u8>(75 + randInt(40)), 60, 60, 0, 0, 0, 0, 0, SOC_SOLO, 0xFFFF, 0);
  }

  let spawnedH = 0;
  const targetGroupedH = <i32>(<f32>initH * 0.6);
  while (spawnedH < initH) {
    const useBand = spawnedH < targetGroupedH && (initH - spawnedH) >= 4;
    if (useBand) {
      const anchor = (spawnedH & 1) == 0
        ? findSpawnTile(TILE_FARM, TILE_BEACH)
        : findSpawnTile(TILE_GRASS, TILE_ROAD);
      const ax = anchor % gridW;
      const ay = anchor / gridW;
      const bandSize = clampI(5 + randInt(6), 2, initH - spawnedH);
      const gSlot = findFreeGroupSlot(1, ax, ay);
      const bandSoc: u8 = gSlot >= 0 ? SOC_GROUP : SOC_SOLO;
      const bandGrp: u16 = gSlot >= 0 ? <u16>gSlot : 0xFFFF;
      if (gSlot >= 0) store<u16>(GRP_POP + (<usize>gSlot << 1), <u16>bandSize);

      for (let m = 0; m < bandSize; m++) {
        let hx: f32 = <f32>ax + randF();
        let hy: f32 = <f32>ay + randF();
        for (let t = 0; t < 6; t++) {
          const cx = clampI(ax + randInt(7) - 3, 2, gridW - 3);
          const cy = clampI(ay + randInt(7) - 3, 2, gridH - 3);
          if (isPassable(tileAt(cx, cy))) {
            hx = <f32>cx + randF();
            hy = <f32>cy + randF();
            break;
          }
        }
        const arch: u8 = <u8>randInt(4); // Scavenger, Builder, Guard, Trader
        const coop = clampI(<i32>((randF() * 0.65 + coopBias * 0.45) * 15.0), 0, 15);
        const brave = randInt(16);
        const greed = randInt(11);
        const trust = clampI(<i32>((randF() * 0.65 + coopBias * 0.35) * 15.0), 0, 15);
        const slot = spawnAgent(
          KIND_HUMAN,
          arch,
          hx,
          hy,
          100,
          <u8>(78 + randInt(22)),
          <u8>(78 + randInt(22)),
          <u8>(2 + randInt(4)),
          <u8>(2 + randInt(4)),
          <u8>(10 + randInt(18)),
          <u8>randInt(2),
          <u8>randInt(3),
          bandSoc,
          bandGrp,
          packPersonality(coop, brave, greed, trust),
        );
        if (slot >= 0) {
          let strat: u8 = STRAT_TFT;
          const sr = randF();
          const cb = clampF(coopBias, 0.0, 1.0);
          if (sr < 0.16 + cb * 0.12) strat = STRAT_TFT;
          else if (sr < 0.30 + cb * 0.22) strat = STRAT_GEN_TFT;
          else if (sr < 0.48 + cb * 0.14) strat = STRAT_PAVLOV;
          else if (sr < 0.68) strat = STRAT_GRUDGER;
          else if (sr < 0.85 - cb * 0.08) strat = STRAT_OPPORTUNIST;
          else strat = STRAT_ALTRUIST;
          store<u8>(AG_PD_STRATEGY + <usize>slot, strat);
          store<u16>(AG_AGE + (<usize>slot << 1), CHILD_MATURITY_AGE + <u16>randInt(400));
        }
        spawnedH++;
      }
    } else {
      const pos = spawnedH % 3 == 0
        ? findSpawnTile(TILE_BEACH, TILE_ROAD)
        : findSpawnTile(TILE_GRASS, TILE_TOWN);
      const hx = <f32>(pos % gridW) + randF();
      const hy = <f32>(pos / gridW) + randF();
      const isRaider = randF() < banditProb;
      const arch: u8 = isRaider ? ARCH_RAIDER : <u8>randInt(6);
      const coop = clampI(<i32>((randF() * 0.7 + coopBias * 0.45) * 15.0) - (isRaider ? 5 : 0), 0, 15);
      const brave = randInt(16);
      const greed = isRaider ? 10 + randInt(6) : randInt(13);
      const trust = clampI(<i32>((randF() * 0.7 + coopBias * 0.35) * 15.0), 0, 15);
      const slot = spawnAgent(
        KIND_HUMAN,
        arch,
        hx,
        hy,
        100,
        <u8>(78 + randInt(22)),
        <u8>(78 + randInt(22)),
        <u8>(2 + randInt(4)),
        <u8>(2 + randInt(4)),
        <u8>(8 + randInt(18)),
        <u8>randInt(2),
        <u8>randInt(3),
        SOC_SOLO,
        0xFFFF,
        packPersonality(coop, brave, greed, trust),
      );
      if (slot >= 0) {
        let strat: u8 = STRAT_TFT;
        const sr = randF();
        if (isRaider) {
          strat = sr < 0.55 ? STRAT_OPPORTUNIST : (sr < 0.80 ? STRAT_GRUDGER : STRAT_PAVLOV);
        } else {
          const cb = clampF(coopBias, 0.0, 1.0);
          if (sr < 0.16 + cb * 0.12) strat = STRAT_TFT;
          else if (sr < 0.30 + cb * 0.22) strat = STRAT_GEN_TFT;
          else if (sr < 0.48 + cb * 0.14) strat = STRAT_PAVLOV;
          else if (sr < 0.68) strat = STRAT_GRUDGER;
          else if (sr < 0.85 - cb * 0.08) strat = STRAT_OPPORTUNIST;
          else strat = STRAT_ALTRUIST;
        }
        store<u8>(AG_PD_STRATEGY + <usize>slot, strat);
        store<u16>(AG_AGE + (<usize>slot << 1), CHILD_MATURITY_AGE + <u16>randInt(400));
      }
      spawnedH++;
    }
  }

  // Open world: animals at the herd hints first (classic: herdCount == 0, nothing spawned here).
  let spawnedFromHints = 0;
  for (let h = 0; h < herdCount; h++) {
    const hp: usize = HERD_HINT_PTR + (<usize>h * 6);
    const hx = clampI(<i32>load<u16>(hp), 1, gridW - 2);
    const hy = clampI(<i32>load<u16>(hp + 2), 1, gridH - 2);
    const species = load<u8>(hp + 4);
    const count = <i32>load<u8>(hp + 5);
    const sub: u8 = species == 1 ? ANI_WOLF : (species == 2 ? ANI_BOAR : ANI_DEER);
    for (let k = 0; k < count; k++) {
      let tx = hx;
      let ty = hy;
      for (let t = 0; t < 8; t++) {
        const cx = clampI(hx + randInt(7) - 3, 1, gridW - 2);
        const cy = clampI(hy + randInt(7) - 3, 1, gridH - 2);
        if (isPassable(tileAt(cx, cy))) {
          tx = cx;
          ty = cy;
          break;
        }
      }
      const slot = spawnAgent(
        KIND_ANIMAL,
        sub,
        <f32>tx + randF(),
        <f32>ty + randF(),
        <u8>(sub == ANI_BOAR ? 70 : 50),
        <u8>(75 + randInt(25)),
        <u8>(75 + randInt(25)),
        0, 0, 0, 0, 0,
        SOC_SOLO,
        0xFFFF,
        0,
      );
      if (slot >= 0) spawnedFromHints++;
    }
  }
  const remainA = initA - spawnedFromHints;
  for (let i = 0; i < (remainA > 0 ? remainA : 0); i++) {
    const pos = findSpawnTile(TILE_FOREST, TILE_GRASS);
    const ax = <f32>(pos % gridW) + randF();
    const ay = <f32>(pos / gridW) + randF();
    const sub: u8 = i % 5 == 0 ? ANI_WOLF : (i % 3 == 0 ? ANI_BOAR : ANI_DEER);
    spawnAgent(
      KIND_ANIMAL,
      sub,
      ax,
      ay,
      <u8>(sub == ANI_BOAR ? 70 : 50),
      <u8>(75 + randInt(25)),
      <u8>(75 + randInt(25)),
      0, 0, 0, 0, 0,
      SOC_SOLO,
      0xFFFF,
      0,
    );
  }

  // Seed 12 abandoned wilderness stashes on non-city tiles
  for (let s = 0; s < 12; s++) {
    const pos = findSpawnTile(TILE_FOREST, TILE_HILL);
    const sx = pos % gridW;
    const sy = pos / gridW;
    if (isNonCityBaseTile(sx, sy)) {
      createBase(BASE_STASH, sx, sy, -1, 3 + randInt(6), 3 + randInt(6), 8 + randInt(13), 1 + randInt(3));
    }
  }

  recountAll();
}

// ---- Open-world import ABI (host: src/sim/bridge.ts, built in TypeScript from a seed) ----
const HERD_HINT_MAX: i32 = 64;

// Starts a fresh world of `size` (2048 for open worlds). The host then writes TILE_TYPE, ELEVATION, WATER_DEPTH, ROAD_COND.
export function beginImportWorld(size: i32, seed: u32): void {
  resetWorldState(seed, size);
}

export function getHerdHintPtr(): usize { return HERD_HINT_PTR; }

// Seeds loot, spawns agents (animals at the herd hints first) and stashes on the written grid.
export function finishImportWorld(herdCount: i32): void {
  openWorldBridges = true;
  populateWorld(clampI(herdCount, 0, HERD_HINT_MAX));
}

function rebuildSpatialHash(): void {
  memory.fill(HASH_HEAD, 0xFF, <usize>(hashN << 2));
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) == KIND_DEAD) continue;
    const x = clampI(<i32>load<f32>(AG_X + (<usize>i << 2)), 0, gridW - 1);
    const y = clampI(<i32>load<f32>(AG_Y + (<usize>i << 2)), 0, gridH - 1);
    const b = (y >> 2) * hashW + (x >> 2);
    const headPtr = HASH_HEAD + (<usize>b << 2);
    store<i32>(AG_NEXT + (<usize>i << 2), load<i32>(headPtr));
    store<i32>(headPtr, i);
  }
}

@inline function addScent(tx: i32, ty: i32, amount: i32): void {
  const ptr = SCENT_HEAT + <usize>(ty * gridW + tx);
  const cur = <i32>load<u8>(ptr) + amount;
  store<u8>(ptr, <u8>(cur > 255 ? 255 : cur));
}

function updateScentAndLoot(tick: i32): void {
  if ((tick & 3) == 0 && randF() < RATE_SCALE) {
    for (let y = 1; y < gridH - 1; y++) {
      const row = y * gridW;
      for (let x = 1; x < gridW - 1; x++) {
        const idx = row + x;
        const c = <i32>load<u8>(SCENT_HEAT + <usize>idx);
        const n = <i32>load<u8>(SCENT_HEAT + <usize>(idx - gridW));
        const s = <i32>load<u8>(SCENT_HEAT + <usize>(idx + gridW));
        const w = <i32>load<u8>(SCENT_HEAT + <usize>(idx - 1));
        const e = <i32>load<u8>(SCENT_HEAT + <usize>(idx + 1));
        const mixed = ((c * 4 + n + s + w + e) >> 3) - 2;
        store<u8>(SCENT_SCRATCH + <usize>idx, <u8>(mixed > 0 ? mixed : 0));
      }
    }
    memory.copy(SCENT_HEAT, SCENT_SCRATCH, <usize>gridN);
  }

  const respawnRate = cfg(CFG_LOOT_RESPAWN);
  if (respawnRate > 0.01) {
    const sea = currentSeason(tick);
    const seaStr = cfg(CFG_SEASONS);
    let farmSeaMult: f32 = 1.0;
    let waterSeaMult: f32 = 1.0;
    if (seaStr > 0.01) {
      if (sea == 0) waterSeaMult = 1.15;
      else if (sea == 1) farmSeaMult = 1.20;
      else if (sea == 2) farmSeaMult = 1.35;
      else if (sea == 3) farmSeaMult = clampF(1.0 - 0.60 * seaStr, 0.15, 1.0);
    }
    const stride = 128;
    const phase = tick & 127;
    const prob: f32 = respawnRate * 40.0 * RATE_SCALE;
    for (let i = phase; i < gridN; i += stride) {
      const t = load<u8>(TILE_TYPE + <usize>i);
      const rMult = lootMult(t, 3);
      if (rMult <= 0.01) continue;
      if (<f32>(randU32() & 255) >= prob * rMult) continue;
      if (t == TILE_FARM) {
        const curF = load<u8>(LOOT_FOOD + <usize>i);
        if (curF < 55) store<u8>(LOOT_FOOD + <usize>i, <u8>clampI(curF + <i32>(10.0 * lootMult(t, 0) * farmSeaMult), 0, 255));
      } else if (t == TILE_TOWN || t == TILE_CITY) {
        const curF = load<u8>(LOOT_FOOD + <usize>i);
        if (curF < 36) store<u8>(LOOT_FOOD + <usize>i, <u8>clampI(curF + <i32>(6.0 * lootMult(t, 0)), 0, 255));
        const curW = load<u8>(LOOT_WATER + <usize>i);
        if (curW < 36) store<u8>(LOOT_WATER + <usize>i, <u8>clampI(curW + <i32>(6.0 * lootMult(t, 1)), 0, 255));
        const curG = load<u8>(LOOT_GEAR + <usize>i);
        if (curG < 28) store<u8>(LOOT_GEAR + <usize>i, <u8>clampI(curG + <i32>(4.0 * lootMult(t, 2)), 0, 255));
      } else if (t == TILE_MILITARY || t == TILE_INDUSTRIAL) {
        const curG = load<u8>(LOOT_GEAR + <usize>i);
        if (curG < 80) store<u8>(LOOT_GEAR + <usize>i, <u8>clampI(curG + <i32>(12.0 * lootMult(t, 2)), 0, 255));
      } else if (t == TILE_BEACH || t == TILE_SWAMP) {
        const curW = load<u8>(LOOT_WATER + <usize>i);
        if (curW < 45) store<u8>(LOOT_WATER + <usize>i, <u8>clampI(curW + <i32>(8.0 * lootMult(t, 1) * waterSeaMult), 0, 255));
      }
    }
  }
}

function claimTerritory(facId: i32, cx: i32, cy: i32, radius: i32, buildWalls: bool): void {
  const x0 = clampI(cx - radius, 1, gridW - 2);
  const x1 = clampI(cx + radius, 1, gridW - 2);
  const y0 = clampI(cy - radius, 1, gridH - 2);
  const y1 = clampI(cy + radius, 1, gridH - 2);
  const r2 = radius * radius;
  const wallInner = (radius - 1) * (radius - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const idx = y * gridW + x;
      const t = load<u8>(TILE_TYPE + <usize>idx);
      if (t == TILE_WATER || t == TILE_MOUNTAIN) continue;
      store<u8>(FACTION_CLAIM + <usize>idx, <u8>(facId + 1));
      if (buildWalls && d2 >= wallInner && t != TILE_ROAD && t != TILE_STREET && t != TILE_WALL) {
        if (abs(dx) > 1 && abs(dy) > 1) {
          store<u8>(TILE_TYPE + <usize>idx, TILE_WALL);
        }
      }
    }
  }
}

function findFreeGroupSlot(kind: u8, x: i32, y: i32): i32 {
  for (let g = 0; g < MAX_GROUPS; g++) {
    if (load<u8>(GRP_ACTIVE + <usize>g) == 0) {
      store<u8>(GRP_ACTIVE + <usize>g, 1);
      store<u8>(GRP_KIND + <usize>g, kind);
      store<u16>(GRP_X + (<usize>g << 1), <u16>x);
      store<u16>(GRP_Y + (<usize>g << 1), <u16>y);
      store<u16>(GRP_POP + (<usize>g << 1), 1);
      store<f32>(GRP_FOOD + (<usize>g << 2), 4.0);
      store<f32>(GRP_WATER + (<usize>g << 2), 4.0);
      store<i16>(GRP_BASE + (<usize>g << 1), -1);
      return g;
    }
  }
  return -1;
}

@inline function isNonCityBaseTile(tx: i32, ty: i32): bool {
  if (tx < 2 || ty < 2 || tx >= gridW - 2 || ty >= gridH - 2) return false;
  const idx = ty * gridW + tx;
  if (load<u8>(FACTION_CLAIM + <usize>idx) != 0) return false;
  const t = load<u8>(TILE_TYPE + <usize>idx);
  return t == TILE_FOREST || t == TILE_TREE || t == TILE_GRASS || t == TILE_PARK || t == TILE_HILL || t == TILE_BEACH || t == TILE_FARM || t == TILE_SWAMP;
}

function createBase(kind: u8, x: i32, y: i32, owner: i32, food: i32, water: i32, gear: i32, mats: i32): i32 {
  const cell = (y >> 2) * hashW + (x >> 2);
  if (cell < 0 || cell >= hashN) return -1;
  if (load<i16>(BASE_CELL + (<usize>cell << 1)) >= 0) return -1;
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    if (load<u8>(BASE_KIND + ub) == BASE_NONE) {
      const hp: u8 = kind == BASE_KIND_SITE ? 255 : (kind == BASE_GROUP_BASE ? 100 : (kind == BASE_SOLO_BASE ? 75 : 40));
      store<u8>(BASE_KIND + ub, kind);
      store<u8>(BASE_SITE + ub, 0);
      store<u8>(BASE_HP + ub, hp);
      store<u16>(BASE_X + (ub << 1), <u16>x);
      store<u16>(BASE_Y + (ub << 1), <u16>y);
      store<u16>(BASE_FOOD + (ub << 1), <u16>clampI(food, 0, 255));
      store<u16>(BASE_WATER + (ub << 1), <u16>clampI(water, 0, 255));
      store<u16>(BASE_GEAR + (ub << 1), <u16>clampI(gear, 0, 255));
      store<u16>(BASE_MATS + (ub << 1), <u16>clampI(mats, 0, 255));
      store<u16>(BASE_POP + (ub << 1), owner >= 0 ? 1 : 0);
      store<i32>(BASE_OWNER + (ub << 2), owner);
      store<i16>(BASE_CELL + (<usize>cell << 1), <i16>b);
      return b;
    }
  }
  return -1;
}

function destroyBase(b: i32): void {
  if (b < 0 || b >= MAX_BASES) return;
  const ub = <usize>b;
  if (load<u8>(BASE_KIND + ub) == BASE_NONE) return;
  if (load<u8>(BASE_KIND + ub) == BASE_KIND_SITE) return; // key sites are never destroyed, only change owner
  const bx = <i32>load<u16>(BASE_X + (ub << 1));
  const by = <i32>load<u16>(BASE_Y + (ub << 1));
  const cell = (by >> 2) * hashW + (bx >> 2);
  if (cell >= 0 && cell < hashN && <i32>load<i16>(BASE_CELL + (<usize>cell << 1)) == b) {
    store<i16>(BASE_CELL + (<usize>cell << 1), -1);
  }
  const idx = <usize>(by * gridW + bx);
  const fHalf = <i32>(load<u16>(BASE_FOOD + (ub << 1)) >> 1);
  const wHalf = <i32>(load<u16>(BASE_WATER + (ub << 1)) >> 1);
  const gHalf = <i32>(load<u16>(BASE_GEAR + (ub << 1)) >> 1);
  if (fHalf > 0) store<u8>(LOOT_FOOD + idx, <u8>clampI(<i32>load<u8>(LOOT_FOOD + idx) + fHalf, 0, 255));
  if (wHalf > 0) store<u8>(LOOT_WATER + idx, <u8>clampI(<i32>load<u8>(LOOT_WATER + idx) + wHalf, 0, 255));
  if (gHalf > 0) store<u8>(LOOT_GEAR + idx, <u8>clampI(<i32>load<u8>(LOOT_GEAR + idx) + gHalf, 0, 255));
  store<u8>(BASE_KIND + ub, BASE_NONE);
  store<i32>(BASE_OWNER + (ub << 2), -1);
  store<u16>(BASE_POP + (ub << 1), 0);
}

function birthChild(
  x: f32,
  y: f32,
  social: u8,
  group: u16,
  homeBase: i16,
  parentA: i32,
  parentB: i32,
): i32 {
  let childPers = packPersonality(8 + randInt(8), randInt(16), randInt(10), 8 + randInt(8));
  let childStrat: u8 = <u8>randInt(6);
  const mutRate = cfg(CFG_GENETIC_MUTATION);

  if (parentA >= 0) {
    const ua = <usize>parentA;
    const pa = <i32>load<u16>(AG_PERSONALITY + (ua << 1));
    let coop = pa & 15;
    let brave = (pa >> 4) & 15;
    let greed = (pa >> 8) & 15;
    let trust = (pa >> 12) & 15;
    if (parentB >= 0) {
      const ub = <usize>parentB;
      const pb = <i32>load<u16>(AG_PERSONALITY + (ub << 1));
      coop = (coop + (pb & 15)) >> 1;
      brave = (brave + ((pb >> 4) & 15)) >> 1;
      greed = (greed + ((pb >> 8) & 15)) >> 1;
      trust = (trust + ((pb >> 12) & 15)) >> 1;
      childStrat = randF() < mutRate
        ? <u8>randInt(6)
        : load<u8>(AG_PD_STRATEGY + ((randU32() & 1) == 0 ? ua : ub));
    } else {
      childStrat = randF() < mutRate ? <u8>randInt(6) : load<u8>(AG_PD_STRATEGY + ua);
    }
    coop = clampI(coop + randInt(5) - 2, 0, 15);
    brave = clampI(brave + randInt(5) - 2, 0, 15);
    greed = clampI(greed + randInt(5) - 2, 0, 15);
    trust = clampI(trust + randInt(5) - 2, 0, 15);
    childPers = packPersonality(coop, brave, greed, trust);
  }

  const slot = spawnAgent(
    KIND_HUMAN,
    <u8>randInt(6),
    x, y,
    65, 92, 92,
    2, 2, 0, 0, 0,
    social, group, childPers,
  );
  if (slot >= 0) {
    const us = <usize>slot;
    store<u16>(AG_AGE + (us << 1), 0);
    store<i16>(AG_HOME_BASE + (us << 1), homeBase);
    store<u8>(AG_BIRTH_CD + us, 80);
    store<u8>(AG_PD_STRATEGY + us, childStrat);
    addStat(ST_BIRTHS, 1);
  }
  return slot;
}

// E12.11: NPC societies stop forming at this many live factions, so slots stay free for the player's own faction, breakaways and
// coups (Dead Grid filled all 32 slots on day 1). Slots freed by a fall are refilled up to the cap.
const NPC_FACTION_CAP: i32 = 20;

/** E12.11: is agent i the recorded leader of faction f (FAC_LEADER holds a uid, 0 = none)? */
@inline function isFactionLeader(i: i32, f: i32): bool {
  const lu = load<u32>(FAC_LEADER + (<usize>f << 2));
  return lu != 0 && load<u32>(AG_UID + (<usize>i << 2)) == lu;
}

function tryFoundSociety(leaderIdx: i32, x: i32, y: i32): void {
  let live = 0;
  for (let f = 0; f < MAX_FACTIONS; f++) if (load<u8>(FAC_ACTIVE + <usize>f) != 0) live++;
  if (live >= NPC_FACTION_CAP) return;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    if (load<u8>(FAC_ACTIVE + <usize>f) == 0) continue;
    const fx = <i32>load<u16>(FAC_X + (<usize>f << 1));
    const fy = <i32>load<u16>(FAC_Y + (<usize>f << 1));
    const dx = fx - x;
    const dy = fy - y;
    if (dx * dx + dy * dy < 28 * 28) return;
  }

  let slot = -1;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    if (load<u8>(FAC_ACTIVE + <usize>f) == 0) { slot = f; break; }
  }
  if (slot < 0) return;

  const bx = x >> 2;
  const by = y >> 2;
  let allies = 0;
  for (let dy = -2; dy <= 2; dy++) {
    const ny = by + dy;
    if (ny < 0 || ny >= hashH) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const nx = bx + dx;
      if (nx < 0 || nx >= hashW) continue;
      let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
      let guard = 0;
      while (cur >= 0 && guard < 16) {
        guard++;
        if (load<u8>(AG_KIND + <usize>cur) == KIND_HUMAN && load<u8>(AG_SOCIAL + <usize>cur) != SOC_SOCIETY) {
          allies++;
        }
        cur = load<i32>(AG_NEXT + (<usize>cur << 2));
      }
    }
  }
  if (allies < 3) return;

  const u = <usize>slot;
  const banditProb = effectiveBanditry();
  const ethos: u8 = randF() < banditProb ? ETHOS_RAIDER : (randInt(2) == 0 ? ETHOS_COOP : ETHOS_FORT);
  store<u8>(FAC_ACTIVE + u, 1);
  store<u8>(FAC_LEVEL + u, 1);
  store<u8>(FAC_ETHOS + u, ethos);
  store<u16>(FAC_X + (u << 1), <u16>x);
  store<u16>(FAC_Y + (u << 1), <u16>y);
  store<u16>(FAC_POP + (u << 1), <u16>allies);
  store<f32>(FAC_FOOD + (u << 2), 28.0);
  store<f32>(FAC_WATER + (u << 2), 28.0);
  store<f32>(FAC_MATS + (u << 2), 12.0);
  store<u8>(FAC_IND_CHEM + u, 0);
  store<u8>(FAC_IND_METAL + u, 0);
  store<f32>(FAC_GUNPOWDER + (u << 2), 0.0);
  store<f32>(FAC_AMMO + (u << 2), 0.0);
  store<f32>(FAC_RES_CHEM + (u << 2), 0.0);
  store<f32>(FAC_RES_METAL + (u << 2), 0.0);
  store<u8>(FAC_KNOW + u, 0);
  store<u32>(FAC_COLOR + (u << 2), factionPalette(slot));
  store<u32>(FAC_KILLS + (u << 2), 0);
  store<u32>(FAC_FOUNDED + (u << 2), <u32>stat(ST_TICK));

  for (let o = 0; o < MAX_FACTIONS; o++) {
    const oEthos = load<u8>(FAC_ETHOS + <usize>o);
    let rel: i8 = 25;
    if (ethos == ETHOS_RAIDER && oEthos == ETHOS_RAIDER) rel = 15;
    else if (ethos == ETHOS_RAIDER || oEthos == ETHOS_RAIDER) rel = -60;
    store<i8>(FAC_REL + <usize>(slot * MAX_FACTIONS + o), rel);
    store<i8>(FAC_REL + <usize>(o * MAX_FACTIONS + slot), rel);
  }

  const leaderSoc = load<u8>(AG_SOCIAL + <usize>leaderIdx);
  const leaderGrp = load<u16>(AG_GROUP + (<usize>leaderIdx << 1));

  for (let dy = -3; dy <= 3; dy++) {
    const ny = by + dy;
    if (ny < 0 || ny >= hashH) continue;
    for (let dx = -3; dx <= 3; dx++) {
      const nx = bx + dx;
      if (nx < 0 || nx >= hashW) continue;
      let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
      let guard = 0;
      while (cur >= 0 && guard < 16) {
        guard++;
        if (load<u8>(AG_KIND + <usize>cur) == KIND_HUMAN) {
          const cSoc = load<u8>(AG_SOCIAL + <usize>cur);
          const sameBand = leaderSoc == SOC_GROUP && cSoc == SOC_GROUP && load<u16>(AG_GROUP + (<usize>cur << 1)) == leaderGrp;
          if (sameBand || (abs(dx) <= 2 && abs(dy) <= 2 && cSoc != SOC_SOCIETY)) {
            store<u8>(AG_SOCIAL + <usize>cur, SOC_SOCIETY);
            store<u16>(AG_GROUP + (<usize>cur << 1), <u16>slot);
          }
        }
        cur = load<i32>(AG_NEXT + (<usize>cur << 2));
      }
    }
  }
  store<u8>(AG_SOCIAL + <usize>leaderIdx, SOC_SOCIETY);
  store<u16>(AG_GROUP + (<usize>leaderIdx << 1), <u16>slot);
  claimTerritory(slot, x, y, 7, false);
  onFactionFounded(slot, leaderIdx);
  // E12.11: an NPC faction runs on Auto (Dead Grid rules). The record was zeroed, which read as war stance 'never' and kept every NPC war from starting.
  store<u8>(FAC_POLICY + (u << 5), 0xFF);
  pushEvent(EVT_FOUNDED, slot, (x << 11) | y);
}

// ---- Prisoner's Dilemma Encounter between two humans ----
@inline function packPdMem(lastMyCoop: bool, lastOtherCoop: bool, hasHist: bool, betrayals: i32, coopStreak: i32): u8 {
  return <u8>(
    (lastMyCoop ? 1 : 0) |
    (lastOtherCoop ? 2 : 0) |
    (hasHist ? 4 : 0) |
    ((clampI(betrayals, 0, 7) & 7) << 3) |
    ((clampI(coopStreak, 0, 3) & 3) << 6)
  );
}

function decidePD(idx: i32, otherIdx: i32): bool {
  const u = <usize>idx;
  const uOther = <usize>otherIdx;
  const p = <i32>load<u16>(AG_PERSONALITY + (u << 1));
  const coop = p & 15;
  const greed = (p >> 8) & 15;
  const trust = (p >> 12) & 15;

  const strat = load<u8>(AG_PD_STRATEGY + u);
  const mem = <i32>load<u8>(AG_PD_MEM + u);
  const adapt = <i32>load<i8>(AG_ADAPT_TRUST + u);
  const otherRep = <i32>load<i8>(AG_REP + uOther);

  const lastMyCoop = (mem & 1) != 0;
  const lastOtherCoop = (mem & 2) != 0;
  const hasHist = (mem & 4) != 0;
  const betrayals = (mem >> 3) & 7;

  const desp = (<i32>load<u8>(AG_HUNGER + u) < 25 || <i32>load<u8>(AG_THIRST + u) < 25) ? -4 : 0;
  const wb = cfg(CFG_WEALTH_BANDITRY);
  let wealthTempt = 0;
  if (wb > 0.01 && (greed >= 8 || strat == STRAT_OPPORTUNIST || load<u8>(AG_SUBKIND + u) == ARCH_RAIDER)) {
    wealthTempt = <i32>(wb * wealthPressure() * 4.5);
  }
  const base = coop + (trust >> 1) - (greed >> 1) + (adapt >> 2) + (otherRep >> 4) + desp - wealthTempt + randInt(5) - 2 + folkPdTrustBias(idx, otherIdx);
  let score = base;

  if (strat == STRAT_TFT) {
    score = hasHist ? (lastOtherCoop ? base + 5 : base - 7) : base + 3;
  } else if (strat == STRAT_GEN_TFT) {
    score = hasHist ? (lastOtherCoop ? base + 6 : ((betrayals >= 3 || adapt < -18) ? base - 6 : base + 1)) : base + 4;
  } else if (strat == STRAT_PAVLOV) {
    if (hasHist) {
      const win = (lastMyCoop == lastOtherCoop);
      const stay = win ? lastMyCoop : !lastMyCoop;
      score = stay ? base + 6 : base - 6;
    } else {
      score = base + 2;
    }
  } else if (strat == STRAT_GRUDGER) {
    score = (betrayals > 0 && adapt < 16) ? base - 9 : base + 5;
  } else if (strat == STRAT_OPPORTUNIST) {
    const food = <i32>load<u8>(AG_INV_FOOD + u);
    score = (otherRep > 12 || (food < 3 && adapt < 18)) ? base - 8 : (adapt > 16 ? base + 3 : base - 4);
  } else {
    // STRAT_ALTRUIST
    score = (adapt < -30 && betrayals >= 4) ? base - 5 : base + 7;
  }

  return score >= 6;
}

// True when both agents are members of the same active faction.
function sameFaction(ua: usize, ub: usize): bool {
  return load<u8>(AG_SOCIAL + ua) == SOC_SOCIETY && load<u8>(AG_SOCIAL + ub) == SOC_SOCIETY &&
    load<u16>(AG_GROUP + (ua << 1)) == load<u16>(AG_GROUP + (ub << 1));
}

// Policy work weights (policy.ts, 128 = neutral). A weight below 128 turns that share of this faction's
// agents (picked by a hash of the slot, no RNG draw) from `chosen` to `other`.
function workState(grp: i32, i: i32, chosen: u8, other: u8): u8 {
  const w = policyWorkWeight(grp, chosen);
  if (w >= 128) return chosen;
  const h = <i32>((<u32>(i + 1) * 2654435761) >> 24);
  return h < w * 2 ? chosen : other;
}

function resolvePrisonersDilemma(a: i32, b: i32): void {
  const ua = <usize>a;
  const ub = <usize>b;
  const repA = <i32>load<i8>(AG_REP + ua);
  const repB = <i32>load<i8>(AG_REP + ub);

  const aCoop = decidePD(a, b);
  const bCoop = decidePD(b, a);

  if (aCoop) addStat(ST_PD_COOPS, 1); else addStat(ST_PD_DEFECTS, 1);
  if (bCoop) addStat(ST_PD_COOPS, 1); else addStat(ST_PD_DEFECTS, 1);

  const memA = <i32>load<u8>(AG_PD_MEM + ua);
  const memB = <i32>load<u8>(AG_PD_MEM + ub);
  let betA = (memA >> 3) & 7;
  let stkA = (memA >> 6) & 3;
  let betB = (memB >> 3) & 7;
  let stkB = (memB >> 6) & 3;
  let adaptA = <i32>load<i8>(AG_ADAPT_TRUST + ua);
  let adaptB = <i32>load<i8>(AG_ADAPT_TRUST + ub);

  if (aCoop && bCoop) {
    // Mutual Cooperation: share resources, boost reputation & adaptive trust, optionally band into a small group!
    addStat(ST_PD_MUTUAL_COOP, 1);
    store<i8>(AG_REP + ua, <i8>clampI(repA + 6, -120, 120));
    store<i8>(AG_REP + ub, <i8>clampI(repB + 6, -120, 120));

    adaptA = clampI(adaptA + 9, -60, 60);
    adaptB = clampI(adaptB + 9, -60, 60);
    stkA = stkA < 3 ? stkA + 1 : 3;
    stkB = stkB < 3 ? stkB + 1 : 3;
    if (betA > 0) betA--;
    if (betB > 0) betB--;
    store<u8>(AG_PD_MEM + ua, packPdMem(true, true, true, betA, stkA));
    store<u8>(AG_PD_MEM + ub, packPdMem(true, true, true, betB, stkB));
    store<i8>(AG_ADAPT_TRUST + ua, <i8>adaptA);
    store<i8>(AG_ADAPT_TRUST + ub, <i8>adaptB);

    store<u8>(AG_HP + ua, <u8>clampI(<i32>load<u8>(AG_HP + ua) + 2, 0, 100));
    store<u8>(AG_HP + ub, <u8>clampI(<i32>load<u8>(AG_HP + ub) + 2, 0, 100));

    // Balance food & water
    const totF = <i32>load<u8>(AG_INV_FOOD + ua) + <i32>load<u8>(AG_INV_FOOD + ub);
    const totW = <i32>load<u8>(AG_INV_WATER + ua) + <i32>load<u8>(AG_INV_WATER + ub);
    store<u8>(AG_INV_FOOD + ua, <u8>(totF >> 1));
    store<u8>(AG_INV_FOOD + ub, <u8>(totF - (totF >> 1)));
    store<u8>(AG_INV_WATER + ua, <u8>(totW >> 1));
    store<u8>(AG_INV_WATER + ub, <u8>(totW - (totW >> 1)));

    // Group formation, joining, merging & society recruitment on mutual cooperation
    const socA = load<u8>(AG_SOCIAL + ua);
    const socB = load<u8>(AG_SOCIAL + ub);
    const grpA = load<u16>(AG_GROUP + (ua << 1));
    const grpB = load<u16>(AG_GROUP + (ub << 1));
    if (socA == SOC_SOLO && socB == SOC_SOLO) {
      const gx = <i32>load<f32>(AG_X + (ua << 2));
      const gy = <i32>load<f32>(AG_Y + (ua << 2));
      const g = findFreeGroupSlot(1, gx, gy);
      if (g >= 0) {
        store<u8>(AG_SOCIAL + ua, SOC_GROUP);
        store<u8>(AG_SOCIAL + ub, SOC_GROUP);
        store<u16>(AG_GROUP + (ua << 1), <u16>g);
        store<u16>(AG_GROUP + (ub << 1), <u16>g);
        store<u16>(GRP_POP + (<usize>g << 1), 2);
        // Promote existing solo stash/hideout to group base if either owns one
        let baseId = load<i16>(AG_HOME_BASE + (ua << 1));
        if (baseId < 0 || <i32>baseId >= MAX_BASES || load<u8>(BASE_KIND + <usize>baseId) == BASE_NONE) {
          baseId = load<i16>(AG_HOME_BASE + (ub << 1));
        }
        if (baseId >= 0 && <i32>baseId < MAX_BASES && load<u8>(BASE_KIND + <usize>baseId) != BASE_NONE) {
          const uBase = <usize>baseId;
          store<u8>(BASE_KIND + uBase, BASE_GROUP_BASE);
          store<u8>(BASE_HP + uBase, 100);
          store<i32>(BASE_OWNER + (uBase << 2), g);
          store<i16>(GRP_BASE + (<usize>g << 1), baseId);
          store<i16>(AG_HOME_BASE + (ua << 1), baseId);
          store<i16>(AG_HOME_BASE + (ub << 1), baseId);
        }
        pushEvent(EVT_GROUP_FORMED, g, (gx << 11) | gy);
      }
    } else if (socA == SOC_SOLO && socB == SOC_GROUP && <i32>grpB < MAX_GROUPS && load<u8>(GRP_ACTIVE + <usize>grpB) != 0) {
      const popB = load<u16>(GRP_POP + (<usize>grpB << 1));
      if (popB < 16) {
        store<u8>(AG_SOCIAL + ua, SOC_GROUP);
        store<u16>(AG_GROUP + (ua << 1), grpB);
        store<u16>(GRP_POP + (<usize>grpB << 1), popB + 1);
      }
    } else if (socB == SOC_SOLO && socA == SOC_GROUP && <i32>grpA < MAX_GROUPS && load<u8>(GRP_ACTIVE + <usize>grpA) != 0) {
      const popA = load<u16>(GRP_POP + (<usize>grpA << 1));
      if (popA < 16) {
        store<u8>(AG_SOCIAL + ub, SOC_GROUP);
        store<u16>(AG_GROUP + (ub << 1), grpA);
        store<u16>(GRP_POP + (<usize>grpA << 1), popA + 1);
      }
    } else if (socA == SOC_GROUP && socB == SOC_GROUP && grpA != grpB && <i32>grpA < MAX_GROUPS && <i32>grpB < MAX_GROUPS) {
      if (load<u8>(GRP_ACTIVE + <usize>grpA) != 0 && load<u8>(GRP_ACTIVE + <usize>grpB) != 0) {
        const popA = load<u16>(GRP_POP + (<usize>grpA << 1));
        const popB = load<u16>(GRP_POP + (<usize>grpB << 1));
        if (popA + popB <= 18) {
          if (popA >= popB) {
            store<u16>(AG_GROUP + (ub << 1), grpA);
            store<u16>(GRP_POP + (<usize>grpA << 1), popA + 1);
            if (popB > 0) store<u16>(GRP_POP + (<usize>grpB << 1), popB - 1);
          } else {
            store<u16>(AG_GROUP + (ua << 1), grpB);
            store<u16>(GRP_POP + (<usize>grpB << 1), popB + 1);
            if (popA > 0) store<u16>(GRP_POP + (<usize>grpA << 1), popA - 1);
          }
        }
      }
    } else if (socA != SOC_SOCIETY && socB == SOC_SOCIETY && <i32>grpB < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>grpB) != 0) {
      if (load<u16>(FAC_POP + (<usize>grpB << 1)) < 180 && (load<u8>(FAC_ETHOS + <usize>grpB) != ETHOS_RAIDER || load<u8>(AG_SUBKIND + ua) == ARCH_RAIDER) && policyAllowsRecruit(<i32>grpB, a)) {
        store<u8>(AG_SOCIAL + ua, SOC_SOCIETY);
        store<u16>(AG_GROUP + (ua << 1), grpB);
        deed(a, DEED_RECRUIT);
      }
    } else if (socB != SOC_SOCIETY && socA == SOC_SOCIETY && <i32>grpA < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>grpA) != 0) {
      if (load<u16>(FAC_POP + (<usize>grpA << 1)) < 180 && (load<u8>(FAC_ETHOS + <usize>grpA) != ETHOS_RAIDER || load<u8>(AG_SUBKIND + ub) == ARCH_RAIDER) && policyAllowsRecruit(<i32>grpA, b)) {
        store<u8>(AG_SOCIAL + ub, SOC_SOCIETY);
        store<u16>(AG_GROUP + (ub << 1), grpA);
        deed(b, DEED_RECRUIT);
      }
    }
    store<u8>(AG_STATE + ua, STATE_TRADE);
    store<u8>(AG_STATE + ub, STATE_TRADE);

    // Cooperative birth between healthy adults
    const birthRate = cfg(CFG_BIRTH_RATE);
    if (
      birthRate > 0.01 &&
      load<u16>(AG_AGE + (ua << 1)) >= CHILD_MATURITY_AGE &&
      load<u16>(AG_AGE + (ub << 1)) >= CHILD_MATURITY_AGE &&
      load<u8>(AG_BIRTH_CD + ua) == 0 &&
      load<u8>(AG_BIRTH_CD + ub) == 0 &&
      load<u8>(AG_HP + ua) >= 75 &&
      load<u8>(AG_HP + ub) >= 75 &&
      load<u8>(AG_HUNGER + ua) >= 55 &&
      load<u8>(AG_HUNGER + ub) >= 55 &&
      load<u8>(AG_THIRST + ua) >= 55 &&
      load<u8>(AG_THIRST + ub) >= 55 &&
      load<u8>(AG_INV_FOOD + ua) >= 2 &&
      load<u8>(AG_INV_FOOD + ub) >= 2 &&
      load<u8>(AG_INV_WATER + ua) >= 2 &&
      load<u8>(AG_INV_WATER + ub) >= 2 &&
      randF() < 0.12 * birthRate
    ) {
      store<u8>(AG_INV_FOOD + ua, load<u8>(AG_INV_FOOD + ua) - 1);
      store<u8>(AG_INV_FOOD + ub, load<u8>(AG_INV_FOOD + ub) - 1);
      store<u8>(AG_INV_WATER + ua, load<u8>(AG_INV_WATER + ua) - 1);
      store<u8>(AG_INV_WATER + ub, load<u8>(AG_INV_WATER + ub) - 1);
      store<u8>(AG_BIRTH_CD + ua, 80);
      store<u8>(AG_BIRTH_CD + ub, 80);
      const cx = (load<f32>(AG_X + (ua << 2)) + load<f32>(AG_X + (ub << 2))) * 0.5;
      const cy = (load<f32>(AG_Y + (ua << 2)) + load<f32>(AG_Y + (ub << 2))) * 0.5;
      const cSoc = load<u8>(AG_SOCIAL + ua);
      const cGrp = load<u16>(AG_GROUP + (ua << 1));
      const cHome = load<i16>(AG_HOME_BASE + (ua << 1));
      const child = birthChild(cx, cy, cSoc, cGrp, cHome, a, b);
      if (child >= 0 && (randU32() & 7) == 0) {
        pushEvent(EVT_CHILD_BORN, <i32>cSoc, cSoc == SOC_SOCIETY ? <i32>cGrp : <i32>cHome);
      }
    }

    // Society diplomacy: mutual cooperation warms relations
    if (load<u8>(AG_SOCIAL + ua) == SOC_SOCIETY && load<u8>(AG_SOCIAL + ub) == SOC_SOCIETY) {
      const fA = <i32>load<u16>(AG_GROUP + (ua << 1));
      const fB = <i32>load<u16>(AG_GROUP + (ub << 1));
      if (fA != fB && fA < MAX_FACTIONS && fB < MAX_FACTIONS) {
        const pAB = FAC_REL + <usize>(fA * MAX_FACTIONS + fB);
        const pBA = FAC_REL + <usize>(fB * MAX_FACTIONS + fA);
        const nr = <i8>clampI(<i32>load<i8>(pAB) + 6, -100, 100);
        store<i8>(pAB, nr);
        store<i8>(pBA, nr);
      }
    }
  } else if (!aCoop && bCoop) {
    // A betrays B
    addStat(ST_PD_BETRAYALS, 1);
    if (sameFaction(ua, ub)) deed(a, DEED_DEFECT_MEMBER);
    store<i8>(AG_REP + ua, <i8>clampI(repA - 16, -120, 120));
    const fB = <i32>load<u8>(AG_INV_FOOD + ub);
    const stealF = fB >= 2 ? 2 : fB;
    if (stealF > 0) {
      store<u8>(AG_INV_FOOD + ub, <u8>(fB - stealF));
      store<u8>(AG_INV_FOOD + ua, <u8>clampI(<i32>load<u8>(AG_INV_FOOD + ua) + stealF, 0, 25));
    }
    const wB = <i32>load<u8>(AG_INV_WATER + ub);
    if (wB > 1) {
      store<u8>(AG_INV_WATER + ub, <u8>(wB - 1));
      store<u8>(AG_INV_WATER + ua, <u8>clampI(<i32>load<u8>(AG_INV_WATER + ua) + 1, 0, 25));
    }

    adaptA = clampI(adaptA - 2, -60, 60);
    adaptB = clampI(adaptB - 14, -60, 60);
    betB = betB < 7 ? betB + 1 : 7;
    stkB = 0;
    store<u8>(AG_PD_MEM + ua, packPdMem(false, true, true, betA, stkA));
    store<u8>(AG_PD_MEM + ub, packPdMem(true, false, true, betB, stkB));
    store<i8>(AG_ADAPT_TRUST + ua, <i8>adaptA);
    store<i8>(AG_ADAPT_TRUST + ub, <i8>adaptB);

    if (betB >= 3 && (randU32() & 3) == 0) {
      const sB = load<u8>(AG_PD_STRATEGY + ub);
      if (sB == STRAT_ALTRUIST) store<u8>(AG_PD_STRATEGY + ub, STRAT_TFT);
      else if (sB == STRAT_GEN_TFT) store<u8>(AG_PD_STRATEGY + ub, STRAT_GRUDGER);
      else if (sB == STRAT_TFT) store<u8>(AG_PD_STRATEGY + ub, STRAT_PAVLOV);
    }
    if (load<u8>(AG_SOCIAL + ua) == SOC_SOCIETY && load<u8>(AG_SOCIAL + ub) == SOC_SOCIETY) {
      const fA = <i32>load<u16>(AG_GROUP + (ua << 1));
      const fB = <i32>load<u16>(AG_GROUP + (ub << 1));
      if (fA != fB && fA < MAX_FACTIONS && fB < MAX_FACTIONS) {
        const pAB = FAC_REL + <usize>(fA * MAX_FACTIONS + fB);
        const pBA = FAC_REL + <usize>(fB * MAX_FACTIONS + fA);
        const nr = <i8>clampI(<i32>load<i8>(pAB) - 8, -100, 100);
        store<i8>(pAB, nr);
        store<i8>(pBA, nr);
      }
    }
  } else if (aCoop && !bCoop) {
    // B betrays A
    addStat(ST_PD_BETRAYALS, 1);
    if (sameFaction(ua, ub)) deed(b, DEED_DEFECT_MEMBER);
    store<i8>(AG_REP + ub, <i8>clampI(repB - 16, -120, 120));
    const fA = <i32>load<u8>(AG_INV_FOOD + ua);
    const stealF = fA >= 2 ? 2 : fA;
    if (stealF > 0) {
      store<u8>(AG_INV_FOOD + ua, <u8>(fA - stealF));
      store<u8>(AG_INV_FOOD + ub, <u8>clampI(<i32>load<u8>(AG_INV_FOOD + ub) + stealF, 0, 25));
    }
    const wA = <i32>load<u8>(AG_INV_WATER + ua);
    if (wA > 1) {
      store<u8>(AG_INV_WATER + ua, <u8>(wA - 1));
      store<u8>(AG_INV_WATER + ub, <u8>clampI(<i32>load<u8>(AG_INV_WATER + ub) + 1, 0, 25));
    }

    adaptB = clampI(adaptB - 2, -60, 60);
    adaptA = clampI(adaptA - 14, -60, 60);
    betA = betA < 7 ? betA + 1 : 7;
    stkA = 0;
    store<u8>(AG_PD_MEM + ua, packPdMem(true, false, true, betA, stkA));
    store<u8>(AG_PD_MEM + ub, packPdMem(false, true, true, betB, stkB));
    store<i8>(AG_ADAPT_TRUST + ua, <i8>adaptA);
    store<i8>(AG_ADAPT_TRUST + ub, <i8>adaptB);

    if (betA >= 3 && (randU32() & 3) == 0) {
      const sA = load<u8>(AG_PD_STRATEGY + ua);
      if (sA == STRAT_ALTRUIST) store<u8>(AG_PD_STRATEGY + ua, STRAT_TFT);
      else if (sA == STRAT_GEN_TFT) store<u8>(AG_PD_STRATEGY + ua, STRAT_GRUDGER);
      else if (sA == STRAT_TFT) store<u8>(AG_PD_STRATEGY + ua, STRAT_PAVLOV);
    }
    if (load<u8>(AG_SOCIAL + ua) == SOC_SOCIETY && load<u8>(AG_SOCIAL + ub) == SOC_SOCIETY) {
      const fA = <i32>load<u16>(AG_GROUP + (ua << 1));
      const fB = <i32>load<u16>(AG_GROUP + (ub << 1));
      if (fA != fB && fA < MAX_FACTIONS && fB < MAX_FACTIONS) {
        const pAB = FAC_REL + <usize>(fA * MAX_FACTIONS + fB);
        const pBA = FAC_REL + <usize>(fB * MAX_FACTIONS + fA);
        const nr = <i8>clampI(<i32>load<i8>(pAB) - 8, -100, 100);
        store<i8>(pAB, nr);
        store<i8>(pBA, nr);
      }
    }
  } else {
    // Mutual Defection: skirmish & behavioral deterrence
    const hpA = clampI(<i32>load<u8>(AG_HP + ua) - 10, 0, 100);
    const hpB = clampI(<i32>load<u8>(AG_HP + ub) - 10, 0, 100);
    store<u8>(AG_HP + ua, <u8>hpA);
    store<u8>(AG_HP + ub, <u8>hpB);
    store<i8>(AG_REP + ua, <i8>clampI(repA - 8, -120, 120));
    store<i8>(AG_REP + ub, <i8>clampI(repB - 8, -120, 120));

    adaptA = clampI(adaptA - 4, -60, 60);
    adaptB = clampI(adaptB - 4, -60, 60);
    store<u8>(AG_PD_MEM + ua, packPdMem(false, false, true, betA, 0));
    store<u8>(AG_PD_MEM + ub, packPdMem(false, false, true, betB, 0));
    store<i8>(AG_ADAPT_TRUST + ua, <i8>adaptA);
    store<i8>(AG_ADAPT_TRUST + ub, <i8>adaptB);

    if (hpA < 55 && load<u8>(AG_PD_STRATEGY + ua) == STRAT_OPPORTUNIST && (randU32() & 3) == 0) {
      store<u8>(AG_PD_STRATEGY + ua, (randU32() & 1) == 0 ? STRAT_PAVLOV : STRAT_TFT);
    }
    if (hpB < 55 && load<u8>(AG_PD_STRATEGY + ub) == STRAT_OPPORTUNIST && (randU32() & 3) == 0) {
      store<u8>(AG_PD_STRATEGY + ub, (randU32() & 1) == 0 ? STRAT_PAVLOV : STRAT_TFT);
    }
  }
}

function stepHuman(i: i32, tick: i32): void {
  const u = <usize>i;
  let ax = load<f32>(AG_X + (u << 2));
  let ay = load<f32>(AG_Y + (u << 2));
  let hp = <i32>load<u8>(AG_HP + u);
  let hunger = <i32>load<u8>(AG_HUNGER + u);
  let thirst = <i32>load<u8>(AG_THIRST + u);
  let food = <i32>load<u8>(AG_INV_FOOD + u);
  let water = <i32>load<u8>(AG_INV_WATER + u);
  let gear = <i32>load<u8>(AG_INV_GEAR + u);
  let meds = <i32>load<u8>(AG_INV_MEDS + u);
  let mats = <i32>load<u8>(AG_INV_MATS + u);
  let soc = load<u8>(AG_SOCIAL + u);
  let grp = load<u16>(AG_GROUP + (u << 1));
  const sub = load<u8>(AG_SUBKIND + u);
  let cd = <i32>load<u8>(AG_COOLDOWN + u);
  if (cd > 0) cd--;

  let age = load<u16>(AG_AGE + (u << 1));
  if ((tick & 3) == 0 && age < 65530 && randF() < RATE_SCALE) {
    age += 1;
    store<u16>(AG_AGE + (u << 1), age);
    if (age == CHILD_MATURITY_AGE && hp < 90) hp = 90;
  }
  const isChild = age < CHILD_MATURITY_AGE;
  if (((tick + i) & 15) == 0 && randF() < RATE_SCALE) {
    const bcd = load<u8>(AG_BIRTH_CD + u);
    if (bcd > 0) store<u8>(AG_BIRTH_CD + u, bcd - 1);
  }
  if (((tick + i) & 31) == 0 && randF() < RATE_SCALE) {
    const ad = <i32>load<i8>(AG_ADAPT_TRUST + u);
    if (ad > 0) store<i8>(AG_ADAPT_TRUST + u, <i8>(ad - 1));
    else if (ad < 0) store<i8>(AG_ADAPT_TRUST + u, <i8>(ad + 1));
  }

  // Hunger & Thirst demands (with optional seasonal modifiers; children drain at ~0.5x rate)
  if ((tick & 7) == (i & 7) && (!isChild || (tick & 8) == 0) && randF() < RATE_SCALE) {
    const sea = currentSeason(tick);
    const seaStr = cfg(CFG_SEASONS);
    const hSea: f32 = (sea == 3 && seaStr > 0.01) ? 1.0 + 0.30 * seaStr : 1.0;
    const tSea: f32 = (sea == 1 && seaStr > 0.01) ? 1.0 + 0.25 * seaStr : 1.0;
    hunger -= <i32>Mathf.max(1.0, cfg(CFG_HUNGER_RATE) * 1.8 * hSea);
    thirst -= <i32>Mathf.max(1.0, cfg(CFG_THIRST_RATE) * 2.2 * tSea);
    if (hunger < 38 && food > 0) {
      food--;
      hunger = clampI(hunger + 46, 0, 100);
      hp = clampI(hp + 6, 0, 100);
    }
    if (thirst < 38 && water > 0) {
      water--;
      thirst = clampI(thirst + 48, 0, 100);
    }
    if (hunger <= 0) { hunger = 0; hp -= 3; }
    if (thirst <= 0) { thirst = 0; hp -= 4; }
  }

  // Infection & Meds
  let inf = <i32>load<u8>(AG_INFECTION + u);
  if (inf > 0) {
    if (meds > 0 && inf < 180) {
      meds--;
      inf = 0;
    } else {
      if (!serumFrozen(i) && (tick + i) % INFECTION_STEP_TICKS == 0) inf += 2; // Sourdraught freezes the infection
      if (inf >= 250) {
        store<u8>(AG_KIND + u, KIND_ZOMBIE);
        store<u8>(AG_SUBKIND + u, ZOM_RUNNER);
        store<u8>(AG_HP + u, 95);
        store<u8>(AG_INFECTION + u, 0);
        store<u8>(AG_SOCIAL + u, SOC_SOLO);
        store<u16>(AG_GROUP + (u << 1), 0xFFFF);
        store<u8>(AG_STATE + u, STATE_SHAMBLE);
        addStat(ST_TURNED, 1);
        return;
      }
    }
    store<u8>(AG_INFECTION + u, <u8>inf);
  }

  if (hp < 45 && meds > 0) {
    meds--;
    hp = clampI(hp + 35, 0, 100);
  }

  if (hp <= 0) {
    store<u8>(AG_KIND + u, KIND_DEAD);
    addStat(ST_DEATHS, 1);
    return;
  }

  // Player and near-tier agents (control byte != 0): needs, infection and death only. The host decides and moves them.
  if (ctrlOf(i) != 0) {
    store<u8>(AG_HP + u, <u8>hp);
    store<u8>(AG_HUNGER + u, <u8>hunger);
    store<u8>(AG_THIRST + u, <u8>thirst);
    store<u8>(AG_INV_FOOD + u, <u8>food);
    store<u8>(AG_INV_WATER + u, <u8>water);
    store<u8>(AG_INV_MEDS + u, <u8>meds);
    store<u8>(AG_COOLDOWN + u, <u8>cd);
    return;
  }

  const tx = clampI(<i32>ax, 0, gridW - 1);
  const ty = clampI(<i32>ay, 0, gridH - 1);
  const curTile = tileAt(tx, ty);
  const tileIdx = <usize>(ty * gridW + tx);

  // Active firefighting by humans with water or society support
  if (soc == SOC_SOCIETY || water > 0) {
    let foughtFire = false;
    if (load<u8>(FIRE_HEAT + tileIdx) > 0) {
      store<u8>(FIRE_HEAT + tileIdx, 0);
      store<u8>(BURN_COOLDOWN + tileIdx, 90);
      foughtFire = true;
    } else if (tx > 1 && ty > 1 && tx < gridW - 2 && ty < gridH - 2) {
      const n1 = tileIdx + 1;
      const n2 = tileIdx - 1;
      const n3 = tileIdx + <usize>gridW;
      const n4 = tileIdx - <usize>gridW;
      if (load<u8>(FIRE_HEAT + n1) > 0) { store<u8>(FIRE_HEAT + n1, 0); store<u8>(BURN_COOLDOWN + n1, 90); foughtFire = true; }
      else if (load<u8>(FIRE_HEAT + n2) > 0) { store<u8>(FIRE_HEAT + n2, 0); store<u8>(BURN_COOLDOWN + n2, 90); foughtFire = true; }
      else if (load<u8>(FIRE_HEAT + n3) > 0) { store<u8>(FIRE_HEAT + n3, 0); store<u8>(BURN_COOLDOWN + n3, 90); foughtFire = true; }
      else if (load<u8>(FIRE_HEAT + n4) > 0) { store<u8>(FIRE_HEAT + n4, 0); store<u8>(BURN_COOLDOWN + n4, 90); foughtFire = true; }
    }
    if (foughtFire && water > 1) water--;
  }

  // Scavenge tile resources
  const fLoot = <i32>load<u8>(LOOT_FOOD + tileIdx);
  if (fLoot > 0 && food < 12) {
    const take = fLoot > 3 ? 3 : fLoot;
    store<u8>(LOOT_FOOD + tileIdx, <u8>(fLoot - take));
    food += take;
  }
  const wLoot = <i32>load<u8>(LOOT_WATER + tileIdx);
  if (wLoot > 0 && water < 12) {
    const takeW = wLoot > 3 ? 3 : wLoot;
    store<u8>(LOOT_WATER + tileIdx, <u8>(wLoot - takeW));
    water += takeW;
  }
  const gLoot = <i32>load<u8>(LOOT_GEAR + tileIdx);
  if (gLoot > 0 && gear < 95) {
    const takeG = gLoot > 8 ? 8 : gLoot;
    store<u8>(LOOT_GEAR + tileIdx, <u8>(gLoot - takeG));
    gear = clampI(gear + takeG, 0, 100);
    if (mats < 12 && (randU32() & 3) == 0) mats++;
  }

  // Validate society / group membership
  if (soc == SOC_SOCIETY && (<i32>grp >= MAX_FACTIONS || load<u8>(FAC_ACTIVE + <usize>grp) == 0)) {
    soc = SOC_SOLO; grp = 0xFFFF;
    store<u8>(AG_SOCIAL + u, SOC_SOLO);
    store<u16>(AG_GROUP + (u << 1), 0xFFFF);
  } else if (soc == SOC_GROUP && (<i32>grp >= MAX_GROUPS || load<u8>(GRP_ACTIVE + <usize>grp) == 0)) {
    soc = SOC_SOLO; grp = 0xFFFF;
    store<u8>(AG_SOCIAL + u, SOC_SOLO);
    store<u16>(AG_GROUP + (u << 1), 0xFFFF);
  }

  // Neighbor scan (staggered every 2 ticks for high agent counts)
  let nearZ = -1;
  let nearZD2: f32 = 144.0;
  let zCount = 0;
  let nearPrey = -1;
  let nearPreyD2: f32 = 81.0;
  let nearHuman = -1;
  let nearHumanD2: f32 = 144.0;
  let nearEnemyHuman = -1;
  let nearEnemyD2: f32 = 64.0;
  let nearCaravan = -1;
  let nearCaravanD2: f32 = 36.0;
  const missionFac = load<u8>(AG_MISSION_FAC + u);
  const prevState = load<u8>(AG_STATE + u);

  if (((tick + i) & 1) == 0) {
    const bx = tx >> 2;
    const by = ty >> 2;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = by + dy;
      if (ny < 0 || ny >= hashH) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = bx + dx;
        if (nx < 0 || nx >= hashW) continue;
        let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
        let guard = 0;
        while (cur >= 0 && guard < 18) {
          guard++;
          if (cur != i) {
            const k = load<u8>(AG_KIND + <usize>cur);
            if (k == KIND_ZOMBIE) {
              const ox = load<f32>(AG_X + (<usize>cur << 2)) - ax;
              const oy = load<f32>(AG_Y + (<usize>cur << 2)) - ay;
              const d2 = ox * ox + oy * oy;
              if (d2 < 64.0) zCount++;
              if (d2 < nearZD2) { nearZD2 = d2; nearZ = cur; }
            } else if (k == KIND_ANIMAL && food < 5) {
              const ox = load<f32>(AG_X + (<usize>cur << 2)) - ax;
              const oy = load<f32>(AG_Y + (<usize>cur << 2)) - ay;
              const d2 = ox * ox + oy * oy;
              if (d2 < nearPreyD2) { nearPreyD2 = d2; nearPrey = cur; }
            } else if (k == KIND_HUMAN) {
              const ox = load<f32>(AG_X + (<usize>cur << 2)) - ax;
              const oy = load<f32>(AG_Y + (<usize>cur << 2)) - ay;
              const d2 = ox * ox + oy * oy;
              const oSoc = load<u8>(AG_SOCIAL + <usize>cur);
              const oGrp = load<u16>(AG_GROUP + (<usize>cur << 1));
              const oState = load<u8>(AG_STATE + <usize>cur);
              if (sub == ARCH_RAIDER && soc == SOC_SOLO && oState == STATE_TRADE && d2 < nearCaravanD2) {
                nearCaravanD2 = d2;
                nearCaravan = cur;
              }
              if (soc == SOC_SOCIETY && oSoc == SOC_SOCIETY && grp != oGrp && <i32>grp < MAX_FACTIONS && <i32>oGrp < MAX_FACTIONS) {
                const rel = <i32>load<i8>(FAC_REL + <usize>(<i32>grp * MAX_FACTIONS + <i32>oGrp));
                if (rel <= -30 && d2 < nearEnemyD2) {
                  nearEnemyD2 = d2;
                  nearEnemyHuman = cur;
                }
              }
              if (soc == SOC_SOLO && d2 < nearHumanD2) {
                nearHumanD2 = d2;
                nearHuman = cur;
              }
              if (!isChild && cd == 0 && ((tick + i) & 3) == 0 && d2 < 36.0 && prevState != STATE_TRADE && prevState != STATE_RAID) {
                if (load<u16>(AG_AGE + (<usize>cur << 1)) >= CHILD_MATURITY_AGE && (soc != oSoc || grp != oGrp || soc == SOC_SOLO)) {
                  resolvePrisonersDilemma(i, cur);
                  cd = 16 * ENCOUNTER_SCALE;
                }
              }
            }
          }
          cur = load<i32>(AG_NEXT + (<usize>cur << 2));
        }
      }
    }
  }

  let vx: f32 = load<f32>(AG_VX + (u << 2));
  let vy: f32 = load<f32>(AG_VY + (u << 2));
  let state: u8 = STATE_ROAM;
  const onRoad = curTile == TILE_ROAD || curTile == TILE_STREET;
  const rCond = onRoad ? <i32>load<u8>(ROAD_COND + tileIdx) : 0;
  const roadMult: f32 = onRoad ? (rCond >= 200 ? 1.45 : 1.28) : 1.0;
  const baseSpd = cfg(CFG_HUMAN_SPEED) * (onRoad ? roadMult : (curTile == TILE_FOREST || curTile == TILE_SWAMP ? 0.8 : (curTile == TILE_TREE ? 0.6 : 1.0)));
  const spd = isChild ? baseSpd * 0.72 : baseSpd;

  let homeBase: i16 = load<i16>(AG_HOME_BASE + (u << 1));
  if (soc == SOC_GROUP && <i32>grp < MAX_GROUPS) {
    homeBase = load<i16>(GRP_BASE + (<usize>grp << 1));
    store<i16>(AG_HOME_BASE + (u << 1), homeBase);
  } else if (soc == SOC_SOLO && homeBase >= 0) {
    const hb = <i32>homeBase;
    if (hb >= MAX_BASES || load<u8>(BASE_KIND + <usize>hb) == BASE_NONE || load<i32>(BASE_OWNER + (<usize>hb << 2)) != i) {
      homeBase = -1;
      store<i16>(AG_HOME_BASE + (u << 1), -1);
    }
  }

  // Scavenge abandoned stashes or raid others' stashes/bases
  if (!isChild && ((tick + i) & 15) == 0 && randF() < RATE_SCALE) {
    const cIdx = (ty >> 2) * hashW + (tx >> 2);
    if (cIdx >= 0 && cIdx < hashN) {
      const cb = <i32>load<i16>(BASE_CELL + (<usize>cIdx << 1));
      if (cb >= 0 && cb != <i32>homeBase) {
        const ucb = <usize>cb;
        const bKind = load<u8>(BASE_KIND + ucb);
        if (bKind != BASE_NONE) {
          const bdx = <i32>load<u16>(BASE_X + (ucb << 1)) - tx;
          const bdy = <i32>load<u16>(BASE_Y + (ucb << 1)) - ty;
          if (bdx * bdx + bdy * bdy <= 4) {
            const owner = load<i32>(BASE_OWNER + (ucb << 2));
            const isAband = owner < 0;
            const strat = load<u8>(AG_PD_STRATEGY + u);
            const canRaid = sub == ARCH_RAIDER || strat == STRAT_OPPORTUNIST || hunger < 30;
            const discovered = isAband || (canRaid && (bKind == BASE_STASH ? (randU32() & 7) == 0 : (randU32() & 1) == 0));
            if (discovered) {
              const bf = <i32>load<u16>(BASE_FOOD + (ucb << 1));
              const bw = <i32>load<u16>(BASE_WATER + (ucb << 1));
              const bg = <i32>load<u16>(BASE_GEAR + (ucb << 1));
              const bm = <i32>load<u16>(BASE_MATS + (ucb << 1));
              const maxTake = isAband ? 3 : 2;
              if (bf > 0 && food < 12) {
                const tf = bf > maxTake ? maxTake : bf;
                store<u16>(BASE_FOOD + (ucb << 1), <u16>(bf - tf));
                food += tf;
              }
              if (bw > 0 && water < 12) {
                const tw = bw > maxTake ? maxTake : bw;
                store<u16>(BASE_WATER + (ucb << 1), <u16>(bw - tw));
                water += tw;
              }
              if (bg > 0 && gear < 95) {
                const maxG = isAband ? 10 : 8;
                const tg = bg > maxG ? maxG : bg;
                store<u16>(BASE_GEAR + (ucb << 1), <u16>(bg - tg));
                gear = clampI(gear + tg, 0, 100);
              }
              if (isAband && bm > 0 && mats < 12) {
                const tm = bm > 2 ? 2 : bm;
                store<u16>(BASE_MATS + (ucb << 1), <u16>(bm - tm));
                mats += tm;
              }
            }
          }
        }
      }
    }
  }

  if (nearZ >= 0) {
    const zx = load<f32>(AG_X + (<usize>nearZ << 2));
    const zy = load<f32>(AG_Y + (<usize>nearZ << 2));
    const dx = zx - ax;
    const dy = zy - ay;
    const dist = Mathf.sqrt(nearZD2) + 0.001;
    const brave = (<i32>load<u16>(AG_PERSONALITY + (u << 1)) >> 4) & 15;
    const overwhelmed = isChild || (zCount >= 2 + (brave >> 2) && gear < 30) || (zCount >= 4 + (brave >> 2) && gear < 55) || hp < 30;
    if (overwhelmed) {
      state = STATE_FLEE;
      if (prevState != STATE_FLEE || ((tick + i) & 7) == 0) {
        const fvx = -(dx / dist) * spd * 1.15;
        const fvy = -(dy / dist) * spd * 1.15;
        if (prevState != STATE_FLEE || isPassable(tileAt(<i32>clampF(ax + fvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + fvy, 1.0, <f32>(gridH - 2))))) {
          vx = fvx;
          vy = fvy;
        }
      }
    } else {
      state = STATE_FIGHT;
      const range: f32 = 2.0 + <f32>gear * 0.06;
      if (dist <= range) {
        if (cd == 0 && randF() < STRIKE_CHANCE) {
          const dmg = 24 + ((gear * 3) >> 2);
          const zHp = <i32>load<u8>(AG_HP + <usize>nearZ) - dmg;
          if (zHp <= 0) {
            store<u8>(AG_KIND + <usize>nearZ, KIND_DEAD);
            addStat(ST_ZKILLS, 1);
            deed(i, DEED_PUT_DOWN);
            if (soc == SOC_SOCIETY && prevState == STATE_GUARD && <i32>load<u8>(FACTION_CLAIM + <usize>(ty * gridW + tx)) == <i32>grp + 1) {
              deed(i, DEED_DEFEND); // a guard put a Hatless down inside its own faction's claim
            }
            if (soc == SOC_SOCIETY) {
              const fkPtr = FAC_KILLS + (<usize>grp << 2);
              store<u32>(fkPtr, load<u32>(fkPtr) + 1);
            }
          } else {
            store<u8>(AG_HP + <usize>nearZ, <u8>zHp);
          }
          cd = 6;
          addScent(tx, ty, <i32>((gear > 30 ? 46.0 : 18.0) * cfg(CFG_HORDE_HEARING)));
        }
        vx = 0.0; vy = 0.0;
      } else {
        vx = (dx / dist) * spd * 0.85;
        vy = (dy / dist) * spd * 0.85;
      }
    }
  } else if (((tick + i) & 1) == 1 && prevState == STATE_FLEE && (vx != 0.0 || vy != 0.0)) {
    state = STATE_FLEE;
  } else if (nearCaravan >= 0) {
    state = STATE_RAID;
    const cx = load<f32>(AG_X + (<usize>nearCaravan << 2));
    const cy = load<f32>(AG_Y + (<usize>nearCaravan << 2));
    const dx = cx - ax;
    const dy = cy - ay;
    const dist = Mathf.sqrt(nearCaravanD2) + 0.001;
    if (dist <= 2.2) {
      if (cd == 0) {
        const dmg = 24 + (gear >> 2);
        const cHp = <i32>load<u8>(AG_HP + <usize>nearCaravan) - dmg;
        if (cHp <= 0) {
          store<u8>(AG_KIND + <usize>nearCaravan, KIND_DEAD);
          addStat(ST_DEATHS, 1);
          addStat(ST_CARAVANS_AMBUSHED, 1);
          food = clampI(food + 4, 0, 25);
          water = clampI(water + 4, 0, 25);
          gear = clampI(gear + 12, 0, 100);
          pushEvent(EVT_CARAVAN_AMBUSH, <i32>load<u16>(AG_GROUP + (<usize>nearCaravan << 1)), (tx << 11) | ty);
        } else {
          store<u8>(AG_HP + <usize>nearCaravan, <u8>cHp);
        }
        cd = 8 * FIGHT_COOLDOWN_SCALE;
      }
      vx = 0.0; vy = 0.0;
    } else {
      vx = (dx / dist) * spd * 1.1;
      vy = (dy / dist) * spd * 1.1;
    }
  } else if (nearEnemyHuman >= 0) {
    state = STATE_FIGHT;
    const ex = load<f32>(AG_X + (<usize>nearEnemyHuman << 2));
    const ey = load<f32>(AG_Y + (<usize>nearEnemyHuman << 2));
    const dx = ex - ax;
    const dy = ey - ay;
    const dist = Mathf.sqrt(nearEnemyD2) + 0.001;
    if (dist <= 2.2) {
      if (cd == 0) {
        const dmg = 18 + (gear >> 2);
        const eHp = <i32>load<u8>(AG_HP + <usize>nearEnemyHuman) - dmg;
        if (eHp <= 0) {
          store<u8>(AG_KIND + <usize>nearEnemyHuman, KIND_DEAD);
          addStat(ST_DEATHS, 1);
          addStat(ST_BATTLES_WON, 1);
        } else {
          store<u8>(AG_HP + <usize>nearEnemyHuman, <u8>eHp);
        }
        cd = 8 * FIGHT_COOLDOWN_SCALE;
      }
      vx = 0.0; vy = 0.0;
    } else {
      vx = (dx / dist) * spd * 0.95;
      vy = (dy / dist) * spd * 0.95;
    }
  } else if (soc == SOC_SOCIETY && <i32>missionFac < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>missionFac) != 0 && (prevState == STATE_TRADE || prevState == STATE_RAID || prevState == STATE_GUARD)) {
    const mx = <f32>load<u16>(FAC_X + (<usize>missionFac << 1));
    const my = <f32>load<u16>(FAC_Y + (<usize>missionFac << 1));
    const dxM = mx - ax;
    const dyM = my - ay;
    const dM2 = dxM * dxM + dyM * dyM;
    if (prevState == STATE_TRADE) {
      state = STATE_TRADE;
      if (dM2 <= 36.0) {
        const radioBonus: f32 = 1.0 + <f32>load<u8>(FAC_IND_RADIO + <usize>grp) * 0.15;
        const repA = load<u8>(FAC_REPUBLIC + <usize>grp);
        const repB = load<u8>(FAC_REPUBLIC + <usize>missionFac);
        const sameRep = repA < <u8>MAX_REPUBLICS && repA == repB;
        const wGain: f32 = (sameRep ? 28.0 : 18.0) * radioBonus;
        store<f32>(FAC_WEALTH + (<usize>grp << 2), load<f32>(FAC_WEALTH + (<usize>grp << 2)) + wGain);
        store<f32>(FAC_WEALTH + (<usize>missionFac << 2), load<f32>(FAC_WEALTH + (<usize>missionFac << 2)) + wGain);
        store<u32>(FAC_TRADE_VOL + (<usize>grp << 2), load<u32>(FAC_TRADE_VOL + (<usize>grp << 2)) + 25);
        store<u32>(FAC_TRADE_VOL + (<usize>missionFac << 2), load<u32>(FAC_TRADE_VOL + (<usize>missionFac << 2)) + 25);
        addStat(ST_TRADE_VOL, 25);
        addStat(ST_CARAVANS_COMPLETED, 1);
        if ((randU32() & 3) == 0) pushEvent(EVT_CARAVAN, <i32>grp, <i32>missionFac);
        store<u8>(AG_MISSION_FAC + u, 255);
        state = STATE_RETURN;
      } else if (((tick + i) & 7) == 0 || (vx == 0.0 && vy == 0.0)) {
        const d = Mathf.sqrt(dM2) + 0.001;
        const tvx = (dxM / d) * spd;
        const tvy = (dyM / d) * spd;
        if (isPassable(tileAt(<i32>clampF(ax + tvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + tvy, 1.0, <f32>(gridH - 2))))) {
          vx = tvx; vy = tvy;
        }
      }
    } else if (prevState == STATE_RAID) {
      state = STATE_RAID;
      if (dM2 <= 64.0) {
        store<u8>(FAC_UNDER_SIEGE + <usize>missionFac, 40);
        if (cd == 0) {
          const ew = load<f32>(FAC_WEALTH + (<usize>missionFac << 2));
          if (ew > 10.0) {
            store<f32>(FAC_WEALTH + (<usize>missionFac << 2), ew - 10.0);
            store<f32>(FAC_WEALTH + (<usize>grp << 2), load<f32>(FAC_WEALTH + (<usize>grp << 2)) + 10.0);
          }
          cd = 20;
        }
        if (dM2 <= 9.0) {
          store<u8>(AG_MISSION_FAC + u, 255);
          state = STATE_RETURN;
        }
      }
      if (state == STATE_RAID && (((tick + i) & 7) == 0 || (vx == 0.0 && vy == 0.0))) {
        const d = Mathf.sqrt(dM2) + 0.001;
        const rvx = (dxM / d) * spd * 1.05;
        const rvy = (dyM / d) * spd * 1.05;
        if (isPassable(tileAt(<i32>clampF(ax + rvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + rvy, 1.0, <f32>(gridH - 2))))) {
          vx = rvx; vy = rvy;
        }
      }
    } else {
      // Allied reinforcement defending missionFac
      if (load<u8>(FAC_UNDER_SIEGE + <usize>missionFac) == 0) {
        store<u8>(AG_MISSION_FAC + u, 255);
        state = STATE_RETURN;
      } else {
        state = STATE_GUARD;
        if (dM2 > 36.0 && (((tick + i) & 7) == 0 || (vx == 0.0 && vy == 0.0))) {
          const d = Mathf.sqrt(dM2) + 0.001;
          const gvx = (dxM / d) * spd * 1.05;
          const gvy = (dyM / d) * spd * 1.05;
          if (isPassable(tileAt(<i32>clampF(ax + gvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + gvy, 1.0, <f32>(gridH - 2))))) {
            vx = gvx; vy = gvy;
          }
        }
      }
    }
  } else if (isChild) {
    // Children stay near their society or home base and draw rations when hungry/thirsty
    if (soc == SOC_SOCIETY && <i32>grp < MAX_FACTIONS) {
      const fx = <f32>load<u16>(FAC_X + (<usize>grp << 1));
      const fy = <f32>load<u16>(FAC_Y + (<usize>grp << 1));
      const dxH = fx - ax;
      const dyH = fy - ay;
      const dH2 = dxH * dxH + dyH * dyH;
      if (dH2 > 64.0) {
        state = STATE_RETURN;
        const d = Mathf.sqrt(dH2) + 0.001;
        vx = (dxH / d) * spd;
        vy = (dyH / d) * spd;
      } else {
        state = STATE_ROAM;
        if (dH2 <= 36.0 && (hunger < 45 || thirst < 45)) {
          const fp = FAC_FOOD + (<usize>grp << 2);
          const wp = FAC_WATER + (<usize>grp << 2);
          if (hunger < 45 && food == 0 && load<f32>(fp) >= 1.0) {
            store<f32>(fp, load<f32>(fp) - 1.0);
            food += 1;
          }
          if (thirst < 45 && water == 0 && load<f32>(wp) >= 1.0) {
            store<f32>(wp, load<f32>(wp) - 1.0);
            water += 1;
          }
        }
      }
    } else if (homeBase >= 0 && <i32>homeBase < MAX_BASES && load<u8>(BASE_KIND + <usize>homeBase) != BASE_NONE) {
      const ub = <usize>homeBase;
      const bx = <f32>load<u16>(BASE_X + (ub << 1));
      const by = <f32>load<u16>(BASE_Y + (ub << 1));
      const dxH = bx - ax;
      const dyH = by - ay;
      const dH2 = dxH * dxH + dyH * dyH;
      if (dH2 > 64.0) {
        state = STATE_RETURN;
        const d = Mathf.sqrt(dH2) + 0.001;
        vx = (dxH / d) * spd;
        vy = (dyH / d) * spd;
      } else {
        state = STATE_ROAM;
        if (dH2 <= 36.0 && (hunger < 45 || thirst < 45)) {
          const bf = <i32>load<u16>(BASE_FOOD + (ub << 1));
          const bw = <i32>load<u16>(BASE_WATER + (ub << 1));
          if (hunger < 45 && food == 0 && bf > 0) {
            store<u16>(BASE_FOOD + (ub << 1), <u16>(bf - 1));
            food += 1;
          }
          if (thirst < 45 && water == 0 && bw > 0) {
            store<u16>(BASE_WATER + (ub << 1), <u16>(bw - 1));
            water += 1;
          }
        }
      }
    } else {
      state = STATE_ROAM;
    }
  } else if (nearPrey >= 0) {
    state = STATE_HUNT;
    const px = load<f32>(AG_X + (<usize>nearPrey << 2));
    const py = load<f32>(AG_Y + (<usize>nearPrey << 2));
    const dx = px - ax;
    const dy = py - ay;
    const dist = Mathf.sqrt(nearPreyD2) + 0.001;
    if (dist <= 2.2) {
      if (cd == 0) {
        const aHp = <i32>load<u8>(AG_HP + <usize>nearPrey) - (18 + (gear >> 2));
        if (aHp <= 0) {
          store<u8>(AG_KIND + <usize>nearPrey, KIND_DEAD);
          addStat(ST_ANIMALS, -1);
          food = clampI(food + 5, 0, 25);
        } else {
          store<u8>(AG_HP + <usize>nearPrey, <u8>aHp);
        }
        cd = 8;
      }
      vx = 0.0; vy = 0.0;
    } else if (prevState != STATE_HUNT || ((tick + i) & 3) == 0) {
      const hvx = (dx / dist) * spd;
      const hvy = (dy / dist) * spd;
      if (prevState != STATE_HUNT || isPassable(tileAt(<i32>clampF(ax + hvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + hvy, 1.0, <f32>(gridH - 2))))) {
        vx = hvx;
        vy = hvy;
      }
    }
  } else if (soc == SOC_SOCIETY) {
    const fx = <f32>load<u16>(FAC_X + (<usize>grp << 1));
    const fy = <f32>load<u16>(FAC_Y + (<usize>grp << 1));
    const dxH = fx - ax;
    const dyH = fy - ay;
    const dH2 = dxH * dxH + dyH * dyH;
    if (((food >= 4 || water >= 4) && dH2 > 25.0) || dH2 > 1600.0) {
      state = STATE_RETURN;
      if (prevState != STATE_RETURN || ((tick + i) & 15) == 0) {
        const d = Mathf.sqrt(dH2) + 0.001;
        const rvx = (dxH / d) * spd;
        const rvy = (dyH / d) * spd;
        if (prevState != STATE_RETURN || isPassable(tileAt(<i32>clampF(ax + rvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + rvy, 1.0, <f32>(gridH - 2))))) {
          vx = rvx;
          vy = rvy;
        }
      }
    } else if (dH2 <= 25.0) {
      if (food > 2 || water > 2 || mats > 0) deed(i, DEED_GIVE);
      if (food > 1) {
        const dep = food - 1; food = 1;
        const p = FAC_FOOD + (<usize>grp << 2);
        store<f32>(p, load<f32>(p) + <f32>(dep * 3));
      }
      if (water > 1) {
        const depW = water - 1; water = 1;
        const pW = FAC_WATER + (<usize>grp << 2);
        store<f32>(pW, load<f32>(pW) + <f32>(depW * 3));
      }
      if (mats > 0) {
        const pM = FAC_MATS + (<usize>grp << 2);
        store<f32>(pM, load<f32>(pM) + 1.0 + <f32>mats);
        mats = 0;
      }
      // Basic survival industry benefits at settlement hub
      const indW = <i32>load<u8>(FAC_IND_WATER + <usize>grp);
      const indShop = <i32>load<u8>(FAC_IND_WORKSHOP + <usize>grp);
      const indClin = <i32>load<u8>(FAC_IND_CLINIC + <usize>grp);
      if (indW > 0 && water < 3) water = 3;
      if (indShop > 0 && gear < 45 + indShop * 10) gear = clampI(gear + 4, 0, 100);
      if (indClin > 0) {
        if (inf > 0) { inf = 0; store<u8>(AG_INFECTION + u, 0); }
        if (hp < 100) hp = clampI(hp + 10, 0, 100);
        if (meds < 2 && (randU32() & 7) == 0) meds++;
      }
      state = STATE_GUARD;
    } else if (sub == ARCH_SCAVENGER || hunger < 65 || thirst < 65) {
      state = workState(<i32>grp, i, STATE_SCAVENGE, STATE_GUARD);
    } else {
      state = workState(<i32>grp, i, STATE_GUARD, STATE_SCAVENGE);
    }
  } else if (soc == SOC_GROUP) {
    // Small group non-city base logic
    if (homeBase < 0 && zCount == 0 && (tick + i) % 30 == 0 && randF() < RATE_SCALE && (mats >= 1 || food >= 4) && isNonCityBaseTile(tx, ty)) {
      const depF = food > 2 ? food - 2 : 0;
      const depW = water > 2 ? water - 2 : 0;
      const b = createBase(BASE_GROUP_BASE, tx, ty, <i32>grp, depF, depW, 0, mats);
      if (b >= 0) {
        food -= depF;
        water -= depW;
        mats = 0;
        homeBase = <i16>b;
        store<i16>(GRP_BASE + (<usize>grp << 1), homeBase);
        store<i16>(AG_HOME_BASE + (u << 1), homeBase);
        pushEvent(EVT_BASE_BUILT, <i32>BASE_GROUP_BASE, (tx << 11) | ty);
      }
    }
    if (homeBase >= 0 && <i32>homeBase < MAX_BASES && load<u8>(BASE_KIND + <usize>homeBase) != BASE_NONE) {
      const ub = <usize>homeBase;
      const bx = <f32>load<u16>(BASE_X + (ub << 1));
      const by = <f32>load<u16>(BASE_Y + (ub << 1));
      const dxB = bx - ax;
      const dyB = by - ay;
      const dB2 = dxB * dxB + dyB * dyB;
      const bFood = <i32>load<u16>(BASE_FOOD + (ub << 1));
      const bWater = <i32>load<u16>(BASE_WATER + (ub << 1));
      const bGear = <i32>load<u16>(BASE_GEAR + (ub << 1));
      const bMats = <i32>load<u16>(BASE_MATS + (ub << 1));
      const hasSurplus = food >= 5 || water >= 5 || mats >= 2;
      const needsResupply = (food <= 1 && bFood > 0) || (water <= 1 && bWater > 0);
      if ((hasSurplus || needsResupply) && dB2 > 16.0) {
        state = STATE_RETURN;
        const d = Mathf.sqrt(dB2) + 0.001;
        vx = (dxB / d) * spd;
        vy = (dyB / d) * spd;
      } else if (dB2 <= 16.0) {
        if (food > 2 && bFood < 120) {
          const dep = clampI(food - 2, 0, 120 - bFood);
          food -= dep;
          store<u16>(BASE_FOOD + (ub << 1), <u16>(bFood + dep));
          deed(i, DEED_GIVE);
        } else if (food <= 1 && bFood > 0) {
          const take = bFood > 2 ? 2 : bFood;
          food += take;
          store<u16>(BASE_FOOD + (ub << 1), <u16>(bFood - take));
          deed(i, DEED_TAKE);
        }
        if (water > 2 && bWater < 120) {
          const depW = clampI(water - 2, 0, 120 - bWater);
          water -= depW;
          store<u16>(BASE_WATER + (ub << 1), <u16>(bWater + depW));
          deed(i, DEED_GIVE);
        } else if (water <= 1 && bWater > 0) {
          const takeW = bWater > 2 ? 2 : bWater;
          water += takeW;
          store<u16>(BASE_WATER + (ub << 1), <u16>(bWater - takeW));
          deed(i, DEED_TAKE);
        }
        if (gear > 45 && bGear < 150) {
          const depG = clampI(gear - 45, 0, 150 - bGear);
          gear -= depG;
          store<u16>(BASE_GEAR + (ub << 1), <u16>(bGear + depG));
        } else if (gear < 20 && bGear > 0) {
          const takeG = bGear > 15 ? 15 : bGear;
          gear = clampI(gear + takeG, 0, 100);
          store<u16>(BASE_GEAR + (ub << 1), <u16>(bGear - takeG));
        }
        if (mats > 0 && bMats < 80) {
          const depM = clampI(mats, 0, 80 - bMats);
          mats -= depM;
          store<u16>(BASE_MATS + (ub << 1), <u16>(bMats + depM));
        }
        hp = clampI(hp + 3, 0, 100);
        state = STATE_GUARD;
      } else {
        state = STATE_SCAVENGE;
      }
    }
    if (homeBase < 0) {
      const gx = <f32>load<u16>(GRP_X + (<usize>grp << 1));
      const gy = <f32>load<u16>(GRP_Y + (<usize>grp << 1));
      const dxG = gx - ax;
      const dyG = gy - ay;
      const dG2 = dxG * dxG + dyG * dyG;
      if (dG2 > 81.0) {
        state = STATE_RETURN;
        if (prevState != STATE_RETURN || ((tick + i) & 15) == 0) {
          const d = Mathf.sqrt(dG2) + 0.001;
          const rvx = (dxG / d) * spd * 0.95;
          const rvy = (dyG / d) * spd * 0.95;
          if (prevState != STATE_RETURN || isPassable(tileAt(<i32>clampF(ax + rvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + rvy, 1.0, <f32>(gridH - 2))))) {
            vx = rvx;
            vy = rvy;
          }
        }
      } else {
        state = STATE_SCAVENGE;
      }
    }
    if ((tick + i) % 64 == 0 && randF() < RATE_SCALE && zCount == 0 && curTile != TILE_CITY) {
      tryFoundSociety(i, tx, ty);
    }
  } else {
    // Solo survivor stashes & hideouts (non-city)
    if (homeBase < 0 && zCount == 0 && (tick + i) % 40 == 0 && randF() < RATE_SCALE && (food >= 4 || water >= 4 || gear >= 30) && isNonCityBaseTile(tx, ty)) {
      const chance = (curTile == TILE_FOREST || curTile == TILE_TREE || curTile == TILE_HILL) ? 75 : 30;
      if (randInt(100) < chance) {
        const depF = food > 2 ? food - 2 : 0;
        const depW = water > 2 ? water - 2 : 0;
        const depG = gear > 40 ? 10 : 0;
        const b = createBase(BASE_STASH, tx, ty, i, depF, depW, depG, mats);
        if (b >= 0) {
          food -= depF;
          water -= depW;
          gear -= depG;
          mats = 0;
          homeBase = <i16>b;
          store<i16>(AG_HOME_BASE + (u << 1), homeBase);
          pushEvent(EVT_BASE_BUILT, <i32>BASE_STASH, (tx << 11) | ty);
        }
      }
    }
    if (homeBase >= 0) {
      const ub = <usize>homeBase;
      const bKind = load<u8>(BASE_KIND + ub);
      const bx = <f32>load<u16>(BASE_X + (ub << 1));
      const by = <f32>load<u16>(BASE_Y + (ub << 1));
      const dxB = bx - ax;
      const dyB = by - ay;
      const dB2 = dxB * dxB + dyB * dyB;
      const bFood = <i32>load<u16>(BASE_FOOD + (ub << 1));
      const bWater = <i32>load<u16>(BASE_WATER + (ub << 1));
      const bGear = <i32>load<u16>(BASE_GEAR + (ub << 1));
      let bMats = <i32>load<u16>(BASE_MATS + (ub << 1));
      const hasSurplus = food >= 6 || water >= 6 || mats >= 2;
      const needsResupply = (food <= 1 && bFood > 0) || (water <= 1 && bWater > 0);
      if ((hasSurplus || needsResupply) && dB2 > 9.0) {
        state = STATE_RETURN;
        const d = Mathf.sqrt(dB2) + 0.001;
        vx = (dxB / d) * spd;
        vy = (dyB / d) * spd;
      } else if (dB2 <= 9.0) {
        const capF = bKind == BASE_SOLO_BASE ? 45 : 25;
        const capW = bKind == BASE_SOLO_BASE ? 45 : 25;
        const capG = bKind == BASE_SOLO_BASE ? 100 : 60;
        const capM = bKind == BASE_SOLO_BASE ? 30 : 15;
        if (food > 2 && bFood < capF) {
          const dep = clampI(food - 2, 0, capF - bFood);
          food -= dep;
          store<u16>(BASE_FOOD + (ub << 1), <u16>(bFood + dep));
          deed(i, DEED_GIVE);
        } else if (food <= 1 && bFood > 0) {
          const take = bFood > 2 ? 2 : bFood;
          food += take;
          store<u16>(BASE_FOOD + (ub << 1), <u16>(bFood - take));
          deed(i, DEED_TAKE);
        }
        if (water > 2 && bWater < capW) {
          const depW = clampI(water - 2, 0, capW - bWater);
          water -= depW;
          store<u16>(BASE_WATER + (ub << 1), <u16>(bWater + depW));
          deed(i, DEED_GIVE);
        } else if (water <= 1 && bWater > 0) {
          const takeW = bWater > 2 ? 2 : bWater;
          water += takeW;
          store<u16>(BASE_WATER + (ub << 1), <u16>(bWater - takeW));
          deed(i, DEED_TAKE);
        }
        if (gear > 45 && bGear < capG) {
          const depG = clampI(gear - 45, 0, capG - bGear);
          gear -= depG;
          store<u16>(BASE_GEAR + (ub << 1), <u16>(bGear + depG));
        }
        if (mats > 0 && bMats < capM) {
          const depM = clampI(mats, 0, capM - bMats);
          mats -= depM;
          bMats += depM;
          store<u16>(BASE_MATS + (ub << 1), <u16>bMats);
        }
        if (bKind == BASE_STASH && (mats >= 2 || bMats >= 3)) {
          if (mats >= 2) mats -= 2;
          else { bMats -= 2; store<u16>(BASE_MATS + (ub << 1), <u16>bMats); }
          store<u8>(BASE_KIND + ub, BASE_SOLO_BASE);
          store<u8>(BASE_HP + ub, 75);
          pushEvent(EVT_BASE_BUILT, <i32>BASE_SOLO_BASE, (<i32>bx << 11) | <i32>by);
        } else if (bKind == BASE_SOLO_BASE) {
          hp = clampI(hp + 2, 0, 100);
        }
        state = STATE_GUARD;
      } else {
        state = STATE_SCAVENGE;
      }
    } else {
      state = STATE_SCAVENGE;
    }
    if ((tick + i) % 100 == 0 && randF() < RATE_SCALE && zCount == 0 && curTile != TILE_CITY) {
      tryFoundSociety(i, tx, ty);
    }
    if (sub == ARCH_RAIDER && cd == 0 && cfg(CFG_WEALTH_BANDITRY) > 0.01) {
      for (let f = 0; f < MAX_FACTIONS; f++) {
        const uf = <usize>f;
        if (load<u8>(FAC_ACTIVE + uf) == 0) continue;
        const w = load<f32>(FAC_WEALTH + (uf << 2));
        if (w <= 60.0) continue;
        const fx = <f32>load<u16>(FAC_X + (uf << 1));
        const fy = <f32>load<u16>(FAC_Y + (uf << 1));
        const dxF = fx - ax;
        const dyF = fy - ay;
        if (dxF * dxF + dyF * dyF <= 25.0) {
          const steal: f32 = w >= 15.0 ? 15.0 : w;
          store<f32>(FAC_WEALTH + (uf << 2), w - steal);
          food = clampI(food + 2, 0, 25);
          gear = clampI(gear + 4, 0, 100);
          cd = 24;
          state = STATE_RAID;
          break;
        }
      }
    }
  }

  // Faction orders (policy.ts): an agent with an order walks to its target unless a Hatless is close.
  const ordX = orderTargetX(i);
  if (ordX >= 0 && nearZ < 0) {
    const odx = <f32>ordX - ax;
    const ody = <f32>orderTargetY(i) - ay;
    const od = Mathf.sqrt(odx * odx + ody * ody) + 0.001;
    if (od > 2.0) {
      vx = (odx / od) * spd * 0.95;
      vy = (ody / od) * spd * 0.95;
      state = STATE_RETURN;
    } else {
      vx = 0.0; vy = 0.0;
      state = STATE_GUARD;
    }
  }

  // Roam / Scavenge steering
  if ((ordX < 0 || nearZ >= 0) && ((vx == 0.0 && vy == 0.0) || (tick + i) % 75 == 0)) {
    const tgtX = <f32>load<u16>(AG_TARGET_X + (u << 1));
    const tgtY = <f32>load<u16>(AG_TARGET_Y + (u << 1));
    const dtx = tgtX - ax;
    const dty = tgtY - ay;
    if (dtx * dtx + dty * dty < 9.0 || (tick + i) % 75 == 0) {
      let nx = clampI(tx + randInt(57) - 28, 2, gridW - 3);
      let ny = clampI(ty + randInt(57) - 28, 2, gridH - 3);
      if (soc == SOC_SOCIETY && <i32>grp < MAX_FACTIONS) {
        const fx = <i32>load<u16>(FAC_X + (<usize>grp << 1));
        const fy = <i32>load<u16>(FAC_Y + (<usize>grp << 1));
        const rad = state == STATE_GUARD ? 12 : 28;
        for (let tr = 0; tr < 4; tr++) {
          const cx = clampI(fx + randInt(rad * 2 + 1) - rad, 2, gridW - 3);
          const cy = clampI(fy + randInt(rad * 2 + 1) - rad, 2, gridH - 3);
          if (isPassable(tileAt(cx, cy))) { nx = cx; ny = cy; break; }
        }
      } else if (soc == SOC_GROUP && <i32>grp < MAX_GROUPS) {
        const gx = <i32>load<u16>(GRP_X + (<usize>grp << 1));
        const gy = <i32>load<u16>(GRP_Y + (<usize>grp << 1));
        nx = clampI(gx + randInt(29) - 14, 2, gridW - 3);
        ny = clampI(gy + randInt(29) - 14, 2, gridH - 3);
      } else if (soc == SOC_SOLO && sub == ARCH_RAIDER && cfg(CFG_WEALTH_BANDITRY) > 0.01 && randF() < 0.70) {
        let bestX = -1;
        let bestY = -1;
        let bestW: f32 = 40.0;
        for (let f = 0; f < MAX_FACTIONS; f++) {
          const uf = <usize>f;
          if (load<u8>(FAC_ACTIVE + uf) == 0) continue;
          const fx = <i32>load<u16>(FAC_X + (uf << 1));
          const fy = <i32>load<u16>(FAC_Y + (uf << 1));
          const d2 = (fx - tx) * (fx - tx) + (fy - ty) * (fy - ty);
          const w = load<f32>(FAC_WEALTH + (uf << 2));
          if (d2 < 10000 && w > bestW) { bestW = w; bestX = fx; bestY = fy; }
        }
        if (bestX >= 0) {
          nx = clampI(bestX + randInt(9) - 4, 2, gridW - 3);
          ny = clampI(bestY + randInt(9) - 4, 2, gridH - 3);
        }
      } else if (soc == SOC_SOLO && sub != ARCH_RAIDER && (<i32>load<u16>(AG_PERSONALITY + (u << 1)) & 15) >= 4 && randF() < 0.65) {
        let bestX = -1;
        let bestY = -1;
        let bestD2 = 18225;
        for (let f = 0; f < MAX_FACTIONS; f++) {
          if (load<u8>(FAC_ACTIVE + <usize>f) == 0 || load<u8>(FAC_ETHOS + <usize>f) == ETHOS_RAIDER) continue;
          const maxR2 = load<u8>(FAC_IND_RADIO + <usize>f) > 0 ? 18225 : 8100;
          const fx = <i32>load<u16>(FAC_X + (<usize>f << 1));
          const fy = <i32>load<u16>(FAC_Y + (<usize>f << 1));
          const d2 = (fx - tx) * (fx - tx) + (fy - ty) * (fy - ty);
          if (d2 < maxR2 && d2 < bestD2) { bestD2 = d2; bestX = fx; bestY = fy; }
        }
        if (bestX < 0) {
          bestD2 = 4225;
          for (let g = 0; g < MAX_GROUPS; g++) {
            if (load<u8>(GRP_ACTIVE + <usize>g) == 0 || load<u8>(GRP_KIND + <usize>g) != 1) continue;
            if (load<u16>(GRP_POP + (<usize>g << 1)) >= 14) continue;
            const gx = <i32>load<u16>(GRP_X + (<usize>g << 1));
            const gy = <i32>load<u16>(GRP_Y + (<usize>g << 1));
            const d2 = (gx - tx) * (gx - tx) + (gy - ty) * (gy - ty);
            if (d2 < bestD2) { bestD2 = d2; bestX = gx; bestY = gy; }
          }
        }
        if (bestX >= 0) {
          nx = clampI(bestX + randInt(13) - 6, 2, gridW - 3);
          ny = clampI(bestY + randInt(13) - 6, 2, gridH - 3);
        }
      }
      store<u16>(AG_TARGET_X + (u << 1), <u16>nx);
      store<u16>(AG_TARGET_Y + (u << 1), <u16>ny);
      const d = Mathf.sqrt(<f32>((nx - tx) * (nx - tx) + (ny - ty) * (ny - ty))) + 0.001;
      vx = (<f32>(nx - tx) / d) * spd * 0.85;
      vy = (<f32>(ny - ty) / d) * spd * 0.85;
    } else {
      const d = Mathf.sqrt(dtx * dtx + dty * dty) + 0.001;
      vx = (dtx / d) * spd * 0.85;
      vy = (dty / d) * spd * 0.85;
    }
  }

  if (!isPassable(tileAt(tx, ty))) {
    const land = findNearestPassable(tx, ty);
    if (land >= 0) {
      const lx = land % gridW;
      const ly = land / gridW;
      const dxL = <f32>lx + 0.5 - ax;
      const dyL = <f32>ly + 0.5 - ay;
      const dL = Mathf.sqrt(dxL * dxL + dyL * dyL) + 0.001;
      if (dL <= 1.6) {
        ax = <f32>lx + 0.5;
        ay = <f32>ly + 0.5;
      } else {
        vx = (dxL / dL) * spd * 0.8;
        vy = (dyL / dL) * spd * 0.8;
        ax = clampF(ax + vx, 1.0, <f32>(gridW - 2));
        ay = clampF(ay + vy, 1.0, <f32>(gridH - 2));
      }
    }
  } else if (vx != 0.0 || vy != 0.0) {
    const nx = clampF(ax + vx, 1.0, <f32>(gridW - 2));
    const ny = clampF(ay + vy, 1.0, <f32>(gridH - 2));
    const ntx = <i32>nx;
    const nty = <i32>ny;
    if (isPassable(tileAt(ntx, nty))) {
      ax = nx; ay = ny;
    } else if (isPassable(tileAt(ntx, ty))) {
      ax = nx;
    } else if (isPassable(tileAt(tx, nty))) {
      ay = ny;
    } else {
      // Tangential wall-following instead of 180-degree ping-pong reversal
      const sign: f32 = (i & 1) == 0 ? 1.0 : -1.0;
      const tx1 = -vy * sign;
      const ty1 = vx * sign;
      const t1x = clampF(ax + tx1, 1.0, <f32>(gridW - 2));
      const t1y = clampF(ay + ty1, 1.0, <f32>(gridH - 2));
      const t2x = clampF(ax - tx1, 1.0, <f32>(gridW - 2));
      const t2y = clampF(ay - ty1, 1.0, <f32>(gridH - 2));
      if (isPassable(tileAt(<i32>t1x, <i32>t1y))) {
        vx = tx1; vy = ty1; ax = t1x; ay = t1y;
      } else if (isPassable(tileAt(<i32>t2x, <i32>t2y))) {
        vx = -tx1; vy = -ty1; ax = t2x; ay = t2y;
      } else {
        const ang = randF() * 6.283;
        vx = Mathf.cos(ang) * spd * 0.7;
        vy = Mathf.sin(ang) * spd * 0.7;
      }
      store<u16>(AG_TARGET_X + (u << 1), <u16>clampI(<i32>(ax + vx * 12.0), 2, gridW - 3));
      store<u16>(AG_TARGET_Y + (u << 1), <u16>clampI(<i32>(ay + vy * 12.0), 2, gridH - 3));
    }
  }

  store<f32>(AG_X + (u << 2), ax);
  store<f32>(AG_Y + (u << 2), ay);
  store<f32>(AG_VX + (u << 2), vx);
  store<f32>(AG_VY + (u << 2), vy);
  store<u8>(AG_HP + u, <u8>hp);
  store<u8>(AG_HUNGER + u, <u8>hunger);
  store<u8>(AG_THIRST + u, <u8>thirst);
  store<u8>(AG_INV_FOOD + u, <u8>food);
  store<u8>(AG_INV_WATER + u, <u8>water);
  store<u8>(AG_INV_GEAR + u, <u8>gear);
  store<u8>(AG_INV_MEDS + u, <u8>meds);
  store<u8>(AG_INV_MATS + u, <u8>mats);
  store<u8>(AG_STATE + u, state);
  store<u8>(AG_COOLDOWN + u, <u8>cd);
}

function stepZombie(i: i32, tick: i32): void {
  const u = <usize>i;
  if (ctrlOf(i) != 0) return; // near-tier Hatless: the host steers it; death comes from the host through hp
  let ax = load<f32>(AG_X + (u << 2));
  let ay = load<f32>(AG_Y + (u << 2));
  const sub = load<u8>(AG_SUBKIND + u);
  let cd = <i32>load<u8>(AG_COOLDOWN + u);
  if (cd > 0) cd--;

  const tx = clampI(<i32>ax, 0, gridW - 1);
  const ty = clampI(<i32>ay, 0, gridH - 1);

  let nearPrey = -1;
  let nearD2: f32 = 169.0;
  let nearScore: f32 = 269.0;
  let packLeader = -1;
  let nearLeaderD2: f32 = 144.0;

  if (((tick + i) & 1) == 0 && (load<u8>(AG_STATE + u) == STATE_CHASE || randF() < ZOMBIE_DETECT)) {
    const bx = tx >> 2;
    const by = ty >> 2;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = by + dy;
      if (ny < 0 || ny >= hashH) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = bx + dx;
        if (nx < 0 || nx >= hashW) continue;
        let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
        let guard = 0;
        while (cur >= 0 && guard < 16) {
          guard++;
          const k = load<u8>(AG_KIND + <usize>cur);
          if (k == KIND_HUMAN || k == KIND_ANIMAL) {
            const ox = load<f32>(AG_X + (<usize>cur << 2)) - ax;
            const oy = load<f32>(AG_Y + (<usize>cur << 2)) - ay;
            const d2 = ox * ox + oy * oy;
            if (k == KIND_HUMAN || d2 < 12.25) {
              const score = d2 + (k == KIND_ANIMAL ? 150.0 : 0.0);
              if (score < nearScore) { nearScore = score; nearD2 = d2; nearPrey = cur; }
            }
          } else if (k == KIND_ZOMBIE && cur != i && load<u8>(AG_SUBKIND + <usize>cur) == ZOM_ALPHA) {
            const ox = load<f32>(AG_X + (<usize>cur << 2)) - ax;
            const oy = load<f32>(AG_Y + (<usize>cur << 2)) - ay;
            const d2 = ox * ox + oy * oy;
            if (d2 < nearLeaderD2) {
              nearLeaderD2 = d2;
              packLeader = cur;
            }
          }
          cur = load<i32>(AG_NEXT + (<usize>cur << 2));
        }
      }
    }
  }

  const seaNow = currentSeason(tick);
  const zSeaMult: f32 = (seaNow == 3 && cfg(CFG_SEASONS) > 0.01) ? 0.85 : 1.0;
  const spd = cfg(CFG_ZOMBIE_SPEED) * zSeaMult * (sub == ZOM_RUNNER ? 1.35 : (sub == ZOM_ALPHA ? 1.15 : 0.9));
  let vx: f32 = load<f32>(AG_VX + (u << 2));
  let vy: f32 = load<f32>(AG_VY + (u << 2));
  let state: u8 = STATE_SHAMBLE;

  if (nearPrey >= 0) {
    state = STATE_CHASE;
    const px = load<f32>(AG_X + (<usize>nearPrey << 2));
    const py = load<f32>(AG_Y + (<usize>nearPrey << 2));
    const dx = px - ax;
    const dy = py - ay;
    const dist = Mathf.sqrt(nearD2) + 0.001;
    if (dist <= 1.65) {
      if (cd == 0 && randF() < (load<u8>(AG_KIND + <usize>nearPrey) == KIND_ANIMAL ? ANIMAL_BITE_CHANCE : BITE_CHANCE)) {
        const pKind = load<u8>(AG_KIND + <usize>nearPrey);
        const pGear = pKind == KIND_HUMAN ? <i32>load<u8>(AG_INV_GEAR + <usize>nearPrey) : 0;
        const pSoc = pKind == KIND_HUMAN ? <i32>load<u8>(AG_SOCIAL + <usize>nearPrey) : 0;
        const dmg = clampI(15 - (pGear >> 3) - (pSoc > 0 ? 3 : 0), 4, 16);
        const pHp = <i32>load<u8>(AG_HP + <usize>nearPrey) - dmg;
        if (pHp <= 0) {
          if (pKind == KIND_HUMAN && randF() < cfg(CFG_INFECTION_CHANCE) * folkInfectionMul(nearPrey)) {
            store<u8>(AG_KIND + <usize>nearPrey, KIND_ZOMBIE);
            store<u8>(AG_SUBKIND + <usize>nearPrey, ZOM_RUNNER);
            store<u8>(AG_HP + <usize>nearPrey, 90);
            store<u8>(AG_SOCIAL + <usize>nearPrey, SOC_SOLO);
            store<u16>(AG_GROUP + (<usize>nearPrey << 1), 0xFFFF);
            addStat(ST_TURNED, 1);
          } else {
            store<u8>(AG_KIND + <usize>nearPrey, KIND_DEAD);
            addStat(ST_DEATHS, 1);
            if (pKind == KIND_ANIMAL) addStat(ST_ANIMALS, -1);
          }
        } else {
          store<u8>(AG_HP + <usize>nearPrey, <u8>pHp);
          if (pKind == KIND_HUMAN && load<u8>(AG_INFECTION + <usize>nearPrey) == 0 && randF() < cfg(CFG_INFECTION_CHANCE) * 0.40 * folkInfectionMul(nearPrey)) {
            store<u8>(AG_INFECTION + <usize>nearPrey, 1);
          }
        }
        cd = 10;
      }
      vx = 0.0; vy = 0.0;
    } else {
      vx = (dx / dist) * spd;
      vy = (dy / dist) * spd;
    }
  } else if (packLeader >= 0 && sub != ZOM_ALPHA) {
    // Pack cohesion: follow nearest Pack Alpha
    state = STATE_CHASE;
    const lx = load<f32>(AG_X + (<usize>packLeader << 2));
    const ly = load<f32>(AG_Y + (<usize>packLeader << 2));
    const dx = lx - ax;
    const dy = ly - ay;
    const d = Mathf.sqrt(dx * dx + dy * dy) + 0.001;
    if (d > 2.5) {
      vx = (dx / d) * spd * 0.8;
      vy = (dy / d) * spd * 0.8;
    } else {
      vx *= 0.5;
      vy *= 0.5;
    }
    if (load<u8>(AG_SOCIAL + u) == SOC_SOLO) {
      store<u8>(AG_SOCIAL + u, SOC_GROUP);
      store<u16>(AG_GROUP + (u << 1), <u16>(packLeader & 127));
    }
  } else {
    // Follow scent/noise gradient or shamble
    let bestScent = <i32>load<u8>(SCENT_HEAT + <usize>(ty * gridW + tx));
    let sdx = 0;
    let sdy = 0;
    if (tx > 2 && ty > 2 && tx < gridW - 3 && ty < gridH - 3) {
      const sN = <i32>load<u8>(SCENT_HEAT + <usize>((ty - 2) * gridW + tx));
      const sS = <i32>load<u8>(SCENT_HEAT + <usize>((ty + 2) * gridW + tx));
      const sW = <i32>load<u8>(SCENT_HEAT + <usize>(ty * gridW + (tx - 2)));
      const sE = <i32>load<u8>(SCENT_HEAT + <usize>(ty * gridW + (tx + 2)));
      if (sN > bestScent) { bestScent = sN; sdx = 0; sdy = -1; }
      if (sS > bestScent) { bestScent = sS; sdx = 0; sdy = 1; }
      if (sW > bestScent) { bestScent = sW; sdx = -1; sdy = 0; }
      if (sE > bestScent) { bestScent = sE; sdx = 1; sdy = 0; }
    }
    if (sdx != 0 || sdy != 0) {
      state = STATE_CHASE;
      vx = <f32>sdx * spd * 0.85;
      vy = <f32>sdy * spd * 0.85;
    } else if ((vx == 0.0 && vy == 0.0) || (tick + i) % 50 == 0) {
      const ang = randF() * 6.283;
      vx = Mathf.cos(ang) * spd * 0.45;
      vy = Mathf.sin(ang) * spd * 0.45;
    }
  }

  // Citronella: do not step onto a repelled tile. Try a sideways step, else back off (no RNG draw).
  if (vx != 0.0 || vy != 0.0) {
    const rx = <i32>clampF(ax + vx, 1.0, <f32>(gridW - 2));
    const ry = <i32>clampF(ay + vy, 1.0, <f32>(gridH - 2));
    if (repelAt(ry * gridW + rx) > 0) {
      const sign: f32 = (i & 1) == 0 ? 1.0 : -1.0;
      const svx = -vy * sign;
      const svy = vx * sign;
      if (repelAt(<i32>clampF(ay + svy, 1.0, <f32>(gridH - 2)) * gridW + <i32>clampF(ax + svx, 1.0, <f32>(gridW - 2))) > 0) {
        vx = -vx; vy = -vy;
      } else {
        vx = svx; vy = svy;
      }
    }
  }

  if (!isPassable(tileAt(tx, ty))) {
    const land = findNearestPassable(tx, ty);
    if (land >= 0) {
      const lx = land % gridW;
      const ly = land / gridW;
      const dxL = <f32>lx + 0.5 - ax;
      const dyL = <f32>ly + 0.5 - ay;
      const dL = Mathf.sqrt(dxL * dxL + dyL * dyL) + 0.001;
      if (dL <= 1.6) {
        ax = <f32>lx + 0.5;
        ay = <f32>ly + 0.5;
      } else {
        vx = (dxL / dL) * spd * 0.8;
        vy = (dyL / dL) * spd * 0.8;
        ax = clampF(ax + vx, 1.0, <f32>(gridW - 2));
        ay = clampF(ay + vy, 1.0, <f32>(gridH - 2));
      }
    }
  } else if (vx != 0.0 || vy != 0.0) {
    const nx = clampF(ax + vx, 1.0, <f32>(gridW - 2));
    const ny = clampF(ay + vy, 1.0, <f32>(gridH - 2));
    const ntx = <i32>nx;
    const nty = <i32>ny;
    const nt = tileAt(ntx, nty);
    if (isPassable(nt)) {
      ax = nx; ay = ny;
    } else if (nt == TILE_WALL) {
      if ((randU32() & 31) == 0) {
        setTile(ntx, nty, TILE_GRASS);
        const claim = <i32>load<u8>(FACTION_CLAIM + <usize>(nty * gridW + ntx));
        if (claim > 0) pushEvent(EVT_HORDE_BREACH, claim - 1, (ntx << 11) | nty);
      }
    } else if (isPassable(tileAt(ntx, ty))) {
      ax = nx;
    } else if (isPassable(tileAt(tx, nty))) {
      ay = ny;
    } else {
      const sign: f32 = (i & 1) == 0 ? 1.0 : -1.0;
      const tx1 = -vy * sign;
      const ty1 = vx * sign;
      const t1x = clampF(ax + tx1, 1.0, <f32>(gridW - 2));
      const t1y = clampF(ay + ty1, 1.0, <f32>(gridH - 2));
      const t2x = clampF(ax - tx1, 1.0, <f32>(gridW - 2));
      const t2y = clampF(ay - ty1, 1.0, <f32>(gridH - 2));
      if (isPassable(tileAt(<i32>t1x, <i32>t1y))) {
        vx = tx1; vy = ty1; ax = t1x; ay = t1y;
      } else if (isPassable(tileAt(<i32>t2x, <i32>t2y))) {
        vx = -tx1; vy = -ty1; ax = t2x; ay = t2y;
      } else {
        const ang = randF() * 6.283;
        vx = Mathf.cos(ang) * spd * 0.6;
        vy = Mathf.sin(ang) * spd * 0.6;
      }
    }
  }

  // Zombies damage nearby solo hideouts and group bases
  if (((tick + i) & 7) == 0 && randF() < RATE_SCALE) {
    const cIdx = (ty >> 2) * hashW + (tx >> 2);
    if (cIdx >= 0 && cIdx < hashN) {
      const b = <i32>load<i16>(BASE_CELL + (<usize>cIdx << 1));
      if (b >= 0 && b < MAX_BASES) {
        const ub = <usize>b;
        const bKind = load<u8>(BASE_KIND + ub);
        if (bKind >= BASE_SOLO_BASE && bKind != BASE_KIND_SITE) {
          const bdx = <i32>load<u16>(BASE_X + (ub << 1)) - tx;
          const bdy = <i32>load<u16>(BASE_Y + (ub << 1)) - ty;
          if (bdx * bdx + bdy * bdy <= 4) {
            const bhp = <i32>load<u8>(BASE_HP + ub) - 2;
            if (bhp <= 0) destroyBase(b);
            else store<u8>(BASE_HP + ub, <u8>bhp);
          }
        }
      }
    }
  }

  store<f32>(AG_X + (u << 2), ax);
  store<f32>(AG_Y + (u << 2), ay);
  store<f32>(AG_VX + (u << 2), vx);
  store<f32>(AG_VY + (u << 2), vy);
  store<u8>(AG_STATE + u, state);
  store<u8>(AG_COOLDOWN + u, <u8>cd);
}

// Pack hunt: the prey (deer or human) within sight of wolf i that lies nearest
// to the pack centroid (cx, cy). Returns -1 when none. Bounded like the main scan.
function findPackPrey(i: i32, ax: f32, ay: f32, cx: f32, cy: f32): i32 {
  const bx = clampI(<i32>ax, 0, gridW - 1) >> 2;
  const by = clampI(<i32>ay, 0, gridH - 1) >> 2;
  let best = -1;
  let bestD2: f32 = 1.0e9;
  for (let dy = -1; dy <= 1; dy++) {
    const ny = by + dy;
    if (ny < 0 || ny >= hashH) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const nx = bx + dx;
      if (nx < 0 || nx >= hashW) continue;
      let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
      let guard = 0;
      while (cur >= 0 && guard < 10) {
        guard++;
        if (cur != i) {
          const k = load<u8>(AG_KIND + <usize>cur);
          if (k == KIND_HUMAN || (k == KIND_ANIMAL && load<u8>(AG_SUBKIND + <usize>cur) == ANI_DEER)) {
            const px = load<f32>(AG_X + (<usize>cur << 2));
            const py = load<f32>(AG_Y + (<usize>cur << 2));
            const sd2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
            if (sd2 < 64.0) {
              const cd2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
              if (cd2 < bestD2) {
                bestD2 = cd2;
                best = cur;
              }
            }
          }
        }
        cur = load<i32>(AG_NEXT + (<usize>cur << 2));
      }
    }
  }
  return best;
}

function stepAnimal(i: i32, tick: i32): void {
  const u = <usize>i;
  const myTame = <i32>load<u8>(AG_TAME + u);
  let ax = load<f32>(AG_X + (u << 2));
  let ay = load<f32>(AG_Y + (u << 2));
  const sub = load<u8>(AG_SUBKIND + u);
  let hp = <i32>load<u8>(AG_HP + u);
  if (hp <= 0) {
    store<u8>(AG_KIND + u, KIND_DEAD);
    addStat(ST_ANIMALS, -1);
    return;
  }
  if (ctrlOf(i) != 0) return; // near-tier animal: the host steers it

  const tx = clampI(<i32>ax, 0, gridW - 1);
  const ty = clampI(<i32>ay, 0, gridH - 1);
  const spd = cfg(CFG_ANIMAL_SPEED) * (sub == ANI_WOLF ? 1.2 : (sub == ANI_DEER ? 1.15 : 0.9));

  let vx: f32 = load<f32>(AG_VX + (u << 2));
  let vy: f32 = load<f32>(AG_VY + (u << 2));
  const prevState = load<u8>(AG_STATE + u);
  let state: u8 = STATE_GRAZE;

  let nearThreat = -1;
  let nearThreatD2: f32 = 100.0;
  let nearPreyA = -1;
  let nearPreyAD2: f32 = 64.0;
  // Flock sample (up to 8 same-subkind neighbours): deer/boar within 6 tiles, wolves within 10.
  const flockR2: f32 = sub == ANI_WOLF ? 100.0 : 36.0;
  let flockN: i32 = 0;
  let flockX: f32 = 0.0;
  let flockY: f32 = 0.0;
  let flockVX: f32 = 0.0;
  let flockVY: f32 = 0.0;

  if (((tick + i) & 1) == 0) {
    const bx = tx >> 2;
    const by = ty >> 2;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = by + dy;
      if (ny < 0 || ny >= hashH) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = bx + dx;
        if (nx < 0 || nx >= hashW) continue;
        let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
        let guard = 0;
        while (cur >= 0 && guard < 10) {
          guard++;
          if (cur != i) {
            const k = load<u8>(AG_KIND + <usize>cur);
            const sameOwner = myTame != 0 && k == KIND_HUMAN && agentFaction(<usize>cur) == myTame - 1;
            if (!sameOwner && (k == KIND_ZOMBIE || ((sub != ANI_WOLF) && (k == KIND_HUMAN || (k == KIND_ANIMAL && load<u8>(AG_SUBKIND + <usize>cur) == ANI_WOLF))))) {
              const px = load<f32>(AG_X + (<usize>cur << 2));
              const py = load<f32>(AG_Y + (<usize>cur << 2));
              const d2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
              const limit: f32 = k == KIND_ZOMBIE ? 100.0 : 64.0;
              if (d2 < limit && d2 < nearThreatD2) {
                nearThreatD2 = d2;
                nearThreat = cur;
              }
            } else if (sub == ANI_WOLF && ((k == KIND_ANIMAL && load<u8>(AG_SUBKIND + <usize>cur) == ANI_DEER) || k == KIND_HUMAN)) {
              const px = load<f32>(AG_X + (<usize>cur << 2));
              const py = load<f32>(AG_Y + (<usize>cur << 2));
              const d2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
              if (d2 < nearPreyAD2) {
                nearPreyAD2 = d2;
                nearPreyA = cur;
              }
            }
            if (k == KIND_ANIMAL && load<u8>(AG_SUBKIND + <usize>cur) == sub && flockN < 8) {
              const px = load<f32>(AG_X + (<usize>cur << 2));
              const py = load<f32>(AG_Y + (<usize>cur << 2));
              const d2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
              if (d2 < flockR2) {
                flockN++;
                flockX += px;
                flockY += py;
                flockVX += load<f32>(AG_VX + (<usize>cur << 2));
                flockVY += load<f32>(AG_VY + (<usize>cur << 2));
              }
            }
          }
          cur = load<i32>(AG_NEXT + (<usize>cur << 2));
        }
      }
    }
  }

  // Pack hunt: a hunting wolf with pack-mates in range aims at the prey nearest the pack centroid.
  let huntA = nearPreyA;
  let huntD2 = nearPreyAD2;
  if (openWorldBridges && sub == ANI_WOLF && nearPreyA >= 0 && flockN > 0) {
    const pcx = (flockX + ax) / <f32>(flockN + 1);
    const pcy = (flockY + ay) / <f32>(flockN + 1);
    const packPrey = findPackPrey(i, ax, ay, pcx, pcy);
    if (packPrey >= 0) {
      huntA = packPrey;
      const qx = load<f32>(AG_X + (<usize>packPrey << 2)) - ax;
      const qy = load<f32>(AG_Y + (<usize>packPrey << 2)) - ay;
      huntD2 = qx * qx + qy * qy;
    }
  }

  if (nearThreat >= 0) {
    state = STATE_FLEE;
    const txT = load<f32>(AG_X + (<usize>nearThreat << 2));
    const tyT = load<f32>(AG_Y + (<usize>nearThreat << 2));
    const dx = ax - txT;
    const dy = ay - tyT;
    const d = Mathf.sqrt(dx * dx + dy * dy) + 0.001;
    const fvx = (dx / d) * spd * 1.35;
    const fvy = (dy / d) * spd * 1.35;
    if (prevState != STATE_FLEE || ((tick + i) & 7) == 0) {
      if (prevState != STATE_FLEE || isPassable(tileAt(<i32>clampF(ax + fvx, 1.0, <f32>(gridW - 2)), <i32>clampF(ay + fvy, 1.0, <f32>(gridH - 2))))) {
        vx = fvx;
        vy = fvy;
      }
    }
  } else if (((tick + i) & 1) == 1 && prevState == STATE_FLEE && (vx != 0.0 || vy != 0.0)) {
    state = STATE_FLEE;
  } else if (sub == ANI_WOLF && nearPreyA >= 0) {
    state = STATE_HUNT;
    const px = load<f32>(AG_X + (<usize>huntA << 2));
    const py = load<f32>(AG_Y + (<usize>huntA << 2));
    const dx = px - ax;
    const dy = py - ay;
    const d = Mathf.sqrt(huntD2) + 0.001;
    if (d <= 1.6) {
      const tHp = <i32>load<u8>(AG_HP + <usize>huntA) - 10;
      store<u8>(AG_HP + <usize>huntA, <u8>(tHp > 0 ? tHp : 0));
      hp = clampI(hp + 12, 0, 55);
      store<u8>(AG_HP + u, <u8>hp);
    } else {
      vx = (dx / d) * spd;
      vy = (dy / d) * spd;
    }
  } else {
    const curTile = tileAt(tx, ty);
    if (curTile == TILE_FOREST || curTile == TILE_TREE || curTile == TILE_GRASS || curTile == TILE_PARK) {
      if (((tick + i) & 31) == 0 && randF() < RATE_SCALE) {
        const maxHp = sub == ANI_BOAR ? 70 : 55;
        if (hp < maxHp) {
          hp = clampI(hp + 4, 0, maxHp);
          store<u8>(AG_HP + u, <u8>hp);
        }
      }
      if (((tick + i) & 127) == 0 && hp >= 40 && randF() < RATE_SCALE) {
        const cap = clampI(<i32>(cfg(CFG_INIT_ANIMALS) * 1.15), 0, 45000);
        if (cap > 0 && stat(ST_ANIMALS) < cap) {
          const fill = <f32>stat(ST_ANIMALS) / <f32>cap;
          const baseProb: f32 = sub == ANI_WOLF ? 0.10 : 0.25;
          if (randF() < baseProb * (1.2 - fill)) {
            const bxC = clampI(tx + randInt(5) - 2, 1, gridW - 2);
            const byC = clampI(ty + randInt(5) - 2, 1, gridH - 2);
            if (isPassable(tileAt(bxC, byC))) {
              const child = spawnAgent(
                KIND_ANIMAL,
                sub,
                <f32>bxC + randF(),
                <f32>byC + randF(),
                <u8>(sub == ANI_BOAR ? 70 : 50),
                85, 85, 0, 0, 0, 0, 0,
                SOC_SOLO,
                0xFFFF,
                0,
              );
              if (child >= 0) addStat(ST_ANIMALS, 1);
            }
          }
        }
      }
    }
  }

  if (state == STATE_GRAZE && ((vx == 0.0 && vy == 0.0) || (tick + i) % 60 == 0)) {
    const ang = randF() * 6.283;
    vx = Mathf.cos(ang) * spd * 0.55;
    vy = Mathf.sin(ang) * spd * 0.55;
  }

  // Flocking while grazing: cohesion toward the sampled flock mean (weight 0.3);
  // deer and boar also align with the flock's mean velocity (0.2). Wander stays dominant
  // through the speed cap.
  if (openWorldBridges && state == STATE_GRAZE && flockN > 0) {
    const fc: f32 = <f32>flockN;
    const cdx = flockX / fc - ax;
    const cdy = flockY / fc - ay;
    const cdl = Mathf.sqrt(cdx * cdx + cdy * cdy) + 0.001;
    const cw = spd * 0.3 * clampF(cdl, 0.0, 1.0) / cdl;
    vx += cdx * cw;
    vy += cdy * cw;
    if (sub != ANI_WOLF) {
      vx += (flockVX / fc) * 0.2;
      vy += (flockVY / fc) * 0.2;
    }
    const hsp = Mathf.sqrt(vx * vx + vy * vy);
    const hmax = spd * 0.6;
    if (hsp > hmax) {
      vx = vx / hsp * hmax;
      vy = vy / hsp * hmax;
    }
  }

  // Tamed animals keep to their owner's base: while grazing, steer home once more than 6 tiles away.
  if (myTame != 0 && state == STATE_GRAZE) {
    const hb = <i32>load<i16>(AG_HOME_BASE + (u << 1));
    if (hb >= 0 && hb < MAX_BASES) {
      const hbu = <usize>hb;
      const hdx = <f32>load<u16>(BASE_X + (hbu << 1)) - ax;
      const hdy = <f32>load<u16>(BASE_Y + (hbu << 1)) - ay;
      const hd = Mathf.sqrt(hdx * hdx + hdy * hdy);
      if (hd > 6.0) {
        vx = (hdx / hd) * spd * 0.6;
        vy = (hdy / hd) * spd * 0.6;
      }
    }
  }

  if (!isPassable(tileAt(tx, ty))) {
    const land = findNearestPassable(tx, ty);
    if (land >= 0) {
      const lx = land % gridW;
      const ly = land / gridW;
      const dxL = <f32>lx + 0.5 - ax;
      const dyL = <f32>ly + 0.5 - ay;
      const dL = Mathf.sqrt(dxL * dxL + dyL * dyL) + 0.001;
      if (dL <= 1.6) {
        ax = <f32>lx + 0.5;
        ay = <f32>ly + 0.5;
      } else {
        vx = (dxL / dL) * spd * 0.8;
        vy = (dyL / dL) * spd * 0.8;
        ax = clampF(ax + vx, 1.0, <f32>(gridW - 2));
        ay = clampF(ay + vy, 1.0, <f32>(gridH - 2));
      }
    }
  } else {
    const nx = clampF(ax + vx, 1.0, <f32>(gridW - 2));
    const ny = clampF(ay + vy, 1.0, <f32>(gridH - 2));
    const ntx = <i32>nx;
    const nty = <i32>ny;
    if (isPassable(tileAt(ntx, nty))) {
      ax = nx; ay = ny;
    } else if (isPassable(tileAt(ntx, ty))) {
      ax = nx;
    } else if (isPassable(tileAt(tx, nty))) {
      ay = ny;
    } else {
      const sign: f32 = (i & 1) == 0 ? 1.0 : -1.0;
      const tx1 = -vy * sign;
      const ty1 = vx * sign;
      const t1x = clampF(ax + tx1, 1.0, <f32>(gridW - 2));
      const t1y = clampF(ay + ty1, 1.0, <f32>(gridH - 2));
      const t2x = clampF(ax - tx1, 1.0, <f32>(gridW - 2));
      const t2y = clampF(ay - ty1, 1.0, <f32>(gridH - 2));
      if (isPassable(tileAt(<i32>t1x, <i32>t1y))) {
        vx = tx1; vy = ty1; ax = t1x; ay = t1y;
      } else if (isPassable(tileAt(<i32>t2x, <i32>t2y))) {
        vx = -tx1; vy = -ty1; ax = t2x; ay = t2y;
      } else {
        const ang = randF() * 6.283;
        vx = Mathf.cos(ang) * spd * 0.6;
        vy = Mathf.sin(ang) * spd * 0.6;
      }
    }
  }

  store<f32>(AG_X + (u << 2), ax);
  store<f32>(AG_Y + (u << 2), ay);
  store<f32>(AG_VX + (u << 2), vx);
  store<f32>(AG_VY + (u << 2), vy);
  store<u8>(AG_STATE + u, state);
}

function updateRoads(tick: i32): void {
  const decayAmt = <i32>Mathf.max(0.0, cfg(CFG_ROAD_DECAY) * 3.0);
  const stride = 16;
  const phase = tick & 15;
  for (let i = phase; i < gridN; i += stride) {
    const t = load<u8>(TILE_TYPE + <usize>i);
    if (t != TILE_ROAD && t != TILE_FARM && t != TILE_WALL) continue;
    if (randF() >= RATE_SCALE) continue;
    const claim = <i32>load<u8>(FACTION_CLAIM + <usize>i);
    let cond = <i32>load<u8>(ROAD_COND + <usize>i);
    if (claim > 0 && claim <= MAX_FACTIONS) {
      const f = claim - 1;
      if (load<u8>(FAC_ACTIVE + <usize>f) != 0 && load<f32>(FAC_MATS + (<usize>f << 2)) > 4.0) {
        if (cond < 220) {
          cond = clampI(cond + 6, 0, 255);
          store<u8>(ROAD_COND + <usize>i, <u8>cond);
          const mp = FAC_MATS + (<usize>f << 2);
          store<f32>(mp, Mathf.max(0.0, load<f32>(mp) - 0.04));
        }
        continue;
      }
    }
    if (decayAmt > 0) {
      cond -= decayAmt;
      if (cond <= 0) {
        store<u8>(ROAD_COND + <usize>i, 0);
        // Unmaintained roads, farms, and walls develop into new wild land
        const wd = load<u8>(WATER_DEPTH + <usize>i);
        if (wd >= 10) store<u8>(TILE_TYPE + <usize>i, TILE_SWAMP);
        else store<u8>(TILE_TYPE + <usize>i, (i & 3) == 0 ? TILE_FOREST : TILE_GRASS);
      } else {
        store<u8>(ROAD_COND + <usize>i, <u8>cond);
      }
    }
  }
}

function stepWater(tick: i32): void {
  const flowRate = cfg(CFG_WATER_FLOW);
  if (flowRate <= 0.01 || (tick & 3) != 0 || randF() >= RATE_SCALE) return;

  memory.copy(WATER_SCRATCH, WATER_DEPTH, <usize>gridN);
  const stride = 4;
  const phaseY = (tick >> 2) & 3;
  for (let y = 1 + phaseY; y < gridH - 1; y += stride) {
    const row = y * gridW;
    for (let x = 1; x < gridW - 1; x++) {
      const idx = row + x;
      const wd = <i32>load<u8>(WATER_DEPTH + <usize>idx);
      if (wd <= 2) continue;

      const hSelf = <i32>load<u8>(ELEVATION + <usize>idx) + wd;
      let bestN = -1;
      let bestH = hSelf - 2;

      const n0 = idx - gridW;
      const n1 = idx + gridW;
      const n2 = idx - 1;
      const n3 = idx + 1;
      const h0 = <i32>load<u8>(ELEVATION + <usize>n0) + <i32>load<u8>(WATER_DEPTH + <usize>n0);
      const h1 = <i32>load<u8>(ELEVATION + <usize>n1) + <i32>load<u8>(WATER_DEPTH + <usize>n1);
      const h2 = <i32>load<u8>(ELEVATION + <usize>n2) + <i32>load<u8>(WATER_DEPTH + <usize>n2);
      const h3 = <i32>load<u8>(ELEVATION + <usize>n3) + <i32>load<u8>(WATER_DEPTH + <usize>n3);

      if (h0 < bestH) { bestH = h0; bestN = n0; }
      if (h1 < bestH) { bestH = h1; bestN = n1; }
      if (h2 < bestH) { bestH = h2; bestN = n2; }
      if (h3 < bestH) { bestH = h3; bestN = n3; }

      if (bestN >= 0) {
        let move = clampI(<i32>(<f32>(hSelf - bestH) * 0.25 * flowRate), 1, wd >> 1);
        if (move > 0) {
          const curSrc = <i32>load<u8>(WATER_SCRATCH + <usize>idx);
          const curDst = <i32>load<u8>(WATER_SCRATCH + <usize>bestN);
          store<u8>(WATER_SCRATCH + <usize>idx, <u8>clampI(curSrc - move, 0, 255));
          store<u8>(WATER_SCRATCH + <usize>bestN, <u8>clampI(curDst + move, 0, 255));
        }
      }
    }
  }
  memory.copy(WATER_DEPTH, WATER_SCRATCH, <usize>gridN);

  // Flood / drain tile transitions on strided slice
  const tPhase = (tick >> 2) & 7;
  for (let i = tPhase; i < gridN; i += 8) {
    const wd = <i32>load<u8>(WATER_DEPTH + <usize>i);
    const t = load<u8>(TILE_TYPE + <usize>i);
    if (wd >= 24 && t != TILE_WATER && t != TILE_MOUNTAIN && t != TILE_FENCE) {
      store<u8>(TILE_TYPE + <usize>i, TILE_WATER);
    } else if (wd >= 10 && wd < 24 && (t == TILE_GRASS || t == TILE_BEACH || t == TILE_FARM)) {
      store<u8>(TILE_TYPE + <usize>i, TILE_SWAMP);
    } else if (wd < 4 && (t == TILE_WATER || t == TILE_SWAMP)) {
      // Drained water/swamp becomes new land!
      store<u8>(TILE_TYPE + <usize>i, t == TILE_WATER ? TILE_BEACH : TILE_GRASS);
    }
  }
}

function stepFire(tick: i32): void {
  if ((tick & 3) != 0 || randF() >= RATE_SCALE) return;
  const phase = (tick >> 2) & 3;
  const spreadRaw = cfg(CFG_FIRE_SPREAD);
  let spreadCfg = spreadRaw >= 0.0 ? spreadRaw : 0.45;
  const seaStr = cfg(CFG_SEASONS);
  if (seaStr > 0.01) {
    const sea = currentSeason(tick);
    if (sea == 1) spreadCfg *= 1.35;
    else if (sea == 3) spreadCfg *= 0.50;
  }

  for (let y = 1 + phase; y < gridH - 1; y += 4) {
    const row = y * gridW;
    for (let x = 1; x < gridW - 1; x++) {
      const idx = row + x;
      const uIdx = <usize>idx;
      const cd = <i32>load<u8>(BURN_COOLDOWN + uIdx);
      if (cd > 0 && (tick & 7) == 0) {
        store<u8>(BURN_COOLDOWN + uIdx, <u8>(cd - 1));
      }

      let fh = <i32>load<u8>(FIRE_HEAT + uIdx);
      if (fh <= 0) continue;

      const t = load<u8>(TILE_TYPE + uIdx);
      if (
        load<u8>(WATER_DEPTH + uIdx) > 2 ||
        t == TILE_WATER ||
        t == TILE_ROAD ||
        t == TILE_STREET ||
        t == TILE_SWAMP ||
        t == TILE_BEACH ||
        t == TILE_MOUNTAIN
      ) {
        store<u8>(FIRE_HEAT + uIdx, 0);
        continue;
      }

      if ((t == TILE_FOREST || t == TILE_TREE || t == TILE_FARM) && fh > 95 && (randU32() & 3) == 0) {
        store<u8>(TILE_TYPE + uIdx, TILE_GRASS);
        store<u8>(BURN_COOLDOWN + uIdx, 200);
      }

      // Spread to flammable, uncharred neighbors with humidity & firebreak damping
      if (spreadCfg > 0.01 && fh > 65) {
        const dir = randInt(4);
        const nx = x + (dir == 0 ? 1 : (dir == 1 ? -1 : 0));
        const ny = y + (dir == 2 ? 1 : (dir == 3 ? -1 : 0));
        const nIdx = ny * gridW + nx;
        const nuIdx = <usize>nIdx;
        if (
          load<u8>(BURN_COOLDOWN + nuIdx) == 0 &&
          load<u8>(FIRE_HEAT + nuIdx) == 0 &&
          load<u8>(WATER_DEPTH + nuIdx) <= 2
        ) {
          const nt = load<u8>(TILE_TYPE + nuIdx);
          let fuelFactor: f32 = 0.0;
          if (nt == TILE_FOREST || nt == TILE_TREE) fuelFactor = 0.58;
          else if (nt == TILE_FARM) fuelFactor = 0.42;
          else if (nt == TILE_GRASS || nt == TILE_PARK) fuelFactor = 0.30;
          else if (nt == TILE_TOWN || nt == TILE_BUILDING) fuelFactor = 0.25;

          if (fuelFactor > 0.0) {
            if (nx > 1 && ny > 1 && nx < gridW - 2 && ny < gridH - 2) {
              if (
                tileAt(nx + 1, ny) == TILE_WATER || tileAt(nx - 1, ny) == TILE_WATER ||
                tileAt(nx, ny + 1) == TILE_WATER || tileAt(nx, ny - 1) == TILE_WATER ||
                load<u8>(WATER_DEPTH + <usize>(nIdx + 1)) > 8 ||
                load<u8>(WATER_DEPTH + <usize>(nIdx - 1)) > 8
              ) {
                fuelFactor *= 0.5;
              }
            }
            if (randF() < spreadCfg * fuelFactor) {
              store<u8>(FIRE_HEAT + nuIdx, 165);
            }
          }
        }
      }

      fh -= 20;
      if (fh <= 0) {
        store<u8>(FIRE_HEAT + uIdx, 0);
        store<u8>(BURN_COOLDOWN + uIdx, 255);
      } else {
        store<u8>(FIRE_HEAT + uIdx, <u8>fh);
      }
    }
  }
}

function stepTerraformingAndFarms(f: i32): void {
  const u = <usize>f;
  if (load<u8>(FAC_LEVEL + u) < 2) return;
  const matsPtr = FAC_MATS + (u << 2);
  let mats = load<f32>(matsPtr);
  if (mats < 14.0) return;

  const fx = <i32>load<u16>(FAC_X + (u << 1));
  const fy = <i32>load<u16>(FAC_Y + (u << 1));
  const rad = 8 + <i32>load<u8>(FAC_LEVEL + u) * 3;
  const tx = clampI(fx + randInt(rad * 2 + 1) - rad, 2, gridW - 3);
  const ty = clampI(fy + randInt(rad * 2 + 1) - rad, 2, gridH - 3);
  const idx = ty * gridW + tx;
  const claim = <i32>load<u8>(FACTION_CLAIM + <usize>idx);
  if (claim != f + 1) return;

  const t = load<u8>(TILE_TYPE + <usize>idx);
  const wd = <i32>load<u8>(WATER_DEPTH + <usize>idx);

  if (t == TILE_GRASS && (randU32() & 1) == 0) {
    // Claim and cultivate farmland
    store<u8>(TILE_TYPE + <usize>idx, TILE_FARM);
    store<u8>(ROAD_COND + <usize>idx, 180);
    store<u8>(LOOT_FOOD + <usize>idx, <u8>clampI(<i32>load<u8>(LOOT_FOOD + <usize>idx) + 25, 0, 255));
    store<f32>(matsPtr, mats - 4.0);
    addStat(ST_FARMS_BUILT, 1);
  } else if ((t == TILE_SWAMP || (t == TILE_WATER && wd < 45)) && mats >= 18.0) {
    // Polder / Levee: raise land & push water out
    const el = <i32>load<u8>(ELEVATION + <usize>idx);
    store<u8>(ELEVATION + <usize>idx, <u8>clampI(el + 18, 0, 255));
    store<u8>(WATER_DEPTH + <usize>idx, 0);
    store<u8>(TILE_TYPE + <usize>idx, TILE_GRASS);
    store<f32>(matsPtr, mats - 10.0);
    addStat(ST_TERRAFORMS, 1);
    pushEvent(EVT_TERRAFORM, f, (tx << 11) | ty);
  } else if (t == TILE_GRASS && mats >= 18.0 && cfg(CFG_WATER_FLOW) > 0.01) {
    // Check if adjacent to water -> dig irrigation canal
    const nearW =
      tileAt(tx + 1, ty) == TILE_WATER || tileAt(tx - 1, ty) == TILE_WATER ||
      tileAt(tx, ty + 1) == TILE_WATER || tileAt(tx, ty - 1) == TILE_WATER;
    if (nearW) {
      const el = <i32>load<u8>(ELEVATION + <usize>idx);
      store<u8>(ELEVATION + <usize>idx, <u8>clampI(el - 16, 0, 255));
      store<u8>(WATER_DEPTH + <usize>idx, 28);
      store<u8>(TILE_TYPE + <usize>idx, TILE_WATER);
      store<f32>(matsPtr, mats - 10.0);
      addStat(ST_TERRAFORMS, 1);
    }
  }
}

function stepRoadConstruction(f: i32): void {
  const u = <usize>f;
  const roadCost = Mathf.max(0.25, cfg(CFG_ROAD_COST));
  const active = load<u8>(FAC_ROAD_ACTIVE + u);
  const matsPtr = FAC_MATS + (u << 2);
  let mats = load<f32>(matsPtr);

  if (active == 0) {
    // Late-game expensive investment: Level >= 3, Pop >= 18, Mats >= 70 * cost
    if (load<u8>(FAC_LEVEL + u) < 3 || load<u16>(FAC_POP + (u << 1)) < 18) return;
    if (mats < 70.0 * roadCost) return;

    const fx = <i32>load<u16>(FAC_X + (u << 1));
    const fy = <i32>load<u16>(FAC_Y + (u << 1));
    let bestT = -1;
    let bestD2 = 99999999;
    const myRep = load<u8>(FAC_REPUBLIC + u);
    for (let o = 0; o < MAX_FACTIONS; o++) {
      if (o == f || load<u8>(FAC_ACTIVE + <usize>o) == 0) continue;
      const oRep = load<u8>(FAC_REPUBLIC + <usize>o);
      const rel = load<i8>(FAC_REL + <usize>(f * MAX_FACTIONS + o));
      if ((myRep != 255 && myRep == oRep) || rel >= 20) {
        const ox = <i32>load<u16>(FAC_X + (<usize>o << 1));
        const oy = <i32>load<u16>(FAC_Y + (<usize>o << 1));
        const d2 = (ox - fx) * (ox - fx) + (oy - fy) * (oy - fy);
        if (d2 > 20 * 20 && d2 < bestD2) {
          bestD2 = d2; bestT = o;
        }
      }
    }
    if (bestT < 0) return;

    store<u8>(FAC_ROAD_ACTIVE + u, 1);
    store<u16>(FAC_ROAD_CX + (u << 1), <u16>fx);
    store<u16>(FAC_ROAD_CY + (u << 1), <u16>fy);
    store<u16>(FAC_ROAD_TX + (u << 1), load<u16>(FAC_X + (<usize>bestT << 1)));
    store<u16>(FAC_ROAD_TY + (u << 1), load<u16>(FAC_Y + (<usize>bestT << 1)));
    pushEvent(EVT_ROAD_BUILT, f, bestT);
    return;
  }

  // Advance road by 2 tiles per society step if materials allow
  const segCost: f32 = 1.6 * roadCost;
  if (mats < segCost) return;
  let cx = <i32>load<u16>(FAC_ROAD_CX + (u << 1));
  let cy = <i32>load<u16>(FAC_ROAD_CY + (u << 1));
  const tx = <i32>load<u16>(FAC_ROAD_TX + (u << 1));
  const ty = <i32>load<u16>(FAC_ROAD_TY + (u << 1));

  for (let s = 0; s < 2; s++) {
    if (abs(cx - tx) <= 2 && abs(cy - ty) <= 2) {
      store<u8>(FAC_ROAD_ACTIVE + u, 0);
      break;
    }
    if (cx < tx) cx++; else if (cx > tx) cx--;
    if (cy < ty) cy++; else if (cy > ty) cy--;
    cx = clampI(cx, 1, gridW - 2);
    cy = clampI(cy, 1, gridH - 2);

    const cur = tileAt(cx, cy);
    // Shallow water (depth <= 2, i.e. dry enough) takes a bridge; deep water stays a skip.
    const shallow = openWorldBridges && cur == TILE_WATER && load<u8>(WATER_DEPTH + <usize>(cy * gridW + cx)) <= 2;
    if (shallow || (cur != TILE_WATER && cur != TILE_MOUNTAIN)) {
      if (cur != TILE_ROAD) addStat(ST_ROADS_BUILT, 1);
      setTile(cx, cy, shallow ? TILE_BRIDGE : TILE_ROAD);
      store<u8>(ROAD_COND + <usize>(cy * gridW + cx), 255);
      store<u8>(FACTION_CLAIM + <usize>(cy * gridW + cx), <u8>(f + 1));
    }
    mats = Mathf.max(0.0, mats - segCost);
  }
  store<f32>(matsPtr, mats);
  store<u16>(FAC_ROAD_CX + (u << 1), <u16>cx);
  store<u16>(FAC_ROAD_CY + (u << 1), <u16>cy);
}

function stepTerritory(tick: i32): void {
  if (randF() >= RATE_SCALE) return;
  // Organic nation-state territory expansion from claimed borders
  const phase = (tick >> 3) & 15;
  for (let y = 2 + phase; y < gridH - 2; y += 16) {
    const row = y * gridW;
    for (let x = 2; x < gridW - 2; x += 2) {
      const idx = row + x;
      const claim = <i32>load<u8>(FACTION_CLAIM + <usize>idx);
      if (claim == 0 || claim > MAX_FACTIONS) continue;
      const f = claim - 1;
      if (load<u8>(FAC_ACTIVE + <usize>f) == 0 || load<u16>(FAC_POP + (<usize>f << 1)) == 0) {
        store<u8>(FACTION_CLAIM + <usize>idx, 0);
        continue;
      }

      const pop = <i32>load<u16>(FAC_POP + (<usize>f << 1));
      const lvl = <i32>load<u8>(FAC_LEVEL + <usize>f);
      let wBonus: f32 = openWorldBridges ? load<f32>(FAC_WEALTH + (<usize>f << 2)) / 50.0 : 0.0;
      if (wBonus > 12.0) wBonus = 12.0;
      if (wBonus < 0.0) wBonus = 0.0;
      const maxRad = 8 + lvl * 5 + (pop >> 2) + <i32>wBonus;
      const fx = <i32>load<u16>(FAC_X + (<usize>f << 1));
      const fy = <i32>load<u16>(FAC_Y + (<usize>f << 1));
      if ((x - fx) * (x - fx) + (y - fy) * (y - fy) > maxRad * maxRad) continue;

      const dir = randInt(4);
      const nx = x + (dir == 0 ? 1 : (dir == 1 ? -1 : 0));
      const ny = y + (dir == 2 ? 1 : (dir == 3 ? -1 : 0));
      const nIdx = ny * gridW + nx;
      const nt = load<u8>(TILE_TYPE + <usize>nIdx);
      if (nt == TILE_WATER || nt == TILE_MOUNTAIN) continue;

      const nClaim = <i32>load<u8>(FACTION_CLAIM + <usize>nIdx);
      if (nClaim == 0) {
        if (nt == TILE_ROAD || (randU32() & 3) == 0) {
          store<u8>(FACTION_CLAIM + <usize>nIdx, <u8>claim);
        }
      } else if (nClaim != claim && nClaim <= MAX_FACTIONS) {
        const o = nClaim - 1;
        const myRep = load<u8>(FAC_REPUBLIC + <usize>f);
        const oRep = load<u8>(FAC_REPUBLIC + <usize>o);
        if (myRep != 255 && myRep == oRep) continue; // Republic allies respect borders
        // At war with o (FAC_WAR_TARGET holds the faction index, 255 = peace): 1/4 odds.
        const atWar = openWorldBridges && <i32>load<u8>(FAC_WAR_TARGET + <usize>f) == o;
        if (atWar) {
          if ((randU32() & 3) == 0) store<u8>(FACTION_CLAIM + <usize>nIdx, <u8>claim);
        } else if (load<i8>(FAC_REL + <usize>(f * MAX_FACTIONS + o)) < -20 && pop > <i32>load<u16>(FAC_POP + (<usize>o << 1)) + 4) {
          if ((randU32() & 7) == 0) store<u8>(FACTION_CLAIM + <usize>nIdx, <u8>claim);
        }
      }
    }
  }
}

function stepDiplomacyAndRepublics(tick: i32): void {
  // Update Republic memberships, populations & treasury aid
  for (let r = 0; r < MAX_REPUBLICS; r++) {
    if (load<u8>(REP_ACTIVE + <usize>r) == 0) continue;
    let members: u8 = 0;
    let totalPop: u32 = 0;
    let cap: u8 = 255;
    let bestPop = 0;
    for (let f = 0; f < MAX_FACTIONS; f++) {
      if (load<u8>(FAC_ACTIVE + <usize>f) != 0 && load<u8>(FAC_REPUBLIC + <usize>f) == <u8>r) {
        members++;
        const p = <i32>load<u16>(FAC_POP + (<usize>f << 1));
        totalPop += <u32>p;
        if (p > bestPop) { bestPop = p; cap = <u8>f; }
      }
    }
    if (members < 2) {
      // Dissolve Republic if < 2 active members remain
      store<u8>(REP_ACTIVE + <usize>r, 0);
      for (let f = 0; f < MAX_FACTIONS; f++) {
        if (load<u8>(FAC_REPUBLIC + <usize>f) == <u8>r) store<u8>(FAC_REPUBLIC + <usize>f, 255);
      }
    } else {
      store<u8>(REP_MEMBERS + <usize>r, members);
      store<u8>(REP_CAPITAL + <usize>r, cap);
      store<u32>(REP_POP + (<usize>r << 2), totalPop);
      // Pool surplus & aid struggling members
      const tPtr = REP_TREASURY + (<usize>r << 2);
      let treas = load<f32>(tPtr);
      for (let f = 0; f < MAX_FACTIONS; f++) {
        if (load<u8>(FAC_ACTIVE + <usize>f) == 0 || load<u8>(FAC_REPUBLIC + <usize>f) != <u8>r) continue;
        const fp = FAC_FOOD + (<usize>f << 2);
        const fFood = load<f32>(fp);
        if (fFood > 45.0) { store<f32>(fp, fFood - 1.5); treas += 1.5; }
        else if (fFood < 14.0 && treas >= 2.0) { store<f32>(fp, fFood + 2.0); treas -= 2.0; }
      }
      store<f32>(tPtr, treas);
    }
  }

  // Clear stale war targets
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const wt = <i32>load<u8>(FAC_WAR_TARGET + <usize>f);
    if (wt < MAX_FACTIONS) {
      if (load<u8>(FAC_ACTIVE + <usize>wt) == 0 || load<i8>(FAC_REL + <usize>(f * MAX_FACTIONS + wt)) >= 0) {
        store<u8>(FAC_WAR_TARGET + <usize>f, 255);
      }
    }
  }

  // Form new Republics or join existing ones when FAC_REL >= 40, or declare war when hostile
  if ((tick & 31) != 0 || randF() >= RATE_SCALE) return;
  const warInt = cfg(CFG_WAR_INTENSITY);
  for (let a = 0; a < MAX_FACTIONS; a++) {
    if (load<u8>(FAC_ACTIVE + <usize>a) == 0) continue;
    const ethA = load<u8>(FAC_ETHOS + <usize>a);
    const repA = load<u8>(FAC_REPUBLIC + <usize>a);
    const ax = <i32>load<u16>(FAC_X + (<usize>a << 1));
    const ay = <i32>load<u16>(FAC_Y + (<usize>a << 1));
    for (let b = a + 1; b < MAX_FACTIONS; b++) {
      if (load<u8>(FAC_ACTIVE + <usize>b) == 0) continue;
      const ethB = load<u8>(FAC_ETHOS + <usize>b);
      const pAB = FAC_REL + <usize>(a * MAX_FACTIONS + b);
      let rel = <i32>load<i8>(pAB);
      const bx = <i32>load<u16>(FAC_X + (<usize>b << 1));
      const by = <i32>load<u16>(FAC_Y + (<usize>b << 1));
      const d2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
      // Peaceful neighbors warm diplomatic ties over time (faster with Radio Towers)
      if (ethA != ETHOS_RAIDER && ethB != ETHOS_RAIDER && (tick & 63) == 0 && randF() < RATE_SCALE && rel < 60 && d2 < 160 * 160) {
        const boost = 4 + (<i32>load<u8>(FAC_IND_RADIO + <usize>a) > 0 || <i32>load<u8>(FAC_IND_RADIO + <usize>b) > 0 ? 2 : 0);
        rel = clampI(rel + boost, -100, 100);
        store<i8>(pAB, <i8>rel);
        store<i8>(FAC_REL + <usize>(b * MAX_FACTIONS + a), <i8>rel);
      }
      const repB = load<u8>(FAC_REPUBLIC + <usize>b);
      if (warInt > 0.01 && rel <= -35 && d2 < 180 * 180 && (repA == 255 || repA != repB)) {
        if (load<u8>(FAC_WAR_TARGET + <usize>a) == 255 && load<u8>(FAC_WAR_TARGET + <usize>b) == 255 && policyWarAllowed(a, b) &&
          randF() < 0.25 * warInt * (1.0 + <f32>max(siteWarWeight(a, b), siteWarWeight(b, a)) / 255.0)) {
          store<u8>(FAC_WAR_TARGET + <usize>a, <u8>b);
          store<u8>(FAC_WAR_TARGET + <usize>b, <u8>a);
          pushEvent(EVT_WAR_DECLARED, a, b);
        }
        continue;
      }
      if (ethA == ETHOS_RAIDER || ethB == ETHOS_RAIDER) continue;
      if (rel < 40) continue;
      if (repA == 255 && repB == 255) {
        let rSlot = -1;
        for (let r = 0; r < MAX_REPUBLICS; r++) {
          if (load<u8>(REP_ACTIVE + <usize>r) == 0) { rSlot = r; break; }
        }
        if (rSlot >= 0) {
          const ru = <usize>rSlot;
          store<u8>(REP_ACTIVE + ru, 1);
          store<u8>(REP_CAPITAL + ru, <u8>a);
          store<u8>(REP_MEMBERS + ru, 2);
          store<u32>(REP_COLOR + (ru << 2), load<u32>(FAC_COLOR + (<usize>a << 2)));
          store<u32>(REP_POP + (ru << 2), <u32>load<u16>(FAC_POP + (<usize>a << 1)) + <u32>load<u16>(FAC_POP + (<usize>b << 1)));
          store<f32>(REP_TREASURY + (ru << 2), 20.0);
          store<u32>(REP_FOUNDED + (ru << 2), <u32>tick);
          store<u8>(FAC_REPUBLIC + <usize>a, <u8>rSlot);
          store<u8>(FAC_REPUBLIC + <usize>b, <u8>rSlot);
          pushEvent(EVT_REPUBLIC_FORMED, rSlot, a);
        }
      } else if (<i32>repA < MAX_REPUBLICS && repB == 255) {
        store<u8>(FAC_REPUBLIC + <usize>b, repA);
        pushEvent(EVT_REPUBLIC_JOINED, <i32>repA, b);
      } else if (<i32>repB < MAX_REPUBLICS && repA == 255) {
        store<u8>(FAC_REPUBLIC + <usize>a, repB);
        pushEvent(EVT_REPUBLIC_JOINED, <i32>repB, a);
      }
      break;
    }
  }
}

// Specialists and research (E6). Chemists (SKILL_CHEMIST) and engineers (SKILL_ENGINEER) are people a
// faction dedicates to research; they research chemistry and metallurgy and so unlock the works.
// Open world only. Solo play has a rare lucky find instead.
const SPECIALISTS_WANTED: i32 = 3;
const SPECIALIST_MIN_POP: u16 = 20;
const RESEARCH_TARGET: f32 = 100.0;
const KNOW_CHEM: u8 = 1;
const KNOW_METAL: u8 = 2;
const LUCKY_FIND_MASK: u32 = 4095; // 1 in 4096 per research call while the process is unknown

// Per-faction specialist scratch, refreshed by stepSpecialists (every 64 ticks) and read by stepResearch.
// Plain memory (the stub runtime does not run module-level array initialisers). Counts are capped at 3.
const SPEC_CHEM_COUNT: usize = 0x000BAC0; // 32 * u8 (scratch)
const SPEC_ENG_COUNT: usize = 0x000BAE0; // 32 * u8 (scratch)
const SPEC_DONE: usize = 0x000BB00; // 32 * u8 (scratch): one designation per faction per pass

@inline function specCount(plane: usize, f: i32): i32 {
  return <i32>load<u8>(plane + <usize>f);
}

@inline function bumpSpec(plane: usize, f: i32): void {
  store<u8>(plane + <usize>f, <u8>(load<u8>(plane + <usize>f) + 1));
}

// Chemical and metal works need their process known (FAC_KNOW), from research or a lucky find.
function canBuildChem(f: i32): bool {
  return (load<u8>(FAC_KNOW + <usize>f) & KNOW_CHEM) != 0;
}

function canBuildMetal(f: i32): bool {
  return (load<u8>(FAC_KNOW + <usize>f) & KNOW_METAL) != 0;
}

// Every 64 ticks, open world only. Counts each faction's chemists and engineers in one pass over the
// agents, then designates at most one new specialist per faction in a second pass (an adult roaming
// human with no specialist skill). A faction needs pop >= 20 and level >= 2 to designate.
function stepSpecialists(tick: i32): void {
  if (!openWorldBridges || (tick & 63) != 0 || randF() >= RATE_SCALE) return;
  memory.fill(SPEC_CHEM_COUNT, 0, MAX_FACTIONS);
  memory.fill(SPEC_ENG_COUNT, 0, MAX_FACTIONS);
  memory.fill(SPEC_DONE, 0, MAX_FACTIONS);
  for (let j = 0; j < activeLimit; j++) {
    const ju = <usize>j;
    if (load<u8>(AG_KIND + ju) != KIND_HUMAN) continue;
    const sk = load<u8>(AG_SKILL + ju) & (SKILL_CHEMIST | SKILL_ENGINEER);
    if (sk == 0) continue;
    const f = agentFaction(ju);
    if (f < 0) continue;
    if ((sk & SKILL_CHEMIST) != 0) bumpSpec(SPEC_CHEM_COUNT, f);
    if ((sk & SKILL_ENGINEER) != 0) bumpSpec(SPEC_ENG_COUNT, f);
  }
  for (let j = 0; j < activeLimit; j++) {
    const ju = <usize>j;
    if (load<u8>(AG_KIND + ju) != KIND_HUMAN) continue;
    if ((load<u8>(AG_SKILL + ju) & (SKILL_CHEMIST | SKILL_ENGINEER)) != 0) continue;
    if (load<u8>(AG_STATE + ju) != STATE_ROAM) continue;
    const f = agentFaction(ju);
    if (f < 0 || specCount(SPEC_DONE, f) != 0) continue;
    const fu = <usize>f;
    if (load<u16>(FAC_POP + (fu << 1)) < SPECIALIST_MIN_POP || load<u8>(FAC_LEVEL + fu) < 2) continue;
    if (specCount(SPEC_CHEM_COUNT, f) < SPECIALISTS_WANTED) {
      store<u8>(AG_SKILL + ju, load<u8>(AG_SKILL + ju) | SKILL_CHEMIST);
      bumpSpec(SPEC_CHEM_COUNT, f);
      store<u8>(SPEC_DONE + fu, 1);
    } else if (specCount(SPEC_ENG_COUNT, f) < SPECIALISTS_WANTED) {
      store<u8>(AG_SKILL + ju, load<u8>(AG_SKILL + ju) | SKILL_ENGINEER);
      bumpSpec(SPEC_ENG_COUNT, f);
      store<u8>(SPEC_DONE + fu, 1);
    }
  }
}

// One research step for one process: a specialist spends 1 material and adds 0.5 points per specialist.
// At RESEARCH_TARGET points the process becomes known and stops accumulating.
function advanceResearch(u: usize, resPlane: usize, bit: u8, workers: i32): void {
  if (workers < 1) return;
  const know = load<u8>(FAC_KNOW + u);
  if ((know & bit) != 0) return;
  const matsPtr = FAC_MATS + (u << 2);
  const mats = load<f32>(matsPtr);
  if (mats < 1.0) return;
  store<f32>(matsPtr, mats - 1.0);
  const resPtr = resPlane + (u << 2);
  const res = load<f32>(resPtr) + 0.5 * <f32>workers;
  store<f32>(resPtr, res);
  if (res >= RESEARCH_TARGET) store<u8>(FAC_KNOW + u, know | bit);
}

// Every 32 ticks, open world only: chemistry and metallurgy research by specialists, and the solo
// lucky find (a rare chance each call, for a faction with people, that the process is already known).
function stepResearch(tick: i32): void {
  if (!openWorldBridges || (tick & 31) != 0 || randF() >= RATE_SCALE) return;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const u = <usize>f;
    if (load<u8>(FAC_ACTIVE + u) == 0) continue;
    advanceResearch(u, FAC_RES_CHEM, KNOW_CHEM, specCount(SPEC_CHEM_COUNT, f));
    advanceResearch(u, FAC_RES_METAL, KNOW_METAL, specCount(SPEC_ENG_COUNT, f));
    if (load<u16>(FAC_POP + (u << 1)) < 1) continue;
    if ((load<u8>(FAC_KNOW + u) & KNOW_CHEM) == 0 && (randU32() & LUCKY_FIND_MASK) == 0) {
      store<u8>(FAC_KNOW + u, load<u8>(FAC_KNOW + u) | KNOW_CHEM);
    }
    if ((load<u8>(FAC_KNOW + u) & KNOW_METAL) == 0 && (randU32() & LUCKY_FIND_MASK) == 0) {
      store<u8>(FAC_KNOW + u, load<u8>(FAC_KNOW + u) | KNOW_METAL);
    }
  }
}

// Gunpowder and ammo, every 32 ticks. No RNG. A known process gets a works for 20 materials.
function stepWorks(tick: i32): void {
  if ((tick & 31) != 0 || randF() >= RATE_SCALE) return;
  const cost2: f32 = 2.0;
  const cost3: f32 = 3.0;
  const one: f32 = 1.0;
  const cap: f32 = 200.0;
  const build: f32 = 20.0;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const u = <usize>f;
    if (load<u8>(FAC_ACTIVE + u) == 0) continue;
    const matsPtr = FAC_MATS + (u << 2);
    const gpPtr = FAC_GUNPOWDER + (u << 2);
    const ammoPtr = FAC_AMMO + (u << 2);
    if (canBuildChem(f) && load<u8>(FAC_IND_CHEM + u) == 0 && load<f32>(matsPtr) >= build) {
      store<f32>(matsPtr, load<f32>(matsPtr) - build);
      store<u8>(FAC_IND_CHEM + u, 1);
    }
    if (canBuildMetal(f) && load<u8>(FAC_IND_METAL + u) == 0 && load<f32>(matsPtr) >= build) {
      store<f32>(matsPtr, load<f32>(matsPtr) - build);
      store<u8>(FAC_IND_METAL + u, 1);
    }
    if (canBuildChem(f) && load<u8>(FAC_IND_CHEM + u) > 0) {
      const mats = load<f32>(matsPtr);
      if (mats >= cost2) {
        store<f32>(matsPtr, mats - cost2);
        store<f32>(gpPtr, clampF(load<f32>(gpPtr) + one, 0.0, cap));
      }
    }
    if (canBuildMetal(f) && load<u8>(FAC_IND_METAL + u) > 0) {
      const mats = load<f32>(matsPtr);
      const gp = load<f32>(gpPtr);
      if (mats >= cost3 && gp >= one) {
        store<f32>(matsPtr, mats - cost3);
        store<f32>(gpPtr, gp - one);
        store<f32>(ammoPtr, clampF(load<f32>(ammoPtr) + one, 0.0, cap));
      }
    }
  }
}

// Faction slot of a society agent (its AG_GROUP), or -1 when it has none or the faction is inactive.
@inline function agentFaction(j: usize): i32 {
  if (load<u8>(AG_SOCIAL + j) != SOC_SOCIETY) return -1;
  const g = <i32>load<u16>(AG_GROUP + (j << 1));
  return g < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>g) != 0 ? g : -1;
}

// Handlers tame wild deer and boar (E5a). Every 16 ticks each handler human whose faction has
// food >= 5 looks for the nearest wild deer or boar within 3 tiles (the 3x3 hash cells around it)
// and, with chance 1/8, tames it for that faction at a cost of 5 food. One tame per human per call.
const TAME_FOOD_COST: f32 = 5.0;
const TAME_RADIUS2: f32 = 9.0;

function stepTaming(tick: i32): void {
  // Open-world only (like the herding rules): classic worlds keep their rng stream and goldens.
  if (!openWorldBridges || (tick & 15) != 0 || randF() >= RATE_SCALE) return;
  for (let h = 0; h < activeLimit; h++) {
    const hu = <usize>h;
    if (load<u8>(AG_KIND + hu) != KIND_HUMAN) continue;
    if ((load<u8>(AG_SKILL + hu) & SKILL_HANDLER) == 0) continue;
    const f = agentFaction(hu);
    if (f < 0) continue;
    const foodPtr = FAC_FOOD + (<usize>f << 2);
    if (load<f32>(foodPtr) < TAME_FOOD_COST) continue;

    const hx = load<f32>(AG_X + (hu << 2));
    const hy = load<f32>(AG_Y + (hu << 2));
    const cx = clampI(<i32>hx, 0, gridW - 1) >> 2;
    const cy = clampI(<i32>hy, 0, gridH - 1) >> 2;
    let best = -1;
    let bestD2: f32 = TAME_RADIUS2;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= hashH) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= hashW) continue;
        let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
        let guard = 0;
        while (cur >= 0 && guard < 10) {
          guard++;
          const cu = <usize>cur;
          if (cur != h && load<u8>(AG_KIND + cu) == KIND_ANIMAL && load<u8>(AG_TAME + cu) == 0) {
            const sub = load<u8>(AG_SUBKIND + cu);
            if (sub == ANI_DEER || sub == ANI_BOAR) {
              const ddx = load<f32>(AG_X + (cu << 2)) - hx;
              const ddy = load<f32>(AG_Y + (cu << 2)) - hy;
              const d2 = ddx * ddx + ddy * ddy;
              if (d2 < bestD2) {
                bestD2 = d2;
                best = cur;
              }
            }
          }
          cur = load<i32>(AG_NEXT + (cu << 2));
        }
      }
    }
    if (best < 0 || randInt(8) != 0) continue;
    store<u8>(AG_TAME + <usize>best, <u8>(f + 1));
    store<u8>(AG_STATE + <usize>best, STATE_GRAZE);
    store<f32>(foodPtr, load<f32>(foodPtr) - TAME_FOOD_COST);
  }
}

// Tamed animals haul materials home: a tamed deer or boar within 8 tiles of its owner's base adds
// 0.5 materials to that faction (capped at 500). Open world only, every 64 ticks.
function stepHaulage(tick: i32): void {
  if (!openWorldBridges || (tick & 63) != 0 || randF() >= RATE_SCALE) return;
  for (let i = 0; i < activeLimit; i++) {
    const iu = <usize>i;
    if (load<u8>(AG_KIND + iu) != KIND_ANIMAL) continue;
    const tame = <i32>load<u8>(AG_TAME + iu);
    if (tame == 0) continue;
    const f = tame - 1;
    if (f >= MAX_FACTIONS || load<u8>(FAC_ACTIVE + <usize>f) == 0) continue;
    const fu = <usize>f;
    // Float distance in tile units: a float-to-int cast traps on a non-finite or out-of-range position.
    const dx: f32 = load<f32>(AG_X + (iu << 2)) - <f32>load<u16>(FAC_X + (fu << 1));
    const dy: f32 = load<f32>(AG_Y + (iu << 2)) - <f32>load<u16>(FAC_Y + (fu << 1));
    if (dx * dx + dy * dy > 64.0) continue;
    const m = load<f32>(FAC_MATS + (fu << 2)) + 0.5;
    store<f32>(FAC_MATS + (fu << 2), m > 500.0 ? 500.0 : m);
  }
}

function stepEconomy(tick: i32): void {
  if ((tick & 15) != 0 || randF() >= RATE_SCALE) return;

  // 1. Update per-society commodity prices (demand / supply) & local production wealth
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const u = <usize>f;
    if (load<u8>(FAC_ACTIVE + u) == 0) continue;
    const pop = Mathf.max(1.0, <f32>load<u16>(FAC_POP + (u << 1)));
    const food = load<f32>(FAC_FOOD + (u << 2));
    const water = load<f32>(FAC_WATER + (u << 2));
    const mats = load<f32>(FAC_MATS + (u << 2));
    const lvl = <f32>load<u8>(FAC_LEVEL + u);

    const pFood = clampF((pop * 2.2) / (food + 4.0) * 4.0, 0.5, 25.0);
    const pWater = clampF((pop * 2.2) / (water + 4.0) * 4.0, 0.5, 25.0);
    const pMats = clampF((pop * 1.4) / (mats + 4.0) * 5.0, 0.8, 30.0);
    const pGear = clampF(8.0 + lvl * 1.5 - mats * 0.05, 2.0, 35.0);

    store<f32>(FAC_PRICE_FOOD + (u << 2), pFood);
    store<f32>(FAC_PRICE_WATER + (u << 2), pWater);
    store<f32>(FAC_PRICE_MATS + (u << 2), pMats);
    store<f32>(FAC_PRICE_GEAR + (u << 2), pGear);

    // Local production GDP
    const wPtr = FAC_WEALTH + (u << 2);
    store<f32>(wPtr, load<f32>(wPtr) + pop * 0.25 + lvl * 1.5);
  }

  // 2. Inter-society trade for friendly / Republic pairs
  for (let a = 0; a < MAX_FACTIONS; a++) {
    if (load<u8>(FAC_ACTIVE + <usize>a) == 0) continue;
    for (let b = a + 1; b < MAX_FACTIONS; b++) {
      if (load<u8>(FAC_ACTIVE + <usize>b) == 0) continue;
      const repA = load<u8>(FAC_REPUBLIC + <usize>a);
      const repB = load<u8>(FAC_REPUBLIC + <usize>b);
      const sameRep = repA < <u8>MAX_REPUBLICS && repA == repB;
      const rel = <i32>load<i8>(FAC_REL + <usize>(a * MAX_FACTIONS + b));
      if (!sameRep && rel < 10) continue;

      const ua = <usize>a;
      const ub = <usize>b;
      let fA = load<f32>(FAC_FOOD + (ua << 2));
      let fB = load<f32>(FAC_FOOD + (ub << 2));
      let wA = load<f32>(FAC_WATER + (ua << 2));
      let wB = load<f32>(FAC_WATER + (ub << 2));
      let mA = load<f32>(FAC_MATS + (ua << 2));
      let mB = load<f32>(FAC_MATS + (ub << 2));
      let wealthA = load<f32>(FAC_WEALTH + (ua << 2));
      let wealthB = load<f32>(FAC_WEALTH + (ub << 2));

      let traded: u32 = 0;

      // Comparative-advantage barter (Food <-> Materials, Water <-> Materials, Food <-> Water)
      if (fA > fB + 6.0 && fA > 16.0 && mB > mA + 4.0 && mB > 8.0) {
        fA -= 4.0; fB += 4.0; mB -= 3.0; mA += 3.0;
        traded += 10;
      } else if (fB > fA + 6.0 && fB > 16.0 && mA > mB + 4.0 && mA > 8.0) {
        fB -= 4.0; fA += 4.0; mA -= 3.0; mB += 3.0;
        traded += 10;
      } else if (wA > wB + 6.0 && wA > 16.0 && mB > mA + 4.0 && mB > 8.0) {
        wA -= 4.0; wB += 4.0; mB -= 3.0; mA += 3.0;
        traded += 10;
      } else if (wB > wA + 6.0 && wB > 16.0 && mA > mB + 4.0 && mA > 8.0) {
        wB -= 4.0; wA += 4.0; mA -= 3.0; mB += 3.0;
        traded += 10;
      } else if (fA > fB + 6.0 && fA > 16.0 && wB > wA + 6.0 && wB > 16.0) {
        fA -= 4.0; fB += 4.0; wB -= 4.0; wA += 4.0;
        traded += 10;
      } else if (fB > fA + 6.0 && fB > 16.0 && wA > wB + 6.0 && wA > 16.0) {
        fB -= 4.0; fA += 4.0; wA -= 4.0; wB += 4.0;
        traded += 10;
      }

      // Wealth-backed surplus purchases
      if (traded == 0) {
        if (fA > 28.0 && fA > fB + 8.0 && wealthB >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_FOOD + (ua << 2)) * 1.5, 4.0, 16.0);
          fA -= 4.0; fB += 4.0; wealthB -= pay; wealthA += pay;
          traded += 8;
        } else if (fB > 28.0 && fB > fA + 8.0 && wealthA >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_FOOD + (ub << 2)) * 1.5, 4.0, 16.0);
          fB -= 4.0; fA += 4.0; wealthA -= pay; wealthB += pay;
          traded += 8;
        } else if (wA > 28.0 && wA > wB + 8.0 && wealthB >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_WATER + (ua << 2)) * 1.5, 4.0, 16.0);
          wA -= 4.0; wB += 4.0; wealthB -= pay; wealthA += pay;
          traded += 8;
        } else if (wB > 28.0 && wB > wA + 8.0 && wealthA >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_WATER + (ub << 2)) * 1.5, 4.0, 16.0);
          wB -= 4.0; wA += 4.0; wealthA -= pay; wealthB += pay;
          traded += 8;
        } else if (mA > 22.0 && mA > mB + 6.0 && wealthB >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_MATS + (ua << 2)) * 1.5, 4.0, 16.0);
          mA -= 3.0; mB += 3.0; wealthB -= pay; wealthA += pay;
          traded += 8;
        } else if (mB > 22.0 && mB > mA + 6.0 && wealthA >= 10.0) {
          const pay = clampF(load<f32>(FAC_PRICE_MATS + (ub << 2)) * 1.5, 4.0, 16.0);
          mB -= 3.0; mA += 3.0; wealthA -= pay; wealthB += pay;
          traded += 8;
        }
      }

      // Industrial / Republic commerce in manufactured goods & services
      if (traded == 0 && (sameRep || rel >= 25)) {
        const popA = load<u16>(FAC_POP + (ua << 1));
        const popB = load<u16>(FAC_POP + (ub << 1));
        const indSum =
          <i32>load<u8>(FAC_IND_WATER + ua) +
          <i32>load<u8>(FAC_IND_WORKSHOP + ua) +
          <i32>load<u8>(FAC_IND_CLINIC + ua) +
          <i32>load<u8>(FAC_IND_POWER + ua) +
          <i32>load<u8>(FAC_IND_WATER + ub) +
          <i32>load<u8>(FAC_IND_WORKSHOP + ub) +
          <i32>load<u8>(FAC_IND_CLINIC + ub) +
          <i32>load<u8>(FAC_IND_POWER + ub);
        if (popA >= 6 && popB >= 6 && indSum > 0) {
          traded += 6;
        }
      }

      if (traded > 0) {
        store<f32>(FAC_FOOD + (ua << 2), fA);
        store<f32>(FAC_FOOD + (ub << 2), fB);
        store<f32>(FAC_WATER + (ua << 2), wA);
        store<f32>(FAC_WATER + (ub << 2), wB);
        store<f32>(FAC_MATS + (ua << 2), mA);
        store<f32>(FAC_MATS + (ub << 2), mB);
        const radioMult: f32 = 1.0 + <f32>(<i32>load<u8>(FAC_IND_RADIO + ua) + <i32>load<u8>(FAC_IND_RADIO + ub)) * 0.15;
        const bonus: f32 = (sameRep ? 8.0 : 5.0) * radioMult;
        store<f32>(FAC_WEALTH + (ua << 2), wealthA + bonus);
        store<f32>(FAC_WEALTH + (ub << 2), wealthB + bonus);
        store<u32>(FAC_TRADE_VOL + (ua << 2), load<u32>(FAC_TRADE_VOL + (ua << 2)) + traded);
        store<u32>(FAC_TRADE_VOL + (ub << 2), load<u32>(FAC_TRADE_VOL + (ub << 2)) + traded);
        addStat(ST_TRADE_VOL, <i32>traded);

        // Dispatch physical Trader Caravan along roads
        if (load<u8>(FAC_CARAVAN_CD + ua) == 0 && load<u16>(FAC_POP + (ua << 1)) >= 8) {
          const fx = <f32>load<u16>(FAC_X + (ua << 1)) + 0.5;
          const fy = <f32>load<u16>(FAC_Y + (ua << 1)) + 0.5;
          const gearLvl = <u8>clampI(25 + <i32>load<u8>(FAC_IND_WORKSHOP + ua) * 5, 25, 80);
          const cSlot = spawnAgent(
            KIND_HUMAN,
            ARCH_TRADER,
            fx, fy, 100, 90, 90, 6, 6, gearLvl, 1, 2,
            SOC_SOCIETY,
            <u16>a,
            packPersonality(10, 8, 6, 10),
          );
          if (cSlot >= 0) {
            store<u8>(AG_STATE + <usize>cSlot, STATE_TRADE);
            store<u8>(AG_MISSION_FAC + <usize>cSlot, <u8>b);
            store<u8>(FAC_CARAVAN_CD + ua, 10);
          }
        }
      }

      // Works goods (open world only): ammo and gunpowder for materials between trading societies.
      if (openWorldBridges) {
        tradeWorksGood(ua, ub, FAC_AMMO, 3.0);
        tradeWorksGood(ua, ub, FAC_GUNPOWDER, 2.0);
      }
    }
  }
}

// One exchange of a works good for materials. The seller holds at least 10 of the good, the buyer at
// most 5 of it and at least 20 materials. Deterministic: no rng draws. Called only in open world.
function tradeWorksGood(ua: usize, ub: usize, goodsBase: usize, matCost: f32): void {
  const gA = load<f32>(goodsBase + (ua << 2));
  const gB = load<f32>(goodsBase + (ub << 2));
  const mA = load<f32>(FAC_MATS + (ua << 2));
  const mB = load<f32>(FAC_MATS + (ub << 2));
  let s: usize = ua;
  let b: usize = ub;
  if (gA >= 10.0 && gB <= 5.0 && mB >= 20.0) {
    s = ua;
    b = ub;
  } else if (gB >= 10.0 && gA <= 5.0 && mA >= 20.0) {
    s = ub;
    b = ua;
  } else {
    return;
  }
  store<f32>(goodsBase + (s << 2), load<f32>(goodsBase + (s << 2)) - 1.0);
  store<f32>(goodsBase + (b << 2), load<f32>(goodsBase + (b << 2)) + 1.0);
  store<f32>(FAC_MATS + (b << 2), load<f32>(FAC_MATS + (b << 2)) - matCost);
  store<f32>(FAC_MATS + (s << 2), load<f32>(FAC_MATS + (s << 2)) + matCost);
  store<u32>(FAC_TRADE_VOL + (ua << 2), load<u32>(FAC_TRADE_VOL + (ua << 2)) + 3);
  store<u32>(FAC_TRADE_VOL + (ub << 2), load<u32>(FAC_TRADE_VOL + (ub << 2)) + 3);
}

function stepGroups(tick: i32): void {
  memory.fill(SCR_GRP_COUNTS, 0, MAX_GROUPS * 4);
  memory.fill(SCR_GRP_SX, 0, MAX_GROUPS * 4);
  memory.fill(SCR_GRP_SY, 0, MAX_GROUPS * 4);

  for (let i = 0; i < activeLimit; i++) {
    const u = <usize>i;
    if (load<u8>(AG_KIND + u) != KIND_HUMAN) continue;
    if (load<u8>(AG_SOCIAL + u) != SOC_GROUP) continue;
    const g = <i32>load<u16>(AG_GROUP + (u << 1));
    if (g >= 0 && g < MAX_GROUPS && load<u8>(GRP_ACTIVE + <usize>g) != 0) {
      const cPtr = SCR_GRP_COUNTS + (<usize>g << 2);
      const sxPtr = SCR_GRP_SX + (<usize>g << 2);
      const syPtr = SCR_GRP_SY + (<usize>g << 2);
      store<i32>(cPtr, load<i32>(cPtr) + 1);
      store<f32>(sxPtr, load<f32>(sxPtr) + load<f32>(AG_X + (u << 2)));
      store<f32>(syPtr, load<f32>(syPtr) + load<f32>(AG_Y + (u << 2)));
    }
  }

  for (let g = 0; g < MAX_GROUPS; g++) {
    const ug = <usize>g;
    if (load<u8>(GRP_ACTIVE + ug) == 0 || load<u8>(GRP_KIND + ug) != 1) continue;
    const cnt = load<i32>(SCR_GRP_COUNTS + (ug << 2));
    if (cnt <= 0) {
      store<u8>(GRP_ACTIVE + ug, 0);
      store<u16>(GRP_POP + (ug << 1), 0);
    } else if (cnt == 1 && (tick & 63) == 0 && randF() < RATE_SCALE) {
      // Dissolve stranded 1-person group so member returns to SOC_SOLO
      store<u8>(GRP_ACTIVE + ug, 0);
      store<u16>(GRP_POP + (ug << 1), 0);
    } else {
      const sx = load<f32>(SCR_GRP_SX + (ug << 2));
      const sy = load<f32>(SCR_GRP_SY + (ug << 2));
      store<u16>(GRP_POP + (ug << 1), <u16>cnt);
      store<u16>(GRP_X + (ug << 1), <u16>clampI(<i32>(sx / <f32>cnt), 1, gridW - 2));
      store<u16>(GRP_Y + (ug << 1), <u16>clampI(<i32>(sy / <f32>cnt), 1, gridH - 2));
    }
  }
}

function stepIndustry(f: i32): void {
  const u = <usize>f;
  const pop = <i32>load<u16>(FAC_POP + (u << 1));
  const lvl = <i32>load<u8>(FAC_LEVEL + u);
  const matsPtr = FAC_MATS + (u << 2);
  let mats = load<f32>(matsPtr);
  const waterPtr = FAC_WATER + (u << 2);
  const foodPtr = FAC_FOOD + (u << 2);
  const wealthPtr = FAC_WEALTH + (u << 2);

  let indWater = <i32>load<u8>(FAC_IND_WATER + u);
  let indWorkshop = <i32>load<u8>(FAC_IND_WORKSHOP + u);
  let indClinic = <i32>load<u8>(FAC_IND_CLINIC + u);
  let indPower = <i32>load<u8>(FAC_IND_POWER + u);
  let indTower = <i32>load<u8>(FAC_IND_TOWER + u);
  let indRadio = <i32>load<u8>(FAC_IND_RADIO + u);
  let indGreenhouse = <i32>load<u8>(FAC_IND_GREENHOUSE + u);

  // Production from existing survival industry
  const pMult: f32 = 1.0 + <f32>indPower * 0.25;
  let produced = 0;
  if (indWater > 0) {
    const dw = <f32>indWater * 1.4 * pMult;
    store<f32>(waterPtr, load<f32>(waterPtr) + dw);
    produced += <i32>dw;
  }
  if (indWorkshop > 0) {
    const dm = <f32>indWorkshop * 1.1 * pMult;
    mats += dm;
    produced += <i32>dm;
  }
  if (indPower > 0) {
    const df = <f32>indPower * 1.2;
    store<f32>(foodPtr, load<f32>(foodPtr) + df);
    store<f32>(wealthPtr, load<f32>(wealthPtr) + <f32>indPower * 2.5);
    produced += <i32>df;
  }
  if (indGreenhouse > 0) {
    // Climate-controlled greenhouse food production (immune to Winter/Drought)
    const dg = <f32>indGreenhouse * 2.2 * pMult;
    store<f32>(foodPtr, load<f32>(foodPtr) + dg);
    produced += <i32>dg;
  }
  if (produced > 0) addStat(ST_IND_OUTPUT, produced);

  // Watchtower automated zombie defense
  if (indTower > 0) {
    const fx = <i32>load<u16>(FAC_X + (u << 1));
    const fy = <i32>load<u16>(FAC_Y + (u << 1));
    const range = 10 + indTower * 3;
    const range2 = <f32>(range * range);
    const bx = fx >> 2;
    const by = fy >> 2;
    let shots = indTower;
    for (let dy = -2; dy <= 2 && shots > 0; dy++) {
      const ny = by + dy;
      if (ny < 0 || ny >= hashH) continue;
      for (let dx = -2; dx <= 2 && shots > 0; dx++) {
        const nx = bx + dx;
        if (nx < 0 || nx >= hashW) continue;
        let cur = load<i32>(HASH_HEAD + (<usize>(ny * hashW + nx) << 2));
        let guard = 0;
        while (cur >= 0 && guard < 12 && shots > 0) {
          guard++;
          if (load<u8>(AG_KIND + <usize>cur) == KIND_ZOMBIE) {
            const ox = load<f32>(AG_X + (<usize>cur << 2)) - <f32>fx;
            const oy = load<f32>(AG_Y + (<usize>cur << 2)) - <f32>fy;
            if (ox * ox + oy * oy <= range2) {
              const zHp = <i32>load<u8>(AG_HP + <usize>cur) - (45 + indTower * 10);
              if (zHp <= 0) {
                store<u8>(AG_KIND + <usize>cur, KIND_DEAD);
                addStat(ST_ZKILLS, 1);
                store<u32>(FAC_KILLS + (u << 2), load<u32>(FAC_KILLS + (u << 2)) + 1);
              } else {
                store<u8>(AG_HP + <usize>cur, <u8>zHp);
              }
              shots--;
            }
          }
          cur = load<i32>(AG_NEXT + (<usize>cur << 2));
        }
      }
    }
  }

  // Automatic construction / upgrade from settlement materials
  const curWater = load<f32>(waterPtr);
  if (pop >= 4 && indWater < 5 && (curWater < 45.0 || indWater == 0)) {
    const cost: f32 = 10.0 + <f32>indWater * 8.0;
    if (mats >= cost) {
      mats -= cost;
      indWater++;
      store<u8>(FAC_IND_WATER + u, <u8>indWater);
      pushEvent(EVT_INDUSTRY, f, 0);
    }
  }
  if (pop >= 6 && indWorkshop < 5) {
    const cost: f32 = 14.0 + <f32>indWorkshop * 10.0;
    if (mats >= cost) {
      mats -= cost;
      indWorkshop++;
      store<u8>(FAC_IND_WORKSHOP + u, <u8>indWorkshop);
      if (indWorkshop == 1) {
        const fx = <i32>load<u16>(FAC_X + (u << 1));
        const fy = <i32>load<u16>(FAC_Y + (u << 1));
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (abs(dx) + abs(dy) != 2) continue;
            const wx = clampI(fx + dx, 1, gridW - 2);
            const wy = clampI(fy + dy, 1, gridH - 2);
            const wt = tileAt(wx, wy);
            if (wt == TILE_GRASS || wt == TILE_PARK || wt == TILE_FOREST || wt == TILE_TREE || wt == TILE_BEACH) {
              setTile(wx, wy, TILE_INDUSTRIAL);
              break;
            }
          }
        }
      }
      pushEvent(EVT_INDUSTRY, f, 1);
    }
  }
  if (pop >= 8 && indClinic < 5) {
    const cost: f32 = 16.0 + <f32>indClinic * 10.0;
    if (mats >= cost) {
      mats -= cost;
      indClinic++;
      store<u8>(FAC_IND_CLINIC + u, <u8>indClinic);
      pushEvent(EVT_INDUSTRY, f, 2);
    }
  }
  if (pop >= 12 && lvl >= 2 && indPower < 5) {
    const cost: f32 = 24.0 + <f32>indPower * 14.0;
    if (mats >= cost) {
      mats -= cost;
      indPower++;
      store<u8>(FAC_IND_POWER + u, <u8>indPower);
      pushEvent(EVT_INDUSTRY, f, 3);
    }
  }
  if (pop >= 10 && lvl >= 2 && indTower < 5) {
    const cost: f32 = 20.0 + <f32>indTower * 12.0;
    if (mats >= cost) {
      mats -= cost;
      indTower++;
      store<u8>(FAC_IND_TOWER + u, <u8>indTower);
      pushEvent(EVT_INDUSTRY, f, 4);
    }
  }
  if (pop >= 14 && lvl >= 2 && indPower >= 1 && indRadio < 5) {
    const cost: f32 = 26.0 + <f32>indRadio * 14.0;
    if (mats >= cost) {
      mats -= cost;
      indRadio++;
      store<u8>(FAC_IND_RADIO + u, <u8>indRadio);
      pushEvent(EVT_INDUSTRY, f, 5);
    }
  }
  if (pop >= 12 && indWater >= 1 && indPower >= 1 && indGreenhouse < 5) {
    const cost: f32 = 22.0 + <f32>indGreenhouse * 12.0;
    if (mats >= cost) {
      mats -= cost;
      indGreenhouse++;
      store<u8>(FAC_IND_GREENHOUSE + u, <u8>indGreenhouse);
      pushEvent(EVT_INDUSTRY, f, 6);
    }
  }
  store<f32>(matsPtr, mats);
}

function stepSocieties(tick: i32): void {
  memory.fill(SCR_FAC_COUNTS, 0, MAX_FACTIONS * 4);
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) != KIND_HUMAN) continue;
    if (load<u8>(AG_SOCIAL + <usize>i) != SOC_SOCIETY) continue;
    const f = <i32>load<u16>(AG_GROUP + (<usize>i << 1));
    if (f >= 0 && f < MAX_FACTIONS) {
      const p = SCR_FAC_COUNTS + (<usize>f << 2);
      store<i32>(p, load<i32>(p) + 1);
    }
  }

  const growthMult = cfg(CFG_SETTLEMENT_GROWTH);
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const u = <usize>f;
    if (load<u8>(FAC_ACTIVE + u) == 0) continue;
    const pop = load<i32>(SCR_FAC_COUNTS + (u << 2));
    store<u16>(FAC_POP + (u << 1), <u16>pop);
    if (pop <= 0) {
      store<u8>(FAC_ACTIVE + u, 0);
      const fx = <i32>load<u16>(FAC_X + (u << 1));
      const fy = <i32>load<u16>(FAC_Y + (u << 1));
      pushEvent(EVT_FALLEN, f, (fx << 11) | fy);
      continue;
    }

    const foodPtr = FAC_FOOD + (u << 2);
    const waterPtr = FAC_WATER + (u << 2);
    const matsPtr = FAC_MATS + (u << 2);
    let food = Mathf.max(0.0, load<f32>(foodPtr) - <f32>pop * 0.035);
    let water = Mathf.max(0.0, load<f32>(waterPtr) - <f32>pop * 0.035);

    const birthRate = cfg(CFG_BIRTH_RATE);
    const thresh: f32 = 28.0 / Mathf.max(0.2, growthMult * Mathf.max(0.1, birthRate));
    if (birthRate > 0.01 && food > thresh && water > thresh && pop < 220 && (tick + f * 7) % 24 == 0 && randF() < RATE_SCALE) {
      food -= 10.0;
      water -= 10.0;
      const fx = <f32>load<u16>(FAC_X + (u << 1));
      const fy = <f32>load<u16>(FAC_Y + (u << 1));
      const sx = clampF(fx + (randF() - 0.5) * 6.0, 2.0, <f32>(gridW - 3));
      const sy = clampF(fy + (randF() - 0.5) * 6.0, 2.0, <f32>(gridH - 3));
      if (isPassable(tileAt(<i32>sx, <i32>sy))) {
        // Genetic selection: pick the most prosperous living adult member of society f as parent
        let parentIdx = -1;
        let bestFit = -1;
        const stepScan = activeLimit > 64 ? activeLimit / 32 : 1;
        let checked = 0;
        for (let ai = randInt(stepScan); ai < activeLimit && checked < 32; ai += stepScan) {
          const ua = <usize>ai;
          if (load<u8>(AG_KIND + ua) != KIND_HUMAN) continue;
          if (load<u8>(AG_SOCIAL + ua) != SOC_SOCIETY || <i32>load<u16>(AG_GROUP + (ua << 1)) != f) continue;
          if (load<u16>(AG_AGE + (ua << 1)) < CHILD_MATURITY_AGE) continue;
          checked++;
          const fit = <i32>load<u8>(AG_INV_FOOD + ua) + <i32>load<u8>(AG_INV_WATER + ua) + (<i32>load<u8>(AG_HP + ua) >> 3);
          if (fit > bestFit) {
            bestFit = fit;
            parentIdx = ai;
          }
        }

        const childSlot = birthChild(sx, sy, SOC_SOCIETY, <u16>f, -1, parentIdx, -1);
        if (childSlot >= 0 && (randU32() & 7) == 0) {
          pushEvent(EVT_CHILD_BORN, <i32>SOC_SOCIETY, f);
        }
      }
    }

    // Society active firefighting near settlement center
    if (water >= 6.0) {
      const sfx = <i32>load<u16>(FAC_X + (u << 1));
      const sfy = <i32>load<u16>(FAC_Y + (u << 1));
      for (let probe = 0; probe < 6; probe++) {
        const px = clampI(sfx + randInt(21) - 10, 1, gridW - 2);
        const py = clampI(sfy + randInt(21) - 10, 1, gridH - 2);
        if (load<u8>(FIRE_HEAT + <usize>(py * gridW + px)) > 0) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = clampI(px + dx, 1, gridW - 2);
              const ny = clampI(py + dy, 1, gridH - 2);
              const nIdx = <usize>(ny * gridW + nx);
              store<u8>(FIRE_HEAT + nIdx, 0);
              store<u8>(BURN_COOLDOWN + nIdx, 120);
            }
          }
          water = Mathf.max(0.0, water - 2.0);
          break;
        }
      }
    }
    store<f32>(foodPtr, food);
    store<f32>(waterPtr, water);

    const lvl = load<u8>(FAC_LEVEL + u);
    const mats = load<f32>(matsPtr);
    let nextLvl = lvl;
    if (lvl == 1 && pop >= 8 && mats >= 12.0) nextLvl = 2;
    else if (lvl == 2 && pop >= 16 && mats >= 28.0) nextLvl = 3;
    else if (lvl == 3 && pop >= 28 && mats >= 55.0) nextLvl = 4;

    if (nextLvl > lvl) {
      store<u8>(FAC_LEVEL + u, nextLvl);
      const fx = <i32>load<u16>(FAC_X + (u << 1));
      const fy = <i32>load<u16>(FAC_Y + (u << 1));
      claimTerritory(f, fx, fy, 6 + <i32>nextLvl * 3, nextLvl >= 2);
      pushEvent(EVT_UPGRADED, f, <i32>nextLvl);
    }

    stepRoadConstruction(f);
    stepTerraformingAndFarms(f);
    stepIndustry(f);

    const cCd = load<u8>(FAC_CARAVAN_CD + u);
    if (cCd > 0) store<u8>(FAC_CARAVAN_CD + u, cCd - 1);
    const siege = load<u8>(FAC_UNDER_SIEGE + u);
    if (siege > 0) store<u8>(FAC_UNDER_SIEGE + u, siege - 1);

    // Organized Faction War Parties
    const warTgt = load<u8>(FAC_WAR_TARGET + u);
    if (<i32>warTgt < MAX_FACTIONS && load<u8>(FAC_ACTIVE + <usize>warTgt) != 0 && pop >= 14 && (tick + f * 13) % 48 == 0 && randF() < RATE_SCALE) {
      let sent = 0;
      for (let ai = 0; ai < activeLimit && sent < 4; ai++) {
        const ua = <usize>ai;
        if (load<u8>(AG_KIND + ua) != KIND_HUMAN || load<u8>(AG_SOCIAL + ua) != SOC_SOCIETY) continue;
        if (<i32>load<u16>(AG_GROUP + (ua << 1)) != f) continue;
        // E12.11: the leader stays home (the loop takes the lowest slots first, which are the founders: every war cost its faction its leader).
        if (isFactionLeader(ai, f)) continue;
        if (<i32>load<u8>(AG_MISSION_FAC + ua) < MAX_FACTIONS || load<u8>(AG_STATE + ua) == STATE_TRADE) continue;
        store<u8>(AG_STATE + ua, STATE_RAID);
        store<u8>(AG_MISSION_FAC + ua, warTgt);
        sent++;
      }
    }

    // Republic Allied Reinforcements when a member is under siege
    const myRep = load<u8>(FAC_REPUBLIC + u);
    if (siege > 0 && <i32>myRep < MAX_REPUBLICS) {
      for (let ally = 0; ally < MAX_FACTIONS; ally++) {
        if (ally == f || load<u8>(FAC_ACTIVE + <usize>ally) == 0) continue;
        if (load<u8>(FAC_REPUBLIC + <usize>ally) != myRep) continue;
        if (load<u16>(FAC_POP + (<usize>ally << 1)) < 16 || (tick + ally * 11) % 32 != 0 || randF() >= RATE_SCALE) continue;
        let sentA = 0;
        for (let ai = 0; ai < activeLimit && sentA < 3; ai++) {
          const ua = <usize>ai;
          if (load<u8>(AG_KIND + ua) != KIND_HUMAN || load<u8>(AG_SOCIAL + ua) != SOC_SOCIETY) continue;
          if (<i32>load<u16>(AG_GROUP + (ua << 1)) != ally) continue;
          if (isFactionLeader(ai, ally)) continue;
          if (<i32>load<u8>(AG_MISSION_FAC + ua) < MAX_FACTIONS || load<u8>(AG_STATE + ua) == STATE_TRADE) continue;
          store<u8>(AG_STATE + ua, STATE_GUARD);
          store<u8>(AG_MISSION_FAC + ua, <u8>f);
          sentA++;
        }
        if (sentA > 0) {
          addStat(ST_ALLIED_DISPATCH, sentA);
          pushEvent(EVT_ALLIES_SENT, ally, f);
          break;
        }
      }
    }

    // Wealth-driven banditry: rich settlements attract opportunistic raider parties
    const wb = cfg(CFG_WEALTH_BANDITRY);
    if (wb > 0.01 && (tick & 31) == 0 && randF() < RATE_SCALE) {
      const fWealth = load<f32>(FAC_WEALTH + (u << 2));
      if (fWealth > 180.0) {
        const localRisk = clampF((fWealth - 180.0) / 1500.0, 0.0, 1.0) * wb * 0.18;
        if (randF() < localRisk) {
          const fx = <i32>load<u16>(FAC_X + (u << 1));
          const fy = <i32>load<u16>(FAC_Y + (u << 1));
          const ang = randF() * 6.283;
          const dist = 16.0 + randF() * 8.0;
          const rx = clampI(<i32>(<f32>fx + Mathf.cos(ang) * dist), 2, gridW - 3);
          const ry = clampI(<i32>(<f32>fy + Mathf.sin(ang) * dist), 2, gridH - 3);
          if (isPassable(tileAt(rx, ry))) {
            const count = 2 + randInt(2);
            for (let r = 0; r < count; r++) {
              const rSlot = spawnAgent(
                KIND_HUMAN,
                ARCH_RAIDER,
                <f32>rx + randF(),
                <f32>ry + randF(),
                95, 85, 85, 2, 2, <u8>(18 + randInt(20)), 0, 1,
                SOC_SOLO,
                0xFFFF,
                packPersonality(2 + randInt(4), 10 + randInt(6), 12 + randInt(4), 2 + randInt(4)),
              );
              if (rSlot >= 0) {
                store<u8>(AG_PD_STRATEGY + <usize>rSlot, STRAT_OPPORTUNIST);
                store<u16>(AG_TARGET_X + (<usize>rSlot << 1), <u16>fx);
                store<u16>(AG_TARGET_Y + (<usize>rSlot << 1), <u16>fy);
              }
            }
            pushEvent(EVT_RAID, f, (rx << 11) | ry);
          }
        }
      }
    }
  }
  stepTerritory(tick);
  stepDiplomacyAndRepublics(tick);
  stepEconomy(tick);
  stepSpecialists(tick);
  stepResearch(tick);
  stepWorks(tick);
  stepTaming(tick);
  stepHaulage(tick);
}

function stepBases(tick: i32): void {
  memory.fill(SCR_GRP_COUNTS, 0, MAX_GROUPS * 4);
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) != KIND_HUMAN) continue;
    if (load<u8>(AG_SOCIAL + <usize>i) != SOC_GROUP) continue;
    const g = <i32>load<u16>(AG_GROUP + (<usize>i << 1));
    if (g >= 0 && g < MAX_GROUPS) {
      const p = SCR_GRP_COUNTS + (<usize>g << 2);
      store<i32>(p, load<i32>(p) + 1);
    }
  }

  const birthRate = cfg(CFG_BIRTH_RATE);
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    const kind = load<u8>(BASE_KIND + ub);
    if (kind == BASE_NONE || kind == BASE_KIND_SITE) continue; // sites are run by stepSites (sites.ts)
    const bx0 = <i32>load<u16>(BASE_X + (ub << 1));
    const by0 = <i32>load<u16>(BASE_Y + (ub << 1));
    if (!isPassable(tileAt(bx0, by0))) {
      destroyBase(b);
      continue;
    }
    let owner = load<i32>(BASE_OWNER + (ub << 2));
    let pop = 0;

    if (kind == BASE_STASH || kind == BASE_SOLO_BASE) {
      if (owner >= 0 && owner < activeLimit && load<u8>(AG_KIND + <usize>owner) == KIND_HUMAN) {
        pop = 1;
      } else {
        owner = -1;
        store<i32>(BASE_OWNER + (ub << 2), -1);
      }
    } else if (kind == BASE_GROUP_BASE) {
      if (owner >= 0 && owner < MAX_GROUPS) {
        pop = load<i32>(SCR_GRP_COUNTS + (<usize>owner << 2));
        if (pop <= 0) {
          store<u8>(GRP_ACTIVE + <usize>owner, 0);
          store<i16>(GRP_BASE + (<usize>owner << 1), -1);
          owner = -1;
          store<i32>(BASE_OWNER + (ub << 2), -1);
        }
      } else {
        owner = -1;
        store<i32>(BASE_OWNER + (ub << 2), -1);
      }
    }

    store<u16>(BASE_POP + (ub << 1), <u16>pop);

    if (owner < 0) {
      const totalLoot =
        <i32>load<u16>(BASE_FOOD + (ub << 1)) +
        <i32>load<u16>(BASE_WATER + (ub << 1)) +
        <i32>load<u16>(BASE_GEAR + (ub << 1)) +
        <i32>load<u16>(BASE_MATS + (ub << 1));
      if (totalLoot <= 0 || ((tick & 63) == (b & 63) && randF() < RATE_SCALE)) {
        const hp = <i32>load<u8>(BASE_HP + ub) - (totalLoot <= 0 ? 40 : 1);
        if (hp <= 0) {
          destroyBase(b);
          continue;
        }
        store<u8>(BASE_HP + ub, <u8>hp);
      }
    } else if (
      kind == BASE_GROUP_BASE &&
      pop >= 2 &&
      birthRate > 0.01 &&
      (tick + b * 11) % 48 == 0 && randF() < RATE_SCALE &&
      load<u16>(BASE_FOOD + (ub << 1)) >= 10 &&
      load<u16>(BASE_WATER + (ub << 1)) >= 10 &&
      randF() < 0.35 * birthRate
    ) {
      let parentIdx = -1;
      const stepScan = activeLimit > 64 ? activeLimit / 32 : 1;
      let checked = 0;
      for (let ai = randInt(stepScan); ai < activeLimit && checked < 32; ai += stepScan) {
        const ua = <usize>ai;
        if (load<u8>(AG_KIND + ua) != KIND_HUMAN) continue;
        if (load<u8>(AG_SOCIAL + ua) != SOC_GROUP || <i32>load<u16>(AG_GROUP + (ua << 1)) != owner) continue;
        checked++;
        if (
          load<u16>(AG_AGE + (ua << 1)) >= CHILD_MATURITY_AGE &&
          load<u8>(AG_BIRTH_CD + ua) == 0 &&
          load<u8>(AG_HP + ua) >= 65
        ) {
          parentIdx = ai;
          break;
        }
      }
      if (parentIdx >= 0) {
        store<u16>(BASE_FOOD + (ub << 1), load<u16>(BASE_FOOD + (ub << 1)) - 5);
        store<u16>(BASE_WATER + (ub << 1), load<u16>(BASE_WATER + (ub << 1)) - 5);
        store<u8>(AG_BIRTH_CD + <usize>parentIdx, 80);
        const bx = <f32>load<u16>(BASE_X + (ub << 1));
        const by = <f32>load<u16>(BASE_Y + (ub << 1));
        const sx = clampF(bx + (randF() - 0.5) * 3.0, 2.0, <f32>(gridW - 3));
        const sy = clampF(by + (randF() - 0.5) * 3.0, 2.0, <f32>(gridH - 3));
        const child = birthChild(sx, sy, SOC_GROUP, <u16>owner, <i16>b, parentIdx, -1);
        if (child >= 0 && (randU32() & 3) == 0) {
          pushEvent(EVT_CHILD_BORN, <i32>SOC_GROUP, b);
        }
      }
    }
  }
}

function recountAll(): void {
  let hum = 0;
  let zom = 0;
  let ani = 0;
  let inf = 0;
  let soloH = 0;
  let grpH = 0;
  let socH = 0;
  let sumF = 0;
  let sumW = 0;
  let sumG = 0;
  let sumAdapt = 0;
  let stratCoop = 0;
  let stratRecip = 0;
  let stratDefect = 0;
  let zPacks = 0;
  let caravansActive = 0;
  let children = 0;
  let lastAlive = 0;

  for (let i = 0; i < activeLimit; i++) {
    const k = load<u8>(AG_KIND + <usize>i);
    if (k == KIND_DEAD) continue;
    lastAlive = i + 1;
    if (k == KIND_HUMAN) {
      hum++;
      if (load<u16>(AG_AGE + (<usize>i << 1)) < CHILD_MATURITY_AGE) children++;
      if (load<u8>(AG_INFECTION + <usize>i) > 0) inf++;
      const s = load<u8>(AG_SOCIAL + <usize>i);
      if (s == SOC_SOLO) soloH++;
      else if (s == SOC_GROUP) grpH++;
      else socH++;
      if (load<u8>(AG_STATE + <usize>i) == STATE_TRADE && <i32>load<u8>(AG_MISSION_FAC + <usize>i) < MAX_FACTIONS) {
        caravansActive++;
      }
      sumF += <i32>load<u8>(AG_INV_FOOD + <usize>i);
      sumW += <i32>load<u8>(AG_INV_WATER + <usize>i);
      sumG += <i32>load<u8>(AG_INV_GEAR + <usize>i);
      sumAdapt += <i32>load<i8>(AG_ADAPT_TRUST + <usize>i);
      const st = load<u8>(AG_PD_STRATEGY + <usize>i);
      if (st == STRAT_ALTRUIST || st == STRAT_GEN_TFT) stratCoop++;
      else if (st == STRAT_TFT || st == STRAT_PAVLOV) stratRecip++;
      else stratDefect++;
    } else if (k == KIND_ZOMBIE) {
      zom++;
      if (load<u8>(AG_SUBKIND + <usize>i) == ZOM_ALPHA) zPacks++;
    } else if (k == KIND_ANIMAL) {
      ani++;
    }
  }
  activeLimit = lastAlive;
  freeCursor = 0;

  let facCount = 0;
  let sumWealth: f32 = 0.0;
  let sumPF: f32 = 0.0;
  let sumPW: f32 = 0.0;
  let sumPG: f32 = 0.0;
  let sumPM: f32 = 0.0;
  let indW = 0;
  let indShop = 0;
  let indClin = 0;
  let indPow = 0;
  let indTow = 0;
  let indRad = 0;
  let indGrn = 0;
  let warsActive = 0;
  for (let f = 0; f < MAX_FACTIONS; f++) {
    const u = <usize>f;
    if (load<u8>(FAC_ACTIVE + u) != 0) {
      facCount++;
      sumWealth += load<f32>(FAC_WEALTH + (u << 2));
      sumPF += load<f32>(FAC_PRICE_FOOD + (u << 2));
      sumPW += load<f32>(FAC_PRICE_WATER + (u << 2));
      sumPG += load<f32>(FAC_PRICE_GEAR + (u << 2));
      sumPM += load<f32>(FAC_PRICE_MATS + (u << 2));
      indW += <i32>load<u8>(FAC_IND_WATER + u);
      indShop += <i32>load<u8>(FAC_IND_WORKSHOP + u);
      indClin += <i32>load<u8>(FAC_IND_CLINIC + u);
      indPow += <i32>load<u8>(FAC_IND_POWER + u);
      indTow += <i32>load<u8>(FAC_IND_TOWER + u);
      indRad += <i32>load<u8>(FAC_IND_RADIO + u);
      indGrn += <i32>load<u8>(FAC_IND_GREENHOUSE + u);
      if (<i32>load<u8>(FAC_WAR_TARGET + u) < MAX_FACTIONS) warsActive++;
    }
  }

  let repCount = 0;
  for (let r = 0; r < MAX_REPUBLICS; r++) {
    if (load<u8>(REP_ACTIVE + <usize>r) != 0) repCount++;
  }

  let roadTiles = 0;
  let terrTiles = 0;
  let activeFires = 0;
  for (let i = 0; i < gridN; i += 4) {
    if (load<u8>(TILE_TYPE + <usize>i) == TILE_ROAD) roadTiles += 4;
    if (load<u8>(FACTION_CLAIM + <usize>i) != 0) terrTiles += 4;
    if (load<u8>(FIRE_HEAT + <usize>i) > 0) activeFires += 4;
  }

  setStat(ST_HUMANS, hum);
  setStat(ST_ZOMBIES, zom);
  setStat(ST_ANIMALS, ani);
  setStat(ST_INFECTED, inf);
  setStat(ST_SOLO_HUMANS, soloH);
  setStat(ST_GROUP_HUMANS, grpH);
  setStat(ST_SOC_HUMANS, socH);
  setStat(ST_SETTLEMENTS, facCount);
  setStat(ST_ZOMBIE_PACKS, zPacks);
  setStat(ST_AVG_FOOD, hum > 0 ? (sumF * 10) / hum : 0);
  setStat(ST_AVG_WATER, hum > 0 ? (sumW * 10) / hum : 0);
  setStat(ST_AVG_GEAR, hum > 0 ? sumG / hum : 0);
  setStat(ST_ACTIVE_AG, activeLimit);
  setStat(ST_REPUBLICS, repCount);
  setStat(ST_ROAD_TILES, roadTiles);
  setStat(ST_TERRITORY_TILES, terrTiles);
  setStat(ST_GLOBAL_WEALTH, <i32>sumWealth);
  setStat(ST_AVG_P_FOOD, facCount > 0 ? <i32>((sumPF / <f32>facCount) * 100.0) : 400);
  setStat(ST_AVG_P_WATER, facCount > 0 ? <i32>((sumPW / <f32>facCount) * 100.0) : 400);
  setStat(ST_AVG_P_GEAR, facCount > 0 ? <i32>((sumPG / <f32>facCount) * 100.0) : 800);
  setStat(ST_AVG_P_MATS, facCount > 0 ? <i32>((sumPM / <f32>facCount) * 100.0) : 500);
  setStat(ST_AVG_ADAPT_TRUST, hum > 0 ? (sumAdapt * 10) / hum : 0);
  setStat(ST_STRAT_COOP, stratCoop);
  setStat(ST_STRAT_RECIP, stratRecip);
  setStat(ST_STRAT_DEFECT, stratDefect);
  setStat(ST_ACTIVE_FIRES, activeFires);
  setStat(ST_IND_WATER, indW);
  setStat(ST_IND_WORKSHOPS, indShop);
  setStat(ST_IND_CLINICS, indClin);
  setStat(ST_IND_GENERATORS, indPow);
  setStat(ST_CARAVANS_ACTIVE, caravansActive);
  setStat(ST_IND_TOWERS, indTow);
  setStat(ST_IND_RADIOS, indRad);
  setStat(ST_IND_GREENHOUSES, indGrn);
  setStat(ST_WARS_ACTIVE, warsActive >> 1);

  let stashes = 0;
  let groupBases = 0;
  for (let b = 0; b < MAX_BASES; b++) {
    const bk = load<u8>(BASE_KIND + <usize>b);
    if (bk == BASE_STASH || bk == BASE_SOLO_BASE) stashes++;
    else if (bk == BASE_GROUP_BASE) groupBases++;
  }
  setStat(ST_STASHES, stashes);
  setStat(ST_GROUP_BASES, groupBases);
  setStat(ST_CHILDREN, children);
}

/*
 * Clock rescale (E2). 1 tick = 1 real second; DAY_TICKS = 1440. Dead Grid ran a 200-tick day, so every
 * periodic world rule keeps its per-day count: a rule that fired every P old ticks now fires on each
 * eligible tick with probability RATE_SCALE = 200/1440 (same events per day as before).
 * Season: 400 old ticks (2 days) -> 10080 (7 days). Day: tick / 200 -> tick / 1440.
 *
 *  Rule                                     old period (ticks)    per day    new
 *  stepHuman hunger and thirst              8                     25         gate RATE_SCALE on the 8-slot
 *  stepHuman age (CHILD_MATURITY 250)       4                     50         gate RATE_SCALE on the 4-slot
 *  stepHuman birth cooldown decrement       16                    12.5       gate RATE_SCALE
 *  stepBases birth cooldown set (80)        80 decrements        6.4 days   value kept, rate restored by gate
 *  stepHuman adaptation trust decay         32                    6.25       gate RATE_SCALE
 *  stepHuman stash scavenge scan            16                    12.5       gate RATE_SCALE
 *  solo / group founding attempts           30, 40, 64, 100       per day    gate RATE_SCALE each
 *  zombie damage to hideouts and bases      8                     25         gate RATE_SCALE
 *  animal regen / breeding                  32 / 128              6.25 / 1.6 gate RATE_SCALE each
 *  scent diffusion                          4                     50         gate RATE_SCALE
 *  loot respawn (per cell, 128-phase)       chance prob           -          prob * RATE_SCALE (float compare)
 *  road decay and repair (per tile)         16                    12.5       gate RATE_SCALE per tile
 *  water flow                               4                     50         gate RATE_SCALE
 *  fire spread                              4                     50         gate RATE_SCALE
 *  burn cooldown decrement                  8 (inside fire pass)  25         unchanged (pass already gated)
 *  natural disasters                        64, p * 0.12          -          p * 0.12 * RATE_SCALE
 *  zombie migration                         128, 2 * rate         -          expected * RATE_SCALE
 *  herd fallback respawn                    16                    90         gate RATE_SCALE
 *  stepTerritory (called every 8)           8                     180        gate RATE_SCALE per call
 *  stepDiplomacy / relation boost           32 / 64               -          gate RATE_SCALE
 *  specialists / haulage / group dissolve   64                    -          gate RATE_SCALE
 *  economy / taming / works / research      16 / 16 / 32 / 32     -          gate RATE_SCALE
 *  societies birth / war / ally / warband   24 / 48 / 32 / 32     -          gate RATE_SCALE
 *  bases siege attrition / base birth       64 / 48               -          gate RATE_SCALE
 *
 * Kept in ticks (responsiveness, not a per-day rate): movement and steering parity, AI retarget and
 * encounter cadences (stepHuman encounter 4, steer 75, zombie retarget 50, graze 60), combat cooldowns
 * (AG_COOLDOWN). Per-contact combat knobs are scaled by the balance constants at the top of this file.
 */
/** Host: puts the kernel clock at world tick `t` (a resumed world or a new window), so day and season rules (tick % 1440) follow the world. */
export function setTick(t: i32): void {
  setStat(ST_TICK, t);
  setStat(ST_DAY, t / DAY_TICKS);
  setStat(ST_SEASON, currentSeason(t));
}

export function stepTicks(count: i32): void {
  for (let s = 0; s < count; s++) {
    const tick = stat(ST_TICK) + 1;
    setStat(ST_TICK, tick);
    setStat(ST_DAY, tick / DAY_TICKS);
    setStat(ST_SEASON, currentSeason(tick));

    rebuildSpatialHash();
    updateScentAndLoot(tick);
    updateRoads(tick);
    stepWater(tick);
    stepFire(tick);

    // Organic natural disasters
    const dRate = cfg(CFG_DISASTER_RATE);
    if (dRate > 0.01 && (tick & 63) == 0 && randF() < dRate * 0.12 * RATE_SCALE) {
      const dx = 16 + randInt(gridW - 32);
      const dy = 16 + randInt(gridH - 32);
      const kind = randInt(5);
      if (kind == 0) disasterWildfire(dx, dy, 8);
      else if (kind == 1) disasterFlood(dx, dy, 14);
      else if (kind == 2) disasterQuake(dx, dy, 14);
      else if (kind == 3) disasterPlague(dx, dy, 16);
      else disasterDrought(dx, dy, 18);
    }

    const migRate = cfg(CFG_ZOMBIE_MIGRATION);
    if (migRate > 0.01 && (tick & 127) == 0) {
      const expected = migRate * 2.0 * RATE_SCALE;
      const migCount = <i32>expected + (randF() < (expected - <f32><i32>expected) ? 1 : 0);
      for (let m = 0; m < migCount; m++) {
        const edge = randInt(4);
        let mx = 4; let my = 4;
        if (edge == 0) { mx = 4 + randInt(gridW - 8); my = 4; }
        else if (edge == 1) { mx = 4 + randInt(gridW - 8); my = gridH - 5; }
        else if (edge == 2) { mx = 4; my = 4 + randInt(gridH - 8); }
        else { mx = gridW - 5; my = 4 + randInt(gridH - 8); }
        if (isPassable(tileAt(mx, my))) {
          const sub: u8 = randInt(16) == 0 ? ZOM_ALPHA : ZOM_WALKER;
          spawnAgent(KIND_ZOMBIE, sub, <f32>mx, <f32>my, 85, 60, 60, 0, 0, 0, 0, 0, SOC_SOLO, 0xFFFF, 0);
        }
      }
    }

    // Wilderness herd migration fallback so wildlife rebounds after disasters or heavy hunting
    if ((tick & 15) == 0 && cfg(CFG_INIT_ANIMALS) >= 100.0 && randF() < RATE_SCALE) {
      const floorPop = clampI(<i32>(cfg(CFG_INIT_ANIMALS) * 0.25), 40, 10000);
      if (stat(ST_ANIMALS) < floorPop) {
        const pos = findSpawnTile(TILE_FOREST, TILE_GRASS);
        const hx = pos % gridW;
        const hy = pos / gridW;
        for (let h = 0; h < 8; h++) {
          const subA: u8 = h == 7 && randInt(3) == 0 ? ANI_WOLF : (h % 3 == 0 ? ANI_BOAR : ANI_DEER);
          const aSlot = spawnAgent(
            KIND_ANIMAL,
            subA,
            <f32>hx + randF(),
            <f32>hy + randF(),
            <u8>(subA == ANI_BOAR ? 70 : 50),
            85, 85, 0, 0, 0, 0, 0,
            SOC_SOLO,
            0xFFFF,
            0,
          );
          if (aSlot >= 0) addStat(ST_ANIMALS, 1);
        }
      }
    }

    stepRepel(tick, gridN);
    for (let i = 0; i < activeLimit; i++) {
      const k = load<u8>(AG_KIND + <usize>i);
      if (k == KIND_HUMAN) { stepSerum(i, tick); stepHuman(i, tick); }
      else if (k == KIND_ZOMBIE) stepZombie(i, tick);
      else if (k == KIND_ANIMAL) stepAnimal(i, tick);
    }
    stepOrders(tick, activeLimit);
    stepLoyalty(tick, activeLimit);

    if ((tick & 7) == 0) {
      stepGroups(tick);
      stepSocieties(tick);
      stepBases(tick);
      stepSites(tick);
    }
  }
  recountAll();
}

// ---- Rendering ----
@inline function biomeColor(t: u8): u32 {
  switch (t) {
    case TILE_WATER:      return 0xFF5C351E;
    case TILE_BEACH:      return 0xFF7CA8B8;
    case TILE_SWAMP:      return 0xFF344835;
    case TILE_GRASS:      return 0xFF334C2F;
    case TILE_FOREST:     return 0xFF23381E;
    case TILE_HILL:       return 0xFF4F5456;
    case TILE_MOUNTAIN:   return 0xFF707478;
    case TILE_ROAD:       return 0xFF42454A;
    case TILE_TOWN:       return 0xFF565E68;
    case TILE_CITY:       return 0xFF646C76;
    case TILE_MILITARY:   return 0xFF354A46;
    case TILE_FARM:       return 0xFF39594A;
    case TILE_INDUSTRIAL: return 0xFF4B4957;
    case TILE_WALL:       return 0xFF9AA3AD;
    case TILE_TREE:       return 0xFF1A2E16;
    case TILE_BUILDING:   return 0xFF7A6E62;
    case TILE_STREET:     return 0xFF4A4D52;
    case TILE_PARK:       return 0xFF3F6A38;
    case TILE_BRIDGE:     return 0xFF2B4A6B; // wood brown (#6B4A2B)
    case TILE_FENCE:      return 0xFF6A7A8A;
    default:              return 0xFF334C2F;
  }
}

@inline function blendABGR(base: u32, over: u32, alpha: u32): u32 {
  const inv = 255 - alpha;
  const r = (((base & 0xFF) * inv + (over & 0xFF) * alpha) >> 8) & 0xFF;
  const g = ((((base >> 8) & 0xFF) * inv + ((over >> 8) & 0xFF) * alpha) >> 8) & 0xFF;
  const b = ((((base >> 16) & 0xFF) * inv + ((over >> 16) & 0xFF) * alpha) >> 8) & 0xFF;
  return 0xFF000000 | (b << 16) | (g << 8) | r;
}

export function renderFrame(overlayMode: i32, drawAgents: i32): void {
  for (let i = 0; i < gridN; i++) {
    const t = load<u8>(TILE_TYPE + <usize>i);
    let col = biomeColor(t);

    if (overlayMode == 4) {
      // Topography hypsometric + contour lines
      const el = <i32>load<u8>(ELEVATION + <usize>i);
      if (t == TILE_WATER) {
        col = 0xFF62371D;
      } else {
        const contour = (el & 15) < 2;
        const r = clampI(el - 20, 20, 230);
        const g = clampI(190 - abs(el - 115), 35, 210);
        const b = clampI(80 + (el >> 2), 40, 160);
        col = contour ? 0xFF20252A : (0xFF000000 | (<u32>b << 16) | (<u32>g << 8) | <u32>r);
      }
    } else if (overlayMode == 6) {
      // Water & Fire hydrological overlay
      const wd = <u32>load<u8>(WATER_DEPTH + <usize>i);
      const fh = <u32>load<u8>(FIRE_HEAT + <usize>i);
      if (fh > 0) {
        col = 0xFF000000 | (clampI(<i32>fh, 60, 255) << 8) | 0xFF;
      } else if (wd > 0) {
        const b = clampI(<i32>(90 + wd), 90, 255);
        const g = clampI(<i32>(50 + (wd >> 1)), 40, 180);
        col = 0xFF000000 | (<u32>b << 16) | (<u32>g << 8) | 0x1E;
      } else {
        col = blendABGR(col, 0xFF14181E, 90);
      }
    } else if (overlayMode == 5) {
      // Nations & Republics overlay with crisp borders
      const claim = <i32>load<u8>(FACTION_CLAIM + <usize>i);
      if (claim > 0 && claim <= MAX_FACTIONS) {
        const f = claim - 1;
        const rep = <i32>load<u8>(FAC_REPUBLIC + <usize>f);
        const fCol = rep < MAX_REPUBLICS
          ? load<u32>(REP_COLOR + (<usize>rep << 2))
          : load<u32>(FAC_COLOR + (<usize>f << 2));
        const x = i % gridW;
        const y = i / gridW;
        const isBorder =
          (x > 0 && <i32>load<u8>(FACTION_CLAIM + <usize>(i - 1)) != claim) ||
          (x < gridW - 1 && <i32>load<u8>(FACTION_CLAIM + <usize>(i + 1)) != claim) ||
          (y > 0 && <i32>load<u8>(FACTION_CLAIM + <usize>(i - gridW)) != claim) ||
          (y < gridH - 1 && <i32>load<u8>(FACTION_CLAIM + <usize>(i + gridW)) != claim);
        col = blendABGR(col, fCol, isBorder ? 225 : 135);
      }
      if (t == TILE_ROAD && load<u8>(ROAD_COND + <usize>i) >= 200) {
        col = 0xFFD8D0C8;
      }
    } else if (overlayMode == 1) {
      const claim = <i32>load<u8>(FACTION_CLAIM + <usize>i);
      if (claim > 0 && claim <= MAX_FACTIONS) {
        col = blendABGR(col, load<u32>(FAC_COLOR + (<usize>(claim - 1) << 2)), 135);
      }
    } else if (overlayMode == 2) {
      const f = <u32>load<u8>(LOOT_FOOD + <usize>i);
      const w = <u32>load<u8>(LOOT_WATER + <usize>i);
      const g = <u32>load<u8>(LOOT_GEAR + <usize>i);
      if (f > 0 || w > 0 || g > 0) {
        const rC = clampI(<i32>(g * 3), 0, 255);
        const gC = clampI(<i32>(f * 4 + g * 2), 0, 255);
        const bC = clampI(<i32>(w * 5 + g * 2), 0, 255);
        col = blendABGR(col, 0xFF000000 | (<u32>bC << 16) | (<u32>gC << 8) | <u32>rC, 195);
      }
    } else if (overlayMode == 3) {
      const sc = <u32>load<u8>(SCENT_HEAT + <usize>i);
      if (sc > 4) {
        col = blendABGR(col, 0xFF000000 | (sc << 8) | 0xFF, sc > 220 ? 220 : sc);
      }
    } else if (overlayMode == 7) {
      // Industry & Trade Routes overlay
      const claim = <i32>load<u8>(FACTION_CLAIM + <usize>i);
      if (claim > 0 && claim <= MAX_FACTIONS) {
        col = blendABGR(col, load<u32>(FAC_COLOR + (<usize>(claim - 1) << 2)), 85);
      }
      if (t == TILE_INDUSTRIAL) col = 0xFF40B8FF;
      else if (t == TILE_FARM) col = 0xFF48C468;
      else if (t == TILE_ROAD) col = 0xFFC0C8D0;
    } else {
      // Standard: subtle hillshade + territory tint + optional Winter frost
      const el = <i32>load<u8>(ELEVATION + <usize>i);
      if (el > 140) col = blendABGR(col, 0xFFFFFFFF, <u32>((el - 140) >> 2));
      const claim = <i32>load<u8>(FACTION_CLAIM + <usize>i);
      if (claim > 0 && claim <= MAX_FACTIONS) {
        col = blendABGR(col, load<u32>(FAC_COLOR + (<usize>(claim - 1) << 2)), 42);
      }
      if (stat(ST_SEASON) == 3 && cfg(CFG_SEASONS) > 0.01 && (t == TILE_GRASS || t == TILE_PARK || t == TILE_FOREST || t == TILE_TREE || t == TILE_HILL || t == TILE_FARM)) {
        col = blendABGR(col, 0xFFF5ECE6, 38);
      }
    }

    // Charred ground ash tint
    const cd = <i32>load<u8>(BURN_COOLDOWN + <usize>i);
    if (cd > 20) {
      col = blendABGR(col, 0xFF1A1C20, <u32>clampI(cd >> 1, 15, 115));
    }

    // Active wildfire glow in any overlay
    const fh = <i32>load<u8>(FIRE_HEAT + <usize>i);
    if (fh > 8) {
      const fireCol = 0xFF000000 | (<u32>clampI(fh, 80, 220) << 8) | 0xFF;
      col = blendABGR(col, fireCol, <u32>clampI(fh + 40, 60, 230));
    }

    store<u32>(FRAME_RGBA + (<usize>i << 2), col);
  }

  // Draw non-city bases and stashes onto the frame buffer
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    const bk = load<u8>(BASE_KIND + ub);
    if (bk == BASE_NONE) continue;
    const bx = <i32>load<u16>(BASE_X + (ub << 1));
    const by = <i32>load<u16>(BASE_Y + (ub << 1));
    const bCol: u32 = bk == BASE_GROUP_BASE ? 0xFFC8E050 : (bk == BASE_SOLO_BASE ? 0xFF4888E8 : 0xFF42A8D8);
    const rad = bk == BASE_GROUP_BASE ? 1 : 0;
    if (bk == BASE_SOLO_BASE) {
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 1; dx++) {
          const px = clampI(bx + dx, 0, gridW - 1);
          const py = clampI(by + dy, 0, gridH - 1);
          store<u32>(FRAME_RGBA + (<usize>(py * gridW + px) << 2), bCol);
        }
      }
    } else {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const px = clampI(bx + dx, 0, gridW - 1);
          const py = clampI(by + dy, 0, gridH - 1);
          store<u32>(FRAME_RGBA + (<usize>(py * gridW + px) << 2), bCol);
        }
      }
    }
  }

  if (drawAgents != 0) {
    for (let i = 0; i < activeLimit; i++) {
      const k = load<u8>(AG_KIND + <usize>i);
      if (k == KIND_DEAD) continue;
      const ax = clampI(<i32>load<f32>(AG_X + (<usize>i << 2)), 0, gridW - 1);
      const ay = clampI(<i32>load<f32>(AG_Y + (<usize>i << 2)), 0, gridH - 1);
      const idx = ay * gridW + ax;
      let col: u32 = 0xFF4B53E5; // zombie crimson
      if (k == KIND_HUMAN) {
        const hState = load<u8>(AG_STATE + <usize>i);
        if (hState == STATE_TRADE) {
          col = 0xFF40D8FF; // gold trader caravan
        } else if (hState == STATE_RAID && load<u8>(AG_SOCIAL + <usize>i) == SOC_SOCIETY) {
          col = 0xFF3070FF; // orange-red war party
        } else if (load<u8>(AG_INFECTION + <usize>i) > 0) {
          col = 0xFF3FD6D6;
        } else if (load<u16>(AG_AGE + (<usize>i << 1)) < CHILD_MATURITY_AGE) {
          col = 0xFFE0FFB8; // mint-white for children
        } else if (load<u8>(AG_SOCIAL + <usize>i) == SOC_SOCIETY) {
          const f = <i32>load<u16>(AG_GROUP + (<usize>i << 1));
          col = (f >= 0 && f < MAX_FACTIONS) ? load<u32>(FAC_COLOR + (<usize>f << 2)) : 0xFFF5F5F5;
        } else if (load<u8>(AG_SOCIAL + <usize>i) == SOC_GROUP) {
          col = 0xFFFFD8A8; // warm sky for small groups
        } else {
          col = 0xFFF5F5F5;
        }
      } else if (k == KIND_ANIMAL) {
        col = load<u8>(AG_SUBKIND + <usize>i) == ANI_WOLF ? 0xFF90A8D8 : 0xFF52B8E0;
      } else if (load<u8>(AG_SUBKIND + <usize>i) == ZOM_ALPHA) {
        col = 0xFF9038E8; // alpha purple-red
      }
      store<u32>(FRAME_RGBA + (<usize>idx << 2), col);
    }
  }
}

// ---- Brushes ----
export function brushSpawnZombies(cx: i32, cy: i32, radius: i32, count: i32): void {
  const r = clampI(radius, 1, 60);
  for (let n = 0; n < count; n++) {
    const ang = randF() * 6.283;
    const dist = Mathf.sqrt(randF()) * <f32>r;
    const x = clampI(<i32>(<f32>cx + Mathf.cos(ang) * dist), 1, gridW - 2);
    const y = clampI(<i32>(<f32>cy + Mathf.sin(ang) * dist), 1, gridH - 2);
    if (isPassable(tileAt(x, y))) {
      spawnAgent(KIND_ZOMBIE, <u8>(n % 12 == 0 ? ZOM_ALPHA : (n % 4 == 0 ? ZOM_RUNNER : ZOM_WALKER)), <f32>x + randF(), <f32>y + randF(), 85, 60, 60, 0, 0, 0, 0, 0, SOC_SOLO, 0xFFFF, 0);
    }
  }
  recountAll();
}

export function brushSpawnHumans(cx: i32, cy: i32, radius: i32, count: i32): void {
  const r = clampI(radius, 1, 60);
  for (let n = 0; n < count; n++) {
    const ang = randF() * 6.283;
    const dist = Mathf.sqrt(randF()) * <f32>r;
    const x = clampI(<i32>(<f32>cx + Mathf.cos(ang) * dist), 1, gridW - 2);
    const y = clampI(<i32>(<f32>cy + Mathf.sin(ang) * dist), 1, gridH - 2);
    if (isPassable(tileAt(x, y))) {
      const slot = spawnAgent(KIND_HUMAN, <u8>randInt(6), <f32>x + randF(), <f32>y + randF(), 100, 90, 90, 3, 3, <u8>(15 + randInt(25)), 1, 1, SOC_SOLO, 0xFFFF, packPersonality(randInt(16), randInt(16), randInt(16), randInt(16)));
      if (slot >= 0) {
        store<u16>(AG_AGE + (<usize>slot << 1), CHILD_MATURITY_AGE + <u16>randInt(400));
      }
    }
  }
  recountAll();
}

export function brushSpawnAnimals(cx: i32, cy: i32, radius: i32, count: i32): void {
  const r = clampI(radius, 1, 60);
  for (let n = 0; n < count; n++) {
    const ang = randF() * 6.283;
    const dist = Mathf.sqrt(randF()) * <f32>r;
    const x = clampI(<i32>(<f32>cx + Mathf.cos(ang) * dist), 1, gridW - 2);
    const y = clampI(<i32>(<f32>cy + Mathf.sin(ang) * dist), 1, gridH - 2);
    if (isPassable(tileAt(x, y))) {
      spawnAgent(KIND_ANIMAL, <u8>(n % 5 == 0 ? ANI_WOLF : (n % 3 == 0 ? ANI_BOAR : ANI_DEER)), <f32>x + randF(), <f32>y + randF(), 55, 85, 85, 0, 0, 0, 0, 0, SOC_SOLO, 0xFFFF, 0);
    }
  }
  recountAll();
}

export function brushAirdrop(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 1, 40);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      if (!isPassable(load<u8>(TILE_TYPE + idx))) continue;
      store<u8>(LOOT_FOOD + idx, <u8>clampI(<i32>load<u8>(LOOT_FOOD + idx) + 35, 0, 255));
      store<u8>(LOOT_WATER + idx, <u8>clampI(<i32>load<u8>(LOOT_WATER + idx) + 35, 0, 255));
      store<u8>(LOOT_GEAR + idx, <u8>clampI(<i32>load<u8>(LOOT_GEAR + idx) + 45, 0, 255));
    }
  }
  addScent(clampI(cx, 0, gridW - 1), clampI(cy, 0, gridH - 1), 220);
}

export function brushClear(cx: i32, cy: i32, radius: i32): void {
  const r2 = <f32>(radius * radius);
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) == KIND_DEAD) continue;
    const dx = load<f32>(AG_X + (<usize>i << 2)) - <f32>cx;
    const dy = load<f32>(AG_Y + (<usize>i << 2)) - <f32>cy;
    if (dx * dx + dy * dy <= r2) {
      store<u8>(AG_KIND + <usize>i, KIND_DEAD);
    }
  }
  recountAll();
}

export function findNearestAgent(wx: f32, wy: f32, maxDist: f32): i32 {
  let best = -1;
  let bestD2 = maxDist * maxDist;
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) == KIND_DEAD) continue;
    const dx = load<f32>(AG_X + (<usize>i << 2)) - wx;
    const dy = load<f32>(AG_Y + (<usize>i << 2)) - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

// ---- Natural Disasters (Organic + Spawnable) ----
export function disasterWildfire(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 2, 40);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      const t = load<u8>(TILE_TYPE + idx);
      if (
        (t == TILE_FOREST || t == TILE_TREE || t == TILE_GRASS || t == TILE_PARK || t == TILE_FARM || t == TILE_TOWN || t == TILE_BUILDING) &&
        load<u8>(WATER_DEPTH + idx) <= 2 &&
        load<u8>(BURN_COOLDOWN + idx) == 0
      ) {
        store<u8>(FIRE_HEAT + idx, 190);
      }
    }
  }
  addStat(ST_DISASTERS, 1);
  pushEvent(EVT_DISASTER, 0, (cx << 11) | cy);
}

export function brushExtinguish(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 1, 45);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      store<u8>(FIRE_HEAT + idx, 0);
      store<u8>(BURN_COOLDOWN + idx, 140);
      const wd = <i32>load<u8>(WATER_DEPTH + idx);
      if (wd < 8) store<u8>(WATER_DEPTH + idx, <u8>(wd + 4 > 8 ? 8 : wd + 4));
    }
  }
}

export function disasterFlood(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 2, 45);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      const nw = <i32>load<u8>(WATER_DEPTH + idx) + 48;
      store<u8>(WATER_DEPTH + idx, <u8>(nw > 255 ? 255 : nw));
      store<u8>(FIRE_HEAT + idx, 0);
    }
  }
  addStat(ST_DISASTERS, 1);
  pushEvent(EVT_DISASTER, 1, (cx << 11) | cy);
}

export function disasterQuake(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 2, 45);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      const shift = randInt(37) - 18;
      store<u8>(ELEVATION + idx, <u8>clampI(<i32>load<u8>(ELEVATION + idx) + shift, 0, 255));
      if (load<u8>(TILE_TYPE + idx) == TILE_WALL && (randU32() & 1) == 0) {
        store<u8>(TILE_TYPE + idx, TILE_GRASS);
      }
    }
  }
  addStat(ST_DISASTERS, 1);
  pushEvent(EVT_DISASTER, 2, (cx << 11) | cy);
}

export function disasterPlague(cx: i32, cy: i32, radius: i32): void {
  const r2 = <f32>(radius * radius);
  for (let i = 0; i < activeLimit; i++) {
    if (load<u8>(AG_KIND + <usize>i) != KIND_HUMAN) continue;
    const dx = load<f32>(AG_X + (<usize>i << 2)) - <f32>cx;
    const dy = load<f32>(AG_Y + (<usize>i << 2)) - <f32>cy;
    if (dx * dx + dy * dy <= r2) {
      store<u8>(AG_INFECTION + <usize>i, <u8>clampI(<i32>load<u8>(AG_INFECTION + <usize>i) + 90, 1, 240));
    }
  }
  addStat(ST_DISASTERS, 1);
  pushEvent(EVT_DISASTER, 3, (cx << 11) | cy);
}

export function disasterDrought(cx: i32, cy: i32, radius: i32): void {
  const r = clampI(radius, 2, 55);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = <usize>(y * gridW + x);
      const nw = <i32>load<u8>(WATER_DEPTH + idx) - 45;
      store<u8>(WATER_DEPTH + idx, <u8>(nw > 0 ? nw : 0));
      store<u8>(LOOT_WATER + idx, 0);
    }
  }
  addStat(ST_DISASTERS, 1);
  pushEvent(EVT_DISASTER, 4, (cx << 11) | cy);
}

export function brushPaintZone(cx: i32, cy: i32, radius: i32, tileType: u8): void {
  const r = clampI(radius, 1, 40);
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const y = clampI(cy + dy, 1, gridH - 2);
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = clampI(cx + dx, 1, gridW - 2);
      const idx = y * gridW + x;
      const cur = load<u8>(TILE_TYPE + <usize>idx);
      if (cur == TILE_WATER || cur == TILE_MOUNTAIN) continue;
      store<u8>(TILE_TYPE + <usize>idx, tileType);
      if (tileType == TILE_FARM) store<u8>(ROAD_COND + <usize>idx, 180);
      seedTileLoot(idx, tileType);
    }
  }
}
