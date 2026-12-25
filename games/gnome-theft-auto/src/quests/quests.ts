// Runs quests: saves progress (localStorage; cloudSave.ts mirrors it), plays giver cutscenes, spawns targets and 3D markers,
// tracks objectives on the HUD, awards Acorns/Kiln-Debt paydown, and triggers radio bulletins.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { catchUpHeld, isBeforeTheEvenCut, mergeQuestSaves } from './questSave';
import type { GnomeLook } from '@lawn/gnome';
import { randomTownLook } from '../npc/gnomes';
import { heightAt } from '../terrain/terrain';
import { placeOnGround } from '../terrain/terrainMesh';
import { trackBeam } from '../map/questMarkerPrefs';
import type { Blip, Npc, World } from '../types';
import { GIVERS, QUESTS } from './defs';
import { SCENES } from '../cutscene/scenes';
import type { SceneScript } from '../cutscene/script';
import { legacyDialogueScript } from '../cutscene/legacy';
import type { SetupInfo } from '../setup/prelude';
import { previouslyLine } from './story/previously';
import { interiorById, interiorToWorld } from '../interiors/registry';
import { currentInterior } from '../interiors/runtime';
import { airDropRun, bossCombineRun, choiceRun, surviveDerbyRun } from './objectivesAction';
import { chaseFollowRun, convoyAmbushRun, stealDeliverRun } from './objectivesDrive';
import { tessieBuoysRun, tessieSightingsRun } from './objectivesTessie';
import { tessieEscortRun, tessieRideRun } from './objectivesTessieEscort';
import { raceRun } from './objectivesRace';
import { checkpointsRun, probeRun } from './objectivesCity';
import { passengerRun } from './objectivesPassenger';
import { passengerShootRun } from './objectivesPassengerShoot';
import { inspectRun } from './objectivesInspect';
import { isPaced, sidePacing } from './pacing';
import { checkUnlock, ensureBeat } from './tessieUnlock';
import { MAIN_COLOR, OBJECTIVE_COLOR, sideColor, unlockMet } from './unlocks';
import { TESSIE } from '../config';
import { createQuestPins, recoverVehicleNear } from './questPins';
import type { QuestPins } from './questPins';
import type { CutsceneRequest, CutsceneSpec, GiverDef, ObjectiveDef, QuestDef, QuestDeps, QuestSave, Run, TargetDef } from './types';
import { TARGET_BASE, TARGET_COLOR, buildHoseVisual, makeGiverRing, makeLetterBadge, makeMarker } from './markers3d';
import { hintedId, loadSaves, rememberHint } from './questSaves';
import { acornsFor, decidePayout, paysDebt } from './payout';
import { abandon, doRetry, refreshTracker, retryActive, startStep, stepCheck } from './runMachine';
import { commit } from './questsState';
import type { RunHost, RunState } from './questsState';

export type { QuestDeps, Run };
// SAVE_KEY and summarizeQuestSaves moved to questSaves.ts; re-exported so existing importers keep working.
export { SAVE_KEY, summarizeQuestSaves } from './questSaves';

/** A target runs when the player gets this close. */
const SPOOK_DISTANCE = 16;
const SPOOK_COOLDOWN = 5;
/** G12#1 (FX24): seconds after a part's completion banner before its `continues` part starts itself. */
export const CONTINUE_DELAY_S = 3;

/** How near the player must stand to a giver to use it. */
const GIVER_RANGE = 4.2;

export interface JournalSnapshot {
  activeId: string | null;
  activeStep: number;
  activeLines: string[];
  saves: Record<string, QuestSave>;
  quests: readonly QuestDef[];
  givers: Record<string, GiverDef>;
  /** The giver id pinned as the waypoint from the journal, or null. */
  pinned: string | null;
}

/** The point the HUD routes to (see Quests.waypoint). */
export interface Waypoint { x: number; z: number; color: string; label: string }

export interface Quests {
  update(dt: number, px: number, pz: number): void;
  blips(): Blip[];
  /** A one-line hint about where to find a waiting contract, or null when there is none. */
  hint(): string | null;
  /** The prompt label of a giver within reach of (x, z), or null. */
  prompt(x: number, z: number): string | null;
  /** Distance to the nearest waiting giver, or Infinity. */
  giverDist?(x: number, z: number): number;
  /** Use the giver within reach of (x, z). Returns true if there was one. */
  interact(x: number, z: number): boolean;
  /** main calls this for every pedestrian the player cracks. */
  onCracked(npc: Npc): void;
  /** Quest Journal snapshot & controls. */
  getJournal(): JournalSnapshot;
  abandonActive(): boolean;
  restartActive(): boolean;
  /**
   * Where the HUD route goes: the active quest's objective blip nearest the player (orange), else the giver pinned with
   * pinGiver while it still has a quest waiting (its marker colour), else null.
   */
  waypoint(): Waypoint | null;
  /** Pin a giver as the waypoint (the journal's Open tab), or null to clear. Not saved. */
  pinGiver(id: string | null): void;
  /** Hide every giver marker (beam, star, ring, badge) while a cutscene plays. */
  setMarkersHidden?(hidden: boolean): void;
  /**
   * E23 L101: the player was just cracked (app.ts, after the death beat, instead of waking at the hospital door). With a
   * quest active: retries its step from the checkpoint (which places the player) and returns true. Else false.
   */
  onPlayerDown?(): boolean;
  /** E23 L101: retry the active step from its checkpoint after a short "Retrying…" beat. False when no quest is active. */
  retryActive?(reason: string): boolean;
  /** E23 L101: the active quest's pins (vehicles, NPCs, props, the player's quest ride). */
  pins?: QuestPins;
}

