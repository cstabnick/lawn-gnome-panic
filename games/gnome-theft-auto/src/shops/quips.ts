// Shopkeeper quips (W4-8): what the staff say as you buy, or fail to. One table per shop, grouped by what was bought.
// `{item}` is the name of the thing bought, `{tag}` its group word. Nothing here changes what a shop sells or charges.
import { modById, type Loadout } from '@lawn/glaze';
import { getMod } from '../weapons/gunMods';
import type { ShopId } from './types';

export const AMMU_GROUPS = ['optic', 'muzzle', 'frame', 'ammo', 'finish', 'charm'] as const;
export const GLAZE_GROUPS = ['paint', 'wheels', 'spoiler', 'lights', 'cabin', 'tune'] as const;
export type AmmuGroup = (typeof AMMU_GROUPS)[number];
export type GlazeGroup = (typeof GLAZE_GROUPS)[number];

/** The word `{tag}` becomes for each group. */
export const GROUP_TAG: Record<AmmuGroup | GlazeGroup, string> = {
  optic: 'optic', muzzle: 'muzzle', frame: 'barrel work', ammo: 'magazine', finish: 'finish', charm: 'charm',
  paint: 'paint', wheels: 'wheels', spoiler: 'bodywork', lights: 'lights', cabin: 'cabin trim', tune: 'tune',
};

export interface ShopQuips {
  /** Per group; each list needs at least two lines. */
  groups: Record<string, readonly string[]>;
  /** Any purchase. At least four lines, so a group plus these always has more than three to choose from. */
  any: readonly string[];
  /** Not enough Acorns, or the order was refused. At least four lines. */
  decline: readonly string[];
}

export const SHOP_QUIPS: Record<ShopId, ShopQuips> = {
  // Corporal Hollis Pegg: counts everything, loses lists, guards the pegs.
  'ammu-gnation': {
    groups: {
      optic: [
        'A {item}. Now you can see the forty-two pegs from across the room. Do not count them.',
        'Good {tag}. Quartermaster rule: if you cannot see it, it is not missing. It is merely relocated.',
        '{item} fitted. Look through it once at the pegboard and tell me the number. I will wait.',
      ],
      muzzle: [
        'A {item} on the {tag}. At Fort Sandpit we called that a quiet requisition.',
        '{item}. One more thing on the end of the barrel. I will add it to the count.',
        'That {tag} goes on the end, not on the pegs. Out of my pegboard, thank you.',
      ],
      frame: [
        '{item}. Solid. Bolted on, signed for, and counted twice.',
        'More {tag}, more gun. The list says that is correct. Where is the list.',
        'A {item} is a sound purchase. I have seen worse requisitions, mostly mine.',
      ],
      ammo: [
        '{item}: more rounds in the {tag}. Do not count them. I will count them.',
        'A bigger {tag}. Fine. Keep it away from the pegs.',
        '{item}. Rounds go in, rounds come out, rounds are never recounted at this counter.',
      ],
      finish: [
        '{item} on a gun. The shiny bits are not free. Neither is this one.',
        'A {tag} like that will get looked at. I am looking at it now. Do not touch the pegs.',
        '{item}. Very nice. I mean tidy. A tidy gun is a counted gun.',
      ],
      charm: [
        '{item}, hung off the gun. A {tag} is not on the surplus list. It is on my list now.',
        'A {item}. Lucky, they say. I say numbered is lucky.',
        'Cute. A {tag} on a firearm. Forty-one pegs and now this.',
      ],
    },
    any: [
      'Bolted on. Signed for. Do not touch the pegs on the way out.',
      'Forty-one pegs. Forty-two with your receipt. I am confused too.',
      'Pleasure. Count your change. I counted it, count it again.',
      'Guns are free. The shiny bits are not. That was the shiny bits.',
      'That goes on the list. If I find the list.',
      'Quartermasters do not lose stock. Stock relocates. This has relocated to you.',
    ],
    decline: [
      'Short on Acorns. Count again. I will wait. I have a count going too.',
      'Not enough in the purse. Come back when the number matches.',
      'The ledger says no. The ledger is always right, I check it twice a day.',
      'That does not add up and I do not mean the pegs. Come back with more Acorns.',
      'Surplus is not charity. Put it back, then back away from the pegs.',
    ],
  },
  // Chrome-Knuckle Cass: warm, flirty, wants to know if you cried.
  'pay-n-glaze': {
    groups: {
      paint: [
        '{item}. Mirror by the door, hon. Check yourself. Gorgeous.',
        'New {tag}? Tell me it is fast. No, tell me you will cry.',
        'That {item} is going to turn heads. Cass approves. Cass never lies about paint.',
      ],
      wheels: [
        '{item}. A car with good {tag} is a car with a plan.',
        'Those {tag}. You will hear them before you see them. That is a compliment.',
        '{item} on the {tag}. Do not scuff them. Cass will know.',
      ],
      spoiler: [
        'A {item}, for a car that will never see a racetrack. I love it.',
        '{item}. Extra {tag}. Pointless and perfect, like all my favourite things.',
        'Bolting on a {item}. Hold still, I need three fingers and I only brought two.',
      ],
      lights: [
        '{item}. Now they will see you coming. Good. That is the whole point.',
        'New {tag}. Chrome looks best under neon, and so do you.',
        'A {item}, hon? Bright idea. I will see myself out.',
      ],
      cabin: [
        '{item}. Nice touch inside. Nobody will see it, you will know.',
        'Fresh {tag}: the car is the same, the mood is not.',
        'A {item}. The inside matters. I told my mother that. She did not cry.',
      ],
      tune: [
        '{item}. That is a {tag} you can feel in the seat. Do not tell me it is fast.',
        'A {tag}. Cass is a poet with a spanner. Listen to that.',
        '{item} done. Please do not take it round the bend on two wheels. Okay, take it round once.',
      ],
    },
    any: [
      'New coat. Who dis?',
      'Two-finger wave. See you at the mirror, hon.',
      'Take a card off the pegboard. Do not take two.',
      'Five seconds in the bay and you are somebody else. You are welcome.',
      'Cass does not ask if it is fast. Cass asks if they cried. Did you?',
      'Chrome looks best on someone who paid for it. You paid. Lovely.',
    ],
    decline: [
      'Short on Acorns, hon. Chrome costs money. Tears are free, though.',
      'Not enough in the purse. Back to the pegboard and pick a smaller coat.',
      'The till says no, and the till has never been wrong about colour.',
      'Cass loves you. Cass cannot do this one for free. Come back with Acorns.',
      'Cass paints on credit never. Come back when your pockets rattle.',
    ],
  },
};

