// The 'activities' phase (epic 4 wave C): the jobs, workplaces, sports and world-change runtimes, registered in the order
// app.ts frameBody called them under section('jobs'). Adapters only: each calls the runtime exactly as the frame did.
// appWiring.test.ts reads the `.update(` calls of this file in place of the frame's `modules.run('activities', ...)`.
import type { GameCtx } from '../ctx';
import type { Registry } from '../module';

export function registerActivities(reg: Registry, ctx: GameCtx): void {
  const { jobs, tubing, coast, winter, golf, court, skate, rootwell, countryside, glenLife, dewdrop, worldChanges, stageSets, hobbyIntros } = ctx;
  const phase = 'activities';
  reg.register({ id: 'jobs', phase, update: (f) => jobs.update(f.dt) });
  reg.register({ id: 'workplaces', phase, update: (f) => ctx.workplaces?.update(f.dt) });
  reg.register({ id: 'tubing', phase, update: (f) => tubing.update(f.dt) });
  reg.register({ id: 'coast', phase, update: (f) => coast.update(f.dt) });
  reg.register({ id: 'winter', phase, update: (f) => winter.update(f.dt) });
  reg.register({ id: 'golf', phase, update: (f) => golf.update(f.dt, f.rawInput) });
  reg.register({ id: 'court', phase, update: (f) => court.update(f.dt, f.rawInput) });
  reg.register({ id: 'skate', phase, update: (f) => skate.update(f.dt, f.rawInput) });
  reg.register({ id: 'rootwell', phase, update: (f) => rootwell.update(f.dt) });
  reg.register({ id: 'countryside', phase, update: (f) => countryside.update(f.dt) });
  reg.register({ id: 'glenLife', phase, update: (f) => glenLife.update?.(f.dt, performance.now() / 1000) });
  reg.register({ id: 'societies', phase, update: (f) => ctx.societies?.update(f.dt) });
  reg.register({ id: 'dewdrop', phase, update: (f) => dewdrop.update(f.dt) });
  reg.register({ id: 'worldChanges', phase, update: (f) => worldChanges.update(f.dt) });
  reg.register({ id: 'stageSets', phase, update: (f) => stageSets.update(f.dt) });
  reg.register({ id: 'hobbyIntros', phase, update: (f) => hobbyIntros.update(f.dt) });
}
