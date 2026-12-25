// Fleeing pedestrians: run directly away from the source, then walk again. Moved verbatim from npcs.ts (epic 7).
import { PEDESTRIANS } from '../../config';
import type { Npc, World } from '../../types';
import { clearHandsUp } from '../gnomes';
import { moveAlong, pickTarget, resetStuck, startWalkStyle, type Aux, type Motion, type NpcState } from '../npcState';

/** The flee branch of tick(): runs, or calms down into a walk. Reports the motion in `m`. */
export function tickFlee(s: NpcState, n: Npc, a: Aux, dt: number, world: World, m: Motion): void {
  n.fleeTime -= dt;
  if (n.fleeTime <= 0) {
    n.state = 'walk';
    a.turn = 0;
    a.panic = false;
    startWalkStyle(n, a);
    clearHandsUp(n.model);
    pickTarget(n, world, s.list);
    resetStuck(n, a);
  } else {
    // Run directly away from the source, with a sideways wobble.
    const away = Math.atan2(n.x - n.fromX, n.z - n.fromZ);
    const heading = away + a.turn + Math.sin(a.clock * 3) * 0.3;
    const blocked = moveAlong(n, world, dt, heading, PEDESTRIANS.fleeSpeed);
    if (blocked && a.turn === 0) a.turn = (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 2);
    m.moving = true;
    m.speed = PEDESTRIANS.fleeSpeed;
  }
}
