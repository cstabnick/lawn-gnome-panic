// The fleet and the traffic in the air and on the water (epic 4 wave D, app/install/*): parked vehicles dealt to their
// legal spots (seeded, the same for every client), the airfields' planes, the Whirligig, air and sea craft, sky traffic,
// NPC boats and wakes. Moved verbatim out of app.ts.
import { play } from '../../engine/audio';
import { ROOTWELL_AIRFIELD, SPAWN as FLEET_NEAR } from '../../config';
import { createVehicle } from '../../vehicle/vehicles';
import { createBoatTraffic } from '../../traffic/boatTraffic';
import { createWakes } from '../../traffic/wake';
import { applyVariant, parkLegally, planParked } from '../../services/fleet';
import { mulberry32 as fleetRng } from '@lawn/level';
import { createFleetRuntime, worldParkingGround, worldSpotChecks } from '../../services/fleetRuntime';
import { createCraftRuntime } from '../../craft/craftRuntime';
import { createSkyTraffic } from '../../skyTraffic/runtime';
import { bindSkyTraffic } from '../../skyTraffic/api';
import { provide, type GameCtx } from '../ctx';

export function installFleet(ctx: GameCtx) {
  const { scene, ui, world, hud, fx, economy, achievements, vehicles, player, watch } = ctx;
  // The fleet (fleet.ts): parked spots are dealt stock mowers and variants (golf carts, odd-sounding mowers); waterlogging
  // and parts breaking off into debris run in fleetRuntime.ts.
  const fleetChecks = worldSpotChecks(world);
  const fleetGround = worldParkingGround(world);
  const fleet = createFleetRuntime({
    scene, ui, fx, hud, achievements, vehicles, playerPos: () => ({ x: player.x, z: player.z }),
    onRoad: fleetChecks.onRoad, ground: fleetGround,
  });
  // Parked vehicles stand in a legal place (parking.ts): never on a sidewalk, in a driving lane, a building or water. The
  // variant is dealt first, so the check uses the footprint of what is really parked there (a golf cart, say).
  // Seeded (docs/roadmaps/gta-multiplayer-audit.md): every client deals the same variants and paint to the same spots, so
  // the parked set is identical online (online/parkSync.ts hashes each one by kind and spot).
  const parkedRng = fleetRng(0x9a7c0);
  const parkedPlans = parkLegally(
    planParked(world.parked, FLEET_NEAR, parkedRng).map((plan) => ({ ...plan.spot, kind: plan.entry ? plan.entry.kind : plan.spot.kind, plan })),
    fleetGround,
  );
  for (const { plan, ...spot } of parkedPlans) {
    const s = spot;
    const pv = createVehicle(scene, plan.entry ? plan.entry.kind : s.kind, s.x, s.z, s.yaw, plan.tint);
    if (plan.entry) applyVariant(pv, plan.entry, parkedRng);
    // Moored boats stay at their docks: traffic.ts never recycles them.
    if (pv.spec.boat) pv.questOwned = true;
    vehicles.push(pv);
  }
  for (const s of world.airfield.planeSpots) vehicles.push(createVehicle(scene, 'plane', s.x, s.z, s.yaw));
  // E14: two Knobbly Dirt-Mowers parked beside the Rutbottom Dirt Bowl's entrance.
  for (const bx of [1030, 1034]) vehicles.push(createVehicle(scene, 'dirt-bike', bx, -672, 0));
  // E13: Rootwell Field's apron (Crop Dusters, a Hedge-Hopper and a Sycamore Copter; campus/types.ts ROOTWELL_FIELD).
  for (const s of ROOTWELL_AIRFIELD.planeSpots) vehicles.push(createVehicle(scene, s.kind, s.x, s.z, s.yaw));
  const whirligig = createVehicle(scene, 'whirligig', world.base.padX, world.base.padZ, Math.PI);
  vehicles.push(whirligig);
  // Air and sea (craft/): the Hedge-Hopper, Sycamore Copter and Dandelion Drifter at the airfield, and the Wingwright's Slipway.
  const craft = createCraftRuntime({ scene, ui, hud, economy, world, vehicles, achievements });
  // Sky traffic (skyTraffic/, docs/roadmaps/gta-npc-planes.md): NPC aircraft and the advert-banner tow, as vehicles in the list.
  const sky = createSkyTraffic({ scene, world, vehicles, fx, hud, economy, achievements, heat: () => watch.heat, play });
  bindSkyTraffic(sky);
  // Water (Epic 4): NPC boats and the HOA patrol boat, and wakes behind every boat.
  const boatTraffic = createBoatTraffic(scene, vehicles, world);
  const wakes = createWakes(scene);
  return provide(ctx, { fleet, whirligig, craft, sky, boatTraffic, wakes });
}
