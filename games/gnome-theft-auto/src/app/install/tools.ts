// Dev tools (epic 4 wave D, app/install/*): the Save Trainer's openers, the quest sim bot under ?questsim, and the ?debug
// test hook. Moved verbatim out of app.ts; installed after the first frame is scheduled, as before.
import { installTrainer } from '../../trainer/install';
import { installDebugApi } from '../debugApi';
import type { GameCtx } from '../ctx';
import type { HudRoute } from '../../types';
import type * as THREE from 'three';

export function installTools(ctx: GameCtx, frame: { aim: THREE.Vector3; muzzle: THREE.Vector3; route(): HudRoute | null }): void {
  const { ui, scene, camera, world, player, vehicles, hud, economy, watch, weapons, quests, fleet, critters, hunting, npcs, lockup, atmosphere, cutscene, emote, introTour, tracker } = ctx;
  const { getIn, getOut } = ctx.entry;
  const { aim, muzzle } = frame;
  // Save Trainer (src/trainer/): F9 or `, Options > Save Trainer, the 🛠 button under ?debug. Lazy: nothing loads until opened.
  const trainerCtx = {
    ui, scene, camera, world, player, vehicles, hud, economy, watch, weapons, quests, fleet, critters, hunting, npcs, lockup,
    atmosphere, cutscene, emote, introActive: () => introTour.active, isAchievementUnlocked: (id: string) => tracker.isUnlocked(id),
  };
  installTrainer(trainerCtx);
  // Quest sim bot (src/questSim/, docs/roadmaps/gta-quest-sim.md): ?questsim[=<quest id>] mounts window.__questSim (lazy).
  if (new URLSearchParams(location.search).has('questsim')) void import('../../questSim/browser').then((m) => m.mountQuestSim(trainerCtx));

  // Test hook for scripted checks and demos: ?debug exposes the live objects (app/debugApi.ts).
  if (new URLSearchParams(location.search).has('debug')) {
    installDebugApi(ctx, { aim, muzzle, route: frame.route, getIn, getOut });
  }
}
