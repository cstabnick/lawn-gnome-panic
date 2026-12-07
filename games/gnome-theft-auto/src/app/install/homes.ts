// Interiors and homes (epic 4 wave D, app/install/*): rooftops and the Double Pot roof, walk-in interiors, the homes'
// colliders, the Decorate panel, the home runtime (late-bound, assigned to the context where the `let` was), home visits
// and roof life. Moved verbatim out of app.ts.
import { play } from '../../engine/audio';
import { buildRooftops, createInteriors, createRoofLife, currentInterior } from '../../interiors';
import { buildDoublePotRoof } from '../../interiors/showcase/doublePot';
import { buildSaucerCourt } from '../../homes/saucerCourt';
import { buildTownHomes } from '../../homes/townHomes';
import { buildOuterHomes } from '../../homes/outerHomes';
import { createHomeVisits } from '../../homes/visits';
import { createDecorPanel } from '../../home/decorUi';
import { FLAT_ID } from '../../home/types';
import { installHome } from '../../home/runtime';
import { interiorById } from '../../interiors/registry';
import { provide, type GameCtx } from '../ctx';

export function installHomes(ctx: GameCtx) {
  const { scene, ui, world, player, hud, camera, chase, watch, atmosphere, achievements, economy, quests } = ctx;
  // Interiors and rooftops (src/interiors/, E05): walk-in rooms at x >= 5000 entered through door prompts, walkable tower
  // roofs and the Double Pot slab that aircraft land on. While inside, the world simulates round the door (interiorHome).
  buildRooftops(scene, world);
  buildDoublePotRoof(scene);
  const interiors = createInteriors({
    scene, ui, world, player, hud, play, camera,
    teleport: (x, z, yaw, y) => {
      const hp = player.health;
      player.respawn(x, z, yaw);
      if (y !== undefined) player.y = y;
      player.health = hp;
      chase.yaw = yaw;
    },
    heat: () => watch.heat,
    night: () => atmosphere?.nightFactor() ?? 0,
    unlock: (id) => void achievements.unlock(id),
  });
  // Homes (E10, src/home/ and src/homes/): Saucer Court and the characters' homes, the player's Flat 3B (loan, furniture,
  // sleep), the Decorate panel, the Home app, and homes found on the map once visited.
  world.boxes.push(...buildSaucerCourt(scene), ...buildTownHomes(scene), ...buildOuterHomes(scene));
  const decor = createDecorPanel({
    ui, economy, toast: (t) => hud.toast(t, 3500),
    // FX02 (G1#24): a portrait phone sees the flat from above while the Decorate sheet is open.
    view: (on) => {
      const flat = on ? interiorById(FLAT_ID) : undefined;
      // Looking north from high up: the whole 12 x 10 m room fits the phone's width, and the look point sits 6.5 m south
      // of the room centre so the room shows in the top half, above the sheet.
      const above = flat ? { x: flat.origin.x, y: 0, z: flat.origin.z + 6.5, radius: 4, centered: true, fixedYaw: Math.PI, fixedPitch: 1.2, distance: 24 } : null;
      chase.showroom(above);
    },
  });
  const homeRuntime = installHome({
    hud, economy, decor,
    heal: () => { player.health = 1; },
    advanceWorldTime: atmosphere ? (mode, seconds) => atmosphere.advanceWorldTime(mode, seconds) : null,
    nightFactor: () => atmosphere?.nightFactor() ?? 0,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    activeQuestId: () => quests.getJournal().activeId,
    currentInterior,
  });
  ctx.homeRuntime = homeRuntime;
  homeRuntime.catchUp(quests.getJournal().saves);
  const homeVisits = createHomeVisits({
    increment: (id, by) => void achievements.increment(id, by),
    toast: (t) => hud.toast(t, 4000),
  });
  const roofLife = createRoofLife({
    player, hud,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
  });
  return provide(ctx, { interiors, decor, homeVisits, roofLife });
}
