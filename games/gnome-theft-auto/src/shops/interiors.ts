// Shop interiors (W4-5): Ammu-Gnation and Pay 'n' Glaze as real walk-in rooms (defineInterior, like Bodega & Sons).
// The player walks through the street door, talks to the staff gnome (staff.ts, reacting to the world) and uses the
// counter. Leaving walks back out through the same door. Nothing here changes what a shop sells or what it costs.
import { defineInterior } from '../interiors/registry';
import type { InteriorKit } from '../interiors/types';
import { staffOf, talkLine, shopWorld } from './staff';
import type { ShopId } from './types';

export const AMMU_INTERIOR = 'ammu-gnation';
export const GLAZE_INTERIOR = 'pay-n-glaze';

/** Street door poses (world): `door` is where "Enter" shows, `exit` is where the player stands on leaving (on the pavement, facing the road). */
export const SHOP_DOORS = {
  'ammu-gnation': { door: { x: 193.4, z: -30, yaw: Math.PI / 2 }, exit: { x: 190.4, z: -30, yaw: -Math.PI / 2 } },
  'pay-n-glaze': { door: { x: 102.4, z: 150, yaw: -Math.PI / 2 }, exit: { x: 104.6, z: 150, yaw: Math.PI / 2 } },
} as const satisfies Record<ShopId, { door: { x: number; z: number; yaw: number }; exit: { x: number; z: number; yaw: number } }>;

/** What the counter does at Ammu-Gnation: app.ts binds it to gunStore.openAtCounter. */
let gunCounter: () => void = () => {};
export function setGunCounter(fn: () => void): void { gunCounter = fn; }

/** What the counter does at Pay 'n' Glaze: app.ts binds it to the same coat/finish sheet the bay opens. */
let glazeCounter: (() => void) | null = null;
export function setGlazeCounter(fn: () => void): void { glazeCounter = fn; }

/** Say a line through the interior toast channel. */
function say(name: string, line: string): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('gta:interior-say', { detail: { name, line } }));
}

/** The staff gnome and a "Talk" spot that picks the line from the world. Local coordinates. */
function staffAt(kit: InteriorKit, shop: ShopId, x: number, z: number, spotZ: number): void {
  const s = staffOf(shop);
  kit.npc({ id: `${shop}-staff`, name: s.name, x, z, yaw: 0, look: s.look });
  kit.spot({ id: `${shop}-talk`, x, z: spotZ, prompt: `Talk to ${s.name}`, run: () => say(s.name, talkLine(shop, shopWorld())) });
}

defineInterior({
  id: AMMU_INTERIOR,
  name: 'Ammu-Gnation',
  ...SHOP_DOORS['ammu-gnation'],
  size: { w: 10, d: 8, h: 3.4 },
  theme: { floor: 0x4a4a42, wall: 0x4b5d2a, trim: 0xff7a1a, ceiling: 0x3a4820, light: 0xffe2b0 },
  floor: 'concrete',
  ambience: 'city',
  build(kit) {
    kit.room();
    // The door is in the east wall, as the storefront faces the road to the west of the player's walk-in.
    kit.door(4.8, 0, -Math.PI / 2);
    kit.put('rug', 3.6, 0, Math.PI / 2, { solid: false, size: 1.4, tint: 0xff7a1a });

    // Counter across the room, pegboard on the north wall behind it.
    kit.block(6, 1.0, 0.9, -0.5, -1.6, { color: 0x5d4a33 });
    kit.block(6.1, 0.06, 1.0, -0.5, -1.6, { y: 1.0, color: 0xcfcfc4 });
    kit.put('ammu-stage-pegboard', -0.5, -3.7, 0, { size: 4.5, solid: false });
    kit.sign('AMMU-GNATION\nTHE GUN IS FREE.\nTHE SHINY BITS ARE NOT.', -0.5, 2.7, -3.9, 0, { w: 3.6, h: 0.9, bg: 0xff7a1a, fg: 0x1a1008 });
    kit.sign('FORT SANDPIT SURPLUS\nBOLT-ONS BY THE ACORN\nNOT LIABLE FOR KAZOO-RELATED EMBARRASSMENT', -3.4, 1.8, -3.9, 0, { w: 2.2, h: 0.7, bg: 0xf5f0e1, fg: 0x263238 });
    kit.sign('PEG COUNT: 41\n(WAS 42)', 3.0, 1.8, -3.9, 0, { w: 1.4, h: 0.5, bg: 0xfff8e1, fg: 0xb71c1c });

    kit.put('crate', -4.2, 2.8, 0.3);
    kit.put('crate', -3.2, 3.2, 1.0);
    kit.put('barrel', -4.3, 1.6, 0);
    kit.put('lamp', 4.0, -3.2, 0, { solid: false });

    kit.window(1.5, 3.95, Math.PI, 2.2, 1.0, 1.2);

    staffAt(kit, 'ammu-gnation', -0.5, -2.7, -1.0);
    kit.spot({ id: 'ammu-counter', x: 2.0, z: -0.8, prompt: 'Shop mods at Ammu-Gnation', run: () => gunCounter() });
  },
});

