// Pardonlin's townsfolk (FX10, G2#6): window-leaners on the balconies, shopkeepers in their doorways, a street
// sweeper, placed from the district plans' buildings. plans.ts pardonlinResidents adds them. Pure: no three.js.
// Buildings are picked at run time from the plans (seeded, nearest the busy spots first), never by coordinates, so the
// townsfolk follow whatever the district rows put where.
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import { euroBuilding } from '../eurokit/catalog';
import type { EuroPlacement } from '../eurokit/street';
import { heightAt } from '../terrain/terrain';
import {
  DISTRICTS, cornersOf, districtAt, footprintsOverlap, footprintProblem, pathPoints, roadClearance, type DistrictId, type Footprint,
} from './layout';
import { buildingFootprint, local, propFootprint, type DistrictPlan } from './plan';

/** Where each district is busiest: the townsfolk gather round these (world x, z). */
const BUSY: Record<DistrictId, readonly (readonly [number, number])[]> = {
  'old-town': [[-1500, -220], [-1462, -200], [-1520, -340]],
  'teacup-quays': [[-1523, 180], [-1500, 450], [-1537, 335]],
  'left-bank': [[-1660, -40], [-1733, 150], [-1668, -100]],
  gardens: [[-1450, 700], [-1500, 1030], [-1510, -700]],
};

/** The streets a sweeper works. */
const SWEEP_ROADS = ['pl-rue-haute', 'pl-rue-a', 'pl-rue-b', 'pl-boulevard', 'pl-rue-ouest', 'pl-avenue-ne', 'pl-avenue-se', 'pl-grand-route'];

/** A balcony gnome stands this far above the ground (the iron slab's top is at 2.86). */
export const BALCONY_LIFT = 2.86;
/** Ground standing gnomes keep this far (m) from a road's edge. */
export const ROAD_CLEAR = 3.6;
/** ... except in a doorway, where the pavement is all there is. */
export const DOOR_ROAD_CLEAR = 1.2;

const PER_DISTRICT = 5;
const SPACING = 11;

/** Door x (local, metres) of the buildings that have one on +z. */
const DOORS: Record<string, number> = {
  'euro-shopfront-cheese': -1.1, 'euro-shopfront-chemist': -1.1, 'euro-shopfront-antiques': -1.1,
  'euro-bakery': 1.2, 'euro-bistro': 0, 'euro-corner-cafe': 1.7, 'euro-half-timbered': 0, 'euro-townhouse-tall': 0,
};
const SHOPS = new Set(['euro-shopfront-cheese', 'euro-shopfront-chemist', 'euro-shopfront-antiques', 'euro-bakery', 'euro-bistro', 'euro-corner-cafe']);

/** The ground a building stands on: the lowest ground under its footprint corners (town.ts places it there). */
export function groundUnderBuilding(b: EuroPlacement): number {
  const f = buildingFootprint(b);
  if (!f) return heightAt(b.x, b.z);
  return Math.min(...cornersOf(f).map(([x, z]) => heightAt(x, z)));
}

interface Person { name: string; look: AmbientGnomeDef['look']; line: string }

const COATS = [0x7a1f2b, 0x1f4f8f, 0x2e4a2e, 0x1f2a44, 0x8a5a2b, 0x5b3a6e];
const HATS = [0x1f2a44, 0x7a1f2b, 0x2e4a2e, 0x6b4a2b, 0x3a3a46, 0x8a2f2f];
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0xffdbac, 0x8d5524, 0x5c3a21];

