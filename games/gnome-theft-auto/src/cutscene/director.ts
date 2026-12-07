// Plays a SceneScript in the game: builds the stage (a room set, or the real world), its actors, vehicles and props,
// moves them and the camera from timeline.ts samples, types the dialogue (subtitles.ts), fires audio cues (cueAudio.ts)
// and triggers, and handles tap / key to finish a line, advance and skip.
// The parts live in cutscene/director/: stage (spawn and teardown), clock (pure gate and fade), overlay (the DOM),
// pose (actors, vehicles, props), lights (key lights and face fill) and playing (the shared Playing state).
import { clamp } from '../core/math';
import * as THREE from 'three';
import type { Mutter } from '@lawn/mutter';
import { speech } from '../voice/speech';
import { voiceFor } from '../voice/voices';
import type { GnomeLook } from '@lawn/gnome';
import type { Vehicle } from '../types';
import { beginMount } from '../vehicle/mount';
import type { SceneScript, TimedStep } from './script';
import { compile, eventsBetween, sceneWeather, sampleFrame, targetPoint } from './timeline';
import { createCueAudio, type CueAudio } from './cueAudio';
import { envFor } from './check';
import { createSubtitles } from './subtitles';
import { lineTiming } from './textSpeed';
import { liveWorldFor, type LiveWorld } from './liveArea';
import { CAST_INTROS, introFor } from './castIntros';
import { ROOM_ORIGIN, ROOM_THEMES, buildRoom, type BuiltRoom } from './rooms';
import { type Phase, type Playing, type SceneDeps } from './director/playing';
import { createOverlay } from './director/overlay';
import { fadePhase, gate } from './director/clock';
import { ZERO, lightsDim, spawnActors, spawnProps, spawnVehicles, teardownStage, worldOf } from './director/stage';
import { poseActors, poseBodega, poseProps, poseVehicles } from './director/pose';
import { addSceneLights, updateLights } from './director/lights';

export interface DirectorHooks {
  setUiVisible(v: boolean): void;
  /** World stages: hide / show the player's own gnome (and its held gun) while the scene plays. */
  setPlayerVisible?(v: boolean): void;
  /** The vehicle the player is driving now, for ScriptVehicle `from: 'player'`. */
  playerVehicle?(): Vehicle | null;
  /** A spawned vehicle with `keep: true`, handed to the game when the scene ends (push it to the game's vehicle list). */
  adoptVehicle?(v: Vehicle): void;
  /** The player's own look, for `player: true` actors. */
  playerLook?(): GnomeLook | null;
  /** The player's vehicle was moved by a scene: rebuild its physics chassis (app.ts refreshDriving). */
  resetVehicle?(v: Vehicle): void;
  /** World stages: a `player: true` actor that ends the scene on foot leaves the real player there. */
  placePlayer?(x: number, z: number, yaw: number): void;
  /** World stages with `sky`: time-lapse the sky to that hour; returns the seconds the director holds the first shot while it runs (0 or nothing: no hold). null scrubs the sky back to world time. */
  setSky?(mode: 'noon' | 'golden' | 'night' | null): number | void;
  /** World stages (GR6, timeline.ts sceneWeather): pin the weather while the scene plays; null gives the world's back. */
  setWeather?(kind: 'clear' | 'cloud' | 'mist' | 'rain' | 'snow' | null): void;
  /** The world's night factor (0 day .. 1 night), for the default face fill (timeline.ts wantsFaceFill). */
  night?(): number;
  /** A scene starts (its script) or ends (null): app.ts shows the quest-scoped stage sets it needs (stageSets.ts). */
  onScene?(script: SceneScript | null): void;
}

export interface ScenePlayOptions {
  /** 'call' steps: quest state, spawns, unlocks. Every remaining one also fires when the scene is skipped. */
  onTrigger?(name: string, arg?: unknown): void;
}

