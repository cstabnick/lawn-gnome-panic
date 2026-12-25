// The 'race' objective runner (Lost & Found Speedway): the player and the rivals on the grid, the start lights, the race,
// the result. The pieces live in quests/race/ (grid, laps, field, results; shared state in state.ts). The pure parts
// (ordinal, rankRacers, keepOutZones) and the race-mode types are re-exported here for their importers.
import type * as THREE from 'three';
import type { Blip } from '../types';
import { driveRival, removeRival } from '../raceTrack/raceAi';
import { setRaceActive, setStartLights } from '../raceTrack/state';
import { trackById } from '../raceTrack/tracks';
import { SCENES } from '../cutscene/scenes';
import type { ObjectiveDef, QuestDeps, Run } from './types';
import { COUNT_GO, LAMP_STEP, LIGHTS_GREEN, MARK_COLOR, OUT_LIMIT, type RaceRunOpts, type RaceRunState } from './race/state';
import { abandon, go, gridSpot, holdPlayer, placeGrid, reset, seated, slotS, toTravel } from './race/grid';
import { checkpoints, updateGateMark } from './race/laps';
import { fieldSize, place, rivalsFinished, taunts } from './race/field';
import { drawHud, failRace, finishPlayer, need } from './race/results';

export { ordinal } from './race/results';
export { rankRacers } from './race/field';
export { keepOutZones } from './race/laps';
export type { RaceEvent, RaceOther, RaceRunOpts, RaceTick } from './race/state';