/** A target snaps to a walk point only this near its `near` spot (E21: the far edges have few walk points, and a
 *  target 500 m from its spot is worse than one stood exactly where the quest put it). */
const WALK_SNAP_MAX = 30;

const nearestWalk = (world: World, x: number, z: number): { x: number; z: number } => {
  let best = { x, z };
  let bd = WALK_SNAP_MAX;
  for (const p of world.walkPoints) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
};

const crackRun = (obj: Extract<ObjectiveDef, { kind: 'crack' }>, deps: QuestDeps, save: QuestSave, changed: () => void, say: (t: string) => void): Run => {
  const cracked = new Set(save.cracked);
  const live = new Map<string, { npc: Npc; def: TargetDef; marker: THREE.Mesh; cool: number }>();
  for (const def of obj.targets) {
    if (cracked.has(def.id)) continue;
    const p = nearestWalk(deps.world, def.near[0], def.near[1]);
    const look: GnomeLook = { ...TARGET_BASE, ...(def.look ?? {}), ...(def.look ? {} : randomTownLook()) };
    const npc = deps.npcs.spawnNamed(def.name, p.x, p.z, look, def.id);
    const marker = makeMarker();
    npc.model.object.add(marker);
    live.set(def.id, { npc, def, marker, cool: 0 });
  }
  let t = 0;
  return {
    lines: () => {
      const out = obj.targets
        .filter((d) => !cracked.has(d.id))
        .map((d) => 'Crack {{' + d.name + '}}, last seen in {{' + d.hint + '}}.');
      if (cracked.size > 0) out.push(`${cracked.size} of ${obj.targets.length} cracked.`);
      return out;
    },
    done: () => obj.targets.every((d) => cracked.has(d.id)),
    update(dt, px, pz) {
      t += dt;
      for (const e of live.values()) {
        e.marker.rotation.y = t * 2.5;
        e.marker.position.y = 2.3 + Math.sin(t * 3) * 0.14;
        e.cool = Math.max(0, e.cool - dt);
        if (e.cool <= 0 && e.npc.state !== 'flee' && e.npc.state !== 'ragdoll' && Math.hypot(e.npc.x - px, e.npc.z - pz) < SPOOK_DISTANCE) {
          deps.npcs.scare(e.npc, px, pz);
          e.cool = SPOOK_COOLDOWN;
        }
      }
    },
    onCracked(npc) {
      if (!npc.quest) return;
      const e = live.get(npc.quest);
      if (!e) return;
      live.delete(npc.quest);
      cracked.add(e.def.id);
      save.cracked = [...cracked];
      say(`${e.def.name} cracked (${cracked.size}/${obj.targets.length})`);
      changed();
    },
    blips: () => [...live.values()].map((e) => ({ x: e.npc.x, z: e.npc.z, color: TARGET_COLOR, quest: e.def.name })),
    cracked: () => [...cracked],
    // E23 L102 (fuzz): a target that left the world without being cracked can never be cracked: retry the step, which
    // spawns the targets still missing (cracked ones stay cracked).
    failed() {
      for (const e of live.values()) {
        if (!deps.npcs.list.includes(e.npc)) return `${e.def.name} slipped away! The targets are back in place.`;
      }
      return null;
    },
    cleanup() {
      for (const e of live.values()) {
        e.npc.model.object.remove(e.marker);
        const i = deps.npcs.list.indexOf(e.npc);
        if (i >= 0) {
          deps.scene.remove(e.npc.model.object);
          deps.npcs.list.splice(i, 1);
        }
      }
      live.clear();
    },
  };
};

/** A giver with x, z and exit in world coordinates (interior givers are local to their room). */
export function worldGiver(g: GiverDef): GiverDef {
  if (!g.interior) return g;
  const [x, z] = interiorToWorld(g.interior, g.x, g.z);
  const [ex, ez] = interiorToWorld(g.interior, g.exit.x, g.exit.z);
  return { ...g, x, z, exit: { ...g.exit, x: ex, z: ez } };
}

/** Where a giver shows on the map: its door while the player is outside its interior. */
function giverBlipPos(g: GiverDef): { x: number; z: number } {
  if (g.interior && currentInterior() !== g.interior) {
    const d = interiorById(g.interior)?.def.door;
    if (d) return { x: d.x, z: d.z };
  }
  return { x: g.x, z: g.z };
}

