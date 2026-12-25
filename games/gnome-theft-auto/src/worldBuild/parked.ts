// Parked vehicles: the mowers and carts parked on the kerbs, the yard combine, and the outer-band and campus cars.
// Moved verbatim from world.ts (epic 6). `extra` = the biome and waterworks parked spots, pushed after the fixed ones.
import { mulberry32 } from '../core/math';
import { CITY_HALF, ROAD_LINES } from '../config';
import { insideBox } from '../vehicle/collide';
import { REGIONS } from './levels';
import { livingParked } from '../living/parked';
import { CAMPUS_PARKED } from '../campus/carPark';
import type { Box, ParkedSpot, VehicleKind } from '../types';
import { type Axis } from './geometry';
import { CITY_SEG, HALF_ROAD, KERB, nearHighway } from './roadGrid';

export function placeParked(boxes: Box[], extra: ParkedSpot[]): ParkedSpot[] {
  const parked: ParkedSpot[] = [
    { x: -3.8, z: 22, yaw: 0, kind: 'ride-on' },
    { x: -3.8, z: 34, yaw: 0, kind: 'zero-turn' },
    { x: -134, z: 68, yaw: 0, kind: 'lowrider' },
    { x: -16, z: 34, yaw: Math.PI / 2, kind: 'mulch-spreader' },
    { x: -72, z: -72, yaw: 0, kind: 'boot-float' },
  ];
  for (const p of extra) parked.push(p);
  const restKinds: VehicleKind[] = [
    'ride-on', 'ride-on', 'ride-on', 'push-bike', 'push-bike', 'zero-turn',
  ];
  // Park an off-road combine in the industrial yard if clear of boxes (never on city roads).
  const yardCombine: ParkedSpot = { x: -172, z: 134, yaw: Math.PI / 2, kind: 'combine' };
  if (!insideBox(yardCombine.x, 0.5, yardCombine.z, boxes) && !nearHighway({ minX: yardCombine.x - 3, maxX: yardCombine.x + 3, minZ: yardCombine.z - 3, maxZ: yardCombine.z + 3 }, HALF_ROAD + 2)) {
    parked.push(yardCombine);
  }
  const validSpot = (s: ParkedSpot, axis: Axis): boolean => {
    if (insideBox(s.x, 0.5, s.z, boxes)) return false;
    if (nearHighway({ minX: s.x, maxX: s.x, minZ: s.z, maxZ: s.z }, HALF_ROAD + 2)) return false;
    const along = axis === 'vert' ? s.z : s.x;
    if (ROAD_LINES.some((w) => Math.abs(along - w) < 8)) return false;
    if (Math.abs(along) > CITY_HALF - 8) return false;
    return parked.every((p) => Math.hypot(p.x - s.x, p.z - s.z) >= 6);
  };
  const kerbRnd = mulberry32(REGIONS.turfton.data.kerbSeed ?? 0);
  for (const kind of restKinds) {
    for (let tries = 0; tries < 400; tries++) {
      let spot: ParkedSpot;
      const axis: Axis = kerbRnd() < 0.5 ? 'vert' : 'horz';
      const v = ROAD_LINES[Math.floor(kerbRnd() * ROAD_LINES.length)];
      const side = kerbRnd() < 0.5 ? -1 : 1;
      const [a, b] = CITY_SEG;
      const t = a + 8 + kerbRnd() * (b - a - 16);
      if (axis === 'vert') spot = { x: v + side * KERB, z: t, yaw: kerbRnd() < 0.5 ? 0 : Math.PI, kind };
      else spot = { x: t, z: v + side * KERB, yaw: kerbRnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2, kind };
      if (validSpot(spot, axis)) { parked.push(spot); break; }
    }
  }
  // E31: parked vehicles in the outer bands and the Unmown (living/parked.ts).
  for (const p of livingParked(boxes)) parked.push(p);
  for (const p of CAMPUS_PARKED) parked.push(p); // FX14 G5#16: the campus car park
  return parked;
}
