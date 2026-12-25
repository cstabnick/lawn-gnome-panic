// Shops (W4-5): staff, street fronts and the world context their lines react to. Pure data and types (no three.js, no DOM).

/** The shops that have staff, a front and a walk-in interior. */
export type ShopId = 'ammu-gnation' | 'pay-n-glaze';
export const SHOP_IDS: readonly ShopId[] = ['ammu-gnation', 'pay-n-glaze'];

/** What a shop knows about the world when it speaks (app.ts supplies it through setShopWorld). */
export interface ShopWorld {
  /** 0 = noon .. 1 = deep night. */
  night: number;
  /** Hat Watch heat, 0..4. */
  heat: number;
  /** The player has a stolen vehicle within 120 m of the shop. */
  stolenCarNearby: boolean;
  weather: 'clear' | 'cloud' | 'mist' | 'rain' | 'snow';
  /** Ids of the street events running now (events/api.ts activeWorldEvents). */
  events: readonly string[];
}

export type WorldLineKind = 'stolen-car' | 'street-event' | 'weather' | 'time' | 'heat';

/** One world-reacting line. `when` decides whether it applies now; the first applicable line in table order wins. */
export interface WorldLine {
  kind: WorldLineKind;
  when(w: ShopWorld): boolean;
  line: string;
}

export interface ShopStaff {
  shop: ShopId;
  /** Full name as shown on the toast ("Corporal Hollis Pegg"). */
  name: string;
  role: string;
  /** Said the first time the player talks to them. */
  firstLine: string;
  /** Said on every later visit, cycling. At least two. */
  runningGag: readonly string[];
  /** At least three, covering at least two kinds, including one 'stolen-car' or 'street-event'. */
  worldLines: readonly WorldLine[];
  /** Appearance for makeGnome (hat, shirt, beard colours). */
  look: { hat: number; shirt: number; beard: number };
}

/** The street front of one shop: what it shows to the road. */
export interface ShopFront {
  shop: ShopId;
  /** The sign text, painted on the sign board. */
  signText: string;
  /** Prefab ids used for street life (all must resolve with getPrefab). */
  streetLifePrefabs: readonly string[];
  /** What the window shows by day and by night (text on the window card). */
  windowDay: string;
  windowNight: string;
}
