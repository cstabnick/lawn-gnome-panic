// Key sites: bases of kind BASE_KIND_SITE linked to a site def (GnomeZ 3 E1 stub; E2 fills).
const BASE_SITE: usize = 0x5AE0900; // 512 * u8: 0 not a site, else site def index + 1
const SITE_DEF: usize = 0x5AE0B00;  // 16 * 16 B site defs (host-written)

/** Every 8 ticks: owner follows the claim, daily bonus, Hatless pull. */
export function stepSites(tick: i32): void {}

/** War weight a defender's sites give an attacker (0..255). */
export function siteWarWeight(attacker: i32, defender: i32): i32 {
  return 0;
}

/** Host: writes site def s. */
export function setSiteDef(s: i32, siteId: i32, bonusKind: i32, bonusPerDay: i32, warWeight: i32, hatlessPull: i32): void {}

/** Host: marks base b as site def `siteDef`. */
export function markSiteBase(b: i32, siteDef: i32): void {}
