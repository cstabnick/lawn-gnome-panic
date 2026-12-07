// World life and hobbies (epic 4 wave D, app/install/*): stunts, the highways' rewards, destructibles, vending, mowable
// plants, interactables, encounters, townsgnomes, Pardonlin, the Speedway, the Dirt Bowl, the mountain routes, wildlife,
// the living world, hunting, birding, fishing and Pebblewick. Moved verbatim out of app.ts.
import * as THREE from 'three';
import { play } from '../../engine/audio';
import { createDestructibles } from '../../services/destructibles';
import { createVending } from '../../services/vending';
import { createEasterEggs } from '../../services/easterEggs';
import { createEncounters } from '../../npc/encounters';
import { createInteractables } from '../../services/interactables';
import { createAmbientGnomes } from '../../npc/ambientGnomes';
import { pardonlinResidents } from '../../pardonlin/plans';
import { createPardonlinLife } from '../../pardonlin/life';
import { createPardonlinSound } from '../../pardonlin/sound';
import { createPardonlinActivities } from '../../pardonlin/activities';
import { createCritters } from '../../npc/critters';
import { createLivingWorld } from '../../living/runtime';
import { createHunting } from '../../hunting/hunting';
import { createBirding } from '../../birding/birding';
import { createFishing } from '../../fishing/fishing';
import { createOutskirts } from '../../outskirts';
import { REGION_LIFE } from '../../critters/index';
import { createStunts } from '../../services/stunts';
import { createHighways } from '../../highways/system';
import { createRaceTrack } from '../../raceTrack';
import { createDirtCountry } from '../../dirtCountry';
import { createMountainRoutes } from '../../mountainRoutes';
import { EVENT_BULLETINS } from '../../radio/content';
import { heightAt } from '../../terrain/terrain';
import { createVibeNpcs } from '../../npc/vibeNpcs';
import { createFlora } from '../../flora/runtime';
import { createPhysicsAchievements } from '../../vehicle/physicsAchievements';
import { createWorldDetails } from '../../worldBuild/worldDetails';
import { buildFuelStations } from '../../brands/stationsBuild';
import { buildShopSigns } from '../../brands/shopSignsBuild';
import { createDirectorViews } from '../../traffic/trafficDirectorsView';
import { createWaveWatch } from '../../traffic/trafficDirectors';
import { createLapWatch } from '../../traffic/roundabouts';
import { CRITTER_ACHIEVEMENTS } from '../../services/wildAchievements';
import { addSolids } from '../../worldBuild/solids';
import { helmStorage } from '../vehicleEntry';
import { provide, type GameCtx } from '../ctx';

