// Quest run machine: start, step, finish, retry and abandon the active quest's objective. Moved verbatim from quests.ts (epic 8, 8B).
import { SCENES } from '../cutscene/scenes';
import { hoaCap, hoaPolicyFor } from './hoaPolicy';
import { beatsDone } from './pacing';
import { recoverVehicleNear } from './questPins';
import { storeSaves } from './questSaves';
import type { ChoiceOption, ObjectiveDef, QuestDef, QuestSave } from './types';
import { commit } from './questsState';
import type { RunHost, RunState } from './questsState';

const quest = (h: RunHost, id: string): QuestDef | undefined => h.questList.find((q) => q.id === id);

/** The option a finished quest's 'choice' objective picked (save.ending), or undefined. */
export function chosenOption(q: QuestDef, save: QuestSave): ChoiceOption | undefined {
  const choice = q.objectives.find((o): o is Extract<ObjectiveDef, { kind: 'choice' }> => o.kind === 'choice');
  if (!choice || !save.ending) return undefined;
  return save.ending === 'B' ? choice.optionB : choice.optionA;
}

/** Pushes the active objective's lines to the HUD tracker. */
export function refreshTracker(s: RunState, h: RunHost): void {
  const q = s.activeId ? quest(h, s.activeId) : null;
  if (!q || !s.run) return;
  const lines = s.run.lines();
  s.lastLines = lines.join('|');
  h.deps.hud.setObjective({ title: q.title, lines, demo: !!q.demo });
}

export function startStep(s: RunState, h: RunHost, q: QuestDef): void {
  const { deps } = h;
  s.run?.cleanup();
  const save = h.saves[q.id];
  const obj = q.objectives[save.step];
  s.run = h.startObjective(
    obj,
    save,
    () => {
      commit(h);
      refreshTracker(s, h);
      stepCheck(s, h, q);
    },
    (t) => deps.hud.toast(t, 3200),
  );
  // The active objective's disguise (null when it wears none): it replaces the last step's.
  deps.wear?.(obj.wear ?? null);
  // E23 L101: each step saves a checkpoint (a resumed save keeps its own) and applies its Hat Watch policy.
  const p = deps.player;
  if (p && save.checkpoint?.step !== save.step) {
    save.checkpoint = { step: save.step, x: p.x, z: p.z, yaw: p.yaw };
    storeSaves(h.saves);
    h.refreshPacing();
  }
  deps.watch?.setCap?.(hoaCap(hoaPolicyFor(q, save.step)));
  refreshTracker(s, h);
}

/** E23 L101: put the step back at its checkpoint (player, ride, watch), keeping the crack progress. */
export function doRetry(s: RunState, h: RunHost): void {
  const { deps } = h;
  if (!s.activeId) return;
  const q = quest(h, s.activeId);
  const save = h.saves[s.activeId];
  if (!q || !save) return;
  s.retryIn = 0;
  s.run?.cleanup();
  s.run = null;
  // The failed step's disguise comes off; startStep puts it back on for the restarted step.
  deps.wear?.(null);
  const p = deps.player;
  if (p?.vehicle) {
    const v = p.vehicle;
    p.exit();
    v.driver = 'none';
  }
  // The runner may have removed its own vehicle (the one the player rode): forget it before recovering the ride.
  if (deps.vehicles) h.pins.prune(deps.vehicles);
  const cp = save.checkpoint ?? (p ? { step: save.step, x: p.x, z: p.z, yaw: p.yaw } : null);
  if (cp) {
    deps.placePlayer(cp.x, cp.z, cp.yaw);
    const ride = h.pins.ride();
    if (ride) recoverVehicleNear(ride, cp.x, cp.z, deps.world);
  }
  deps.watch?.clear();
  startStep(s, h, q);
  deps.hud.toast('Back at the start of: ' + q.objectives[save.step].text, 3500);
}

export function retryActive(s: RunState, h: RunHost, reason: string): boolean {
  if (!s.activeId) return false;
  if (s.retryIn > 0) return true;
  h.deps.hud.banner('RETRYING…', 1500);
  h.deps.hud.toast(reason, 3500);
  s.retryIn = 1.5;
  return true;
}

/** After progress: go on to the next objective, or finish the quest. */
export function stepCheck(s: RunState, h: RunHost, q: QuestDef): void {
  const { deps } = h;
  if (!s.run || !s.run.done()) return;
  const save = h.saves[q.id];
  save.step++;
  save.cracked = [];
  if (save.step < q.objectives.length) {
    commit(h);
    h.tessieCheck();
    h.noticeUnlocks();
    const next = (): void => {
      startStep(s, h, q);
      deps.hud.toast('Next: ' + q.objectives[save.step].text, 3500);
      deps.onObjectiveStart?.(q, save.step);
    };
    const beat = q.beats?.[save.step];
    if (beat && SCENES[beat] && !deps.cutscene.active) {
      // A mid-quest scene: the next objective starts once it is over.
      s.run.cleanup();
      s.run = null;
      deps.wear?.(null);
      h.playQuestScene(q, beat, () => { if (s.activeId === q.id) next(); });
      return;
    }
    next();
    return;
  }
  // A 'choice' ending's own payoff scene wins over the quest's outro; D48: a choice-gated variant of it wins over that.
  let ending = s.run.outro?.();
  const chosen = chosenOption(q, save);
  if (chosen?.outroWhen && (h.saves[chosen.outroWhen.quest]?.ending === 'B' ? 'B' : 'A') === chosen.outroWhen.is) {
    ending = chosen.outroWhen.outro;
  }
  s.run.cleanup();
  s.run = null;
  deps.wear?.(null);
  s.activeId = null;
  save.state = 'done';
  save.doneAt = beatsDone(h.saves, h.questList);
  h.pins.releaseAll();
  s.retryIn = 0;
  deps.watch?.setCap?.(null);
  commit(h);
  h.tessieCheck();
  h.noticeUnlocks();
  h.payOut(q, ending ? { kind: 'script', script: ending } : q.outro, chosen?.doneText);
}

/** Drops the active quest and its progress. False when no quest is active. */
export function abandon(s: RunState, h: RunHost): boolean {
  const { deps } = h;
  if (!s.activeId) return false;
  s.run?.cleanup();
  s.run = null;
  deps.wear?.(null);
  h.pins.releaseAll();
  s.retryIn = 0;
  deps.watch?.setCap?.(null);
  delete h.saves[s.activeId];
  s.activeId = null;
  commit(h);
  deps.hud.setObjective(null);
  deps.hud.toast('Quest abandoned.', 3000);
  return true;
}
