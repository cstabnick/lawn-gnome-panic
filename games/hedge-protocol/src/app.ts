// Wiring: renderer, camera, the stage loop, cutscenes, radio calls, menus. Game rules live in src/sim.
import * as THREE from 'three';
import { getMyGnome } from '@lawn/gnome';
import { CAMERA, SAVE_KEY } from './config';
import type { GameEvent, MusicName, StageDef, StageId, World } from './types';
import { STAGES, STAGE_ORDER } from './sim/stages';
import { actContext, createWorld, stepWorld } from './sim/world';
import { buildStage, type StageView } from './view/stageView';
import { createActors, type ActorsView } from './view/actors';
import { createBossView, type BossView } from './view/bossView';
import { createHud } from './ui/hud';
import { showEnding, showMissionFailed, showPause, showStageClear, showTitle } from './ui/menus';
import { playRadio } from './ui/radio';
import { RADIO, RADIO_HINTS } from './radio/calls';
import { SCENES } from './cutscene/scenes';
import { playScene } from './cutscene/director';
import { createInput } from './input';
import { createAudio } from './audio';
import { createTrophies } from './achievements';
import { PLAYER_FALLBACK_LOOK } from './cast';

interface Save { stage: StageId }

function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const s = raw ? (JSON.parse(raw) as Save) : null;
    return s && STAGE_ORDER.includes(s.stage) ? s : null;
  } catch { return null; }
}
function writeSave(s: Save): void {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

const MUSIC_FOR_PHASE: Record<World['phase'], MusicName> = { sneaking: 'sneak', alert: 'alert', evasion: 'evasion' };

export function bootHedgeProtocol(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const params = new URLSearchParams(location.search);
  const skipScenes = params.has('skip');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b130d);
  scene.fog = new THREE.Fog(0x0b130d, 18, 40);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0x9fb8ff, 0x1a2a12, 0.9));
  const moon = new THREE.DirectionalLight(0xcfe0ff, 1.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 60;
  scene.add(moon, moon.target);

  const resize = (): void => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const audio = createAudio();
  const input = createInput(ui);
  const hud = createHud(ui);
  const trophies = createTrophies(ui);
  const unlock = (): void => audio.unlock();
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  const playerLook = getMyGnome()?.look ?? PLAYER_FALLBACK_LOOK;
  const camTarget = new THREE.Vector3();

  // Per-stage objects.
  let world: World | null = null;
  let stageView: StageView | null = null;
  let actors: ActorsView | null = null;
  let bossView: BossView | null = null;
  const totals = { alerts: 0, bonks: 0, time: 0 };

  // Render loop runs always; the sim steps only while `playing`.
  let playing = false;
  let busy = false; // a radio call / menu is open
  let last = performance.now();
  const pendingRadio: string[] = [];
  let resolveStage: ((r: 'exit' | 'dead' | 'title') => void) | null = null;

  function followCamera(dt: number, snap: boolean): void {
    if (!world) return;
    const portrait = innerHeight > innerWidth;
    const h = CAMERA.height + (portrait ? CAMERA.portraitExtra : 0);
    const back = CAMERA.back + (portrait ? CAMERA.portraitExtra * 0.5 : 0);
    const p = world.player;
    const want = new THREE.Vector3(p.x, h, p.z + back);
    if (snap) camera.position.copy(want);
    else camera.position.lerp(want, 1 - Math.exp(-CAMERA.lerp * dt));
    camTarget.set(camera.position.x, 0, camera.position.z - back);
    camera.lookAt(camTarget);
    moon.position.set(camTarget.x - 6, 18, camTarget.z + 4);
    moon.target.position.copy(camTarget);
  }

  function teardownStage(): void {
    stageView?.dispose(); actors?.dispose(); bossView?.dispose();
    stageView = null; actors = null; bossView = null; world = null;
  }

  function buildStageObjects(stage: StageDef): void {
    teardownStage();
    world = createWorld(stage);
    stageView = buildStage(scene, world);
    actors = createActors(scene, world, playerLook);
    if (world.boss) bossView = createBossView(scene);
    followCamera(0, true);
  }

  function handleEvents(events: GameEvent[]): void {
    if (!world) return;
    for (const e of events) {
      trophies.onEvent(e, world);
      switch (e.type) {
        case 'suspicious': audio.sfx('suspicious'); break;
        case 'alert': audio.sfx('alert'); break;
        case 'bonk': audio.sfx('bonk'); totals.bonks++; break;
        case 'hurt': audio.sfx('hurt'); break;
        case 'pickup': audio.sfx('pickup'); break;
        case 'door': audio.sfx('door'); break;
        case 'locked': audio.sfx('locked'); break;
        case 'throw': audio.sfx('throw'); break;
        case 'noise': audio.sfx('land'); break;
        case 'hide': audio.sfx('land'); break;
        case 'unhide': audio.sfx('step'); break;
        case 'found': audio.sfx('alert'); break;
        case 'radio': pendingRadio.push(e.call); break;
        case 'bossStomp': audio.sfx('stomp'); break;
        case 'bossSweep': audio.sfx('sweep'); break;
        case 'bossCharge': audio.sfx('charge'); break;
        case 'bossVent': audio.sfx('vent'); break;
        case 'bossHit': audio.sfx('bossHit'); break;
        case 'bossWindup': audio.sfx('rev'); break;
        case 'dead': resolveStage?.('dead'); break;
        case 'exit': resolveStage?.('exit'); break;
        case 'bossDown': resolveStage?.('exit'); break;
        default: break;
      }
    }
    if (!world.boss) audio.music(MUSIC_FOR_PHASE[world.phase]);
  }

  async function radio(callId: string): Promise<void> {
    const call = RADIO[callId];
    if (!call) return;
    busy = true;
    hud.setVisible(false);
    input.setMode('scene');
    audio.sfx('radio');
    await playRadio(ui, call, audio, () => input.read());
    audio.sfx('radioEnd');
    input.setMode('play');
    hud.setVisible(true);
    last = performance.now();
    busy = false;
  }

  async function scene_(id: string | undefined, stage: StageDef): Promise<void> {
    const script = id ? SCENES[id] : undefined;
    if (!script || skipScenes) return;
    if (script.set !== 'none' && (!world || world.stage.id !== script.set)) buildStageObjects(STAGES[script.set]);
    actors?.setVisible(false);
    bossView?.object && (bossView.object.visible = false);
    hud.setVisible(false);
    input.setMode('scene');
    audio.music('cutscene');
    await playScene({ scene, camera, ui, world: script.set === 'none' ? null : world, audio, input: () => input.read() }, script);
    input.setMode('play');
  }

  async function tick(): Promise<void> {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing && !busy && world) {
      const inp = input.read();
      if (inp.pausePressed) {
        busy = true;
        input.setMode('menu');
        const choice = await showPause(ui);
        input.setMode('play');
        last = performance.now();
        busy = false;
        if (choice === 'title') { resolveStage?.('title'); return; }
      } else {
        if (inp.radioPressed && !pendingRadio.length) {
          const hint = RADIO_HINTS[world.stage.id];
          if (hint) pendingRadio.push(hint);
        }
        const events = stepWorld(world, inp, dt);
        handleEvents(events);
        hud.update(world);
        input.setActLabel(actContext(world));
        if (pendingRadio.length && playing) void radio(pendingRadio.shift()!);
      }
    }
    if (world) {
      stageView?.update(world, dt);
      actors?.update(world, dt);
      if (bossView && world.boss) bossView.update(world.boss, dt);
      if (playing) followCamera(dt, false);
    }
  }

  renderer.setAnimationLoop(() => {
    void tick();
    renderer.render(scene, camera);
  });

  async function runStage(stage: StageDef): Promise<'exit' | 'dead' | 'title'> {
    buildStageObjects(stage);
    await scene_(stage.introScene, stage);
    buildStageObjects(stage); // fresh world after the scene
    actors?.setVisible(true);
    if (bossView) bossView.object.visible = true;
    hud.setVisible(true);
    hud.stageCard(stage.title, stage.subtitle);
    audio.music(stage.boss ? 'boss' : 'sneak');
    input.setMode('play');
    pendingRadio.length = 0;
    if (stage.startCall) pendingRadio.push(stage.startCall);
    const result = await new Promise<'exit' | 'dead' | 'title'>((res) => { resolveStage = res; playing = true; last = performance.now(); });
    playing = false;
    resolveStage = null;
    return result;
  }

  async function campaign(startAt: StageId): Promise<void> {
    let i = STAGE_ORDER.indexOf(startAt);
    while (i < STAGE_ORDER.length) {
      const stage = STAGES[STAGE_ORDER[i]];
      writeSave({ stage: stage.id });
      const result = await runStage(stage);
      if (result === 'title') return;
      if (result === 'dead') {
        audio.music(null);
        audio.sfx('fail');
        hud.setVisible(false);
        input.setMode('menu');
        if ((await showMissionFailed(ui)) === 'title') return;
        continue;
      }
      const w = world!;
      totals.alerts += w.stats.alerts;
      totals.time += w.stats.time;
      trophies.stageCleared(w);
      audio.sfx('clear');
      hud.setVisible(false);
      input.setMode('menu');
      const next = STAGE_ORDER[i + 1] ? STAGES[STAGE_ORDER[i + 1]] : null;
      if (next) await showStageClear(ui, w, next);
      i++;
    }
    // Campaign done.
    trophies.gameCleared({ alerts: totals.alerts });
    const pit = STAGES.pit;
    await scene_('ending', pit);
    teardownStage();
    hud.setVisible(false);
    input.setMode('menu');
    audio.music('ending');
    await showEnding(ui, totals);
    writeSave({ stage: STAGE_ORDER[0] });
  }

  async function main(): Promise<void> {
    const sceneParam = params.get('scene');
    if (sceneParam && SCENES[sceneParam]) {
      const s = SCENES[sceneParam];
      await scene_(sceneParam, s.set === 'none' ? STAGES.drain : STAGES[s.set]);
    }
    const stageParam = params.get('stage') as StageId | null;
    if (stageParam && STAGE_ORDER.includes(stageParam)) {
      await campaign(stageParam);
    }
    for (;;) {
      teardownStage();
      hud.setVisible(false);
      input.setMode('menu');
      audio.music('title');
      const save = loadSave();
      const canContinue = !!save && save.stage !== STAGE_ORDER[0];
      const choice = await showTitle(ui, canContinue);
      totals.alerts = 0; totals.bonks = 0; totals.time = 0;
      await campaign(choice.action === 'continue' && save ? save.stage : STAGE_ORDER[0]);
    }
  }

  void main();
}
