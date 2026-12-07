// The frame loop's setup (moved verbatim out of app.ts, epic 4 wave D): what app.ts did between the last construction
// breath and frameBody, in the same order (the explorer count, the audio-unlock gestures, the run-over hook, shell
// casings, the weapons step, first person and its key listener, the tuning key), then the frame's steps. app.ts's
// frameBody calls the steps in order; each step's file says what it moved.
import * as THREE from 'three';
import { isAudioRunning, play, unlockAudio } from '../../engine/audio';
import { endFrame } from '../../engine/perf';
import { HEAT, RUNOVER_LINES, SIDE_VALVE } from '../../config';
import { createCasings } from '../../weapons/casings';
import type { BiomeId } from '../../types';
import type { GameCtx } from '../ctx';
import { createFirstPerson } from '../firstPerson';
import { pickLine } from '../pickLine';
import { createCameraFrame } from './camera';
import { createHudStateFrame } from './hudState';
import { createInputFrame } from './input';
import { createInteractFrame } from './interact';
import { createLiveWorldFrame } from './liveWorld';
import { createMoveFrame } from './move';
import type { FrameShared } from './shared';
import { createSimulateFrame } from './simulate';
import { createWeaponsFrame } from './weapons';

/** `next` schedules the next frame (requestAnimationFrame(frame) in app.ts). */
export function createFrameLoop(ctx: GameCtx, next: () => void) {
  const { st, world, player, achievements, npcs, jobs, watch, hud, scene, aimHud, modKit, idleFidget, onFootFree, cutscene, garages, perf, camera, preRender } = ctx;
  const { hitTest, blowUp } = ctx.bullets;
  // Flight and biome state. A gnome that bails with an open canopy and lands on its feet earns the skydiver achievement.
  const startBiome: BiomeId = world.biomeAt(player.x, player.z);
  const shared: FrameShared = { critterTime: 0, biome: startBiome, visitedBiomes: new Set<BiomeId>([startBiome]), route: null };
  void achievements.increment('gta-explorer');

  // ---- Input that needs a user gesture -----------------------------------------------------------------------------
  // iOS Safari only lets an AudioContext start from touchend / click (pointerdown and touchstart do not count), and it
  // can suspend the context again later (a call, the tab in the background). So listen on the gestures that count and
  // keep listening until the context is really running; resume it when the tab comes back.
  const UNLOCK_EVENTS = ['touchend', 'pointerup', 'click', 'keydown'] as const;
  const unlock = (): void => {
    unlockAudio();
    if (isAudioRunning()) for (const t of UNLOCK_EVENTS) window.removeEventListener(t, unlock);
  };
  for (const t of UNLOCK_EVENTS) window.addEventListener(t, unlock);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !isAudioRunning()) for (const t of UNLOCK_EVENTS) window.addEventListener(t, unlock);
  });

  npcs.onRunOver = (n, v) => {
    if (v.driver !== 'player') return;
    jobs.onRunOver();
    watch.addHeat(HEAT.crackPedestrian * 1.5);
    void achievements.increment('gta-ragdoll');
    hud.toast(`${n.name}: "${pickLine(RUNOVER_LINES)}"`);
    play('bump');
  };

  // ---- Frame loop --------------------------------------------------------------------------------------------------
  const aim = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const casings = createCasings(scene);
  // Demos (Ammu-Gnation): ?aimhold keeps aiming down sights on.
  const aimHold = new URLSearchParams(location.search).has('aimhold');
  // The weapons step of the frame (app/frame/weapons.ts).
  const guns = createWeaponsFrame(ctx, { aim, muzzle, aimHud, modKit, casings, idleFidget, onFootFree, aimHold: () => aimHold, hitTest, blowUp });
  // First person (app/firstPerson.ts): the toggle action and its key listener are registered here.
  const firstPerson = createFirstPerson(ctx);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyT' && !cutscene.active && st.deathT <= 0 && !player.airborne) {
      if (Math.hypot(player.x - SIDE_VALVE.bay.x, player.z - SIDE_VALVE.bay.z) <= 10) {
        if (garages.isOpen()) garages.closeTuningModal();
        else garages.openTuningModal();
      }
    }
  });

  /** The end of every drawn frame: the culler and shadow follow the focus, render, close the profile, schedule the next. */
  function present(focusX: number, focusZ: number): void {
    preRender(focusX, focusZ);
    perf.render(scene, camera);
    endFrame();
    next();
  }

  const live = createLiveWorldFrame(ctx, shared);
  return {
    input: createInputFrame(ctx, live, present, next),
    interact: createInteractFrame(ctx),
    move: createMoveFrame(ctx),
    simulate: createSimulateFrame(ctx, shared, guns),
    camera: createCameraFrame(ctx, firstPerson),
    hudState: createHudStateFrame(ctx, shared),
    present,
    aim,
    muzzle,
    route: () => shared.route,
  };
}
