// Shop staff (W4-5): one named character per shop, their lines, and the picker that reacts to the world.
import type { ShopId, ShopStaff, ShopWorld } from './types';

export const SHOP_STAFF: Record<ShopId, ShopStaff> = {
  'ammu-gnation': {
    shop: 'ammu-gnation',
    name: 'Corporal Hollis Pegg',
    role: 'Counter gnome, Ammu-Gnation',
    firstLine: 'Corporal Pegg, ex-Fort Sandpit quartermaster. Guns are free. The shiny bits are not. Do not touch the pegs.',
    runningGag: [
      'Forty-one pegs. Yesterday it was forty-two. I counted twice.',
      'The surplus list is around here somewhere. Everything is around here somewhere.',
      'Count with me. One, two... no. Start over. One, two...',
      'Quartermasters do not lose lists. Lists relocate.',
    ],
    worldLines: [
      { kind: 'stolen-car', when: (w) => w.stolenCarNearby, line: 'That car is not yours. I count things for a living. It is not yours.' },
      { kind: 'heat', when: (w) => w.heat >= 1, line: 'Hat Watch on your tail? Not serving. Shakes head. (Shakes head.)' },
      { kind: 'street-event', when: (w) => w.events.length > 0, line: 'Commotion outside. Nobody touch the pegs. I have a count going.' },
      { kind: 'weather', when: (w) => w.weather === 'rain', line: 'Rain on the roof. Sounds like a recount.' },
      { kind: 'weather', when: (w) => w.weather === 'snow', line: 'Snow. At Fort Sandpit we called that a stand-down.' },
      { kind: 'time', when: (w) => w.night > 0.6, line: 'Night shift. Fewer customers, same missing pegs.' },
    ],
    look: { hat: 0x5b6b2e, shirt: 0x6b7a35, beard: 0xe8801f },
  },
  'pay-n-glaze': {
    shop: 'pay-n-glaze',
    name: 'Chrome-Knuckle Cass',
    role: "Foreman, Pay 'n' Glaze",
    firstLine: 'Two-finger wave. Cass here. Mirror is by the door, check yourself. Do not tell me it is fast. Tell me you will cry.',
    runningGag: [
      'New coat, who dis?',
      'Check the mirror by the door. Go on. Gorgeous.',
      'Take a card off the pegboard. Do not take two.',
      'Cass does not ask if it is fast. Cass asks if they cried.',
    ],
    worldLines: [
      { kind: 'stolen-car', when: (w) => w.stolenCarNearby, line: 'Hot ride outside? Roll it in. New coat, new plates, no questions.' },
      { kind: 'heat', when: (w) => w.heat >= 1, line: 'Five seconds in the bay and the Hat Watch forgets your face.' },
      { kind: 'street-event', when: (w) => w.events.length > 0, line: 'Big doings out there. Perfect day for a fresh coat.' },
      { kind: 'weather', when: (w) => w.weather === 'rain', line: 'Rain is just free polish. Come in, I will dry you off.' },
      { kind: 'time', when: (w) => w.night > 0.6, line: 'Chrome looks best under neon. Late hours, early tears.' },
    ],
    look: { hat: 0xff3fa4, shirt: 0xd9dde3, beard: 0xff3fa4 },
  },
};

export function staffOf(shop: ShopId): ShopStaff {
  return SHOP_STAFF[shop];
}

/** The line the staff say about the world right now, or null when nothing applies. */
export function worldLineFor(shop: ShopId, w: ShopWorld): string | null {
  const s = SHOP_STAFF[shop];
  if (!s) return null;
  for (const l of s.worldLines) if (l.when(w)) return l.line;
  return null;
}

/** What the staff say on a talk: the first line once, then the world line when one applies, else the running gag (cycling). */
const talked = new Set<ShopId>();
const gagIndex = new Map<ShopId, number>();
export function talkLine(shop: ShopId, w: ShopWorld): string {
  const s = SHOP_STAFF[shop];
  if (!talked.has(shop)) { talked.add(shop); return s.firstLine; }
  const wl = worldLineFor(shop, w);
  if (wl) return wl;
  const i = gagIndex.get(shop) ?? 0;
  gagIndex.set(shop, i + 1);
  return s.runningGag[i % s.runningGag.length];
}

/** The world the shops react to; app.ts calls this once with a function that reads the running game. */
let worldSource: () => ShopWorld = () => ({ night: 0, heat: 0, stolenCarNearby: false, weather: 'clear', events: [] });
export function setShopWorld(fn: () => ShopWorld): void { worldSource = fn; }
export function shopWorld(): ShopWorld { return worldSource(); }

/** Tests only. */
export function resetStaffForTest(): void { talked.clear(); gagIndex.clear(); }
