// Idle pedestrians: stand, look up at flyovers, then walk again. Moved verbatim from npcs.ts (epic 7).
import { heightAt } from '../../terrain/terrain';
import { yawToward } from '../../anim/persona';
import type { Npc, Vehicle, World } from '../../types';
import { pickTarget, resetStuck, startWalkStyle, type Aux, type NpcState } from '../npcState';

/** A flying vehicle closer than this (m, sideways) and higher than FLYOVER_UP over a standing gnome makes it look up. */
const FLYOVER_R = 30;
const FLYOVER_UP = 5;

/** The idle branch of tick() (any state that is not flee, walk or hostile). */
export function tickIdle(s: NpcState, n: Npc, a: Aux, dt: number, world: World, crowded: boolean, vehicles: Vehicle[]): void {
  // (a pair keeps its spot however close the partner stands)
  if (crowded && a.idle > 0.35 && !a.anim.current?.pair) a.idle = 0.35;
  a.idle -= dt;
  // A helicopter or plane overhead: look up (and sometimes wave at a plane). Checked about once a second.
  a.lookT -= dt;
  if (a.lookT <= 0 && !a.anim.current?.pair) {
    a.lookT = 1 + Math.random();
    for (const v of vehicles) {
      if (!v.spec.flies || Math.hypot(v.x - n.x, v.z - n.z) > FLYOVER_R || v.y - heightAt(n.x, n.z) < FLYOVER_UP) continue;
      n.yaw = yawToward(n.x, n.z, v.x, v.z);
      a.anim.play(v.spec.fixedWing && Math.random() < 0.5 ? 'wave-banner-plane' : 'look-up-flyover', { loop: false });
      a.idle = Math.max(a.idle, 3);
      a.lookT = 20;
      break;
    }
  }
  if (a.idle <= 0) {
    pickTarget(n, world, s.list);
    n.state = 'walk';
    startWalkStyle(n, a);
    resetStuck(n, a);
  }
}