export function installLife(ctx: GameCtx) {
  const { st, scene, world, ui, camera, hud, fx, chase, player, vehicles, watch, achievements, economy, atmosphere, tracker, reportNews } = ctx;
  const stunts = createStunts(scene, hud, economy, fx, play);
  const highways = createHighways({
    toast: (t, ms) => hud.toast(t, ms), unlock: (id) => void achievements.unlock(id),
    reward: (acorns, why) => economy.earn(acorns, why),
  });
  const destructibles = createDestructibles(scene, world, fx, play, (amt, reason) => economy.earn(amt, reason));
  const vending = createVending(scene, world.vending ?? [], fx, play, (_brand, by) => {
    if (by.driver === 'player') void achievements.unlock('gta-cola-jackpot');
  });
  // E27: Skipping Stone (skim far across deep water, skim.ts) and Shrub Bowling (flatten big shrubs in a row).
  const physicsAch = createPhysicsAchievements({ unlock: (id) => void achievements.unlock(id) });
  // Mowable plants (flora/runtime.ts): vehicles mow small bushes, beds and grass instead of hitting them; they regrow.
  const flora = createFlora({
    scene, world, ui, shake: (a) => chase.shake?.(a), toast: (t, ms) => hud.toast(t, ms),
    increment: (id, by) => void achievements.increment(id, by), earn: (amt, reason) => economy.earn(amt, reason),
    onPlayerMow: (_id, size) => physicsAch.plantFlattened(size, performance.now() / 1000),
  });
  const interactables = createInteractables(hud, economy, fx, play);
  const encounters = createEncounters(scene, world, hud, economy, watch, fx, play);
  const vibeNpcs = createVibeNpcs(scene, world, hud);
  const easterEggs = createEasterEggs(scene, world, hud, (amt, reason) => economy.earn(amt, reason));
  const worldDetails = createWorldDetails(scene, hud, world.boxes);
  buildFuelStations(scene);
  buildShopSigns(scene, (x, z) => heightAt(x, z));
  // E28: the traffic-hat wardens at the busy crossings, and the watches for their achievements and the roundabout lap.
  const directorViews = createDirectorViews(scene);
  const waveWatch = createWaveWatch();
  const lapWatch = createLapWatch();
  const ambientGnomes = createAmbientGnomes(scene, undefined, { killable: true });
  // E30: Pardonlin's Continentals (pardonlin/plans.ts), its pigeons, swans and cyclists, its sounds and its side activities.
  const plResidents = createAmbientGnomes(scene, pardonlinResidents(), { killable: true });
  // A killed talker only comes back where the camera cannot see it (a margin around the screen, behind the camera counts as out).
  const respawnProbe = new THREE.Vector3();
  const spotInView = (x: number, z: number): boolean => {
    respawnProbe.set(x, heightAt(x, z) + 1, z).project(camera);
    return respawnProbe.z < 1 && Math.abs(respawnProbe.x) < 1.25 && Math.abs(respawnProbe.y) < 1.25;
  };
  ambientGnomes.setInView(spotInView);
  plResidents.setInView(spotInView);
  // FX10: the world clock (phase) drives the bakery's morning queue and the steeple bell's hours.
  const plPhase = (): number => atmosphere?.displayPhase() ?? 0.25;
  const plLife = createPardonlinLife(scene, { phase: plPhase });
  const plSound = createPardonlinSound({ phase: plPhase });
  const plActivities = createPardonlinActivities({
    scene,
    toast: (t, ms) => hud.toast(t, ms),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    earn: (amt, why) => economy.earn(amt, why),
  });
  // The Lost & Found Speedway (raceTrack/): circuit, grandstands, crowd, free-roam lap timer. Its races are quests (quests/races.ts).
  const raceTrack = createRaceTrack(scene, world, ui, { hud, unlock: (id) => void achievements.unlock(id), play });
  // E14: the Rutbottom Dirt Bowl, Capwood (the toadstool forest) and the Capwood Run's dressing (dirtCountry/).
  const dirtCountry = createDirtCountry(scene, world, {
    toast: (t, ms) => hud.toast(t, ms ?? 3500),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
  });
  // E33: the mountain routes over the Hatbrim and through the Highland Spine (mountainRoutes/).
  const mountainRoutes = createMountainRoutes(scene, world, {
    toast: (t, ms) => hud.toast(t, ms ?? 3500),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    vehicleKind: () => player.vehicle?.kind ?? null,
  });
  // Wildlife (critters.ts, src/critters/*): local to this browser. Events go out on Turfton FM when a bulletin exists for them.
  const critters = createCritters(scene, world, {
    fx,
    play,
    toast: (t) => hud.toast(t, 3500),
    callout: (title, sub) => hud.callout?.(title, sub),
    earn: (amount, reason) => economy.earn(amount, reason),
    steal(amount, reason) {
      const take = Math.min(Math.max(0, Math.floor(amount)), economy.state().acorns);
      return take > 0 && economy.spend(take, reason) ? take : 0;
    },
    hurtPlayer: (amount) => { if (!player.vehicle && st.deathT <= 0) player.hurt(amount); },
    event: (id) => { if (id in EVENT_BULLETINS) reportNews(id); const a = CRITTER_ACHIEVEMENTS[id]; if (a) void tracker.unlock(a); },
  }, REGION_LIFE);
  // E31 living world (living/): the Unmown's rangers and visitors, the hamlet people, the checklist, its achievements.
  const living = createLivingWorld({
    scene,
    toast: (t, ms) => hud.toast(t, ms ?? 3500),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    critters: () => critters.list,
    storage: helmStorage(),
  });
  // Tuft hunting (hunting/): quarry by region, tracks, the Tuft & Tally Lodge in Mossy Wood. Local to this browser.
  const hunting = createHunting({
    scene, ui, world, hud, economy, fx, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
  });
  addSolids(world, 'hunting', hunting.boxes);
  // Birding (birding/): binoculars (V, pad D-pad right, the 🔭 button), the life list, the Reedwatch Hide on Loch Moss. Local to this browser.
  const birding = createBirding({
    scene, camera, ui, world, hud, economy, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
  });
  addSolids(world, 'birding', birding.boxes);
  // Fishing (fishing/): rod out with X (pad B, the fishing button) by the water or in a stopped boat; The Bent Pin on the canal. Local to this browser.
  const fishing = createFishing({
    scene, ui, world, hud, economy, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    // Winter (E12): catches through Pail Pond's ice count toward Ice Station. `winter` is installed further down; a catch
    // only happens once the game runs.
    onCatch: (water) => ctx.winter.onCatch(water),
  });
  addSolids(world, 'fishing', fishing.boxes);
  // Pebblewick (outskirts/): the minor town on the eastern edge of the Dust Flats, its keepers, set pieces and the Hopper bus.
  const outskirts = createOutskirts({
    scene, ui, world, hud, economy, vehicles, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    teleport: (x, z, yaw) => { player.respawn(x, z, yaw); chase.yaw = yaw; },
  });
  addSolids(world, 'outskirts', outskirts.boxes);
  return provide(ctx, {
    stunts, highways, destructibles, vending, physicsAch, flora, interactables, encounters, vibeNpcs, easterEggs,
    worldDetails, directorViews, waveWatch, lapWatch, ambientGnomes, plResidents, plLife, plSound, plActivities, raceTrack,
    dirtCountry, mountainRoutes, critters, living, hunting, birding, fishing, outskirts,
  });
}
