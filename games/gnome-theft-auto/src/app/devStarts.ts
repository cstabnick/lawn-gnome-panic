// Dev and demo start flags (?at, ?interior, ?winter, ?golf, ?court, ?skate, ?comedyset, ?decor, ?gunshop, ?tessie, ?cutscene,
// ?briefing, ?cutscenecheck): lifted verbatim out of app.ts. Runs synchronously at the same point as before (the
// player must be placed before the first frame), reading the live objects through one deps bag.
import type * as THREE from 'three';
import { DOUBLE_POT_ROOF_ARRIVAL } from '../interiors/showcase/doublePot';
import { SCENES } from '../cutscene/scenes';
import { runCutsceneCheck } from '../cutscene/checkStage';
import { briefingLines, COMMS, commsFor } from '../quests/comms';
import { questById } from '../quests/defs';
import { rewardChip } from '../quests/story/rewards';
import { holeIndexOfNumber } from '../golf/types';
import { createSetupGate } from '../setup/prelude';
import { TESSIE } from '../config';
import type { createInteriors } from '../interiors';
import type { createDecorPanel } from '../home/decorUi';
import type { createCutscene } from '../quests/cutscene';
import type { createPlayer } from '../player';
import type { createBriefing } from '../briefing/briefing';
import type { createGunStore } from '../weapons/gunStore';
import type { createTessieWorld } from '../services/tessie';
import type { installWinter } from '../winter/runtime';
import type { installGolf } from '../golf/runtime';
import type { installCourt } from '../court/runtime';
import type { installSkate } from '../skate/runtime';
import type { createHud } from '../hud';
import type { createChaseCamera } from '../engine/camera';
import type { World } from '../types';

export interface DevStartDeps {
  startParams: URLSearchParams;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  ui: HTMLElement;
  world: World;
  hud: ReturnType<typeof createHud>;
  player: ReturnType<typeof createPlayer>;
  chase: ReturnType<typeof createChaseCamera>;
  interiors: ReturnType<typeof createInteriors>;
  winter: ReturnType<typeof installWinter>;
  golf: ReturnType<typeof installGolf>;
  court: ReturnType<typeof installCourt>;
  skate: ReturnType<typeof installSkate>;
  decor: ReturnType<typeof createDecorPanel>;
  gunStore: ReturnType<typeof createGunStore>;
  tessieWorld: ReturnType<typeof createTessieWorld>;
  cutscene: ReturnType<typeof createCutscene>;
  briefing: ReturnType<typeof createBriefing>;
  setupPlaceAt: (x: number, z: number) => string;
}