// --- what was bought -------------------------------------------------------------------------------------------------

export type Purchase = { group: string; item: string };

/** The group of a gun-mod slot at Ammu-Gnation. */
function ammuGroupOfSlot(slot: string): AmmuGroup {
  if (slot === 'optic' || slot === 'muzzle' || slot === 'finish' || slot === 'charm') return slot;
  if (slot === 'mag') return 'ammo';
  return 'frame'; // barrel, under, stock
}

/** What an Ammu-Gnation order bought: the first new mod's group and name; null when nothing was bought (a refit). */
export function ammuPurchase(boughtIds: readonly string[]): Purchase | null {
  for (const id of boughtIds) {
    const m = getMod(id);
    if (m) return { group: ammuGroupOfSlot(m.slot), item: m.name };
  }
  return null;
}

const GLAZE_SLOT_GROUP: readonly [string, GlazeGroup][] = [
  ['finish', 'paint'], ['decal', 'paint'],
  ['tyre', 'wheels'], ['rim', 'wheels'],
  ['spoiler', 'spoiler'], ['bumper', 'spoiler'], ['grille', 'spoiler'], ['canopy', 'spoiler'], ['mirror', 'spoiler'],
  ['lamp', 'lights'], ['beam', 'lights'],
  ['steer', 'cabin'], ['seat', 'cabin'], ['ornament', 'cabin'], ['horn', 'cabin'],
  ['exhaust', 'tune'],
];

/** What a Pay 'n' Glaze order bought, from the loadout before and after; null when nothing was priced. */
export function glazePurchase(before: Loadout, after: Loadout): Purchase | null {
  const b = before as unknown as Record<string, unknown>;
  const a = after as unknown as Record<string, unknown>;
  for (const [slot, group] of GLAZE_SLOT_GROUP) {
    const next = a[slot];
    if (next === b[slot] || next === 'stock' || next === 'none') continue;
    const d = modById(slot as never, String(next));
    if (d) return { group, item: d.name };
  }
  if (before.paint !== after.paint) return { group: 'paint', item: 'new body colour' };
  if (before.underglow !== after.underglow && after.underglow !== null) return { group: 'lights', item: 'underglow' };
  if (before.wheelSize !== after.wheelSize || before.camberFront !== after.camberFront || before.camberRear !== after.camberRear) {
    return { group: 'wheels', item: 'wheel setup' };
  }
  if (before.rideHeight !== after.rideHeight) return { group: 'tune', item: 'ride height' };
  const extra = after.extras.find((e) => !before.extras.includes(e));
  if (extra) return { group: 'tune', item: modById('extra', extra)?.name ?? 'extra' };
  return null;
}

// --- picking ---------------------------------------------------------------------------------------------------------

/** How many recent quips a shop will not repeat. */
export const QUIP_MEMORY = 3;
const recent = new Map<ShopId, string[]>();

function pick(shop: ShopId, pool: readonly string[], rng: () => number): string {
  const last = recent.get(shop) ?? [];
  const fresh = pool.filter((l) => !last.includes(l));
  const from = fresh.length > 0 ? fresh : pool;
  const line = from[Math.min(from.length - 1, Math.floor(rng() * from.length))];
  recent.set(shop, [...last, line].slice(-QUIP_MEMORY));
  return line;
}

function fill(line: string, p: Purchase): string {
  const tag = GROUP_TAG[p.group as AmmuGroup | GlazeGroup] ?? p.group;
  return line.replaceAll('{item}', p.item).replaceAll('{tag}', tag);
}

/**
 * The quip for a purchase (`purchase` set) or a declined one (null). Never repeats one of the shop's last three quips.
 * The shop's memory is the raw table line, so a line with the same words is the same line whatever it was filled with.
 */
export function quipFor(shop: ShopId, purchase: Purchase | null, rng: () => number = Math.random): string {
  const q = SHOP_QUIPS[shop];
  if (!purchase) return pick(shop, q.decline, rng);
  const pool = [...(q.groups[purchase.group] ?? []), ...q.any];
  return fill(pick(shop, pool, rng), purchase);
}

/** The line as the staff say it on the toast: `Name: "line"` (the interior speech format, interiors/runtime.ts). */
export function quipToast(name: string, line: string): string {
  return `${name}: "${line}"`;
}

/** Tests only. */
export function resetQuipsForTest(): void { recent.clear(); }
