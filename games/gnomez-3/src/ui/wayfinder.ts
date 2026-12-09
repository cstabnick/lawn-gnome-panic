// Wayfinder HUD (world revamp): names the wild area or settlement the player is in, with a banner on entering a
// new one, and a small line with the nearest settlement's distance and bearing. One overlay (#gz3-wayfinder-style
// root, click-through) appended to the parent; the place line sits top-centre under the clock, the banner under it.
import { nearestSettlement, type Bearing } from '../world/areas';
import { districtStyleFor, styleById } from '../world/archetypes';
import { placeAt, type LandUse } from '../world/landuse';
import { nodeName } from '../world/names';
import type { MacroWorld, SettlementKind } from '../world/types';

export interface Wayfinder {
  /** Call a few times a second. wx, wy: the player's WORLD tile position (floats). */
  update(wx: number, wy: number): void;
  /** Distinct wild areas entered this session (for the explorer achievement). */
  visited(): number;
  dispose(): void;
}

/** Banner on the very first update (spawn) waits this long, so the player can see the screen first. */
export const SPAWN_BANNER_DELAY_MS = 2000;
/** How long a banner stays fully shown before it fades out. */
export const BANNER_HOLD_MS = 3500;

const KIND_WORD: Record<SettlementKind, string> = {
  hamlet: 'Hamlet',
  town: 'Town',
  city: 'City',
  military: 'Garrison',
  industrial: 'Works',
};

/** Kind line for made land (wild land keeps its nature kind). */
const USE_WORD: Record<Exclude<LandUse, 'wild'>, string> = {
  farmland: 'Fields',
  pasture: 'Pasture',
  golf: 'Golf links',
  suburb: 'Suburb',
  allotments: 'Allotments',
  common: 'Common',
};

