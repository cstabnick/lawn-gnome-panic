// Site bonuses that the kernel does not pay (E10.5): births (Kiln), reveal (Mast), trade (Fence Gate). Host-side, once per
// world day, for sites held by a faction inside the window. Signature fixed by the E10 orchestrator.
import type { SiteId, PlacedSite } from '../game/types';
import { spawnFresh, type SpawnContext } from '../game/spawn';
import { playerSlot } from '../game/playerAgent';
import { CLOCK } from '../config';
import { T } from '../world/tiles';
import { WINDOW } from '../world/stream/types';
import { SITE_PACKS } from './packs';
import { siteOwners } from './siteState';

const BIRTH_RADIUS = 6;
const BIRTH_CAP = 60;
const BIRTH_FOOD_PER_HEAD = 2;
const SOC_SOCIETY = 2;
const BIRTH_STANDING = 10;

export interface SiteEffectsState { lastDay: number }
export function createSiteEffectsState(): SiteEffectsState { return { lastDay: -1 }; }

export interface SiteEffectsResult {
  /** Gnomes born this day: { uid, site, faction }. */
  births: { uid: number; site: SiteId; faction: number }[];
  /** Sites whose holder is `watchFaction` and whose reveal bonus is due (the Mast): main3d inks their rumours. */
  reveal: boolean;
  /** Trade income added to a faction's stores, per faction slot. */
  trade: Record<number, { mats: number; food: number }>;
}

/** Passable for a newborn: not water or mountain, inside the window, and no living agent standing on it. */
function freeTile(ctx: SpawnContext, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= WINDOW || ty >= WINDOW) return false;
  const tile = ctx.views.tile[ty * WINDOW + tx];
  if (tile === T.WATER || tile === T.MOUNTAIN) return false;
  const v = ctx.views;
  const n = Math.min(ctx.activeAgents, v.agX.length);
  for (let i = 0; i < n; i++) {
    if (Math.floor(v.agX[i]) === tx && Math.floor(v.agY[i]) === ty) return false;
  }
  return true;
}

/** Call once per kernel tick. On the first tick of each new world day (tick / 1440 floored) apply births, trade and reveal for every site in siteOwners(views) with an owner >= 0:
 *  births (kiln): one new gnome (spawnFresh then agSocial 2, agGroup owner, standing 10, facPop += 1) at a free tile within 6 tiles of the site, only if the owner's facPop < 60 and its food >= 2 per head;
 *  trade (fence-gate): owner facMats += perDay, facFood += perDay / 2 (perDay from the site pack bonus);
 *  reveal (mast): result.reveal = owner === watchFaction.
 *  `sites` gives the placed site positions (births need the base tile); without it births are skipped. */
export function stepSiteEffects(state: SiteEffectsState, ctx: SpawnContext, tick: number, watchFaction: number, sites?: PlacedSite[]): SiteEffectsResult {
  const result: SiteEffectsResult = { births: [], reveal: false, trade: {} };
  const day = Math.floor(tick / CLOCK.dayTicks);
  if (day === state.lastDay) return result;
  state.lastDay = day;

  const v = ctx.views;
  const owners = siteOwners(v);
  for (const pack of SITE_PACKS) {
    const owner = owners[pack.id];
    if (owner === undefined || owner < 0) continue;
    const perDay = pack.bonus.perDay;
    switch (pack.bonus.kind) {
      case 'trade': {
        const mats = perDay, food = perDay / 2;
        v.facMats[owner] += mats;
        v.facFood[owner] += food;
        const t = result.trade[owner] ?? { mats: 0, food: 0 };
        t.mats += mats;
        t.food += food;
        result.trade[owner] = t;
        break;
      }
      case 'reveal':
        if (owner === watchFaction) result.reveal = true;
        break;
      case 'births': {
        const site = sites?.find((s) => s.id === pack.id);
        if (site === undefined) break;
        if (v.facPop[owner] >= BIRTH_CAP || v.facFood[owner] < BIRTH_FOOD_PER_HEAD * v.facPop[owner]) break;
        const bx = site.tileX - ctx.originX, by = site.tileY - ctx.originY;
        let spot: { x: number; y: number } | null = null;
        for (let dy = -BIRTH_RADIUS; dy <= BIRTH_RADIUS && spot === null; dy++) {
          for (let dx = -BIRTH_RADIUS; dx <= BIRTH_RADIUS && spot === null; dx++) {
            if (dx * dx + dy * dy > BIRTH_RADIUS * BIRTH_RADIUS) continue;
            if (freeTile(ctx, bx + dx, by + dy)) spot = { x: bx + dx, y: by + dy };
          }
        }
        if (spot === null) break;
        const uid = spawnFresh(ctx, spot.x, spot.y, 'normal');
        if (uid < 0) break;
        const slot = playerSlot(v, uid);
        if (slot < 0) break;
        v.agSocial[slot] = SOC_SOCIETY;
        v.agGroup[slot] = owner;
        v.standing[slot] = BIRTH_STANDING;
        v.facPop[owner] += 1;
        result.births.push({ uid, site: pack.id, faction: owner });
        break;
      }
      default:
        break;
    }
  }
  return result;
}
