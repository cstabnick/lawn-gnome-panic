// E25 Gnomazon job runtime: clock in at a packing station on the FC-1 floor, pack against the quota, get paid.
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { play2d } from '../../sound/bus';
import { enterInterior } from '../../interiors/runtime';
import { interiorToWorld } from '../../interiors';
import { WORK_ACHIEVEMENTS, WORK_JOBS, QUOTA_BONUS, workTitle } from '../../jobs/workDefs';
import { finishShift, workLevel } from '../shift';
import { registerJobs3Sounds } from '../sounds3';
import type { WorkDeps, WorkJobRuntime } from '../types';
import { KIPPY_LINES, quotaFor } from './orders';
import { openPackStation } from './packUi';
import { GNOMAZON, GNOMAZON_FLOOR_ID, GNOMAZON_START_EVENT, type PackSession, type ShiftResult } from './types';
import { buildWarehouseOutside, warehouseDoor } from './warehouse';
import { flag } from '../../core/flags';

const pick = (a: readonly string[]): string => a[Math.floor(Math.random() * a.length)] ?? '';

export function installGnomazon(deps: WorkDeps): WorkJobRuntime {
  registerJobs3Sounds();

  let session: PackSession | null = null;
  let built = false;
  // The order tote: slides along the conveyor toward station 1 when a new order comes up.
  let tote: THREE.Object3D | null = null;
  let toteT = 1;
  const TOTE_FROM = 9.4;
  const TOTE_TO = 3.0;
  const TOTE_Z = -2.6;
  const TOTE_Y = 0.9;
  const TOTE_S = 1.2;

  function toteAt(f: number): void {
    if (!tote) return;
    const [wx, wz] = interiorToWorld(GNOMAZON_FLOOR_ID, TOTE_FROM + (TOTE_TO - TOTE_FROM) * f, TOTE_Z);
    tote.position.set(wx, TOTE_Y, wz);
  }
  function newTote(): void {
    if (!getPrefab('gnomazon-tote')) return;
    if (!tote) {
      tote = buildPrefab('gnomazon-tote', { scale: TOTE_S });
      tote.rotation.y = Math.PI / 2;
      deps.scene.add(tote);
    }
    toteT = 0;
    toteAt(0);
  }
  function dropTote(): void {
    if (tote) deps.scene.remove(tote);
    tote = null;
  }

  function onEnd(r: ShiftResult): void {
    deps.showroom(null);
    dropTote();
    const n = r.parcels.length;
    const met = n > 0 && n >= r.quota;
    const rightSized = r.parcels.filter((p) => p.rightBox).length;
    if (met) play2d('quota-fanfare');
    finishShift(deps, 'gnomazon', {
      units: r.parcels.map((p) => ({ stars: p.stars })),
      extra: { parcels: n, rightSized },
      bonus: met ? QUOTA_BONUS : 0,
      bonusNote: met ? 'Quota bonus' : undefined,
      quote: 'Kippy: "' + pick(met ? KIPPY_LINES.quota : KIPPY_LINES.end) + '"',
    });
    if (n > 0) deps.increment(WORK_ACHIEVEMENTS.fulfilled, n);
    if (met && rightSized === n) deps.unlock(WORK_ACHIEVEMENTS.beatTheBot);
    if (r.idle) deps.unlock(WORK_ACHIEVEMENTS.timeOffTask);
  }

  function start(): void {
    if (session?.isOpen()) return;
    const reason = deps.blocked();
    if (reason) {
      deps.hud.toast(reason);
      return;
    }
    const level = workLevel('gnomazon');
    // A fixed camera behind station 1, looking north over the conveyor and the other stations.
    const [cx, cz] = interiorToWorld(GNOMAZON_FLOOR_ID, 4.6, -1.6);
    deps.showroom({ x: cx, y: 0.9, z: cz, radius: 4, fixedYaw: Math.PI, fixedPitch: 0.5, distance: 9 });
    session = openPackStation(deps.ui, {
      level,
      title: workTitle('gnomazon', level),
      seed: Date.now() & 0xffff,
      quota: quotaFor(level),
      shiftS: GNOMAZON.shiftS,
      kippy: (l) => {
        void l; // the panel shows Kippy's line itself; only the chime plays here
        play2d('kippy-chime');
      },
      onOrder: newTote,
      onParcel: (s) => {
        play2d('tape-screech');
        play2d(s.stars >= 3 ? 'scanner-beep' : 'kippy-error');
        play2d('box-thud');
      },
      onEnd,
    });
  }

  window.addEventListener(GNOMAZON_START_EVENT, start);

  // Dev hook: ?gnomazonshift walks onto the FC-1 floor, then starts a shift (screenshots and smoke tests).
  if (flag('gnomazonshift', { doc: 'Dev hook: walk onto the FC-1 floor and start a shift (screenshots, smoke tests).', kind: 'dev' }) !== null) {
    setTimeout(() => {
      enterInterior(GNOMAZON_FLOOR_ID);
      setTimeout(start, 2000);
    }, 1500);
  }

  const def = WORK_JOBS.gnomazon;
  return {
    update(dt) {
      if (!built) {
        built = true;
        buildWarehouseOutside(deps.scene, deps.world);
      }
      if (!session) return;
      if (tote && toteT < 1) { toteT = Math.min(1, toteT + dt / 0.9); toteAt(toteT); }
      session.update(dt);
      if (!session.isOpen()) { session = null; deps.showroom(null); dropTote(); }
    },
    isOpen: () => !!session?.isOpen(),
    blips() {
      const d = warehouseDoor();
      return [{ x: d.x, z: d.z, color: def.color, label: '📦 Gnomazon FC-1 (associate)', kind: 'shop' }];
    },
  };
}
