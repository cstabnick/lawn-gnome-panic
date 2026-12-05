// The one fixed step (1/60 s). Pure: no three.js, no DOM. Order matters; each rule module owns its part.
import type { Bus } from '../events';
import type { InputState, Sim, Terrain } from '../types';
import { DROP_FALL_H } from '../config';
import { stepEnv } from './weather';
import { stepSoak, stepWetness } from './wet';
import { stepMove } from './move';
import { stepBalance } from './balance';
import { fallIntoWater, startFall, stepFallModes, stepLoose } from './fall';
import { eatFood, stepStamina } from './stamina';
import { stepClimb } from './climb';
import { stepBuild } from './build';
import { doInteract, doSetDown, promptFor } from './interact';
import { stepNpcs } from './npcs';
import { wearOnUse } from './pieces';
import { loadRatio } from './load';

export function stepWorld(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void {
  if (sim.paused) return;
  sim.t += dt;
  const c = sim.carrier;
  const chips0 = c.chips;

  const ch = stepEnv(sim, t, dt);
  if (ch.phase) bus.emit('dayPhase', { phase: ch.phase });
  if (ch.spell) bus.emit('weather', { spell: ch.spell });
  if (ch.gustWarn) bus.emit('gustWarn', { strength: sim.world.weather.wind[1] });
  stepWetness(sim.world, sim.env, t, sim.t, dt);

  c.lean = input.lean;
  c.brace = input.brace;
  c.hurry = input.hurry;
  c.modeT += dt;

  if (c.mode === 'fall' || c.mode === 'getup') {
    stepFallModes(c, dt);
    stepStamina(sim, null, dt);
  } else if (c.mode === 'climb' || c.mode === 'zip' || c.mode === 'haul') {
    stepClimb(sim, t, input, dt, bus);
    stepStamina(sim, null, dt);
  } else if (c.mode === 'walk' || c.mode === 'stepup' || c.mode === 'stumble') {
    const frozen = sim.build.progress >= 0;
    const m = stepMove(sim, t, frozen ? { ...input, move: [0, 0] } : input, dt);
    if (m.enteredDeep) {
      const spilled = fallIntoWater(sim, t);
      bus.emit('splash', { x: c.pos[0], z: c.pos[2], size: 1 });
      bus.emit('fell', { fromHeight: 0, spilled });
    } else if (m.drop >= DROP_FALL_H) {
      const spilled = startFall(sim, t, m.drop);
      bus.emit('fell', { fromHeight: m.drop, spilled });
    } else {
      const out = stepBalance(sim, m, input, dt);
      if (out === 'stumbled') bus.emit('stumbled', {});
      if (out === 'fell') {
        const spilled = startFall(sim, t, 0);
        bus.emit('fell', { fromHeight: 0, spilled });
      }
    }
    const pid = m.surface.pieceId;
    if (pid !== sim.onPiece) {
      sim.onPiece = pid;
      const p = pid ? sim.world.pieces.find((q) => q.id === pid) : undefined;
      if (p) {
        wearOnUse(p, loadRatio(c.hod, c.oilcloth));
        bus.emit('pieceUsed', { pieceId: p.id, by: 'me' });
      }
    }
    stepStamina(sim, m, dt);
    stepSoak(c, sim.env, m.surface.depth, dt);
  } else {
    stepStamina(sim, null, dt); // sit, rest
  }
  if (c.chips > chips0) bus.emit('chipped', { chips: c.chips });

  stepLoose(sim, t, dt);
  stepBuild(sim, t, input, dt, bus);
  if (input.interact > sim.ack.interact) {
    sim.ack.interact = input.interact;
    doInteract(sim, t, bus);
  }
  if (input.setDown > sim.ack.setDown) {
    sim.ack.setDown = input.setDown;
    doSetDown(sim, t, bus);
  }
  if (input.eat > sim.ack.eat) {
    sim.ack.eat = input.eat;
    eatFood(c);
  }
  stepNpcs(sim, t, dt, bus);
  sim.prompt = promptFor(sim, t);
}
