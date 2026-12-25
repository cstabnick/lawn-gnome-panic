// Quest Journal: the tablet's Journal app (J key, or the Gnomlet's Journal tile) showing Active, Open, Later, Completed
// and Items, with Abandon and Restart Step recovery controls, and the perk (perks.ts) each side quest unlocks. Open quests
// pin their giver as the map waypoint. Renders inside the Gnomlet with the kit (R1 FX20, D37).
import { placeName } from '../city/places';
import { KEYS } from '../engine/keys';
import { perkActive, perkForQuest } from '../save/perks';
import { registerAction } from '../ui/actions';
import { fillHint } from '../ui/glyphs';
import { mountGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { closeGnomlet, openGnomlet, toggleGnomletApp, isGnomletOpen } from '../gnomlet/gnomlet';
import { kitCard, kitBtn, kitChip, kitEl, kitEmpty, kitSection, kitTabs, NONE } from '../gnomlet/kit';
import type { HudToast } from '../types';
import { isPaced, sidePacing } from './pacing';
import { isBeforeTheEvenCut } from './questSave';
import { isQuestAvailable, type Quests } from './quests';
import { previouslyLine } from './story/previously';
import { rewardChip } from './story/rewards';
import { storyItems } from './storyMarks';
import type { QuestDef } from './types';
import { sideColor, unlockRule } from './unlocks';

type Tab = 'active' | 'available' | 'later' | 'done' | 'items';
type Snap = ReturnType<Quests['getJournal']>;

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'available', label: 'Open' },
  { id: 'later', label: 'Later' },
  { id: 'done', label: 'Completed' },
  { id: 'items', label: 'Items' },
];

/** D64: the story chip reads "Act I" to "Act IV"; the finale's chapter 5 is still act IV. */
export function actChipText(chapter: number): string {
  return `★ Act ${['I', 'II', 'III', 'IV'][Math.min(Math.max(chapter, 1), 4) - 1]}`;
}

/** The Story or Side tag for a quest: '★ Act N' (story) or '? Side' (side, from its giver). */
function tagChip(q: QuestDef): HTMLElement {
  if (q.chapter !== undefined) return kitChip(actChipText(q.chapter), 'sale');
  return kitChip('? Side', 'info');
}

/** The tag chip and the reward chip (rewards.ts), side by side. */
function tagChips(q: QuestDef): HTMLElement {
  const box = kitEl('div', 'gnl-actions');
  box.append(tagChip(q));
  const reward = rewardChip(q).text;
  if (reward) box.append(kitChip(reward, 'yours'));
  return box;
}

/** The side-quest perk line (perks.ts): what finishing it unlocks, or whether it is on once done. */
function perkLine(q: QuestDef, done: boolean): string | undefined {
  const p = perkForQuest(q.id);
  if (!p) return undefined;
  const state = done ? (perkActive(p.id) ? '' : ' (off)') : '';
  return `🎁 ${done ? 'Perk' : 'Unlocks'}: ${p.name}${state}: ${p.text}`;
}

/** Strips the {{ }} marks the story text uses for highlighted names. */
const stripTags = (s: string): string => s.replace(/\{\{|\}\}/g, '');