const visitRun = (obj: Extract<ObjectiveDef, { kind: 'visit' }>, deps: QuestDeps, _save: QuestSave, changed: () => void, say: (t: string) => void): Run => {
  const at: [number, number] = obj.interior ? interiorToWorld(obj.interior, obj.at[0], obj.at[1]) : obj.at;
  let reached = false;
  /** An arrival scene is playing: the step completes when it ends. */
  let arriving = false;
  let t = 0;
  let mistTimer = 0;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.4, 28),
    flatLayer(new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false }), LAYER.marker),
  );
  ring.rotation.x = -Math.PI / 2;
  placeOnGround(ring, at[0], at[1], 0.08, true);
  deps.scene.add(ring);

  const hose = obj.prop === 'hose' ? buildHoseVisual(deps.scene, at[0], at[1]) : null;
  let hoseKinked = false;

  return {
    lines: () => [obj.text],
    done: () => reached,
    update(dt, px, pz) {
      t += dt;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.25 * Math.sin(t * 4);
      if (hose && !reached) {
        hose.valve.rotation.y += dt * 1.4;
        const pulse = 1 + Math.sin(t * 8) * 0.16;
        hose.bulge.scale.set(pulse, pulse, pulse);
        mistTimer -= dt;
        if (mistTimer <= 0) {
          mistTimer = 0.28;
          deps.fx?.waterJet?.(at[0], 0.45, at[1]);
        }
      }
      if (!reached && !arriving && Math.hypot(px - at[0], pz - at[1]) <= obj.radius) {
        const script = obj.scene ? SCENES[obj.scene] : undefined;
        if (obj.scene && !script) console.warn(`[cutscene] visit: unknown scene ${obj.scene}`);
        if (script && !deps.cutscene.active) {
          arriving = true;
          const arrive = (): void => deps.cutscene.play({ kind: 'script', script }, () => {
            arriving = false;
            reached = true;
            if (obj.heatOnEnter) deps.watch?.addHeat(obj.heatOnEnter);
            if (obj.toastOnEnter) say(obj.toastOnEnter);
            changed();
          }, { onTrigger: (name, arg) => window.dispatchEvent(new CustomEvent('gta:cutscene-trigger', { detail: { name, arg, quest: null } })) });
          // W4-10e: a returning player gets the setup before an arrival scene too (once per session, skippable).
          if (deps.setupGate) deps.setupGate.before({ script }, (s, done) => deps.cutscene.play({ kind: 'script', script: s }, done), arrive);
          else arrive();
          return;
        }
        reached = true;
        if (hose) {
          hoseKinked = true;
          // Visibly bend both hose halves upward into a tight V-kink and swell the pressurized bulge.
          hose.leftSeg.rotation.z = -0.85;
          hose.leftSeg.position.set(-0.72, 0.78, 0);
          hose.rightSeg.rotation.z = 0.85;
          hose.rightSeg.position.set(0.72, 0.78, 0);
          hose.bulge.scale.set(2.1, 1.9, 2.1);
          hose.bulge.position.set(-0.45, 0.45, 0);
          hose.valve.rotation.z = 0.5;
          deps.fx?.waterJet?.(at[0], 0.6, at[1]);
          deps.fx?.confetti?.(at[0], 0.7, at[1]);
          deps.play('splash');
          const lingering = hose.group;
          setTimeout(() => deps.scene.remove(lingering), 3500);
        }
        if (obj.heatOnEnter) deps.watch?.addHeat(obj.heatOnEnter);
        if (obj.toastOnEnter) say(obj.toastOnEnter);
      }
    },
    onCracked() {},
    blips: () => {
      if (reached) return [];
      const door = obj.interior && currentInterior() !== obj.interior ? interiorById(obj.interior)?.def.door : undefined;
      return [{ x: door ? door.x : at[0], z: door ? door.z : at[1], color: TARGET_COLOR, quest: obj.hint }];
    },
    cracked: () => [],
    cleanup() {
      deps.scene.remove(ring);
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      if (hose && !hoseKinked) deps.scene.remove(hose.group);
    },
  };
};

/** One objective kind: how to start its run. `Record` over every kind, so a new kind in `ObjectiveDef` fails to compile
 *  here until it has an entry (and in objectiveFlags.ts until it says whether it needs a ride / is a shoot-out). */
type ObjectiveMake<K extends ObjectiveDef['kind']> = (
  obj: Extract<ObjectiveDef, { kind: K }>, deps: QuestDeps, save: QuestSave, changed: () => void, say: (t: string) => void,
) => Run;

/** Runners that do not read the quest save. */
const noSave = <K extends ObjectiveDef['kind']>(
  run: (obj: Extract<ObjectiveDef, { kind: K }>, deps: QuestDeps, changed: () => void, say: (t: string) => void) => Run,
): ObjectiveMake<K> => (obj, deps, _save, changed, say) => run(obj, deps, changed, say);