export interface Director {
  readonly active: boolean;
  play(script: SceneScript, onDone: () => void, opts?: ScenePlayOptions): void;
  update(dt: number, camera: THREE.PerspectiveCamera): void;
  skip(): void;
  /** Scene time of the playing scene (seconds), or -1 when idle. */
  readonly clock: number;
  /**
   * A live-world scene is playing (SceneScript.world, liveArea.ts): the game keeps its ambient world running and keeps
   * these zones clear. null when idle, in a room, or for a 'paused' scene.
   */
  readonly live: LiveWorld | null;
}

/** Builds the scene player. One instance per game; `play` runs one scene at a time. */
export function createDirector(scene: THREE.Scene, ui: HTMLElement, hooks: DirectorHooks): Director {
  // The game's shared voice engine (voice/speech.ts): through the Voices slider and the mute key.
  const voice: Mutter = speech();
  const unlockVoice = (): void => voice.unlock();
  window.addEventListener('pointerdown', unlockVoice);
  window.addEventListener('keydown', unlockVoice);
  const cue: CueAudio = createCueAudio();

  // ---- Overlay: letterbox bars, title pill, caption, Skip, fade (director/overlay.ts) ----------------------------------
  const ov = createOverlay(ui);
  const { overlay, titleEl, captionEl, skipBtn, timeEl, fadeEl } = ov;
  const hideIntro = ov.hideIntro;
  const deps: SceneDeps = { scene, hooks, voice, cue, ov };

  let phase: Phase = 'off';
  let phaseT = 0;
  let cur: Playing | null = null;
  const camTmp = new THREE.Vector3();

  // ---- Helpers --------------------------------------------------------------------------------------------------------

  /** `camera` is null only when a skip fires the remaining 'call' steps (those need no camera). */
  function fire(c: Playing, ts: TimedStep, camera: THREE.PerspectiveCamera | null): void {
    const st = ts.step;
    switch (st.do) {
      case 'say': {
        const rec = c.actors.get(st.who);
        c.subtitles.show(
          { speaker: rec ? rec.cast.name : st.who, text: st.text, icon: st.icon, hz: st.hz ?? rec?.cast.voice.hz ?? rec?.cast.hz ?? 100, voice: rec?.cast.voice ?? voiceFor(st.who, st.hz) },
          ts.order === c.lastSayOrder,
        );
        c.subShown = true;
        if (st.music !== undefined) cue.music(st.music);
        if (st.stinger) cue.stinger(st.stinger);
        if (st.sfx) cue.sfx(st.sfx);
        break;
      }
      case 'music': cue.music(st.track, st.fade); break;
      case 'ambience': cue.ambience(st.bed, st.fade); break;
      case 'stinger': cue.stinger(st.id); break;
      case 'radio': cue.radio(st.level); break;
      case 'sfx': {
        let pan = 0;
        let gain = st.gain ?? 1;
        const p = st.at !== undefined && camera ? targetPoint(c.lastFrame, st.at) : null;
        if (p && camera) {
          const to = worldOf(c, p).sub(camera.position);
          const dist = to.length();
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
          if (dist > 0) pan = clamp(right.dot(to.normalize()), -1, 1);
          gain *= clamp(1 - dist / 60, 0.1, 1);
        }
        cue.sfx(st.id, { pan, gain });
        break;
      }
      case 'horn': {
        const rec = c.vehicles.get(st.vehicle);
        // Loaded on demand, like cueAudio.ts: audio.ts touches window when it loads.
        if (rec) void import('../engine/audio').then((m) => m.playHorn(rec.v.kind));
        break;
      }
      case 'call': c.onTrigger?.(st.name, st.arg); break;
      case 'intro': {
        const rec = c.actors.get(st.who);
        const key = rec?.def.preset ?? st.who;
        // The stored card's name wins over the cast's short display name; an unlisted actor keeps its own name.
        const known = !!CAST_INTROS[key.toLowerCase()];
        ov.showIntro(
          introFor(key, { name: st.name ?? (known ? undefined : rec?.cast.name), role: st.role, line: st.line }),
          { seconds: ts.dur, freeze: st.freeze !== false },
        );
        cue.stinger('intro');
        break;
      }
      case 'enter': {
        const vr = c.vehicles.get(st.vehicle);
        const from = c.lastFrame.actors[st.who];
        if (!vr || !from) { console.warn(`[director] enter: no vehicle "${st.vehicle}" or actor "${st.who}"`); break; }
        c.mounts.set(st.who, { seq: beginMount('enter', vr.v, { x: from.x, y: from.y, z: from.z }, st.seat ?? 0), done: false, end: ts.start + ts.dur });
        break;
      }
      case 'exit': {
        const from = c.lastFrame.actors[st.who];
        const vr = from?.seatedIn ? c.vehicles.get(from.seatedIn) : undefined;
        if (!vr || !from) { console.warn(`[director] exit: "${st.who}" is not in a scene vehicle`); break; }
        c.mounts.set(st.who, { seq: beginMount('exit', vr.v, { x: from.x, y: from.y, z: from.z }, from.seat), done: false, end: ts.start + ts.dur });
        break;
      }
      default: break;
    }
  }

  /** Fires the one-shot steps in [from, to) that have not fired yet, in timeline order. */
  function fireRange(c: Playing, from: number, to: number, camera: THREE.PerspectiveCamera): void {
    for (const ts of eventsBetween(c.tl, from, to)) {
      if (c.fired.has(ts.order)) continue;
      c.fired.add(ts.order);
      fire(c, ts, camera);
    }
  }

  function finish(c: Playing, camera: THREE.PerspectiveCamera): void {
    teardownStage(c, camera, deps);
    hooks.setUiVisible(true);

    cur = null;
    phase = 'after';
    phaseT = 0;
    c.onDone();
  }

  // ---- Public ---------------------------------------------------------------------------------------------------------

  function tap(): void {
    if (!cur || (phase !== 'in' && phase !== 'play') || cur.holdT > 0) return;
    const say = cur.lastFrame.say;
    if (!say) return;
    const ts = cur.tl.steps[say.step];
    if (!ts) return;
    cur.pendingJump = say.typing ? ts.start + (ts.typeDur ?? 0) : ts.start + ts.dur;
  }

  function skip(): void {
    if (!cur || !cur.skippable || (phase !== 'in' && phase !== 'play')) return;
    for (const ts of cur.tl.steps) {
      if (ts.step.do === 'call' && !cur.fired.has(ts.order)) {
        cur.fired.add(ts.order);
        fire(cur, ts, null);
      }
    }
    voice.stop();
    cur.subtitles.hide();
    cur.subShown = false;
    hideIntro();
    cur.holdT = 0;
    timeEl.style.opacity = '0';
    phase = 'out';
    phaseT = 0;
  }

  overlay.addEventListener('pointerdown', () => tap());
  skipBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); skip(); });
  window.addEventListener('keydown', (e) => {
    if (!cur) return;
    if (e.code === 'Escape') skip();
    else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      tap();
    }
  });

  const director: Director = {
    get active() { return phase === 'in' || phase === 'play' || phase === 'out'; },
    get clock() { return cur && director.active ? cur.clock : -1; },
    get live() { return cur && director.active ? cur.live : null; },

    play(script, onDone, opts = {}) {
      if (phase === 'in' || phase === 'play' || phase === 'out') return;
      if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
      hooks.setUiVisible(false);

      const tl = compile(script, lineTiming());
      const env = envFor(script);
      const spec = script.stage;
      const room = spec.kind === 'room';
      let built: BuiltRoom | null = null;
      let stage: THREE.Group;
      if (spec.kind === 'room') {
        built = buildRoom(spec.room, { set: true, bodega: spec.bodega });
        stage = built.group;
      } else {
        stage = new THREE.Group();
      }
      scene.add(stage);

      const skippable = script.skippable !== false;
      const subtitles = createSubtitles(overlay, voice, { onNext: tap, onSkip: skip }, { skippable });
      overlay.insertBefore(subtitles.el, fadeEl);

      const c: Playing = {
        script, tl, env, room, skippable, onDone, onTrigger: opts.onTrigger,
        stage, built,
        actors: new Map(), vehicles: new Map(), props: new Map(), mounts: new Map(),
        fired: new Set(), lastSayOrder: -1,
        lastFrame: sampleFrame(tl, 0, env),
        clock: 0, lastFired: 0, pendingJump: null, holdT: 0,
        subtitles, subShown: false,
        savedBg: scene.background, savedFog: scene.fog,
        lightsSaved: [], savedFov: null, camStep: -2, camPos: new THREE.Vector3(),
        live: liveWorldFor(script, tl, env),
        keys: [], fill: null, weatherPinned: false, hidden: [],
      };
      for (const ts of tl.steps) if (ts.step.do === 'say') c.lastSayOrder = Math.max(c.lastSayOrder, ts.order);

      if (spec.kind === 'room') {
        const bg = ROOM_THEMES[spec.room].bg;
        scene.background = new THREE.Color(bg);
        scene.fog = new THREE.Fog(bg, 14, 40);
        lightsDim(c, scene);
      }

      // Actors.
      const playerLook = hooks.playerLook?.() ?? null;
      spawnActors(c, playerLook);

      // Vehicles: the player's own, or spawned. Room stages have none.
      spawnVehicles(c, deps);

      // Props.
      spawnProps(c);

      if (script.music) cue.music(script.music);
      if (script.ambience) cue.ambience(script.ambience);
      cue.radio(script.radio ?? 0.25);
      if (!room) hooks.setPlayerVisible?.(false);
      if (!room && script.sky) { const s = hooks.setSky?.(script.sky); c.holdT = typeof s === 'number' && s > 0 ? s : 0; }
      // GR6: the scene's weather (clear unless it asks for rain or snow), its practical lights and the face fill.
      const weather = sceneWeather(script);
      if (weather && hooks.setWeather) { hooks.setWeather(weather); c.weatherPinned = true; }
      addSceneLights(c, () => hooks.night?.() ?? 0);
      if (!room) {
        for (const name of script.hideWorld ?? []) {
          const obj = scene.getObjectByName(name);
          if (obj) { c.hidden.push({ obj, was: obj.visible }); obj.visible = false; }
        }
      }
      hooks.onScene?.(script);

      cur = c;
      phase = 'in';
      phaseT = 0;
      overlay.style.display = 'block';
    },

    update(dt, camera) {
      if (phase === 'off') return;
      if (phase === 'after') {
        phaseT += dt;
        fadeEl.style.opacity = String(clamp(1 - phaseT / 0.5, 0, 1));
        if (phaseT >= 0.5) {
          overlay.style.display = 'none';
          phase = 'off';
        }
        return;
      }
      const c = cur;
      if (!c) return;
      if (c.savedFov === null) c.savedFov = camera.fov;

      phaseT += dt;
      const fadeIn = c.script.fadeIn ?? 0.7;
      const fadeOut = c.script.fadeOut ?? 0.7;

      // Clock: runs through 'in' and 'play'; a tap or skip jumps it; mount sequences hold it.
      if (phase === 'in' || phase === 'play') {
        if (c.holdT > 0) {
          // The sky is time-lapsing: the clock stays at the start of the scene; only the fade-in goes on.
          c.holdT = Math.max(0, c.holdT - dt);
          c.pendingJump = null;
          if (phase === 'in' && phaseT >= fadeIn) {
            phase = 'play';
            phaseT = 0;
          }
        } else {
          let next = c.pendingJump ?? c.clock + dt;
          c.pendingJump = null;
          next = gate(c.clock, c.mounts.values(), Math.max(c.clock, next));
          const finished = next >= c.tl.duration;
          if (finished) next = c.tl.duration;
          // Steps at exactly the end still fire (the range is open at the top).
          fireRange(c, c.lastFired, finished ? c.tl.duration + 1e-6 : next, camera);
          c.lastFired = next;
          c.clock = next;
          if (finished) {
            phase = 'out';
            phaseT = 0;
          } else if (phase === 'in' && phaseT >= fadeIn) {
            phase = 'play';
            phaseT = 0;
          }
        }
      }

      const frame = sampleFrame(c.tl, c.clock, c.env);
      c.lastFrame = frame;

      poseActors(c, frame, dt);
      poseVehicles(c, frame, dt, camera);
      poseProps(c, frame);
      poseBodega(c, dt);

      // Camera: room-local shots get the room's origin; 'follow' shots ease their position; a new shot snaps.
      const cam = frame.camera;
      const origin = c.room ? ROOM_ORIGIN : ZERO;
      const shot = cam.step >= 0 ? c.tl.steps[cam.step]?.step : undefined;
      const lag = shot?.do === 'cam' && shot.shot.kind === 'follow' ? (shot.shot.lag ?? 0.35) : 0;
      const want = new THREE.Vector3(cam.pos[0], cam.pos[1], cam.pos[2]).add(origin);
      if (cam.step !== c.camStep || lag <= 0) c.camPos.copy(want);
      else c.camPos.lerp(want, 1 - Math.exp(-dt / lag));
      c.camStep = cam.step;
      camTmp.copy(c.camPos);
      if (cam.shake > 0) {
        camTmp.add(new THREE.Vector3(
          (Math.random() - 0.5) * 2 * cam.shake,
          (Math.random() - 0.5) * 2 * cam.shake,
          (Math.random() - 0.5) * 2 * cam.shake,
        ));
      }
      // Handheld: a slow operator's drift on the position and the aim (sums of sines on the scene clock, not noise).
      const hand = shot?.do === 'cam' ? (shot.shot.handheld ?? 0) : 0;
      const lookAt = new THREE.Vector3(cam.look[0], cam.look[1], cam.look[2]).add(origin);
      if (hand > 0) {
        const k = c.clock;
        camTmp.add(new THREE.Vector3(
          hand * (Math.sin(k * 1.3) + 0.5 * Math.sin(k * 3.1 + 1)),
          hand * (0.6 * Math.sin(k * 1.7 + 2) + 0.3 * Math.sin(k * 4.3)),
          hand * (Math.sin(k * 0.9 + 4) * 0.5),
        ));
        lookAt.add(new THREE.Vector3(hand * 0.8 * Math.sin(k * 1.1 + 3), hand * 0.6 * Math.sin(k * 2.3), 0));
      }
      camera.fov = cam.fov;
      camera.updateProjectionMatrix();
      camera.position.copy(camTmp);
      camera.lookAt(lookAt);

      updateLights(c, frame, camTmp, lookAt, origin);

      // Dialogue, titles, caption, fade, skip.
      if (frame.say) {
        c.subtitles.reveal(frame.say.shown);
        c.subShown = true;
      } else if (c.subShown) {
        c.subtitles.hide();
        c.subShown = false;
      }
      const hasTitleStep = c.tl.steps.some((ts) => ts.step.do === 'title');
      // The scene's own title shows until the first 'title' step takes over.
      const title = hasTitleStep ? frame.title : (c.script.title ?? null);
      titleEl.textContent = title ?? '';
      titleEl.style.display = title ? 'block' : 'none';
      captionEl.textContent = frame.caption ?? '';
      captionEl.style.display = frame.caption ? 'block' : 'none';
      if (!frame.intro) hideIntro();

      const phaseFade = fadePhase(phase, phaseT, fadeIn, fadeOut);
      fadeEl.style.opacity = String(clamp(Math.max(frame.fade, phaseFade), 0, 1));
      timeEl.style.opacity = c.holdT > 0 ? '1' : '0';
      skipBtn.style.display = c.skippable && !frame.say && (phase === 'in' || phase === 'play') ? 'block' : 'none';

      if (phase === 'out' && phaseT >= fadeOut) finish(c, camera);
    },

    skip,
  };

  return director;
}
