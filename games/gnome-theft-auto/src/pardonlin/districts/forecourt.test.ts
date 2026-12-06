// R3-G2: the Opera forecourt is not bare from the Boulevard.
import { describe, expect, it } from 'vitest';
import { planLeftBank } from './leftBank';

const ROAD_EDGE_X = -1690.4; // the Boulevard's kerb at the forecourt
const PLANTING = new Set(['euro-plane-tree', 'euro-geranium-bed', 'euro-flower-trough', 'euro-topiary-lollipop']);
const SEATS = new Set(['park-bench', 'bench']);

describe('Opera forecourt road edge', () => {
  const props = planLeftBank().props.filter((p) => p.z > -153 && p.z < -40);
  const near = props.filter((p) => Math.abs(p.x - ROAD_EDGE_X) <= 8);
  it('has a prop within 8 m of the road edge', () => expect(near.length).toBeGreaterThan(0));
  it('has a planting and a bench group there', () => {
    expect(near.some((p) => PLANTING.has(p.id))).toBe(true);
    expect(near.filter((p) => SEATS.has(p.id)).length).toBeGreaterThanOrEqual(2);
  });
});
