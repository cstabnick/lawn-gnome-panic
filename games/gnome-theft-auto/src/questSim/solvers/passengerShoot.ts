// Quest sim solver for 'passenger-shoot' (S1): the bot rides in seat 1 (the runner seats it), and every so often "shoots"
// the nearest chaser in range the way a bullet kills a car (wrecked, app.ts blowUp). The ride drives itself.
import type { Vehicle } from '../../types';
import type { Finding, Solver } from '../types';
import { SimFail } from '../types';
import { runUntil, stepDone, waitFor } from '../util';

export const passengerShootSolver: Solver<'passenger-shoot'> = {
  kind: 'passenger-shoot',
  async solve(obj, ctx, opts) {
    // The runner puts the player in seat 1 on its first update.
    await waitFor(ctx, () => ctx.player.vehicle !== null && ctx.player.seat > 0, 5);
    if (!ctx.player.vehicle || ctx.player.seat < 1) throw new SimFail('bug', `passenger-shoot: the player was not seated as a passenger in ${obj.driverName}'s ride`);
    ctx.drive(null);
    let sinceShot = 0;
    await runUntil(ctx, { questId: opts.questId, step: opts.step, budget: opts.budget, what: 'passenger-shoot' }, async () => {
      sinceShot += 1 / 30;
      if (sinceShot < 1.2) return; // a believable rate of fire
      const me = ctx.player.vehicle;
      if (!me) return;
      let best: Vehicle | null = null;
      let bd = obj.range;
      for (const v of ctx.vehicles) {
        if (v === me || v.kind !== obj.chaserKind || !v.questOwned || v.exploded || v.driver !== 'npc') continue;
        const d = Math.hypot(v.x - me.x, v.z - me.z);
        if (d < bd) { bd = d; best = v; }
      }
      if (!best) return;
      sinceShot = 0;
      best.hp = 0;
      best.exploded = true;
      ctx.log(`passenger-shoot: wrecked a chaser ${bd.toFixed(0)} m behind`);
    });
    if (!stepDone(ctx, opts.questId, opts.step)) throw new SimFail('bug', 'passenger-shoot: the chase never ended');
  },
  check(obj, world, questId, step) {
    const out: Finding[] = [];
    const pts: [string, number, number][] = [['start', obj.start[0], obj.start[1]], ...obj.route.map((r, i): [string, number, number] => [`route ${i}`, r[0], r[1]])];
    if (obj.endAt) pts.push(['endAt', obj.endAt[0], obj.endAt[1]]);
    for (const [name, x, z] of pts) {
      if (Math.abs(x) <= world.half && Math.abs(z) <= world.half) continue;
      out.push({ questId, step, check: 'spot-off-world', class: 'content', detail: `${name} (${x.toFixed(1)}, ${z.toFixed(1)}) is outside the world (half ${world.half})` });
    }
    return out;
  },
};