const LEANERS: readonly Omit<Person, 'look'>[] = [
  { name: 'Clémence Volet', line: 'I am not nosy. I am gathering the weather and what the neighbours are doing in it.' },
  { name: 'Ghislain Persienne', line: 'Good morning! Down there, yes, you. Is that a queue? I will wait to see what it is for.' },
  { name: 'Mirabelle Rambarde', line: 'The balcony is for airing, watching and, on Thursdays, a small opinion.' },
  { name: 'Philibert Carillon', line: 'From up here I can see six queues and a cat. The cat has the best position.' },
  { name: 'Solène Géranium', line: 'Mind the geraniums, they are older than the street and twice as stubborn.' },
  { name: 'Aymeric Lucarne', line: 'A fine day for leaning. I have leaned here since breakfast and it holds.' },
  { name: 'Ondine Rinçage', line: 'Do not look up. Well, do. But do not look as if you are looking up.' },
  { name: 'Hippolyte Corniche', line: 'Someone cycled round the Hatwheel again. Four times! Strictly, once is enough.' },
  { name: 'Narcisse Faîtage', line: 'I wave at everyone. Most do not wave back. I count that as a conversation.' },
  { name: 'Mathilde Gouttière', line: 'The view is lovely if you ignore the street, which I do, daily.' },
  { name: 'Gaétan Volutes', line: 'Rain is forecast. I am leaning out to confirm it before the radio does.' },
  { name: 'Jocelyne Embrasure', line: 'Nobody has asked me to come in for lunch. I will stay out until somebody does.' },
];
const KEEPERS: readonly Omit<Person, 'look'>[] = [
  { name: 'Pomone Étal', line: 'Come in, come in, or do not, but do decide before the doorstep gets ideas.' },
  { name: 'Gontran Vitrine', line: 'We close for lunch at eleven. Lunch starts at noon. The hour between is for thinking.' },
  { name: 'Honorine Seuil', line: 'The step is swept, the sign is straight, and nobody is buying. A perfect morning.' },
  { name: 'Fabrice Comptoir', line: 'No, I do not know what time it is. The shop clock is for decoration, like me.' },
  { name: 'Violette Marquise', line: 'Looking is free. Touching is a conversation. Buying is a small ceremony.' },
  { name: 'Casimir Tiroir', line: 'The queue starts behind the sign. The sign is behind me. Nobody knows who was first.' },
  { name: 'Domitille Rideau', line: 'I opened early, so I am allowed to close early. That is how time works here.' },
  { name: 'Léopold Guichet', line: 'Customers! Rare as sunshine and twice as welcome. Please wipe your feet.' },
  { name: 'Ernestine Devanture', line: 'My shop is the best on the street. It is also the only one on this side.' },
  { name: 'Arsène Pas-de-Porte', line: 'Business is slow. Slow means calm. Calm means I may sit down, I think.' },
  { name: 'Gisèle Rabat', line: 'Everything is half price after the sign falls. The sign has not fallen yet.' },
  { name: 'Thibault Auvent', line: 'The awning is for shade. The shade is for browsing. The browsing is for later.' },
];
const SWEEPERS: readonly Omit<Person, 'look'>[] = [
  { name: 'Anselme Balayette', line: 'I sweep the same leaf every morning. It comes back. We have an understanding.' },
  { name: 'Berthe Caniveau', line: 'Clean streets are a courtesy. Dirty ones are a conversation starter. I prefer courtesy.' },
  { name: 'Isidore Brosse', line: 'Sweeping is the only job where you can see yourself finishing, and then not.' },
  { name: 'Pélagie Poussière', line: 'The dust goes where the wind sends it. I only suggest a direction.' },
];

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length) % list.length];

function lookFor(r: () => number): AmbientGnomeDef['look'] {
  return { hat: pick(HATS, r), shirt: pick(COATS, r), skin: pick(SKINS, r) };
}

/** Is a standing point clear: off the roads, off every building (apron included) but `own`, off solid props? */
function standingClear(x: number, z: number, own: EuroPlacement | null, all: readonly DistrictPlan[], road: number): boolean {
  if (roadClearance(x, z) <= road) return false;
  const probe: Footprint = { x, z, w: 0.6, d: 0.6, yaw: 0 };
  if (footprintProblem(probe, 0.3)?.startsWith('outside')) return false;
  for (const p of all) {
    for (const b of p.buildings) {
      if (b === own) continue;
      const f = buildingFootprint(b);
      if (f && footprintsOverlap(probe, f)) return false;
    }
    for (const pr of p.props) {
      if (Math.abs(pr.x - x) > 8 || Math.abs(pr.z - z) > 8) continue; // the planting made this list long: skip what is far away
      const f = propFootprint(pr);
      if (f && footprintsOverlap(probe, { ...f, w: f.w + 0.6, d: f.d + 0.6 })) return false;
    }
  }
  return true;
}

interface Spot { x: number; z: number; yaw: number; y?: number; kind: 'balcony' | 'door' | 'sweep'; building?: EuroPlacement }

const nearBusy = (id: DistrictId, x: number, z: number): number =>
  Math.min(...BUSY[id].map(([bx, bz]) => Math.hypot(bx - x, bz - z)));

