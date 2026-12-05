// Brassknock Manor's tasting hall (FX16 M1): still has its spots, its footman and its three shut doors.
import { describe, expect, it } from 'vitest';
import { interiorById } from '../interiors';
import { createKit } from '../interiors/kit';
import { MANOR } from './types';
import './manorInterior';

describe('Brassknock Manor interior', () => {
  const placed = interiorById(MANOR.interior)!;

  it('is defined', () => {
    expect(placed).toBeDefined();
    expect(placed.def.size).toEqual({ w: 26, d: 16, h: 6 });
  });

  it('builds the grape-dew spot, three shut doors and the footman', () => {
    const { kit, build } = createKit(placed);
    placed.def.build(kit);
    expect(build.spots.find((s) => s.id === 'manor-grape-dew')).toBeDefined();
    expect(build.spots.filter((s) => s.id.startsWith('manor-door-'))).toHaveLength(3);
    expect(build.npcs.find((n) => n.id === 'brassknock-footman')).toBeDefined();
  });
});
