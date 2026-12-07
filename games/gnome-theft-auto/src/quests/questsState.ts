// The run state of createQuests and the host it hands the run machine, plus the save commit helper (8B; moved from quests.ts).
import { notifySaveChanged } from '../save/saveHook';
import { storeSaves } from './questSaves';
import type { QuestPins } from './questPins';
import type { CutsceneSpec, ObjectiveDef, QuestDef, QuestDeps, QuestSave, Run } from './types';

/** The run state of the active quest: which quest, its running objective, the pending retry, the last tracker text. */
export interface RunState {
  activeId: string | null;
  run: Run | null;
  /** Seconds until a pending retry (0 when none). */
  retryIn: number;
  /** The last lines pushed to the HUD tracker, joined with '|'. */
  lastLines: string;
}

/** What the run machine needs from createQuests: the deps and saves, and the callbacks that stay in quests.ts. */
export interface RunHost {
  deps: QuestDeps;
  saves: Record<string, QuestSave>;
  questList: readonly QuestDef[];
  pins: QuestPins;
  refreshPacing(): void;
  tessieCheck(): void;
  noticeUnlocks(): void;
  payOut(q: QuestDef, outroSpec: CutsceneSpec | undefined, doneText?: string): void;
  playQuestScene(q: QuestDef, id: string | undefined, after: () => void): void;
  startObjective(obj: ObjectiveDef, save: QuestSave, changed: () => void, say: (t: string) => void): Run;
}

/** Saves the progress, refreshes the pacing and tells the save listeners: the sequence after every save change. */
export function commit(h: { saves: Record<string, QuestSave>; refreshPacing(): void }): void {
  storeSaves(h.saves);
  h.refreshPacing();
  notifySaveChanged();
}
