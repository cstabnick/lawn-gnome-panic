// Render setup (epic 4 wave D, app/install/*): the quality governor, the underglow light pool, the profiler, the
// pre-render step (culler and sun shadow), the story stage sets and the static-scenery registration for the culler.
// Moved verbatim out of app.ts; the closures that read the player, the quests, the vehicles and the pedestrians (all
// installed later) read them from the context when they run.
import { initPerf, section } from '../../engine/perf';
import { cullAll, cullStats, registerScenery, setCullScale, syncCullSet, updateCull } from '../../engine/cull';
import { createQualityGovernor, initialTier, shadowFrame } from '../../engine/quality';
import { createUnderglowLights } from '../../lights/underglowLights';
import { followSunShadow, sizeSunShadow } from '../../engine/sunShadow';
import { regionAt } from '../../worldBuild/levels';
import { setWaveQualityTier } from '../../water/waves';
import { initWaveDetail } from '../../water/waveOptions';
import { buildStageMarks, buildStageSets, noStageSets } from '../../worldBuild/stageSets';
import { buildHoaLockupDoor } from '../../city/megaBlock';
import { QUESTS } from '../../quests/defs';
import { provide, type GameCtx } from '../ctx';

// Phones: a lighter render keeps the frame rate up (fewer pixels, a smaller shadow map): quality.ts starts them on 'medium'.
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function installRender(ctx: GameCtx) {
  const { scene, renderer, camera, world, ui, resize, sceneryFrom } = ctx;
  // Render quality (quality.ts): pixel ratio, the sun's shadow box and map, and the culler's distances (cull.ts), stepped
  // down and back up by measured frame time unless ?quality= fixes it.
  const quality0 = initialTier(location.search, COARSE);
  let shadowEvery = 1;
  let shadowFrameNo = 0;
  initWaveDetail(location.search);
  const quality = createQualityGovernor(quality0.tier, quality0.adaptive, (_tier, s) => {
    setWaveQualityTier(_tier);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.maxPixelRatio));
    resize();
    if (world.sun) sizeSunShadow(world.sun, s.shadowMap, s.shadowExtent);
    setCullScale(s.view, s.shadow);
    shadowEvery = s.shadowEvery;
    renderer.shadowMap.needsUpdate = true;
  });
  // Pooled real-time underglow lights (lights/pool.ts): the nearest cars get a point light; ?nolights turns the pool off.
  const underglowLights = new URLSearchParams(location.search).has('nolights') ? null : createUnderglowLights(scene, quality.tier);
  // Profiling (perf.ts): ?profile[=ms][,upload] reports hitches and 5 s samples, ?perf shows the overlay.
  const perf = initPerf(renderer, ui, () => ({
    region: regionAt(ctx.player.x, ctx.player.z),
    vehicle: ctx.player.vehicle?.kind ?? 'foot',
    quest: ctx.quests.getJournal().activeId ?? '',
    quality: quality.tier,
  }), () => {
    const c = cullStats();
    return { quality: quality.tier + (quality0.adaptive ? ' (auto)' : ''), region: regionAt(ctx.player.x, ctx.player.z), cull: `${c.shown}/${c.registered} shown, ${c.casting} cast` };
  });
  /** Last steps before the render: the culler and the sun's shadow box follow the camera and the focus. */
  let cullX = 0;
  let cullZ = 0;
  let cullSyncT = 0;
  function preRender(focusX: number, focusZ: number): void {
    section('cull');
    // Vehicles and pedestrians come and go: keep the culler's lists of them current (gnomes stop casting at 35 m).
    if (--cullSyncT <= 0 && stageParams.get('cull') !== '0') {
      cullSyncT = 20;
      syncCullSet('vehicles', ctx.vehicles.map((veh) => veh.object), 'vehicle');
      syncCullSet('npcs', ctx.npcs.list.map((n) => n.model.object), 'gnome');
    }
    // A cut or a teleport (cutscene shots, the culvert, the shop stage): re-check every object, not a quarter.
    const cut = Math.hypot(camera.position.x - cullX, camera.position.z - cullZ) > 40;
    if (cut) cullAll();
    cullX = camera.position.x;
    cullZ = camera.position.z;
    updateCull(camera.position.x, camera.position.z);
    if (world.sun) followSunShadow(world.sun, camera, focusX, focusZ);
    // Shadow map every frame, or every 2nd / 3rd on slow tiers; a cut redraws it at once.
    if (cut || shadowFrame(++shadowFrameNo, shadowEvery)) renderer.shadowMap.needsUpdate = true;
    section('render');
  }
  // Stage set dressing for story and side-quest scenes (src/quests/stages.ts); ?stagesets=0 leaves it out, ?stagemarks shows the stage marks.
  const stageParams = new URLSearchParams(location.search);
  // GR3 (FX05): story sets are quest-scoped (shown while their quest or scene runs; stageSets.bind below); ?stagesets=all shows every one.
  const stageSets = stageParams.get('stagesets') !== '0' ? buildStageSets(scene, world.boxes, QUESTS, { all: stageParams.get('stagesets') === 'all' }) : noStageSets();
  // D3 (FX05): the HOA lockup's permanent door in the Double Pot Tunnel wall (city/megaBlock.ts), outside the golden world.
  buildHoaLockupDoor(scene);
  if (stageParams.has('stagemarks')) scene.add(buildStageMarks(scene));
  // Everything buildWorld and the stage sets placed is static scenery: the culler (cull.ts) stops drawing it past its
  // class's distance and stops its shadows sooner. ?cull=0 turns this off to compare.
  if (stageParams.get('cull') !== '0') registerScenery(scene, sceneryFrom);
  const lateFrom = scene.children.length;
  return provide(ctx, { quality, underglowLights, perf, preRender, stageSets, lateFrom });
}
