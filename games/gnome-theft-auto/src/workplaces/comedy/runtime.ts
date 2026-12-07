// E24 comedy job runtime: "Go on stage" puts the player's gnome on the stage, locks the camera on it from the crowd and
// plays the show clock (captions, gestures, crowd sounds, heckles, thrown tomatoes). The player can only Double Down or
// Walk off. The booker's verdict and the pay come through finishShift.
import * as THREE from 'three';
import { flatLayer, LAYER } from '@lawn/depth';
import { getMyGnome } from '@lawn/gnome';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { setActivityOn } from '../../engine/activityMode';
import { createAmbientGnomes } from '../../npc/ambientGnomes';
import { currentInterior, interiorById, interiorToWorld } from '../../interiors';
import { TOMATO_HAZARD_PAY, WORK_ACHIEVEMENTS, WORK_JOBS } from '../../jobs/workDefs';
import { TEXT_CANVAS_SCALE, releaseCanvasAfterUpload } from '../../engine/canvasMemory';
import { play2d } from '../../sound/bus';
import { finishShift, workLevel } from '../shift';
import { registerWorkSounds } from '../sounds';
import type { WorkDeps, WorkJobRuntime } from '../types';
import { buildClubStreet, CLUB_DOOR } from './club';
import { BOO_CROWD, BOO_LEVEL, BOO_TOMATO_CHANCE, DOUBLE_DOWN_LINES, HECKLERS, HECKLES, posterFor, setFor, VERDICTS } from './material';
import { createShow, type Show } from './show';
import { openStageUi } from './stageUi';
import { CLUB, COMEDY_CLUB_ID, COMEDY_START_EVENT, type CrowdReaction, type ShowEvent, type StageUi } from './types';
import { defineStore } from '../../save/store';
import { flag } from '../../core/flags';

const SAVE_KEY = 'gta-comedy-v1';
const FLIGHT_S = 0.75;
const MAX_TOMATOES = 3;
/** A booing crowd (Cult Disappointment) can have more in the air. */
const MAX_TOMATOES_BOO = 5;
/** Seconds the camera holds on a heckler before it goes back to the wide shot. */
const HECKLE_CUT_S = 1.5;
/** The wide shot sits over the front row (camera at local z ~3.2, ~1.9 m up): seated backs in the lower third, the stage
 *  and the comedian in the middle, the poster at the top. */
const WIDE = { y: 0.4, radius: 1.0, distance: 6.85, pitch: 0.14 };
/** A portrait phone sees only a narrow slice sideways, so the same shot loses the front row. Back the camera off and tilt
 *  it down a little (it ends at local z ~5.9, 3.9 m up, still inside the 12 x 4 m room) so the middle seats' backs, the
 *  stage and the comedian all sit between the stage UI's head and its bottom caption. Used when the window is taller than
 *  PORTRAIT_ASPECT (width / height). */
const WIDE_PORTRAIT = { y: 0.55, radius: 1.0, distance: 10, pitch: 0.3 };
const PORTRAIT_ASPECT = 0.8;
/** Seconds the camera spends looking at the back of the room when the crowd that came to boo does it. */
const BOO_CUT_S = 2.2;
/** Least seconds between two such cuts, so a run of boos does not keep yanking the camera around. */
const BOO_CUT_GAP_S = 7;
/** Back-of-room shot: from the stage (tilted down so the mic stand sits below the lens), looking at the boo crowd (local z ~5, x +-5..6.4). Wide shots see both sides at
 *  once; a portrait phone is too narrow for that, so it looks at one pair per boo and swaps sides. */
const BOO_SHOT = { y: 0.4, radius: 1.0, distance: 8.6, pitch: 0.22, z: 5.0, portraitDistance: 6.2, portraitX: 5.7 };

interface Flying { mesh: THREE.Object3D; t: number; from: THREE.Vector3; to: THREE.Vector3 }

const REACT_SOUND: Partial<Record<CrowdReaction, string>> = {
  groan: 'crowd-groan', boo: 'crowd-boo', cough: 'crowd-cough', sigh: 'crowd-sigh', 'pity-clap': 'pity-clap',
  cricket: 'cricket', walkout: 'crowd-cough',
};

const playedStore = defineStore<{ played: number }>({
  key: SAVE_KEY,
  sync: 'cloud',
  fallback: () => ({ played: 0 }),
  parse: (v) => {
    const n = (v as { played?: unknown } | null)?.played;
    return { played: typeof n === 'number' && n >= 0 ? n : 0 };
  },
});
function loadPlayed(): number {
  return playedStore.load().played;
}
function savePlayed(n: number): void {
  playedStore.save({ played: n });
}