export function runDevStarts(d: DevStartDeps): void {
  const { startParams, scene, camera, ui, world, hud, player, chase, interiors, winter, golf, court, skate, decor, gunStore, tessieWorld, cutscene, briefing, setupPlaceAt } = d;
  // Dev: ?at=x,z[,yaw] starts the player there, on the ground (e.g. ?terrain=hill&at=500,30,1.57 at the test hill).
  const at = startParams.get('at')?.split(',').map(Number);
  if (at && at.length >= 2 && at.every(Number.isFinite)) {
    player.respawn(at[0], at[1], at[2] ?? 0);
    chase.yaw = at[2] ?? 0;
  }
  // Dev: ?interior=<id> walks straight into an interior (E05: bodega, mulch-club-lobby, flat-3b, double-pot-sales);
  // ?roof=1 with it skips the room and takes the Double Pot lift to the Thorne Helipad.
  const interiorParam = startParams.get('interior');
  if (interiorParam) {
    setTimeout(() => {
      interiors.enter(interiorParam);
      if (startParams.get('roof') === '1') setTimeout(() => interiors.leave({ ...DOUBLE_POT_ROOF_ARRIVAL }), 5000);
    }, 800);
  }
  // Dev / demos (E12): ?winter=wool-run|tea-tray-run puts the player on that run's skis or tea tray at its start line.
  const winterParam = startParams.get('winter');
  if (winterParam === 'wool-run' || winterParam === 'tea-tray-run' || winterParam === 'nursery') {
    setTimeout(() => {
      const why = winter.api.startRun(winterParam);
      if (why) hud.toast(why, 3000);
    }, 1500);
  }
  // R1 FX18 (G8#21): the golf, court, skate and comedy hooks below first put the player at their place (unless ?at= or
  // ?interior= already does), so each works on its own: Hedgeworth's yard, Drainpipe Court, the Gutter Bowls, Le Petit Groan.
  const devPlace = (x: number, z: number, yaw: number): void => {
    if (startParams.has('at')) return;
    player.respawn(x, z, yaw);
    chase.yaw = yaw;
  };
  // Dev / demos (E15, E32): ?golf=1..9 starts a round of Hedgeworth Links on that card hole number (?golf alone: hole 1).
  if (startParams.has('golf')) {
    devPlace(-1180, 620, 0);
    setTimeout(() => {
      const i = holeIndexOfNumber(Number(startParams.get('golf')));
      const why = golf.api.startRound(i >= 0 ? i : 0);
      if (why) hud.toast(why, 3000);
    }, 1500);
  }
  // Dev / demos (E19): ?court=game|swish|shoot starts a pickup game (or against Swish, or a shootaround) at Drainpipe Court;
  // ?skate=board|<line id> puts the player on a board at the Gutter Bowls (at that line's start).
  if (startParams.has('court')) {
    devPlace(-90, 40, Math.PI);
    setTimeout(() => {
      const c = startParams.get('court');
      const why = c === 'shoot' ? court.api.startShootaround() : court.api.startGame({ opponents: c === 'swish' ? 'swish' : 'regulars' });
      if (why) hud.toast(why, 3000);
    }, 1500);
  }
  if (startParams.has('skate')) {
    devPlace(-30, 90, 0);
    setTimeout(() => {
      const k = startParams.get('skate') ?? '';
      const line = k === 'first-push' || k === 'bowl-line' || k === 'long-gutter-line' || k === 'asphalt-line' ? k : null;
      if (line) { const why = skate.api.startLine(line); if (why) hud.toast(why, 3000); }
      else { player.respawn(-22, 72, 0); skate.api.giveBoard(); const why = skate.api.dropBoard(); if (why) hud.toast(why, 3000); }
    }, 1500);
  }
  // Dev (E24): ?comedyset plays a set once the player has been in Le Petit Groan for 3 s (comedy/runtime.ts); without
  // ?interior= this walks the player in first.
  if (startParams.has('comedyset') && !startParams.get('interior')) setTimeout(() => interiors.enter('le-petit-groan'), 800);
  // Dev (E10): ?decor=room|shop|colours opens the flat's Decorate panel (with ?interior=flat-3b to see the room move).
  const decorParam = startParams.get('decor');
  if (decorParam) setTimeout(() => decor.open(decorParam === 'shop' || decorParam === 'colours' ? decorParam : 'room'), 2500);
  // Demo: ?tessie=surface surfaces Tessie in the loch near the player, quest or not (the quest only reacts to ?tessie=now).
  if (startParams.has('gunshop')) {
    player.respawn(199, -30, Math.PI / 2);
    chase.yaw = Math.PI / 2;
    setTimeout(() => gunStore.openAtCounter(), 1200);
  }
  if (startParams.get(TESSIE.devParam) === 'surface') setTimeout(() => tessieWorld.demoSurface(player.x, player.z), 2500);

  // Scripted scenes: ?cutscene=<id> plays one (cutscene/scenes/index.ts). ?cutscenecheck runs the line-of-sight and collision check.
  const sceneId = startParams.get('cutscene');
  if (sceneId) {
    const script = SCENES[sceneId];
    if (script) {
      const playIt = (): void => cutscene.play({ kind: 'script', script }, () => hud.toast(`Scene "${sceneId}" done`, 3000), {
        onTrigger: (n, a) => { window.dispatchEvent(new CustomEvent('gta:cutscene-trigger', { detail: { name: n, arg: a, quest: null } })); },
      });
      // Dev: &setup=<hours> pretends the last play was that many hours ago, so the returning-player setup shows first.
      const fakeGap = Number(startParams.get('setup'));
      if (startParams.has('setup') && Number.isFinite(fakeGap)) {
        const demoGate = createSetupGate({ gapHours: () => fakeGap, optionOn: () => true, finishedQuestThisSession: () => false, placeAt: setupPlaceAt });
        setTimeout(() => demoGate.before({ script, lastTime: 'Pip found the key.' }, (s, done) => cutscene.play({ kind: 'script', script: s }, done), playIt), 1500);
      } else setTimeout(playIt, 1500);
    } else {
      hud.toast(`No scene "${sceneId}". Scenes: ${Object.keys(SCENES).join(', ') || 'none yet'}`, 8000);
    }
  }
  // ?briefing=<questId>[:<step>]: show that quest's mission comms at once (talking-head demo and screenshots).
  {
    const [bq, bs] = (startParams.get('briefing') ?? '').split(':');
    const bc = bq ? commsFor(bq, Number(bs) || 0) : undefined;
    const bqd = questById(bq);
    if (bc) setTimeout(() => briefing.show(briefingLines(bc), { mode: bc.mode, title: bqd?.title, reward: bqd && bc.mode === 'briefing' ? rewardChip(bqd).text : undefined }), 1200);
    else if (bq) hud.toast(`No comms for "${bq}". Quests with comms: ${Object.keys(COMMS).join(', ')}`, 8000);
  }
  if (startParams.has('cutscenecheck')) {
    setTimeout(() => runCutsceneCheck({ scene, camera, boxes: world.boxes, ui, spawn: world.spawn }), 1000);
  }
}
