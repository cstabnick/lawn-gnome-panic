// Site bases in the kernel: defs, owners, claims, base import (E9.1).
import {
  BASE_KIND_SITE, BONUS_BIRTHS, BONUS_CITRONELLA, BONUS_FOOD, BONUS_METAL, BONUS_REVEAL, BONUS_TRADE, BONUS_WATER,
  type BonusKind, type PlacedSite, type SiteId,
} from '../game/types';
import type { StreamKernel, KernelViews } from '../sim/kernelStream';
import { SITE_PACKS } from './packs';

const WINDOW = 2048;
const CLAIM_RADIUS = 8;
const BASE_REC = 24;
const MAX_BASES = 512;

const BONUS_NUM: Record<BonusKind, number> = {
  food: BONUS_FOOD, metal: BONUS_METAL, water: BONUS_WATER, births: BONUS_BIRTHS,
  reveal: BONUS_REVEAL, trade: BONUS_TRADE, citronella: BONUS_CITRONELLA,
};

function defIndex(site: SiteId): number {
  return SITE_PACKS.findIndex((p) => p.id === site);
}

/** Writes the seven site defs (setSiteDef, index = SITE_PACKS order) into a kernel. Call once after the kernel is created. The table survives clearWindow. */
export function installSiteDefs(k: StreamKernel): void {
  SITE_PACKS.forEach((p, i) => {
    k.setSiteDef(i, i, BONUS_NUM[p.bonus.kind], Math.min(255, p.bonus.perDay), Math.min(255, p.warWeight), Math.min(255, p.hatlessPull));
  });
}

/** Owners of the sites that are inside the kernel window now: faction slot, or -1 for nobody. Sites outside the window are absent. */
export function siteOwners(views: KernelViews): Partial<Record<SiteId, number>> {
  const out: Partial<Record<SiteId, number>> = {};
  for (let b = 0; b < MAX_BASES; b++) {
    const s = views.baseSite[b];
    if (s === 0 || views.baseKind[b] !== BASE_KIND_SITE) continue;
    const pack = SITE_PACKS[s - 1];
    if (pack === undefined) continue;
    const raw = views.baseOwner[b];
    out[pack.id] = raw <= -2 ? -2 - raw : -1;
  }
  return out;
}

/** True when faction slot `faction` is a live faction in the kernel (active and with people). The kernel's territory step erases claims of any other slot. */
export function activeFaction(views: KernelViews, faction: number): boolean {
  return faction >= 0 && faction < views.facActive.length && views.facActive[faction] === 1 && views.facPop[faction] > 0;
}

/** Claims the site's centre tile area (radius 8 tiles) for faction slot `faction` in the kernel's claim plane. false if the site is not in the window or the faction is not live (the kernel would erase the claim). */
export function claimSite(k: StreamKernel, site: SiteId, faction: number, originX: number, originY: number, tileX: number, tileY: number): boolean {
  void site;
  if (!activeFaction(k.views, faction)) return false;
  const cx = tileX - originX;
  const cy = tileY - originY;
  if (cx < 0 || cy < 0 || cx >= WINDOW || cy >= WINDOW) return false;
  const claim = k.views.claim;
  const r2 = CLAIM_RADIUS * CLAIM_RADIUS;
  for (let dy = -CLAIM_RADIUS; dy <= CLAIM_RADIUS; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= WINDOW) continue;
    for (let dx = -CLAIM_RADIUS; dx <= CLAIM_RADIUS; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= WINDOW || dx * dx + dy * dy > r2) continue;
      claim[y * WINDOW + x] = faction + 1;
    }
  }
  return true;
}

/**
 * Imports the site's base (kind 4, hp 255) at its centre tile unless the window already holds a base for that def.
 * Coordinates are window-local (tile - origin, import offset 0). true when a base was added. A base admitted with a live
 * `site.faction` also stamps that faction's claim on the site.
 */
export function ensureSiteBase(k: StreamKernel, site: PlacedSite, originX: number, originY: number): boolean {
  const def = defIndex(site.id);
  if (def < 0) return false;
  const x = site.tileX - originX;
  const y = site.tileY - originY;
  if (x < 0 || y < 0 || x >= WINDOW || y >= WINDOW) return false;
  const v = k.views;
  for (let b = 0; b < MAX_BASES; b++) {
    if (v.baseKind[b] === BASE_KIND_SITE && v.baseSite[b] === def + 1) return false;
  }
  const rec = new Uint8Array(BASE_REC);
  const dv = new DataView(rec.buffer);
  dv.setUint8(0, BASE_KIND_SITE);
  dv.setUint8(1, 255);
  dv.setUint16(2, x, true);
  dv.setUint16(4, y, true);
  dv.setUint8(17, def + 1);
  const added = k.importBases(rec, 0, 0) === 1;
  if (added && site.faction >= 0 && activeFaction(v, site.faction)) claimSite(k, site.id, site.faction, originX, originY, site.tileX, site.tileY);
  return added;
}