export function installComedy(deps: WorkDeps): WorkJobRuntime {
  registerWorkSounds();
  let built = false;
  let show: Show | null = null;
  let ui: StageUi | null = null;
  let played = 0;
  let flying: Flying[] = [];
  let inClub = 0; // seconds inside the club (dev hook)
  let devFired = false;
  const dev = typeof location !== 'undefined' && flag('comedyset', { doc: 'Dev hook: force the comedy set to play (smoke tests).', kind: 'dev' }) !== null;
  const emote = (id: string): void => { window.dispatchEvent(new CustomEvent('gta:emote', { detail: id })); };
  const stage = (): [number, number] => interiorToWorld(COMEDY_CLUB_ID, CLUB.stage.x, CLUB.stage.z);

  // --- The camera director: wide shot over the front row, a cut to each heckler, one tomato followed in flight ---------
  let clock = 0;
  let cutSeat = -1;
  let cutUntil = 0;
  let followed: Flying | null = null;
  let followedDone = false; // one tomato per set is followed
  let booCutUntil = 0;
  let booCutReadyAt = 0;
  let booSide = 1;
  const devBoo = typeof location !== 'undefined' && flag('comedyboo', { doc: 'Dev hook: force a heckler boo (smoke tests).', kind: 'dev' }) !== null;
  const isPortrait = (): boolean => typeof window !== 'undefined' && window.innerWidth / Math.max(1, window.innerHeight) < PORTRAIT_ASPECT;
  /** Cut to the back of the room for a moment (level >= BOO_LEVEL only: that is when the boo crowd stands there). */
  function cutToBooCrowd(force = false): void {
    if (!force && (workLevel('comedy') < BOO_LEVEL || clock < booCutReadyAt)) return;
    booCutUntil = clock + BOO_CUT_S;
    booCutReadyAt = clock + BOO_CUT_GAP_S;
    booSide = -booSide;
  }
  function cameraShot(): void {
    const [sx, sz] = stage();
    if (followed && flying.includes(followed)) {
      const p = followed.mesh.position;
      deps.showroom({ x: p.x, y: p.y - 0.6, z: p.z, radius: 0.5, distance: 3.2, fixedYaw: Math.PI, fixedPitch: 0.1, centered: true });
      return;
    }
    followed = null;
    if (cutSeat >= 0 && clock < cutUntil) {
      const s = CLUB.seats[cutSeat % CLUB.seats.length];
      const [wx, wz] = interiorToWorld(COMEDY_CLUB_ID, s.x, s.z);
      // From the stage side, facing the heckler (yaw 0 looks along +z).
      deps.showroom({ x: wx, y: 0.45, z: wz, radius: 0.7, distance: 3, fixedYaw: 0, fixedPitch: 0.1, centered: true });
      return;
    }
    cutSeat = -1;
    if (clock < booCutUntil) {
      const place = interiorById(COMEDY_CLUB_ID);
      const portrait = isPortrait();
      if (place) {
        // Yaw 0 puts the camera on the stage side looking along +z, at the crowd's faces.
        deps.showroom({
          x: place.origin.x + (portrait ? booSide * BOO_SHOT.portraitX : 0), y: place.origin.y + BOO_SHOT.y, z: place.origin.z + BOO_SHOT.z,
          radius: BOO_SHOT.radius, distance: portrait ? BOO_SHOT.portraitDistance : BOO_SHOT.distance,
          fixedYaw: 0, fixedPitch: BOO_SHOT.pitch, centered: true,
        });
        return;
      }
    }
    const w = isPortrait() ? WIDE_PORTRAIT : WIDE;
    deps.showroom({ x: sx, y: w.y, z: sz, radius: w.radius, distance: w.distance, fixedYaw: Math.PI, fixedPitch: w.pitch, centered: true });
  }

  // --- The "TONIGHT:" poster (grows with the level) and the crowd that came to boo (Cult Disappointment) ------------
  let poster: THREE.Group | null = null;
  let posterKey = '';
  let booCrowd: { update(dt: number, px: number, pz: number): void } | null = null;
  function paintPoster(level: number): void {
    const place = interiorById(COMEDY_CLUB_ID);
    if (!place || typeof document === 'undefined') return;
    const titles = WORK_JOBS.comedy.levelTitles;
    const title = titles[Math.max(0, Math.min(level, titles.length) - 1)] ?? 'Comedian';
    const p = posterFor(level, getMyGnome()?.name ?? null, title);
    const key = p.text + '|' + p.w;
    if (key === posterKey) return;
    posterKey = key;
    if (poster) { deps.scene.remove(poster); poster = null; }
    const canvas = document.createElement('canvas');
    // Laid out in cw x ch px; phones paint half scale (canvasMemory.ts).
    const cw = 512;
    const ch = Math.round((512 * p.h) / p.w);
    canvas.width = Math.max(1, Math.round(cw * TEXT_CANVAS_SCALE));
    canvas.height = Math.max(1, Math.round(ch * TEXT_CANVAS_SCALE));
    const g = canvas.getContext('2d');
    if (!g) return;
    g.scale(TEXT_CANVAS_SCALE, TEXT_CANVAS_SCALE);
    g.fillStyle = '#f5e6b8';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#1a0c10';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = p.text.split('\n');
    const px = Math.min(ch / (lines.length * 1.25), 64);
    g.font = `bold ${px}px sans-serif`;
    lines.forEach((l, i) => g.fillText(l, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * px * 1.15, cw - 24));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    releaseCanvasAfterUpload(map);
    const wallZ = place.origin.z - CLUB.size.d / 2 + 0.55; // a banner in front of the brick backdrop
    const y = place.origin.y + 2.25;
    const group = new THREE.Group();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 0.08, p.h + 0.08), flatLayer(new THREE.MeshBasicMaterial({ color: 0x4a3f2a }), LAYER.marking));
    back.position.set(place.origin.x, y, wallZ - 0.01);
    group.add(back);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), flatLayer(new THREE.MeshBasicMaterial({ map }), LAYER.decal));
    plane.position.set(place.origin.x, y, wallZ);
    group.add(plane);
    poster = group;
    deps.scene.add(group);
  }
  function buildBooCrowd(): void {
    const place = interiorById(COMEDY_CLUB_ID);
    if (booCrowd || !place) return;
    booCrowd = createAmbientGnomes(deps.scene, BOO_CROWD.map((g, i) => ({
      id: 'groan-boo-' + i, name: g.name, x: place.origin.x + g.x, z: place.origin.z + g.z, yaw: Math.PI, y: place.origin.y,
      look: { hat: g.hat, shirt: g.shirt }, bubble: g.bubble,
    })));
  }

  function throwTomato(seat: number): void {
    if (flying.length >= (workLevel('comedy') >= BOO_LEVEL ? MAX_TOMATOES_BOO : MAX_TOMATOES)) return;
    const s = CLUB.seats[seat % CLUB.seats.length];
    const [wx, wz] = interiorToWorld(COMEDY_CLUB_ID, s.x, s.z);
    const [sx, sz] = stage();
    const mesh = getPrefab('comedy-tomato') ? buildPrefab('comedy-tomato') : new THREE.Group();
    const from = new THREE.Vector3(wx, 1.0, wz);
    mesh.position.copy(from);
    deps.scene.add(mesh);
    const f: Flying = { mesh, t: 0, from, to: new THREE.Vector3(sx, 1.6, sz) };
    flying.push(f);
    if (!followedDone) { followedDone = true; followed = f; }
    play2d('tomato-whoosh');
  }

  function stepTomatoes(dt: number): void {
    for (const f of flying.slice()) {
      f.t += dt / FLIGHT_S;
      const k = Math.min(1, f.t);
      f.mesh.position.lerpVectors(f.from, f.to, k);
      f.mesh.position.y += 4 * 1.2 * k * (1 - k);
      f.mesh.rotation.x += dt * 14;
      f.mesh.rotation.z += dt * 9;
      if (f.t >= 1) {
        deps.scene.remove(f.mesh);
        flying = flying.filter((x) => x !== f);
        play2d('tomato-splat');
        ui?.splat();
        emote('flinch');
      }
    }
  }

  function handle(e: ShowEvent): void {
    if (!ui) return;
    switch (e.t) {
      case 'intro': ui.line('MIREILLE', e.text, 3.5); break;
      case 'line':
        ui.line('YOU', e.text, e.s);
        if (e.anim) emote(e.anim);
        break;
      case 'react': {
        ui.reaction(e.kind);
        const snd = REACT_SOUND[e.kind];
        if (snd) play2d(snd);
        if (e.kind === 'walkout') play2d('door-creak');
        if (e.kind === 'boo') cutToBooCrowd();
        break;
      }
      case 'heckle':
        ui.heckle(e.who.name, e.text);
        cutSeat = e.who.seat;
        cutUntil = clock + HECKLE_CUT_S;
        break;
      case 'tomato': throwTomato(e.seat); break;
      case 'doubled': ui.line('YOU', e.text, 3); emote('point'); break;
      case 'closer': ui.line('YOU', e.text, 3); emote('bow'); break;
      case 'end': endSet(false); break;
    }
  }

  function endSet(quit: boolean): void {
    const s = show;
    if (!s) return;
    show = null;
    for (const f of flying) deps.scene.remove(f.mesh);
    flying = [];
    followed = null;
    cutSeat = -1;
    ui?.close();
    ui = null;
    deps.showroom(null);
    const [ax, az] = interiorToWorld(COMEDY_CLUB_ID, CLUB.after.x, CLUB.after.z);
    deps.teleport(ax, az, CLUB.after.yaw);
    if (quit) {
      finishShift(deps, 'comedy', { units: [], quote: 'Mireille: "Even they noticed you leave."' });
      return;
    }
    const stars = s.stars();
    const tom = s.tomatoes();
    const dd = s.doubleDowns();
    finishShift(deps, 'comedy', {
      units: [{ stars }],
      extra: { sets: 1, tomatoes: tom, doubleDowns: dd },
      bonus: tom * TOMATO_HAZARD_PAY,
      bonusNote: 'Hazard pay (tomatoes)',
      quote: 'Mireille: "' + VERDICTS[stars - 1] + '"',
    });
    savePlayed(played + 1);
    deps.increment(WORK_ACHIEVEMENTS.comedian);
    if (tom > 0) deps.increment(WORK_ACHIEVEMENTS.tomatoes, tom);
    if (dd >= 5) deps.unlock(WORK_ACHIEVEMENTS.doubleDown);
  }

  function start(): void {
    if (show) return;
    const why = deps.blocked();
    if (why) { deps.hud.toast(why); return; }
    played = loadPlayed();
    const set = setFor(workLevel('comedy'), played);
    if (!set) { deps.hud.toast("Mireille: 'No material, no stage.'"); return; }
    const level = workLevel('comedy');
    show = createShow(set, {
      heckles: HECKLES, hecklers: HECKLERS, doubleDownLines: DOUBLE_DOWN_LINES, seed: Date.now() & 0xffff,
      tomatoChance: level >= BOO_LEVEL ? BOO_TOMATO_CHANCE : 0,
    });
    followed = null;
    followedDone = false;
    cutSeat = -1;
    clock = 0;
    booCutUntil = 0;
    booCutReadyAt = 0;
    const [sx, sz] = stage();
    deps.teleport(sx, sz, CLUB.stage.yaw);
    cameraShot();
    ui = openStageUi(deps.ui, {
      title: set.title,
      onDoubleDown() { if (show?.doubleDown()) play2d('comedy-rimshot'); },
      onLeave() { endSet(true); },
    });
  }

  window.addEventListener(COMEDY_START_EVENT, start);

  return {
    update(dt: number): void {
      // D30: no pistol on stage (activityMode.ts holsters while a set runs).
      setActivityOn('comedy', show !== null);
      if (!built) { built = true; buildClubStreet(deps.scene, deps.world); }
      if (dev && !devFired) {
        inClub = currentInterior() === COMEDY_CLUB_ID ? inClub + dt : 0;
        if (inClub >= 3) { devFired = true; window.dispatchEvent(new CustomEvent(COMEDY_START_EVENT)); }
      }
      if (currentInterior() === COMEDY_CLUB_ID) {
        const lv = workLevel('comedy');
        paintPoster(lv);
        if (lv >= BOO_LEVEL) buildBooCrowd();
        booCrowd?.update(dt, deps.player.x, deps.player.z);
      }
      if (!show || !ui) return;
      if (currentInterior() !== COMEDY_CLUB_ID || deps.blocked()) { endSet(true); return; }
      for (const e of show.step(dt)) {
        handle(e);
        if (!show) return;
      }
      ui.meter(show.cringe());
      ui.setDoubleDown(show.canDoubleDown());
      stepTomatoes(dt);
      clock += dt;
      if (devBoo && clock >= 5) booCutUntil = clock + 1; // dev only: hold the back-of-room cut from 5 s in, so a shot can catch it
      cameraShot();
    },
    isOpen: () => show !== null,
    blips: () => [{ x: CLUB_DOOR.x, z: CLUB_DOOR.z, color: WORK_JOBS.comedy.color, label: '🎤 Le Petit Groan (comedian)' }],
  };
}
