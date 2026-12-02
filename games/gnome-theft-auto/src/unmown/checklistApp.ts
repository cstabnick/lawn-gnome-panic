// The Unmown checklist as a Gnomlet app (E31): a touch-friendly list of the twelve entries, ticked or not, with the
// rangers' hints. Built inside the tablet screen each time it opens, so it always shows the latest ticks.
import { registerGnomletApp } from '../gnomlet/registry';
import { kitCard, kitEl, kitSection } from '../gnomlet/kit';
import { CHECKLIST, type ChecklistStore, type ChecklistKind } from './checklist';

const KIND_LABEL: Record<ChecklistKind, string> = { bird: 'Bird', animal: 'Animal', plant: 'Plant' };

/** Registers the 'unmown-checklist' Gnomlet app (group 'journals'). Called once from living/runtime.ts. */
export function registerChecklistApp(store: ChecklistStore): void {
  registerGnomletApp({
    id: 'unmown-checklist',
    label: 'Unmown Checklist',
    icon: '🦆',
    group: 'journals',
    detail: () => `${store.seen().size}/${CHECKLIST.length} ticked`,
    open(root) {
      const seen = store.seen();
      const n = CHECKLIST.filter((e) => seen.has(e.id)).length;
      const total = CHECKLIST.length;

      const bar = kitEl('progress') as HTMLProgressElement;
      bar.max = total;
      bar.value = n;
      bar.setAttribute('aria-label', `${n} of ${total} spotted`);

      const title = kitSection('Spot the Species · the Unmown');
      const note = kitEl('div', 'gnl-note',
        "Look, don't mow. Ticks happen by themselves when you see something; birds count once they are in your binocular journal.");
      const count = kitEl('div', 'gnl-meta', `${n} of ${total} spotted`);

      root.replaceChildren(title, note, bar, count);
      for (const e of CHECKLIST) {
        const done = seen.has(e.id);
        const mark = kitEl('span', done ? 'gnl-tick' : 'gnl-meta', done ? '✓' : '○');
        mark.setAttribute('aria-hidden', 'true');
        root.append(kitCard({
          icon: mark,
          title: `${e.name} · ${KIND_LABEL[e.kind]}`,
          meta: [e.hint],
        }));
      }
    },
  });
}