defineInterior({
  id: GLAZE_INTERIOR,
  name: "Pay 'n' Glaze",
  ...SHOP_DOORS['pay-n-glaze'],
  size: { w: 10, d: 8, h: 3.4 },
  theme: { floor: 0xc9ccd4, wall: 0xff3b9a, trim: 0xd9dde3, ceiling: 0xf4e9f0, light: 0xfff0f8 },
  floor: 'concrete',
  ambience: 'city',
  build(kit) {
    kit.room();
    kit.door(-4.8, 0, Math.PI / 2);
    kit.put('rug', -3.6, 0, Math.PI / 2, { solid: false, size: 1.4, tint: 0x38f2ff });

    // The counter, the pink pegboard of work orders behind it, and the mirror by the door.
    kit.block(5.5, 1.0, 0.9, 0.8, -1.6, { color: 0xd9dde3 });
    kit.block(5.6, 0.06, 1.0, 0.8, -1.6, { y: 1.0, color: 0xff3b9a });
    kit.sign("PAY 'N' GLAZE\nNEW COAT. WHO DIS?", 0.8, 2.7, -3.9, 0, { w: 3.4, h: 0.9, bg: 0xff3b9a, fg: 0xffffff });
    kit.sign('COAT 5 SECONDS.\nPAY 5 MINUTES AGO.', 3.8, 1.8, -3.9, 0, { w: 1.8, h: 0.6, bg: 0x1a1a22, fg: 0x38f2ff });
    kit.sign('WORK ORDERS\nTAKE ONE. NOT TWO.', -2.0, 1.7, -3.9, 0, { w: 1.6, h: 0.6, bg: 0xfff0f8, fg: 0xff3b9a });
    kit.sign('GORGEOUS.', -4.95, 1.5, -2.4, Math.PI / 2, { w: 0.9, h: 0.5, bg: 0xe8f4ff, fg: 0x263238 });

    kit.put('bench', 3.6, 3.0, Math.PI);
    kit.put('barrel', 4.3, 1.4, 0);
    kit.put('lamp', -4.0, -3.2, 0, { solid: false });

    kit.window(1.5, 3.95, Math.PI, 2.2, 1.0, 1.2);

    staffAt(kit, 'pay-n-glaze', 0.8, -2.7, -1.0);
    kit.spot({
      id: 'glaze-counter', x: -1.6, z: -0.8, prompt: 'Order a coat or finish at the counter',
      run: () => {
        if (glazeCounter) glazeCounter();
        else say(staffOf('pay-n-glaze').name, 'Drive into the bay for a coat, hon. I do not paint what I cannot see.');
      },
    });
  },
});