const BEARINGS: readonly Bearing[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const CSS = `
.gz3-wayfinder{position:fixed;inset:0;pointer-events:none;z-index:4;font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9)}
.gz3-wayfinder .gz3-wf-place{position:absolute;left:50%;transform:translateX(-50%);top:calc(106px + env(safe-area-inset-top,0px));max-width:60vw;text-align:center;background:rgba(20,28,16,.55);border-radius:8px;padding:4px 9px}
.gz3-wayfinder .gz3-wf-name{font-size:14px;line-height:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gz3-wayfinder .gz3-wf-kind{font-size:11px;line-height:14px;font-variant:small-caps;letter-spacing:.06em;opacity:.85}
.gz3-wayfinder .gz3-wf-hint{font-size:12px;line-height:15px;font-weight:500;opacity:.92}
.gz3-wayfinder .gz3-wf-hint:empty{display:none}
.gz3-wayfinder .gz3-wf-banner{position:absolute;left:50%;top:calc(160px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:90vw;text-align:center;opacity:0;transition:opacity .6s ease;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gz3-wayfinder .gz3-wf-bn{font:700 26px ui-serif,Georgia,serif;line-height:30px}
.gz3-wayfinder .gz3-wf-bk{font-size:12px;font-variant:small-caps;letter-spacing:.08em;opacity:.9}
`;

/** "birch-grove" -> "birch grove" (area kinds are hyphenated ids). */
function kindWords(kind: string): string {
  return kind.replace(/-/g, ' ');
}

/** Distances: whole metres rounded to 10 m under 1 km, then one decimal km ("420 m", "1.2 km"). */
export function formatDistance(m: number): string {
  if (m < 995) return `${Math.max(0, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

/** Hint line for a settlement by name: "Kettleford 420 m NE". */
export function settlementHint(name: string, distM: number, bearing: string): string {
  if (distM < 20) return `${name} edge, just ${bearing}`;
  return `${name} ${formatDistance(distM)} ${bearing}`;
}

/** Kind line for made land: "Suburb of Kettleford", "Golf links", "Fields". */
function useKindLine(world: MacroWorld, use: Exclude<LandUse, 'wild'>, nodeId: number): string {
  if (use === 'suburb' && nodeId >= 0) {
    const town = nodeName(world, nodeId);
    if (town) return `Suburb of ${town}`;
  }
  return USE_WORD[use];
}

/** Distance from WORLD tile (wx, wy) to a settlement's edge (metres, 0 inside) and its compass bearing (N = -y). */
export function nodeGap(n: { x: number; y: number; radius: number }, wx: number, wy: number): { distM: number; bearing: Bearing } {
  const gap = Math.max(0, Math.hypot(n.x - wx, n.y - wy) - n.radius);
  const east = n.x - wx;
  const north = wy - n.y;
  const sector = ((Math.round(Math.atan2(east, north) * 180 / Math.PI / 45) % 8) + 8) % 8;
  return { distM: gap * 2, bearing: BEARINGS[sector] };
}

export function createWayfinder(parent: HTMLElement, world: MacroWorld, seed: number): Wayfinder {
  const root = document.createElement('div');
  root.className = 'gz3-wayfinder';
  const style = document.createElement('style');
  style.textContent = CSS;

  const place = document.createElement('div');
  place.className = 'gz3-wf-place';
  const name = document.createElement('div');
  name.className = 'gz3-wf-name';
  const kind = document.createElement('div');
  kind.className = 'gz3-wf-kind';
  const hint = document.createElement('div');
  hint.className = 'gz3-wf-hint';
  place.append(name, kind, hint);

  const banner = document.createElement('div');
  banner.className = 'gz3-wf-banner';
  banner.style.opacity = '0';
  const bName = document.createElement('div');
  bName.className = 'gz3-wf-bn';
  const bKind = document.createElement('div');
  bKind.className = 'gz3-wf-bk';
  banner.append(bName, bKind);

  root.append(style, place, banner);
  parent.append(root);

  const seen = new Set<number>();
  let lastView = '';
  let lastKey = '';
  let firstAt: number | null = null;
  let spawnDue: number | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const showBanner = (title: string, sub: string): void => {
    bName.textContent = title;
    bKind.textContent = sub;
    banner.style.opacity = '1';
    if (hideTimer !== null) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hideTimer = null;
      banner.style.opacity = '0';
    }, BANNER_HOLD_MS);
  };

  return {
    update(wx: number, wy: number): void {
      if (disposed) return;
      const ns = nearestSettlement(world, wx, wy);
      const inside = ns !== null && ns.distM === 0 ? ns : null;

      let key: string;
      let title: string;
      let sub: string;
      let line: string;
      if (inside) {
        // Inside a settlement the place is the town itself, by its fixed name; the hint is left empty.
        const word = KIND_WORD[inside.kind];
        const styleName = styleById(districtStyleFor(seed, inside.nodeId, inside.kind))?.name;
        key = `s${inside.nodeId}`;
        title = nodeName(world, inside.nodeId) || word;
        sub = styleName ? `${styleName} ${word.toLowerCase()}` : word;
        line = '';
      } else {
        const p = placeAt(world, wx, wy);
        seen.add(p.id);
        key = `a${p.id}`;
        title = p.name;
        sub = p.use === 'wild' ? kindWords(p.kind) : useKindLine(world, p.use, p.nodeId);
        // A suburb points to the town it belongs to, which may not be the nearest settlement.
        let target = ns ? { id: ns.nodeId, kind: ns.kind, distM: ns.distM, bearing: ns.bearing } : null;
        if (p.use === 'suburb' && p.nodeId >= 0 && p.nodeId !== (ns?.nodeId ?? -1)) {
          const n = world.nodes[p.nodeId];
          if (n) target = { id: n.id, kind: n.kind, ...nodeGap(n, wx, wy) };
        }
        line = target ? settlementHint(nodeName(world, target.id) || KIND_WORD[target.kind], target.distM, target.bearing) : '';
      }

      const now = Date.now();
      if (firstAt === null) {
        // Spawn: no banner now; one follows after the delay if the player is still here.
        firstAt = now;
        spawnDue = now + SPAWN_BANNER_DELAY_MS;
      } else if (key !== lastKey) {
        spawnDue = null;
        showBanner(title, sub);
      } else if (spawnDue !== null && now >= spawnDue) {
        spawnDue = null;
        showBanner(title, sub);
      }
      lastKey = key;

      // Skip DOM writes unless the visible text changed (update runs several times a second).
      const view = `${key}|${line}`;
      if (view === lastView) return;
      lastView = view;
      name.textContent = title;
      kind.textContent = sub;
      hint.textContent = line;
    },
    visited(): number {
      return seen.size;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (hideTimer !== null) clearTimeout(hideTimer);
      hideTimer = null;
      root.remove();
    },
  };
}
