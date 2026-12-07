// Key sites: bases of kind BASE_KIND_SITE linked to a site def (GnomeZ 3 E2).
const BASE_SITE: usize = 0x5AE0900; // 512 * u8: 0 not a site, else site def index + 1
const SITE_DEF: usize = 0x5AE0B00;  // 16 * 16 B site defs (host-written)

// Read-only copies of sim.ts layout (sites.ts cannot import sim.ts: circular).
const STATS_PTR: usize = 0x0008100;      // 32 * i32; ST_GRID_W / ST_GRID_H hold the grid size
const ST_GRID_W_IDX: usize = 23;
const ST_GRID_H_IDX: usize = 24;
const BASE_KIND: usize = 0x5190000;      // 512 * u8
const BASE_X: usize = 0x5190400;         // 512 * u16
const BASE_Y: usize = 0x5190800;         // 512 * u16
const BASE_OWNER: usize = 0x5192000;     // 512 * i32
const FACTION_CLAIM: usize = 0x1410000;  // 4194304 * u8: 0 none, else faction slot + 1
const SCENT_HEAT: usize = 0x1810000;     // 4194304 * u8
const FAC_FOOD: usize = 0x0008720;       // 32 * f32
const FAC_WATER: usize = 0x00087A0;      // 32 * f32
const FAC_MATS: usize = 0x0008820;       // 32 * f32
const FAC_AMMO: usize = 0x000B900;       // 32 * f32
const FAC_POLICY: usize = 0x5AE0000;     // 32 * 32 B policy records; byte 11 = targetSite
const MAX_BASES: i32 = 512;
const MAX_FACTIONS: i32 = 32;
const BASE_KIND_SITE: u8 = 4;
const DAY_TICKS: i32 = 1440;
const BONUS_FOOD: u8 = 1;
const BONUS_METAL: u8 = 2;
const BONUS_WATER: u8 = 3;
const BONUS_BIRTHS: u8 = 4;
const BONUS_CITRONELLA: u8 = 7;

/**
 * Every 8 ticks: owner follows the claim, daily bonus, Hatless pull.
 * BASE_OWNER for a site holds -(faction + 2) (or -1 for none), so it never collides with an agent slot.
 */
export function stepSites(tick: i32): void {
  const gw = load<i32>(STATS_PTR + (ST_GRID_W_IDX << 2));
  const gh = load<i32>(STATS_PTR + (ST_GRID_H_IDX << 2));
  const daily = tick % DAY_TICKS == 0;
  const pull = (tick & 63) == 0;
  for (let b = 0; b < MAX_BASES; b++) {
    const ub = <usize>b;
    const def = <i32>load<u8>(BASE_SITE + ub);
    if (def == 0) continue;
    const sd = SITE_DEF + (<usize>(def - 1) << 4);
    const x = <i32>load<u16>(BASE_X + (ub << 1));
    const y = <i32>load<u16>(BASE_Y + (ub << 1));
    if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
    const claim = <i32>load<u8>(FACTION_CLAIM + <usize>(y * gw + x));
    // claim = faction + 1, so -(faction + 2) = -(claim + 1)
    store<i32>(BASE_OWNER + (ub << 2), claim == 0 ? -1 : -(claim + 1));
    const owner = claim - 1;

    if (daily && owner >= 0 && owner < MAX_FACTIONS) {
      const bonusKind = load<u8>(sd + 1);
      const perDay = <f32>load<u8>(sd + 2);
      const o = <usize>owner << 2;
      if (bonusKind == BONUS_FOOD) {
        store<f32>(FAC_FOOD + o, load<f32>(FAC_FOOD + o) + perDay);
      } else if (bonusKind == BONUS_WATER) {
        store<f32>(FAC_WATER + o, load<f32>(FAC_WATER + o) + perDay);
      } else if (bonusKind == BONUS_METAL) {
        store<f32>(FAC_AMMO + o, load<f32>(FAC_AMMO + o) + perDay / 4.0);
        store<f32>(FAC_MATS + o, load<f32>(FAC_MATS + o) + perDay);
      } else if (bonusKind == BONUS_CITRONELLA) {
        store<f32>(FAC_MATS + o, load<f32>(FAC_MATS + o) + perDay / 2.0);
      }
      // BONUS_BIRTHS: no stock, the host reads it. BONUS_REVEAL / BONUS_TRADE: nothing in the kernel.
    }

    const hatless = <i32>load<u8>(sd + 4);
    if (pull && hatless >= 8) {
      const add = hatless / 8;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > 16) continue;
          const tx = x + dx;
          const ty = y + dy;
          if (tx < 0 || ty < 0 || tx >= gw || ty >= gh) continue;
          const p = SCENT_HEAT + <usize>(ty * gw + tx);
          const n = <i32>load<u8>(p) + add;
          store<u8>(p, <u8>(n > 255 ? 255 : n));
        }
      }
    }
  }
}

/** War weight a defender's sites give an attacker (0..255). */
export function siteWarWeight(attacker: i32, defender: i32): i32 {
  let w: i32 = 0;
  let targetHit = false;
  const target = <i32>load<u8>(FAC_POLICY + (<usize>attacker << 5) + 11);
  for (let b = 0; b < MAX_BASES; b++) {
    const def = <i32>load<u8>(BASE_SITE + <usize>b);
    if (def == 0) continue;
    if (siteOwner(b) != defender) continue;
    w += <i32>load<u8>(SITE_DEF + (<usize>(def - 1) << 4) + 3);
    if (target != 255 && def - 1 == target) targetHit = true;
  }
  if (w > 255) w = 255;
  if (targetHit) w = w * 2 > 255 ? 255 : w * 2;
  return w;
}

/** Host: writes site def s. */
export function setSiteDef(s: i32, siteId: i32, bonusKind: i32, bonusPerDay: i32, warWeight: i32, hatlessPull: i32): void {
  if (s < 0 || s >= 16) return;
  const sd = SITE_DEF + (<usize>s << 4);
  memory.fill(sd, 0, 16);
  store<u8>(sd, <u8>siteId);
  store<u8>(sd + 1, <u8>bonusKind);
  store<u8>(sd + 2, <u8>bonusPerDay);
  store<u8>(sd + 3, <u8>warWeight);
  store<u8>(sd + 4, <u8>hatlessPull);
}

/** Host: marks base b as site def `siteDef`. */
export function markSiteBase(b: i32, siteDef: i32): void {
  if (b < 0 || b >= MAX_BASES) return;
  store<u8>(BASE_SITE + <usize>b, <u8>(siteDef + 1));
}

/** Faction owning site base b (from the last stepSites), or -1. */
export function siteOwner(b: i32): i32 {
  if (b < 0 || b >= MAX_BASES) return -1;
  if (load<u8>(BASE_SITE + <usize>b) == 0) return -1;
  const v = load<i32>(BASE_OWNER + (<usize>b << 2));
  return v <= -2 ? -2 - v : -1;
}
