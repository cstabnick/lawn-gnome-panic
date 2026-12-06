// Story beats: job taken, delivered, rest and new day, story pieces (docs/roadmaps/homeward-gnome/E1-areas.md R19).
import { DAY_LEN } from '../config';
import type { JobId, Piece, Sim, Terrain, WorldState } from '../types';
import type { Bus, DeliveryReport } from '../events';
import { restCarrier } from './stamina';
import { weatherDay } from './pieces';
import { initEnv, scriptSpell, spellsForDay, windForDay } from './weather';

/** Story pieces due on a given day: Spillford's own bridge, the morning after a full d2. */
export function slicePieces(world: WorldState): Piece[] {
  const due = world.story.spillfordBridge;
  if (due === undefined || world.day < due) return [];
  if (world.pieces.some((p) => p.id === 'spillford-bridge')) return [];
  return [{
    id: 'spillford-bridge', kind: 'plankBridge', loc: 'spillford',
    a: [-3.5, 0, 8], b: [1.5, 0, 8], rot: Math.PI / 2,
    wear: 80, builtDay: world.day, by: { id: 'spillford', name: 'Spillford' }, origin: 'shared', tips: 0,
  }];
}

export function onJobTaken(sim: Sim, id: JobId, bus: Bus): void {
  const w = sim.world;
  if (w.day !== 1) return;
  if (id === 'd2' && !w.story.d2Rain) {
    // Rain starts as D2 begins, for four in-game minutes.
    w.story.d2Rain = 1;
    scriptSpell(w, 'rain', w.clock, 240);
  } else if (id === 'd5') {
    // The rest of day 1 is clear, with a crosswind from the Soaks at the Saddle.
    scriptSpell(w, 'clear', w.clock, DAY_LEN - w.clock);
    w.weather.wind = [Math.PI / 2, 0.55];
    sim.env = initEnv(w);
    bus.emit('say', { who: 'comfrey', key: 'comfrey.wind' });
  }
}

export function onDelivered(sim: Sim, r: DeliveryReport, _bus: Bus): void {
  if (r.jobId === 'd2' && r.delivered === r.expected) {
    sim.world.story.spillfordBridge = sim.world.day + 1;
  }
}

export function restAndNewDay(sim: Sim, t: Terrain, bus: Bus): void {
  const w = sim.world;
  restCarrier(sim.carrier);
  const rainy = w.weather.spells.some((s) => s.kind === 'rain' || s.kind === 'drizzle');
  weatherDay(w, rainy);
  w.day += 1;
  w.clock = 0;
  w.weather.spells = spellsForDay(w.seed, w.day);
  w.weather.wind = windForDay(w.seed, w.day);
  sim.env = initEnv(w);
  const added = slicePieces(w);
  for (const p of added) {
    p.a[1] = t.heightAt(p.a[0], p.a[2]);
    if (p.b) p.b[1] = t.heightAt(p.b[0], p.b[2]);
    w.pieces.push(p);
  }
  if (added.length > 0) bus.emit('say', { who: 'sorrel', key: 'd2.bridge' });
  sim.carrier.mode = 'walk';
  bus.emit('rested', { day: w.day });
}