function pickSpots(plan: DistrictPlan, all: readonly DistrictPlan[], r: () => number): Spot[] {
  const rects = DISTRICTS.find((d) => d.id === plan.id)!.rects;
  const inside = (x: number, z: number): boolean => rects.some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
  const balconies: (Spot & { score: number })[] = [];
  const doors: (Spot & { score: number })[] = [];
  for (const b of plan.buildings) {
    const def = euroBuilding(b.id);
    if (!def) continue;
    const s = b.scale ?? 1;
    if (b.id === 'euro-townhouse-mansard') {
      const [x, z] = local(b.x, b.z, b.yaw, 0, 3.2 * s);
      if (inside(x, z)) {
        balconies.push({ x, z, yaw: b.yaw, y: groundUnderBuilding(b) + BALCONY_LIFT * s, kind: 'balcony', building: b, score: nearBusy(plan.id, x, z) + r() * 30 });
      }
    }
    const dx = DOORS[b.id];
    if (dx !== undefined) {
      const [x, z] = local(b.x, b.z, b.yaw, dx * s, (def.depth / 2 + 0.45) * s);
      if (inside(x, z) && standingClear(x, z, b, all, DOOR_ROAD_CLEAR)) {
        // Shops first (a shopkeeper), then houses (someone on the step).
        doors.push({ x, z, yaw: b.yaw, kind: 'door', building: b, score: nearBusy(plan.id, x, z) + r() * 30 + (SHOPS.has(b.id) ? 0 : 60) });
      }
    }
  }
  balconies.sort((a, b) => a.score - b.score);
  doors.sort((a, b) => a.score - b.score);

  const chosen: Spot[] = [];
  const free = (s: Spot): boolean => chosen.every((c) => Math.hypot(c.x - s.x, c.z - s.z) >= SPACING);
  const take = (list: Spot[], n: number): void => {
    for (const s of list) {
      if (n <= 0) break;
      if (free(s)) { chosen.push(s); n--; }
    }
  };
  take(balconies, 2);
  take(doors, 2);
  const sweep = sweeperSpot(plan, all, inside, chosen);
  if (sweep) chosen.push(sweep);
  // Fill to PER_DISTRICT with whatever is left, shops and balconies alternately.
  const rest = [...balconies, ...doors].sort((a, b) => ((a as { score: number }).score - (b as { score: number }).score));
  take(rest, PER_DISTRICT - chosen.length);
  // Too tight for the spacing: relax it rather than leave the district empty.
  for (const s of rest) {
    if (chosen.length >= 4) break;
    if (!chosen.includes(s) && chosen.every((c) => Math.hypot(c.x - s.x, c.z - s.z) >= 4)) chosen.push(s);
  }
  return chosen;
}

/** A pavement spot beside a street in this district, nearest a busy spot, facing the kerb. */
function sweeperSpot(plan: DistrictPlan, all: readonly DistrictPlan[], inside: (x: number, z: number) => boolean, others: readonly Spot[]): Spot | null {
  let best: { s: Spot; d: number } | null = null;
  for (const id of SWEEP_ROADS) {
    let pts: [number, number][];
    try { pts = pathPoints(id); } catch { continue; }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const nx = (bz - az) / len, nz = -(bx - ax) / len;
      for (let t = 0; t <= len; t += 3) {
        const cx = ax + ((bx - ax) * t) / len, cz = az + ((bz - az) * t) / len;
        for (const side of [1, -1]) {
          for (const off of [8, 7.4, 8.6]) {
            const x = cx + nx * off * side, z = cz + nz * off * side;
            if (!inside(x, z) || districtAt(x, z) !== plan.id) continue;
            if (!standingClear(x, z, null, all, ROAD_CLEAR)) continue;
            if (others.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) continue;
            const d = nearBusy(plan.id, x, z);
            if (!best || d < best.d) best = { s: { x, z, yaw: Math.atan2(-nx * side, -nz * side), kind: 'sweep' }, d };
            break;
          }
        }
      }
    }
  }
  return best?.s ?? null;
}

const LEAN_IDLES = ['lean-back', 'look-around', 'sip-drink'] as const;
const KEEP_IDLES = ['vendor-call', 'cross-arms', 'sweep'] as const;

/** The townsfolk of every district: 4 to 6 each (window-leaners, shopkeepers in doorways, one street sweeper). */
export function townsfolkFor(plans: readonly DistrictPlan[]): AmbientGnomeDef[] {
  const out: AmbientGnomeDef[] = [];
  let leaner = 0, keeper = 0, sweeper = 0;
  plans.forEach((plan, di) => {
    const r = mulberry(0x7f10 + di * 101);
    for (const s of pickSpots(plan, plans, r)) {
      const n = out.length;
      const look = lookFor(r);
      let who: Omit<Person, 'look'>;
      let idle: string;
      if (s.kind === 'balcony') {
        who = LEANERS[leaner++ % LEANERS.length];
        idle = LEAN_IDLES[n % LEAN_IDLES.length];
      } else if (s.kind === 'sweep') {
        who = SWEEPERS[sweeper++ % SWEEPERS.length];
        idle = 'sweep';
      } else {
        who = KEEPERS[keeper++ % KEEPERS.length];
        idle = s.building && SHOPS.has(s.building.id) ? KEEP_IDLES[n % 2] : 'cross-arms';
      }
      out.push({
        id: `pl-tf-${plan.id}-${out.filter((o) => o.id.startsWith(`pl-tf-${plan.id}-`)).length + 1}`,
        name: who.name,
        x: s.x,
        z: s.z,
        yaw: s.yaw,
        look: { ...look },
        bubble: who.line,
        idle: idle as AmbientGnomeDef['idle'],
        ...(s.y !== undefined ? { y: s.y } : {}),
      });
    }
  });
  return out;
}