export function createQuestJournal(_ui: HTMLElement, quests: Quests, hud: HudToast): { isOpen(): boolean; toggle(): void; close(): void; open(): void } {
  let root: HTMLElement | null = null;
  let gctx: GnomletCtx | null = null;
  let mounted = false;
  let tab: Tab = 'active';

  /** Closes the tablet (after an action that sends the player into the world). */
  const closeTablet = (): void => { gctx?.close(); };

  /** One takeable quest: Show on map pins its giver as the waypoint, then closes the tablet. Used by Open and Later. */
  function offerCard(q: QuestDef, snap: Snap): HTMLElement {
    const g = snap.givers[q.giver];
    const pinnedHere = snap.pinned === q.giver;
    const meta = [
      `Giver: ${g ? `${g.name} · ${placeName(g.x, g.z)}` : q.giver} (${Math.round(g?.x ?? 0)}, ${Math.round(g?.z ?? 0)})${pinnedHere ? ' · 📍 Waypoint' : ''}`,
    ];
    const perk = perkLine(q, false);
    if (perk) meta.push(perk);
    return kitCard({
      title: q.title,
      meta,
      chip: tagChips(q),
      actions: [kitBtn('Show on map', () => {
        quests.pinGiver(q.giver);
        closeTablet();
        hud.toast(`Waypoint set: ${g?.name ?? q.giver}. Follow the dotted route on the map.`, 4500);
      })],
    });
  }

  function activeNodes(snap: Snap): HTMLElement[] {
    const q = snap.activeId ? snap.quests.find((x) => x.id === snap.activeId) : null;
    if (!q) {
      return [kitEmpty({
        icon: '🧭',
        text: 'No active quest. Walk up to any glowing marker, or pick one from the Open list.',
        action: { label: 'See open quests', run: () => { tab = 'available'; render(); } },
      })];
    }
    const g = snap.givers[q.giver];
    const meta: string[] = [`From: ${g ? `${g.name} · ${placeName(g.x, g.z)}` : q.giver} · Step ${snap.activeStep + 1} of ${q.objectives.length}`];
    const prev = previouslyLine(q, snap.saves);
    const perk = perkLine(q, false);
    if (perk) meta.push(perk);
    for (const l of snap.activeLines) meta.push(`• ${fillHint(stripTags(l))}`);

    const card = kitCard({
      title: q.title,
      meta,
      chip: tagChips(q),
      actions: [
        kitBtn('↺ Restart Step', () => { quests.restartActive(); render(); }, 'ghost'),
        kitBtn('✕ Abandon Quest', () => { quests.abandonActive(); render(); }, 'ghost'),
      ],
    });
    const nodes: HTMLElement[] = [];
    if (prev) {
      // D7: the "Before the Even Cut:" frame reads as a heading over the narrator's line.
      const note = kitEl('div', 'gnl-note');
      const m = /^(Before the Even Cut:)\s*([\s\S]*)$/.exec(prev);
      if (m) note.append(kitEl('b', '', m[1]), ` ${m[2]}`);
      else note.textContent = prev;
      nodes.push(note);
    }
    nodes.push(card);
    return nodes;
  }

  function availableNodes(snap: Snap, pace: ReturnType<typeof sidePacing>, storyAvail: QuestDef[], sideOrder: QuestDef[], storyBefore: QuestDef[], avail: QuestDef[]): HTMLElement[] {
    const nodes: HTMLElement[] = [];
    if (pace.later.length > 0) nodes.push(kitEl('div', 'gnl-note', `Side jobs on offer: ${sideOrder.length}/${pace.cap}. More wait on the Later shelf.`));
    if (snap.pinned) {
      nodes.push(kitBtn('Clear waypoint', () => { quests.pinGiver(null); render(); }, 'ghost'));
    }
    if (avail.length === 0) {
      nodes.push(kitEmpty({ icon: '📭', text: 'Nothing on offer right now. Keep playing the story to open more.' }));
    }
    for (const q of [...storyAvail, ...sideOrder]) nodes.push(offerCard(q, snap));
    if (storyBefore.length > 0) {
      nodes.push(kitSection('Before the Even Cut'));
      nodes.push(kitEl('div', 'gnl-note', "From before the finale. The world has moved on; the story hasn't forgotten."));
      for (const q of storyBefore) nodes.push(offerCard(q, snap));
    }
    const coming: string[] = [];
    for (const id of pace.upcoming) {
      const q = snap.quests.find((x) => x.id === id);
      const rule = unlockRule(id);
      if (!q || !rule) continue;
      const after = snap.quests.find((x) => x.id === rule.after);
      coming.push(`• ${q.title} · after "${after?.title ?? rule.after}"`);
    }
    if (coming.length > 0) {
      nodes.push(kitCard({ title: 'Coming up', meta: coming }));
    }
    return nodes;
  }

  function render(): void {
    if (!root) return;
    const snap = quests.getJournal();

    const pace = sidePacing(snap.saves, snap.quests);
    const offeredSet = new Set(pace.offered);
    const availAll = snap.quests.filter((q) => isQuestAvailable(q, snap.saves));
    const storyAvail = availAll.filter((q) => q.chapter !== undefined && !isBeforeTheEvenCut(q.id, snap.saves));
    const storyBefore = availAll.filter((q) => q.chapter !== undefined && isBeforeTheEvenCut(q.id, snap.saves));
    const sideAvail = availAll.filter((q) => q.chapter === undefined && (!isPaced(q.id) || offeredSet.has(q.id)));
    const sideOrder = [
      ...pace.offered.map((id) => sideAvail.find((q) => q.id === id)).filter((q): q is QuestDef => !!q),
      ...sideAvail.filter((q) => !offeredSet.has(q.id)),
    ];
    const avail = [...storyAvail, ...sideOrder, ...storyBefore];
    const later = pace.later.map((id) => snap.quests.find((q) => q.id === id)).filter((q): q is QuestDef => !!q);
    const doneList = snap.quests.filter((q) => snap.saves[q.id]?.state === 'done');

    const nodes: HTMLElement[] = [kitTabs(TABS, tab, (id) => { tab = id; render(); })];

    if (tab === 'active') {
      nodes.push(...activeNodes(snap));
    } else if (tab === 'available') {
      nodes.push(...availableNodes(snap, pace, storyAvail, sideOrder, storyBefore, avail));
    } else if (tab === 'later') {
      nodes.push(kitEl('div', 'gnl-note', 'Still open. Their givers will take you on any time; tap one to set a waypoint.'));
      if (later.length === 0) {
        nodes.push(kitEmpty({ icon: '🗄️', text: 'Nothing on the shelf.' }));
      } else {
        for (const q of later) nodes.push(offerCard(q, snap));
      }
    } else if (tab === 'items') {
      const items = storyItems((id) => snap.saves[id]?.state === 'done');
      if (items.length === 0) {
        nodes.push(kitEmpty({ icon: '🎒', text: 'No story items yet.' }));
      } else {
        for (const it of items) nodes.push(kitCard({ title: it.title, meta: [stripTags(it.text)] }));
      }
    } else if (doneList.length === 0) {
      nodes.push(kitEmpty({ icon: '🏁', text: 'No quests completed yet.' }));
    } else {
      for (const q of doneList) {
        const meta = [q.doneText];
        const perk = perkLine(q, true);
        if (perk) meta.push(perk);
        nodes.push(kitCard({ title: `✓ ${q.title}`, meta, chip: tagChip(q) }));
      }
    }

    root.replaceChildren(...nodes);
  }

  mountGnomletApp('journal', (el, ctx) => {
    root = el;
    gctx = ctx;
    mounted = true;
    if (document.pointerLockElement) document.exitPointerLock();
    render();
    return () => {
      mounted = false;
      root = null;
      gctx = null;
      el.replaceChildren();
    };
  });

  const toggle = (): void => toggleGnomletApp('journal');
  const open = (): void => openGnomlet('journal');
  const close = (): void => {
    if (mounted && isGnomletOpen()) closeGnomlet();
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === KEYS.journal && !e.repeat) toggle();
  });
  registerAction('journal', { run: toggle });

  return { isOpen: () => mounted, toggle, close, open };
}
