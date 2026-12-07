// The world (epic 4 wave D, app/install/*): the HUD, the static world build (awaited in steps, HB1) and what is laid
// straight onto it (the Skyway, the lock-up marking). Moved verbatim out of app.ts; app.ts awaits it at the same point.
import { mark as markLoadTime } from '@lawn/profiler';
import { createHud } from '../../hud';
import { beginPlantHarvest } from '../../flora/harvest';
import { buildWorldAsync } from '../../worldBuild/world';
import { LOCKUP_MARKING, runBuildStep, SKYWAYS } from '../../worldBuild/postBuild';
import { loadingBreath, loadingProgress } from '../../loading/loader';
import { provide, type GameCtx } from '../ctx';

export async function installWorld(ctx: GameCtx) {
  const { ui, scene, renderer } = ctx;
  const hud = createHud(ui);
  const sceneryFrom = scene.children.length;
  // Mowable plants (flora/): small plants leave the static batches while the world is built; createFlora draws and mows them.
  // ?flora=0 keeps them static and solid as before (to compare).
  if (new URLSearchParams(location.search).get('flora') !== '0') beginPlantHarvest();
  // Built in steps with a breath between them, so the loading screen keeps answering taps (HB1, L122).
  const worldT0 = performance.now();
  const world = await buildWorldAsync(scene, renderer, loadingBreath);
  markLoadTime('world build', performance.now() - worldT0);
  // The Turfton Skyway and the Unfinished Span (highways/): colliders, meshes, and spawns kept off them.
  runBuildStep(SKYWAYS, { scene, world });
  runBuildStep(LOCKUP_MARKING, { scene, world });
  hud.setWorld(world);
  loadingProgress(3, 'Planting the gnomes');
  return provide(ctx, { hud, sceneryFrom, world });
}
