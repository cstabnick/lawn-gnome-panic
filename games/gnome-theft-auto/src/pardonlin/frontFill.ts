// Fill to the fronts (R2-FX04, N1): the flagstone bands between building fronts and the laid ground, for the whole town.
// The geometry is groundPlan.frontFillPatches; this file feeds it the plans' buildings and patches.
import { euroBuilding } from '../eurokit/catalog';
import { frontFillPatches, type FrontBuilding, type GroundPatch } from './groundPlan';
import { buildingFootprint, type DistrictPlan } from './plan';

/** Every kit building in the plans, as the fill sees it. */
export function frontBuildings(plans: readonly DistrictPlan[]): FrontBuilding[] {
  const out: FrontBuilding[] = [];
  for (const plan of plans) {
    for (const b of plan.buildings) {
      const info = euroBuilding(b.id);
      const fp = buildingFootprint(b);
      if (!info || !fp) continue;
      const s = b.scale ?? 1;
      out.push({ x: b.x, z: b.z, yaw: b.yaw, width: info.width * s, depth: info.depth * s, fp });
    }
  }
  return out;
}

let cached: { plans: readonly DistrictPlan[]; bands: GroundPatch[] } | null = null;
/** The flagstone bands for these plans (made once per set of plans). */
export function frontBands(plans: readonly DistrictPlan[]): GroundPatch[] {
  if (cached?.plans !== plans) cached = { plans, bands: frontFillPatches(frontBuildings(plans), plans.flatMap((p) => p.ground)) };
  return cached.bands;
}

/** The plans' own patches plus the fill bands: what ground.ts lays. */
export function townGroundPatches(plans: readonly DistrictPlan[]): GroundPatch[] {
  return [...plans.flatMap((p) => p.ground), ...frontBands(plans)];
}
