// W4-5: the shops are entered through a real street door into a real interior room, never by a teleport or a menu.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import '../interiors';
import { interiorById } from '../interiors/registry';
import { createInteriors } from '../interiors/runtime';
import { createKit } from '../interiors/kit';
import { GUN_STORE } from '../weapons/gunStore';
import { PAY_N_GLAZE } from '../config';
import { SHOP_DOORS, AMMU_INTERIOR, GLAZE_INTERIOR, setGunCounter } from './interiors';
import { SHOP_IDS } from './types';

const IDS = { 'ammu-gnation': AMMU_INTERIOR, 'pay-n-glaze': GLAZE_INTERIOR } as const;

describe('shop interiors', () => {
  it('each shop is a registered interior with a visible world door beside its building', () => {
    for (const shop of SHOP_IDS) {
      const p = interiorById(IDS[shop]);
      expect(p, shop).toBeDefined();
      expect(p!.def.hiddenDoor).toBeFalsy();
      expect(p!.def.door).toEqual(SHOP_DOORS[shop].door);
      expect(p!.def.exit).toEqual(SHOP_DOORS[shop].exit);
    }
    const ammu = SHOP_DOORS['ammu-gnation'].door;
    expect(Math.hypot(ammu.x - GUN_STORE.x, ammu.z - GUN_STORE.z)).toBeLessThan(12);
    const glaze = SHOP_DOORS['pay-n-glaze'].door;
    expect(Math.hypot(glaze.x - PAY_N_GLAZE.x, glaze.z - PAY_N_GLAZE.z)).toBeLessThan(16);
  });

  it('enters through the door into the pocket and walks back out to the exit beside the same door', () => {
    for (const shop of SHOP_IDS) {
      const player = { vehicle: null, x: 0, y: 0, z: 0, health: 1 };
      const it = createInteriors({
        scene: new THREE.Scene(), ui: {} as never, world: { boxes: [] } as never, player: player as never,
        hud: { toast: vi.fn() } as never,
        teleport: (x, z) => { player.x = x; player.z = z; },
        heat: () => 0, night: () => 0, play: () => {}, unlock: () => {},
      });
      expect(it.enter(IDS[shop])).toBe(true);
      it.update(0.016);
      expect(it.current()).toBe(IDS[shop]);
      expect(player.x).toBeGreaterThanOrEqual(5000);
      it.leave();
      it.update(0.016);
      expect(it.current()).toBeNull();
      const { door, exit } = SHOP_DOORS[shop];
      expect(player.x).toBe(exit.x);
      expect(player.z).toBe(exit.z);
      expect(Math.hypot(exit.x - door.x, exit.z - door.z)).toBeLessThan(5);
    }
  });

  it('the room has a way out, a staff gnome and a counter spot', () => {
    for (const shop of SHOP_IDS) {
      const { kit, build } = createKit(interiorById(IDS[shop])!);
      interiorById(IDS[shop])!.def.build(kit);
      expect(build.exitDoor).not.toBeNull();
      expect(build.npcs.map((n) => n.id)).toContain(`${shop}-staff`);
      expect(build.spots.some((s) => s.id === `${shop}-talk`)).toBe(true);
    }
  });

  it('the Ammu-Gnation counter spot opens the shop through the bound handler', () => {
    const open = vi.fn();
    setGunCounter(open);
    const { kit, build } = createKit(interiorById(AMMU_INTERIOR)!);
    interiorById(AMMU_INTERIOR)!.def.build(kit);
    build.spots.find((s) => s.id === 'ammu-counter')!.run();
    expect(open).toHaveBeenCalledTimes(1);
  });
});
