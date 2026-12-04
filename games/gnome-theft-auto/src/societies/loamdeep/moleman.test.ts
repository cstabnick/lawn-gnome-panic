// DJ Moleman's burrow (E17 B12): the hidden interior is defined, and building it gives the listen and back-up spots.
import { describe, expect, it } from 'vitest';
import { interiorById } from '../../interiors';
import { createKit } from '../../interiors/kit';
import { MOLEMAN_BURROW, SOCIETY_INTERIORS } from '../config';
import './moleman';

describe("DJ Moleman's burrow", () => {
  it('is defined as a hidden interior of the Moleman size', () => {
    const placed = interiorById(SOCIETY_INTERIORS.moleman);
    expect(placed).toBeDefined();
    expect(placed!.def.hiddenDoor).toBe(true);
    expect(placed!.def.name).toBe("DJ Moleman's Burrow");
    expect(placed!.def.size).toEqual(MOLEMAN_BURROW.size);
  });

  it('builds the listen and back-up spots', () => {
    const placed = interiorById(SOCIETY_INTERIORS.moleman)!;
    const { kit, build } = createKit(placed);
    placed.def.build(kit);

    const listen = build.spots.find((s) => s.prompt === 'Listen at the decks');
    expect(listen).toBeDefined();
    expect(listen!.x).toBeCloseTo(MOLEMAN_BURROW.decks[0], 5);
    expect(listen!.z).toBeCloseTo(MOLEMAN_BURROW.decks[1] + 1.6, 5);

    const back = build.spots.find((s) => s.prompt === 'Back up the Long Tunnel');
    expect(back).toBeDefined();
    expect(back!.x).toBeCloseTo(MOLEMAN_BURROW.stairsBack[0], 5);
    expect(back!.z).toBeCloseTo(MOLEMAN_BURROW.stairsBack[1], 5);

    expect(build.spawn).toEqual({ x: MOLEMAN_BURROW.arrive[0], z: MOLEMAN_BURROW.arrive[1], yaw: Math.PI });
  });

  it('is a round 9 x 9 room with the decks and Moleman at the middle of the north wall', () => {
    const placed = interiorById(SOCIETY_INTERIORS.moleman)!;
    expect(placed.def.size.w).toBe(9);
    expect(placed.def.size.d).toBe(9);
    expect(Math.abs(MOLEMAN_BURROW.decks[0])).toBeLessThan(1);
    expect(Math.abs(MOLEMAN_BURROW.moleman[0])).toBeLessThan(1);
    expect(MOLEMAN_BURROW.decks[1]).toBeLessThan(-2);
    expect(MOLEMAN_BURROW.moleman[1]).toBeLessThan(-2);

    const { kit, build } = createKit(placed);
    placed.def.build(kit);
    let ring = 0;
    kit.group.traverse((o) => {
      if (o.type === 'Mesh' && Math.abs(Math.hypot(o.position.x, o.position.z) - 4) < 0.5) ring++;
    });
    expect(ring).toBeGreaterThanOrEqual(16);
    expect(build.spawn).not.toBeNull();
  });
});