const OBJECTIVES: { [K in ObjectiveDef['kind']]: ObjectiveMake<K> } = {
  crack: crackRun,
  visit: visitRun,
  'steal-deliver': noSave(stealDeliverRun),
  'chase-follow': noSave(chaseFollowRun),
  'convoy-ambush': noSave(convoyAmbushRun),
  'air-drop': noSave(airDropRun),
  'survive-derby': noSave(surviveDerbyRun),
  'boss-combine': noSave(bossCombineRun),
  choice: (obj, deps, save, changed, say) => choiceRun(obj, deps, save, changed, say),
  'tessie-sightings': noSave(tessieSightingsRun),
  'tessie-buoys': noSave(tessieBuoysRun),
  'tessie-escort': noSave(tessieEscortRun),
  'tessie-ride': noSave(tessieRideRun),
  race: noSave(raceRun),
  checkpoints: noSave(checkpointsRun),
  probe: noSave(probeRun),
  passenger: noSave(passengerRun),
  'passenger-shoot': noSave(passengerShootRun),
  inspect: noSave(inspectRun),
};

/** The one place the kind-to-runner correlation is asserted: `obj` is the entry for its own `kind`. */
function startObjective(obj: ObjectiveDef, deps: QuestDeps, save: QuestSave, changed: () => void, say: (t: string) => void): Run {
  return (OBJECTIVES[obj.kind] as ObjectiveMake<ObjectiveDef['kind']>)(obj as never, deps, save, changed, say);
}

export { mergeQuestSaves };

// ---- Pure helpers -----------------------------------------------------------------------------------------------------

export function isQuestAvailable(q: QuestDef, saves: Record<string, QuestSave>): boolean {
  if (saves[q.id]) return false;
  if (!unlockMet(q.id, saves)) return false;
  // D7 (FX21): an old save's catch-up rows come one at a time, in story order.
  if (catchUpHeld(q.id, saves)) return false;
  if (!q.prereq) return true;
  return saves[q.prereq]?.state === 'done';
}

/** A story quest (it has a chapter) marks its giver 'main'; every other quest is a 'side' job. */
export function markerKind(q: QuestDef): 'main' | 'side' {
  return q.chapter !== undefined ? 'main' : 'side';
}

