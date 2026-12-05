Epic: FX20-B (journals)
Depends on: none
Findings: G9#5 (must, D37) Quest Journal; G9#9 (could) empty state points at a tab that does not exist. Read sections 5 and 9 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
The Quest Journal renders inside the Gnomlet with the kit (tabs Active / Open / Later / Completed / Items). Its empty Active tab has a big-icon empty state with a button that switches to the Open tab.

## Read first
- `quests/journal.ts` (325 lines, whole file). Keep the `previouslyLine(q, snap.saves)` line on the Active card (another epic added it: it must stay, as a `.gnl-note` or meta line), the perk lines, Abandon and Restart Step, the reward chip if present, and every tab's content.
- `quests/quests.ts` around line 85: the `pinGiver` doc comment.
- `app.ts`: `grep -n "journal" games/gnome-theft-auto/src/app.ts` to see how `createQuestJournal`'s `isOpen/toggle/close` are used (read only; do not edit app.ts).
- `gnomlet/kit.ts`.

## Change
- `quests/journal.ts`: `mountGnomletApp('journal', (root) => ...)` rendering with the kit: `kitTabs` with ids active/available/later/done/items and labels Active / Open / Later / Completed / Items (the 'available' tab is shown as **Open**, the word the Kerbside Exchange uses); each quest as a `kitCard` (title; chips for its tags; meta lines for giver · place, objective, previously line, perk line); actions as `kitBtn` (Show on map = the old pin-and-toast, then `ctx.close()`; Abandon and Restart Step as ghost buttons where the old UI had them). Replace the HTML strings with DOM built through the kit (keep `stripTags` for text). Empty Active: `kitEmpty({ icon: '🧭', text: 'No active quest. Walk up to any glowing marker, or pick one from the Open list.', action: { label: 'See open quests', run: () => switch to the available tab } })`. Other empty tabs: `kitEmpty` with a fitting icon and line, no action. While mounted `isOpen()` is true. The `J` key handler and `registerAction('journal', { run })` become `toggleGnomletApp('journal')`; `toggle()`/`close()` stay exported and route to the tablet. Remove the old overlay, its ✕, its CSS and its Escape handling.
- `quests/quests.ts`: fix the stale doc comment "(the journal's Available tab)" → "(the journal's Open tab)". Nothing else in that file.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/quests` passes.

## Out of scope
`quests/story/*`, `app.ts`, every other file.
