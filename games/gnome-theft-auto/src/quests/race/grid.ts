// Race grid: the start slots, placing the cars and cones, the start lights, GO, restart and abandon. moved verbatim from
// objectivesRace.ts (epic 8).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab } from '@lawn/prefabs';
import type { Vehicle } from '../../types';
import { createVehicle, repairVehicle, syncVehicleMesh } from '../../vehicle/vehicles';
import { placeOnGround } from '../../terrain/terrainMesh';
import type { Track } from '../../raceTrack/trackDef';
import { resetRival, spawnRival } from '../../raceTrack/raceAi';
import type { Rival } from '../../raceTrack/raceAi';
import { setRaceActive, setStartLights } from '../../raceTrack/state';
import type { QuestDeps } from '../types';
import type { RaceGrid, RaceObj, RaceRunOpts, RaceRunState } from './state';
import { keepOutZones } from './laps';
import { makeHud } from './results';

export function gridSpot(track: Track, slot: number) {
  const g = track.gridSlot(slot);
  return track.locate(g.x, g.z, 20);
}

export function slotS(track: Track, slot: number): number {
  return gridSpot(track, slot)?.s ?? track.wrapS(track.startS() - 8);
}

function makeRing(scene: THREE.Scene, x: number, z: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(2.5, 3, 36);
  const mat = flatLayer(
    new THREE.MeshBasicMaterial({ color: 0xff7a00, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }),
    LAYER.marker,
  );
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  placeOnGround(m, x, z, 0.08, true);
  scene.add(m);
  return m;
}

/** Places the cones, the gate marker, the race car (seated if the host asks) and the rivals on the grid, and the ring. */
export function placeGrid(
  obj: RaceObj,
  deps: QuestDeps,
  opts: RaceRunOpts,
  track: Track,
  base: number,
  myGrid: RaceGrid,
  vehicles: NonNullable<QuestDeps['vehicles']>,
): Pick<RaceRunState, 'cones' | 'gateMark' | 'mine' | 'rivals' | 'ring' | 'hud'> {
  const cones: THREE.Object3D[] = [];
  if (obj.closedRoad) {
    for (const g of track.gates()) {
      for (const sgn of [1, -1]) {
        const c = buildPrefab('site-cone');
        placeOnGround(c, g.x + sgn * g.nx * (g.half + 0.5), g.z + sgn * g.nz * (g.half + 0.5), 0, false);
        deps.scene.add(c);
        cones.push(c);
      }
    }
  }
  let gateMark: THREE.Mesh | null = null;
  if (track.def.relief === 'none') {
    gateMark = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(2, track.gates()[0]?.half ?? 6), 0.25, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff7a00, transparent: true, opacity: 0.7 }),
    );
    gateMark.visible = false;
    deps.scene.add(gateMark);
  }

  setRaceActive(true);
  const mine: Vehicle = createVehicle(deps.scene, obj.vehicle, myGrid.x, myGrid.z, myGrid.yaw, obj.tint);
  mine.questOwned = true;
  vehicles.push(mine);
  opts.seat?.(mine);

  const rivals: Rival[] = obj.rivals.map((def, i) => {
    const r = spawnRival(deps.scene, vehicles, def, obj.vehicle, i, track);
    resetRival(r, i);
    r.dist = slotS(track, i) - base;
    r.finishedAt = null;
    r.hint = gridSpot(track, i)?.i ?? -1;
    return r;
  });

  const ring = makeRing(deps.scene, myGrid.x, myGrid.z);
  const hud = makeHud();
  return { cones, gateMark, mine, rivals, ring, hud };
}

export function seated(s: RaceRunState): boolean {
  return s.deps.player?.vehicle === s.mine;
}

export function holdPlayer(s: RaceRunState): void {
  s.mine.x = s.myGrid.x;
  s.mine.z = s.myGrid.z;
  s.mine.yaw = s.myGrid.yaw;
  s.mine.speed = 0;
  s.mine.vy = 0;
  syncVehicleMesh(s.mine, 0);
}

export function toTravel(s: RaceRunState): void {
  s.phase = 'travel';
  s.cdT = 0;
  setStartLights(0);
}

export function go(s: RaceRunState): void {
  s.phase = 'racing';
  s.raceTime = 0;
  s.outT = 0;
  s.lightsHeld = true;
  setStartLights(-1);
  s.deps.play('whistle');
  if (s.obj.closedRoad) s.deps.traffic?.setKeepOut?.(keepOutZones(s.track));
  s.opts.onEvent?.({ type: 'go' });
  s.prevAhead = s.rivals.map((r) => r.dist > s.pDist);
}

export function reset(s: RaceRunState): void {
  s.rivals.forEach((r, i) => {
    resetRival(r, i);
    r.dist = slotS(s.track, i) - s.base;
    r.finishedAt = null;
    r.hint = gridSpot(s.track, i)?.i ?? -1;
  });
  repairVehicle(s.mine);
  // Repair does not clear a wreck or a sinking; a restart puts the car back on the grid running.
  s.mine.exploded = false;
  s.mine.sunk = false;
  s.mine.sunkT = 0;
  holdPlayer(s);
  s.tracker.reset();
  s.crossedFinish = false;
  s.pDist = slotS(s.track, s.playerSlot) - s.base;
  s.lastS = slotS(s.track, s.playerSlot);
  s.pHint = gridSpot(s.track, s.playerSlot)?.i ?? -1;
  s.pFinishedAt = null;
  s.raceTime = 0;
  s.outT = 0;
  s.lightsHeld = false;
  s.prevAhead = [];
  setStartLights(0);
  if (s.obj.closedRoad) s.deps.traffic?.setKeepOut?.(null);
  s.opts.seat?.(s.mine);
  if (seated(s)) {
    s.phase = 'countdown';
    s.cdT = 0;
  } else {
    s.phase = 'travel';
  }
}

export function abandon(s: RaceRunState, msg: string): void {
  s.say(msg);
  if (s.opts.endOnAbandon) {
    if (s.obj.closedRoad) s.deps.traffic?.setKeepOut?.(null);
    setStartLights(0);
    s.opts.onEvent?.({ type: 'abandon', why: msg });
    s.phase = 'done';
    s.changed();
    return;
  }
  reset(s);
}