export function createQuests(
  deps: QuestDeps,
  questList: readonly QuestDef[] = QUESTS,
  giversArg: Record<string, GiverDef> = GIVERS,
): Quests {
  const giversMap: Record<string, GiverDef> = Object.fromEntries(Object.entries(giversArg).map(([k, g]) => [k, worldGiver(g)]));
  const saves = loadSaves();
  /** The active quest and its running objective (see runMachine.ts). */
  const rs: RunState = { activeId: null, run: null, retryIn: 0, lastLines: '' };

  /** The Tessie side quest: roll its trigger beat once the story starts, and unlock it when the beat is reached. */
  function tessieCheck(force = false, check = true): void {
    let dirty = ensureBeat(saves, Math.random, force);
    const unlocked = check || force ? checkUnlock(saves, force) : false;
    dirty ||= unlocked;
    if (!dirty) return;
    commit(host);
    if (unlocked) deps.onTessieUnlock?.();
  }
  let hideTrackerIn = 0;
  /** Runners whose lines depend on the moment (in a boat or not, near or far) are re-read this often, seconds. */
  let trackerRefreshT = 0;
  /** E23 L101: pinned vehicles/NPCs/props and the player's quest ride; seconds until a pending retry; wreck-recovery timer. */
  const pins = createQuestPins();
  let rideWreckT = 0;
  /** G12#1 (FX24): a `continues` part waiting to start itself where its prereq part ended, and seconds until it does. */
  let pendingContinue: { id: string; t: number } | null = null;
  /** What the run machine calls back into: the deps, the saves, and the callbacks that stay in this file. */
  const host: RunHost = {
    deps,
    saves,
    questList,
    pins,
    refreshPacing: () => refreshPacing(),
    tessieCheck: () => tessieCheck(),
    noticeUnlocks: () => noticeUnlocks(),
    payOut: (q, outroSpec, doneText) => payOut(q, outroSpec, doneText),
    playQuestScene: (q, id, after) => playQuestScene(q, id, after),
    startObjective: (obj, save, changed, say) => startObjective(obj, deps, save, changed, say),
  };

  let clockT = 0;
  /** One giver's 3D marker parts. `kind` is the colour they were last set to. */
  interface GiverMarks {
    g: GiverDef;
    beam: THREE.Mesh;
    star: THREE.Mesh;
    ring: THREE.Mesh;
    main: THREE.Object3D;
    side: THREE.Object3D;
    kind?: 'main' | 'side';
  }
  const marks = new Map<string, GiverMarks>();
  let markersHidden = false;
  for (const g of Object.values(giversMap)) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 90, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: MAIN_COLOR, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    beam.position.set(g.x, heightAt(g.x, g.z) + 45, g.z);
    trackBeam(beam, heightAt(g.x, g.z), 90);
    deps.scene.add(beam);

    const star = makeMarker();
    star.scale.setScalar(1.5);
    star.position.set(g.x, heightAt(g.x, g.z) + 4, g.z);
    deps.scene.add(star);

    const ring = makeGiverRing();
    placeOnGround(ring, g.x, g.z, 0.06, true);
    deps.scene.add(ring);

    const main = makeLetterBadge(g.letter ?? g.name[0] ?? '!', MAIN_COLOR);
    const side = makeLetterBadge('?', sideColor(g.id));
    for (const b of [main, side]) {
      b.position.set(g.x, heightAt(g.x, g.z) + 2.7, g.z);
      deps.scene.add(b);
    }
    marks.set(g.id, { g, beam, star, ring, main, side });
  }

  let pacing = sidePacing(saves, questList);
  let offeredSet = new Set(pacing.offered);
  function refreshPacing(): void {
    pacing = sidePacing(saves, questList);
    offeredSet = new Set(pacing.offered);
  }
  const waitingAt = (id: string): boolean => rs.activeId === null && questList.some((qd) => qd.giver === id && isQuestAvailable(qd, saves));
  const isMarked = (qd: QuestDef): boolean => isQuestAvailable(qd, saves) && (markerKind(qd) === 'main' || !isPaced(qd.id) || offeredSet.has(qd.id));
  /** A giver that gets a map mark: has a main quest, an unpaced side quest or an offered side quest ready. */
  const markedAt = (id: string): boolean => rs.activeId === null && questList.some((qd) => qd.giver === id && isMarked(qd));
  /** The kind of the quest a giver offers next (main first, then an offered side quest). */
  const giverKind = (id: string): 'main' | 'side' => {
    const mine = questList.filter((qd) => qd.giver === id && isMarked(qd));
    const next = mine.find((qd) => markerKind(qd) === 'main') ?? mine[0] ?? questList.find((qd) => qd.giver === id && isQuestAvailable(qd, saves));
    return next ? markerKind(next) : 'side';
  };
  const giverColor = (id: string): string => (giverKind(id) === 'main' ? MAIN_COLOR : sideColor(id));

  // Unlock notices: side quests that open after this load, queued one by one (see noticeUnlocks).
  const known = new Set<string>();
  const notices: { id: string; t: number }[] = [];
  let lastPx = 0;
  let lastPz = 0;
  let pinned: string | null = null;
  const quest = (id: string): QuestDef | undefined => questList.find((q) => q.id === id);
  const giverOf = (x: number, z: number): GiverDef | null => {
    for (const g of Object.values(giversMap)) if (waitingAt(g.id) && Math.hypot(g.x - x, g.z - z) <= GIVER_RANGE) return g;
    return null;
  };

  /** The completion payout: acorns, debt, bulletin, banner and toast. The decision is payout.ts's; this applies it in order. */
  function payOut(q: QuestDef, outroSpec: CutsceneSpec | undefined, doneText = q.doneText): void {
    // The Acorns are earned first; the debt is read after that, as the paydown always was.
    deps.economy?.earn(acornsFor(q), `Quest: ${q.title}`);
    const debtRemaining = paysDebt(q) && deps.economy ? deps.economy.state().debtRemaining : null;
    const pay = decidePayout(q, debtRemaining, isBeforeTheEvenCut(q.id, saves));
    if (pay.debtPayment !== null) deps.economy?.payDebt(pay.debtPayment);
    // D7 (FX21): an act IV row played after the finale is old news; Turfton FM stays on W17's world.
    if (pay.bulletin !== null) deps.onRadioBulletin?.(pay.bulletin);

    const announce = (): void => {
      deps.hud.banner('CONTRACT COMPLETE', 3500);
      deps.hud.toast(doneText, 9000);
      deps.play('steal');
      if (q.achievement) deps.unlock(q.achievement);
      deps.hud.setObjective({
        title: q.title,
        lines: ['Complete.', q.demo ? 'This is a demo: more contracts are coming. Come back to it!' : ''].filter(Boolean),
        demo: !!q.demo,
      });
      hideTrackerIn = 14;
      // G12#1: the next part of a split set piece starts itself here, once the banner has been read.
      const next = continuationOf(q);
      if (next) pendingContinue = { id: next.id, t: CONTINUE_DELAY_S };
    };
    // The payoff scene first (the save is already done, so a reload never replays the quest), then the banner.
    const outro = outroSpec ? specRequest(q, outroSpec) : null;
    if (outro && !deps.cutscene.active) {
      deps.hud.setObjective(null);
      const go = (): void => deps.cutscene.play(outro, announce, { onTrigger: triggerFor(q) });
      const info = deps.setupGate ? setupInfoFor(q, outro, false) : null;
      if (info && deps.setupGate) deps.setupGate.before(info, (s, d) => deps.cutscene.play({ kind: 'script', script: s }, d), go);
      else go();
      deps.onQuestFinished?.(q);
    } else {
      deps.onQuestFinished?.(q);
      announce();
    }
  }

  /** G12#1: the `continues` part that follows `q` (its prereq), if it is now available. */
  function continuationOf(q: QuestDef): QuestDef | undefined {
    return questList.find((n) => n.continues && n.prereq === q.id && isQuestAvailable(n, saves));
  }

  /** The setup-gate info for any request kind: a script as is, a legacy dialogue or contract through a stand-in script. */
  function setupInfoFor(q: QuestDef, req: CutsceneRequest, withLastTime: boolean): SetupInfo | null {
    const g = giversMap[q.giver];
    const at: [number, number] | undefined = g ? [g.x, g.z] : undefined;
    const lastTime = withLastTime ? previouslyLine(q, saves) : undefined;
    if (req.kind === 'script') return { script: req.script, lastTime };
    if (req.kind === 'dialogue') {
      return { script: legacyDialogueScript({ room: req.room, lines: req.lines, titleCard: req.titleCard }), lastTime, at, speaker: req.lines[0]?.speaker, tier: 5 };
    }
    return { script: { id: 'contract-' + q.id, stage: { kind: 'room', room: req.room }, steps: [] }, lastTime, at, speaker: g?.name, tier: 4 };
  }

  /** W4-10e: plays `script` after the returning-player setup (once per session, skippable) when the gate says so. */
  function playWithSetup(script: SceneScript, q: QuestDef | undefined, after: () => void, onTrigger?: (name: string, arg?: unknown) => void): void {
    const go = (): void => deps.cutscene.play({ kind: 'script', script }, after, onTrigger ? { onTrigger } : undefined);
    if (deps.setupGate && !deps.cutscene.active) {
      deps.setupGate.before({ script, lastTime: q ? previouslyLine(q, saves) : undefined }, (s, done) => deps.cutscene.play({ kind: 'script', script: s }, done), go);
    } else go();
  }

  /** G12#1: start a `continues` part in place: its intro where the player stands, then activate it (no giver walk). */
  function startContinuation(next: QuestDef): void {
    const req = requestFor(next);
    const done = (): void => {
      if (rs.activeId !== null || !isQuestAvailable(next, saves)) return;
      activate(next);
      deps.hud.banner('NEW CONTRACT', 3000);
      deps.play('whistle');
    };
    if (req.kind === 'script') playWithSetup(req.script, next, done, triggerFor(next));
    else {
      const go = (): void => deps.cutscene.play(req, done, { onTrigger: triggerFor(next) });
      const info = setupInfoFor(next, req, true);
      if (info && deps.setupGate && !deps.cutscene.active) deps.setupGate.before(info, (s, d) => deps.cutscene.play({ kind: 'script', script: s }, d), go);
      else go();
    }
  }

  /** Plays a quest's mid-quest scene (a SCENES id), then `after`; straight to `after` when there is none. */
  function playQuestScene(q: QuestDef, id: string | undefined, after: () => void): void {
    const script = id ? SCENES[id] : undefined;
    if (id && !script) console.warn(`[cutscene] ${q.id}: unknown scene ${id}`);
    if (!script || deps.cutscene.active) {
      after();
      return;
    }
    playWithSetup(script, q, after, triggerFor(q));
  }

  /** A scene's 'call' steps go out as a window event any system can listen to (see docs/design/gnome-theft-auto/cutscenes.md). */
  function triggerFor(q: QuestDef): (name: string, arg?: unknown) => void {
    return (name, arg) => window.dispatchEvent(new CustomEvent('gta:cutscene-trigger', { detail: { name, arg, quest: q.id } }));
  }

  /** The request for one of a quest's scenes (its intro or outro), or null for a script id that does not exist. */
  function specRequest(q: QuestDef, spec: CutsceneSpec): CutsceneRequest | null {
    const giverRoom = giversMap[q.giver]?.room ?? 'mulch-club';
    if (spec.kind === 'dialogue') {
      return { kind: 'dialogue', room: spec.room ?? giverRoom, lines: spec.lines, titleCard: spec.titleCard ?? q.title };
    }
    if (spec.kind === 'script') {
      const script = typeof spec.script === 'string' ? SCENES[spec.script] : spec.script;
      if (script) return { kind: 'script', script };
      console.warn(`[cutscene] ${q.id}: unknown scene ${String(spec.script)}`);
    }
    return null;
  }

  function activate(q: QuestDef): void {
    pinned = null;
    saves[q.id] = { state: 'active', step: 0, cracked: [] };
    commit(host);
    tessieCheck();
    rs.activeId = q.id;
    startStep(rs, host, q);
    deps.onObjectiveStart?.(q, 0);
    if (deps.player) deps.ensureRideNear?.(deps.player.x, deps.player.z, q);
  }

  // The table beat (unlocks.ts) and an old save's rolled beat unlock Tessie at once; `?tessie=now` forces it.
  tessieCheck(!!deps.tessieNow, true);
  // What is already open at load gets no notice.
  for (const id of pacing.offered) known.add(id);

  /** Queue a notice for each side quest that just opened (not Tessie, which has onTessieUnlock). The first is 4.5 s out, each next 3 s after the previous. */
  function noticeUnlocks(): void {
    refreshPacing();
    for (const id of pacing.offered) {
      if (known.has(id)) continue;
      known.add(id);
      if (id === TESSIE.questId || !quest(id)) continue;
      const last = notices[notices.length - 1];
      notices.push({ id, t: last ? last.t + 3 : 4.5 });
    }
  }

  for (const q of questList) {
    if (saves[q.id]?.state === 'active') {
      rs.activeId = q.id;
      startStep(rs, host, q);
      break;
    }
  }

  function requestFor(q: QuestDef): CutsceneRequest {
    const giverRoom = giversMap[q.giver]?.room ?? 'mulch-club';
    const req = q.cutscene && q.cutscene.kind !== 'contract' ? specRequest(q, q.cutscene) : null;
    if (req) return req;
    const targets: { name: string; look: GnomeLook }[] = [];
    for (const o of q.objectives) {
      if (o.kind === 'crack') {
        for (const t of o.targets) targets.push({ name: t.name, look: { ...TARGET_BASE, ...(t.look ?? {}) } });
      }
    }
    return { kind: 'contract', room: giverRoom, targets };
  }

  return {
    update(dt, px, pz) {
      clockT += dt;
      lastPx = px;
      lastPz = pz;
      for (const n of notices) n.t -= dt;
      while (notices.length > 0 && notices[0].t <= 0) {
        const n = notices.shift()!;
        const q = quest(n.id);
        if (q) deps.onSideUnlock?.(q, giversMap[q.giver]);
      }
      for (const m of marks.values()) {
        const waiting = markedAt(m.g.id);
        const kind = giverKind(m.g.id);
        if (m.kind !== kind) {
          m.kind = kind;
          const hex = kind === 'main' ? MAIN_COLOR : sideColor(m.g.id);
          (m.beam.material as THREE.MeshBasicMaterial).color.set(hex);
          (m.star.material as THREE.MeshBasicMaterial).color.set(hex);
          (m.ring.material as THREE.MeshBasicMaterial).color.set(hex);
        }
        m.beam.visible = waiting && !markersHidden;
        (m.beam.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.12 * Math.sin(clockT * 2);
        m.star.visible = waiting && !markersHidden;
        m.star.rotation.y = clockT * 1.8;
        m.star.position.y = heightAt(m.g.x, m.g.z) + 4 + Math.sin(clockT * 2.5) * 0.25;
        m.ring.visible = waiting && !markersHidden;
        (m.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.25 * Math.sin(clockT * 3);
        const bob = heightAt(m.g.x, m.g.z) + 2.7 + Math.sin(clockT * 2.5) * 0.18;
        m.main.visible = waiting && kind === 'main' && !markersHidden;
        m.main.position.y = bob;
        m.side.visible = waiting && kind === 'side' && !markersHidden;
        m.side.position.y = bob;
      }
      rs.run?.update(dt, px, pz);
      if (pendingContinue && !rs.activeId && !deps.cutscene.active) {
        pendingContinue.t -= dt;
        if (pendingContinue.t <= 0) {
          const next = quest(pendingContinue.id);
          pendingContinue = null;
          if (next && isQuestAvailable(next, saves)) startContinuation(next);
        }
      }
      if (rs.activeId) {
        const pl = deps.player;
        const pv = pl?.vehicle;
        if (pv && !pv.exploded && pv !== pins.ride() && !pv.questOwned) pins.setRide(pv);
        if (deps.vehicles) pins.prune(deps.vehicles);
        const ride = pins.ride();
        if (pl && ride && (ride.exploded || ride.sunk) && pl.vehicle !== ride) {
          rideWreckT += dt;
          if (rideWreckT >= 3) {
            rideWreckT = 0;
            recoverVehicleNear(ride, pl.x, pl.z, deps.world);
            deps.hud.toast('Your ride is back beside you.', 3000);
          }
        } else {
          rideWreckT = 0;
        }
        if (rs.retryIn > 0) {
          rs.retryIn -= dt;
          if (rs.retryIn <= 0) doRetry(rs, host);
        } else if (rs.run && !deps.cutscene.active) {
          const why = rs.run.failed?.();
          if (why) retryActive(rs, host, why);
        }
      }
      trackerRefreshT -= dt;
      if (rs.run && trackerRefreshT <= 0) {
        trackerRefreshT = 0.5;
        if (rs.run.lines().join('|') !== rs.lastLines) refreshTracker(rs, host);
      }
      if (rs.run && rs.activeId) {
        const q = quest(rs.activeId);
        if (q) stepCheck(rs, host, q);
      }
      if (hideTrackerIn > 0) {
        hideTrackerIn -= dt;
        if (hideTrackerIn <= 0) deps.hud.setObjective(null);
      }
    },

    blips() {
      const out: Blip[] = [];
      for (const g of Object.values(giversMap)) {
        if (!markedAt(g.id)) continue;
        const kind = giverKind(g.id);
        out.push({ ...giverBlipPos(g), color: kind === 'main' ? MAIN_COLOR : sideColor(g.id), quest: g.name, kind });
      }
      if (rs.run) out.push(...rs.run.blips().map((b) => ({ ...b, kind: 'objective' as const })));
      return out;
    },

    hint() {
      // Toast only a contract that is new since the last announcement (the one stored id covers both lines).
      const announce = (g: GiverDef, text: string): string | null => {
        const qd = questList.find((q) => q.giver === g.id && isMarked(q));
        if (!qd) return text;
        if (qd.id === hintedId()) return null;
        rememberHint(qd.id);
        return text;
      };
      const waiting = Object.values(giversMap).filter((g) => markedAt(g.id));
      const main = waiting.find((g) => giverKind(g.id) === 'main');
      if (main) return announce(main, `A contract is waiting at ${main.name}.`);
      if (waiting.length > 0) return announce(waiting[0], `A side job is waiting at ${waiting[0].name}.`);
      return null;
    },

    prompt(x, z) {
      const g = giverOf(x, z);
      return g ? g.label : null;
    },

    giverDist(x, z) {
      const g = giverOf(x, z);
      return g ? Math.hypot(g.x - x, g.z - z) : Infinity;
    },

    interact(x, z) {
      if (deps.cutscene.active) return false;
      if (rs.activeId !== null) {
        for (const g of Object.values(giversMap)) {
          if (Math.hypot(g.x - x, g.z - z) <= GIVER_RANGE) {
            const cur = quest(rs.activeId);
            deps.hud.toast(`Finish or abandon "${cur?.title ?? rs.activeId}" in the Quest Journal ({journal}) first!`, 4000);
            return true;
          }
        }
        return false;
      }
      const g = giverOf(x, z);
      if (!g) return false;
      const mine = questList.filter((q) => q.giver === g.id);
      const next = mine.find((q) => isQuestAvailable(q, saves));
      if (!next) {
        deps.hud.toast('No more work here right now. Check back later!', 5000);
        return true;
      }
      const req = requestFor(next);
      const playIntro = (): void => deps.cutscene.play(req, () => {
        // A real-world scene leaves the player where its player actor ended; a room scene puts them at the door.
        if (!(req.kind === 'script' && req.script.stage.kind === 'world')) deps.placePlayer(g.exit.x, g.exit.z, g.exit.yaw);
        activate(next);
        deps.hud.banner('NEW CONTRACT', 3000);
        deps.play('whistle');
      }, { onTrigger: triggerFor(next) });
      // W4-10b: a returning player gets a short place-and-who setup first (never twice a session, skippable).
      const info = setupInfoFor(next, req, true);
      if (info && deps.setupGate && !deps.cutscene.active) {
        deps.setupGate.before(info, (s, done) => deps.cutscene.play({ kind: 'script', script: s }, done), playIntro);
      } else playIntro();
      return true;
    },

    onCracked(npc) {
      rs.run?.onCracked(npc);
    },

    getJournal() {
      return {
        activeId: rs.activeId,
        activeStep: rs.activeId ? (saves[rs.activeId]?.step ?? 0) : 0,
        activeLines: rs.run ? rs.run.lines() : [],
        saves: { ...saves },
        quests: questList,
        givers: giversMap,
        pinned,
      };
    },

    abandonActive() {
      return abandon(rs, host);
    },

    restartActive() {
      if (!rs.activeId) return false;
      const q = quest(rs.activeId);
      if (!q || !saves[rs.activeId]) return false;
      saves[rs.activeId].cracked = [];
      commit(host);
      startStep(rs, host, q);
      const ride = pins.ride();
      if (ride && deps.player) recoverVehicleNear(ride, deps.player.x, deps.player.z, deps.world);
      deps.hud.toast('Objective step restarted.', 3000);
      return true;
    },

    pins,
    retryActive: (reason) => retryActive(rs, host, reason),
    onPlayerDown() {
      if (!rs.activeId) return false;
      deps.hud.toast('Cracked! Retrying the step.', 3500);
      doRetry(rs, host);
      return true;
    },

    waypoint() {
      if (rs.run) {
        let best: Blip | null = null;
        let bd = Infinity;
        for (const b of rs.run.blips()) {
          const d = Math.hypot(b.x - lastPx, b.z - lastPz);
          if (d < bd) { bd = d; best = b; }
        }
        if (!best) return null;
        const title = rs.activeId ? (quest(rs.activeId)?.title ?? '') : '';
        return { x: best.x, z: best.z, color: OBJECTIVE_COLOR, label: best.quest ?? title };
      }
      if (pinned) {
        const g = giversMap[pinned] as GiverDef | undefined;
        if (!g || !waitingAt(pinned)) {
          pinned = null;
          return null;
        }
        return { ...giverBlipPos(g), color: giverColor(g.id), label: g.name };
      }
      return null;
    },

    pinGiver(id) {
      pinned = id;
    },

    setMarkersHidden(hidden) {
      if (hidden === markersHidden) return;
      markersHidden = hidden;
      // quests.update does not run while a scene plays: hide them now (update shows them again).
      if (hidden) for (const m of marks.values()) { m.beam.visible = false; m.star.visible = false; m.ring.visible = false; m.main.visible = false; m.side.visible = false; }
    },
  };
}
