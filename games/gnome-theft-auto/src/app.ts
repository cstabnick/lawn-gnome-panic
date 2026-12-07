// Gnome Theft Auto: wiring only. The installers (app/install/*) build every subsystem into one GameCtx (app/ctx.ts), in
// the order and with the loading breaths the game always had; the frame (app/frame/*) runs their steps in a fixed order.
// Contracts: types.ts. Plan and history: docs/roadmaps/gta-refactor-review.md, docs/roadmaps/gta-refactor/4-gamectx.md.
// First: every module this game had evaluated by app.ts's own imports, in that order (interior pockets, registries).
import './app/importOrder';
import { mark as markLoadTime } from '@lawn/profiler';
import { reportCrash } from './engine/crashReport';
import { loadingBreath } from './loading/loader';
import { createBootCtx, createPlayState, type GameCtx } from './app/ctx';
import { installBoot } from './app/install/boot';
import { installWorld } from './app/install/world';
import { installRender } from './app/install/render';
import { installPlayer } from './app/install/player';
import { installLife } from './app/install/life';
import { installShops } from './app/install/shops';
import { installStory } from './app/install/story';
import { installFleet } from './app/install/fleet';
import { installEconomy } from './app/install/economy';
import { installOnlineFreeRoam } from './app/install/online';
import { installHomes } from './app/install/homes';
import { installActivities } from './app/install/activities';
import { installStart } from './app/install/start';
import { installTools } from './app/install/tools';
import { createFrameLoop } from './app/frame/loop';

// The mutable state the lifted blocks share (app/ctx.ts PlayState): made first, before any closure reads it.
const ctx = createBootCtx(createPlayState());
const boot = installBoot(ctx);
await loadingBreath();
const world = await installWorld(ctx);
await loadingBreath();
const render = installRender(ctx);
const core = installPlayer(ctx);
const life = installLife(ctx);
await loadingBreath();
const shops = installShops(ctx);
const story = installStory(ctx);
const fleet = installFleet(ctx);
await loadingBreath();
const economy = installEconomy(ctx);
const online = installOnlineFreeRoam(ctx);
const homes = installHomes(ctx);
const activities = installActivities(ctx);
await loadingBreath();

// Every GameCtx field is provided by exactly the installers above (a missing one is a compile error naming it).
type Provided = typeof boot & typeof world & typeof render & typeof core & typeof life & typeof shops & typeof story
  & typeof fleet & typeof economy & typeof online & typeof homes & typeof activities;
type Missing = Exclude<keyof GameCtx, keyof Provided | 'st' | 'onlineSync' | 'cityHub' | 'homeRuntime' | 'workplaces' | 'societies'>;
const complete: [Missing] extends [never] ? 'complete' : Missing = 'complete';
void complete;

// ---- Frame loop (app/frame/*) --------------------------------------------------------------------------------------
const steps = createFrameLoop(ctx, () => requestAnimationFrame(frame));
/** One frame. A throw inside it is reported (crashReport.ts) and the loop goes on, instead of freezing the game. */
function frame(now: number): void {
  try {
    frameBody(now);
  } catch (e) {
    reportCrash(e, 'frame');
    requestAnimationFrame(frame);
  }
}
function frameBody(now: number): void {
  const t = steps.input.begin(now); // wiring: app/frame/input.ts
  if (!t) return;
  const prompts = steps.interact.step(t); // wiring: app/frame/interact.ts
  const moved = steps.move.step(t, prompts);
  const sim = steps.simulate.step(t, moved); // wiring: app/frame/simulate.ts
  steps.camera.step(t, moved, prompts, sim); // wiring: app/frame/camera.ts
  steps.hudState.step(t, moved, prompts, sim); // wiring: app/frame/hudState.ts
  steps.present(moved.simX, moved.simZ);
}

installStart(ctx);
// Compile every material's shader now, off-screen ones included, so the first look at a new area does not stall.
// compileAsync lets the browser link programs in parallel and keeps the loading screen answering taps meanwhile (HB1).
await loadingBreath();
const warmT0 = performance.now();
try {
  await ctx.renderer.compileAsync(ctx.scene, ctx.camera);
} catch {
  ctx.renderer.compile(ctx.scene, ctx.camera);
}
markLoadTime('shader warm-up', performance.now() - warmT0);
requestAnimationFrame(frame);
installTools(ctx, steps);
