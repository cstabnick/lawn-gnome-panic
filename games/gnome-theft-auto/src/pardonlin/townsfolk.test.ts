import { describe, expect, it } from 'vitest';
import { local } from './plan';
import { roadClearance } from './layout';
import { pardonlinPlans } from './plans';
import { BALCONY_LIFT, DOOR_ROAD_CLEAR, ROAD_CLEAR, groundUnderBuilding, townsfolkFor } from './townsfolk';

const folk = townsfolkFor(pardonlinPlans());

describe('Pardonlin townsfolk', () => {
  it('has unique ids with the pl-tf- prefix and short bubbles', () => {
    expect(new Set(folk.map((f) => f.id)).size).toBe(folk.length);
    for (const f of folk) {
      expect(f.id.startsWith('pl-tf-'), f.id).toBe(true);
      expect(f.bubble.length, f.id).toBeLessThanOrEqual(90);
      expect(f.name.length).toBeGreaterThan(3);
    }
  });

  it('has 4 to 6 per district', () => {
    for (const p of pardonlinPlans()) {
      const n = folk.filter((f) => f.id.startsWith(`pl-tf-${p.id}-`)).length;
      expect(n, p.id).toBeGreaterThanOrEqual(4);
      expect(n, p.id).toBeLessThanOrEqual(6);
    }
  });

  it('puts every balcony gnome 2.8 to 3.0 m above its ground', () => {
    const up = folk.filter((f) => f.y !== undefined);
    expect(up.length).toBeGreaterThan(0);
    for (const f of up) {
      // The townhouse whose balcony this is, and the ground it stands on.
      const house = pardonlinPlans().flatMap((p) => p.buildings).find((b) => {
        if (b.id !== 'euro-townhouse-mansard') return false;
        const [x, z] = local(b.x, b.z, b.yaw, 0, 3.2 * (b.scale ?? 1));
        return Math.hypot(x - f.x, z - f.z) < 0.01;
      });
      expect(house, f.id).toBeDefined();
      const above = f.y! - groundUnderBuilding(house!);
      expect(above, f.id).toBeGreaterThanOrEqual(2.8);
      expect(above, f.id).toBeLessThanOrEqual(3.0);
      expect(BALCONY_LIFT).toBeGreaterThanOrEqual(2.8);
    }
  });

  it('keeps every standing gnome off the roads (sweepers well clear)', () => {
    for (const f of folk.filter((g) => g.y === undefined)) {
      const min = f.idle === 'sweep' && f.bubble.length > 0 && f.name.match(/Balayette|Caniveau|Brosse|Poussi/) ? ROAD_CLEAR : DOOR_ROAD_CLEAR;
      expect(roadClearance(f.x, f.z), f.id).toBeGreaterThan(min);
    }
  });

  it('is the same every time', () => {
    expect(townsfolkFor(pardonlinPlans())).toEqual(folk);
  });
});