export function raceRun(
  obj: Extract<ObjectiveDef, { kind: 'race' }>,
  deps: QuestDeps,
  changed: () => void,
  say: (t: string) => void,
  opts: RaceRunOpts = {},
): Run {
  const track = trackById(obj.trackId ?? 'lost-and-found');
  const isSpeedway = track.id === 'lost-and-found';
  const closed = track.closed;
  const L = track.length();
  // Race distance is measured from the start line (closed: a lap behind it on the grid, open: from startS()).
  const base = closed ? L : track.startS();
  // Race distance at which a rival has finished.
  const raceLen = closed ? obj.laps * L : track.finishS() - track.startS();
  const n = obj.rivals.length;
  const playerSlot = opts.slot ?? n;
  const myGrid = track.gridSlot(playerSlot);
  const vehicles = deps.vehicles!;

  // The player's race distance: a running total of the lap distance driven, starting `slotS - L` (behind the line).
  const tracker = track.tracker();
  const oldMode = obj.night ? deps.atmosphere?.getMode() : undefined;
  if (obj.night) deps.atmosphere?.setMode('night');
  // placeGrid also marks the race active (before the race car is made).
  const placed = placeGrid(obj, deps, opts, track, base, myGrid, vehicles);

  const s: RaceRunState = {
    obj, deps, opts, say, changed, track, isSpeedway, closed, L, base, raceLen, n, playerSlot, myGrid, vehicles,
    cpTotal: Math.max(0, track.gates().length - 2),
    phase: 'travel',
    wonAt: 0,
    podiumPlaying: false,
    cdT: 0,
    raceTime: 0,
    outT: 0,
    failAt: 0,
    lightsHeld: false,
    lastTaunt: -Infinity,
    prevAhead: [],
    t: 0,
    tracker,
    pDist: slotS(track, playerSlot) - base,
    lastS: slotS(track, playerSlot),
    pHint: gridSpot(track, playerSlot)?.i ?? -1,
    pFinishedAt: null,
    crossedFinish: false,
    ...placed,
    hudKey: '',
    oldMode,
  };

  return {
    lines: () => {
      if (s.phase === 'travel') {
        return [s.isSpeedway
          ? `Head to the {{Lost & Found Speedway}} grid and get in your ${s.mine.spec.name} (last slot).`
          : `Head to the ${s.track.name} start and get in your ${s.mine.spec.name} (last slot).`];
      }
      if (s.phase === 'countdown') return [opts.canStart && !opts.canStart() ? 'Waiting for the other racers…' : 'Wait for the lights…'];
      if (s.phase === 'done') return [obj.text];
      if (!s.closed) return [`Checkpoint ${checkpoints(s)}/${s.cpTotal} · Position ${place(s).p}/${fieldSize(s)}`, obj.text];
      const lap = Math.min(obj.laps, s.tracker.laps + 1);
      return [`Lap ${lap}/${obj.laps} · Position ${place(s).p}/${fieldSize(s)}`, obj.text];
    },
    done: () => s.phase === 'done',
    update(dt) {
      s.t += dt;
      const mat = s.ring.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.4 + 0.2 * Math.sin(s.t * 3.5);
      s.ring.visible = s.phase === 'travel' && !seated(s);
      if (s.phase === 'done') {
        if (s.gateMark) s.gateMark.visible = false;
        drawHud(s);
        return;
      }
      if (s.phase === 'won') {
        s.raceTime += dt;
        for (const r of s.rivals) driveRival(r, dt, deps.world, { hold: r.finishedAt !== null, playerDist: s.pDist, time: s.raceTime, others: vehicles });
        if (!s.podiumPlaying && s.raceTime >= s.wonAt) {
          s.podiumPlaying = true;
          const finish = (): void => { s.phase = 'done'; s.changed(); };
          const script = s.isSpeedway && !opts.noPodium ? SCENES[`race-${obj.raceId}-podium`] : undefined;
          if (script && !deps.cutscene.active) deps.cutscene.play({ kind: 'script', script }, finish);
          else finish();
        }
        drawHud(s);
        return;
      }

      if (s.phase === 'travel') {
        for (const r of s.rivals) driveRival(r, dt, deps.world, { hold: true, playerDist: s.pDist, time: s.raceTime });
        if (seated(s)) {
          s.phase = 'countdown';
          s.cdT = 0;
        }
      } else if (s.phase === 'countdown') {
        if (!seated(s)) {
          toTravel(s);
        } else if (s.mine.exploded || s.mine.sunk) {
          abandon(s, 'Race abandoned! Back to the grid.');
        } else {
          const ready = opts.canStart ? opts.canStart() : true;
          if (ready) s.cdT += dt;
          else s.cdT = 0;
          holdPlayer(s);
          for (const r of s.rivals) driveRival(r, dt, deps.world, { hold: true, playerDist: s.pDist, time: s.raceTime });
          if (!ready) {
            setStartLights(0);
          } else if (s.cdT < COUNT_GO) {
            setStartLights(Math.min(5, Math.floor(s.cdT / LAMP_STEP) + 1));
          } else {
            go(s);
          }
        }
      } else if (s.phase === 'racing' || s.phase === 'finished') {
        s.raceTime += dt;
        if (s.lightsHeld && s.raceTime >= LIGHTS_GREEN) {
          setStartLights(0);
          s.lightsHeld = false;
        }
        for (let i = 0; i < s.rivals.length; i++) {
          const r = s.rivals[i];
          driveRival(r, dt, deps.world, { hold: r.finishedAt !== null, playerDist: s.pDist, time: s.raceTime, others: vehicles });
          if (r.finishedAt === null && r.dist >= s.raceLen) r.finishedAt = s.raceTime;
        }

        if (s.phase === 'racing') {
          const ev = s.tracker.update(dt, s.mine.x, s.mine.z);
          if (ev === 'lap' && !s.closed) s.crossedFinish = true;
          if (ev === 'gate') opts.onEvent?.({ type: 'gate', passed: s.tracker.passed, t: s.raceTime });
          const spot = track.locate(s.mine.x, s.mine.z, 60, s.pHint);
          if (spot) {
            let d = spot.s - s.lastS;
            if (s.closed) {
              if (d < -L / 2) d += L;
              else if (d > L / 2) d -= L;
            }
            s.pDist += d;
            s.lastS = spot.s;
            s.pHint = spot.i;
          }
          s.outT = seated(s) ? 0 : s.outT + dt;

          if (s.mine.exploded || s.mine.sunk) {
            abandon(s, 'Race abandoned! Back to the grid.');
          } else if (s.outT >= OUT_LIMIT) {
            abandon(s, 'Race abandoned! Back to the grid.');
          } else {
            taunts(s);
            if (s.closed ? s.tracker.laps >= obj.laps : s.crossedFinish) {
              s.pFinishedAt = s.raceTime;
              finishPlayer(s);
            } else if (!opts.anyPlace && rivalsFinished(s) >= obj.mustPlace) {
              failRace(s, `Out of the places. You need ${need(s)} — back to the grid!`);
            }
          }
        } else if (s.raceTime >= s.failAt) {
          reset(s);
        }
      }
      if (opts.onTick && (s.phase === 'countdown' || s.phase === 'racing' || s.phase === 'finished')) {
        opts.onTick({ phase: s.phase, t: s.raceTime, dist: s.pDist, x: s.mine.x, y: s.mine.y, z: s.mine.z, yaw: s.mine.yaw, place: place(s).p });
      }
      updateGateMark(s);
      drawHud(s);
    },
    onCracked() {},
    blips: (): Blip[] => {
      if (s.phase === 'done') return [];
      if (s.phase === 'travel' || s.phase === 'countdown') {
        return [{ x: s.myGrid.x, z: s.myGrid.z, color: MARK_COLOR, quest: obj.hint }];
      }
      if (s.phase === 'finished') return [];
      const G = track.gates();
      const gate = G[s.tracker.next < 0 ? 0 : s.tracker.next % G.length];
      return [{ x: gate.x, z: gate.z, color: MARK_COLOR, quest: obj.hint }];
    },
    cracked: () => [],
    cleanup() {
      for (const r of s.rivals) removeRival(deps.scene, vehicles, r);
      deps.scene.remove(s.ring);
      s.ring.geometry.dispose();
      (s.ring.material as THREE.Material).dispose();
      s.hud.remove();
      if (obj.closedRoad) deps.traffic?.setKeepOut?.(null);
      if (obj.night && s.oldMode) deps.atmosphere?.setMode(s.oldMode);
      for (const c of s.cones) deps.scene.remove(c);
      if (s.gateMark) {
        deps.scene.remove(s.gateMark);
        s.gateMark.geometry.dispose();
        (s.gateMark.material as THREE.Material).dispose();
      }
      setRaceActive(false);
      // The race vehicle stays in the world for the player; traffic may take it once it is no longer quest-owned.
      s.mine.questOwned = false;
    },
  };
}
