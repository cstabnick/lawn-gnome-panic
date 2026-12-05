Epic: FX20-A (tablet panels)
Depends on: none
Finding: G9#5 (must, D37) Jobs (right drawer → tablet). Read section 5 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

Include: the whole of `docs/roadmaps/gta-batch-3/review/fix/FX20/issues/_common.md` (read it first).

## Goal
The Jobs board renders inside the Gnomlet with the kit instead of the right-hand drawer.

## Read first
- `jobs/board.ts` (353 lines): `createJobBoard(ui, actions)`, `JobBoard` (`open(view)`, `refresh(view)`, `isOpen()`, `close()`), `card()`, `workCard()`, `render()`, its own gamepad polling (`raf`, `padPrev`, `highlight`, `move`).
- `jobs/runtime.ts` lines ~520-600 and ~646: `boardView()`, `openBoard()`, `board.refresh(...)`, `deps.phone.addApp({ id: 'jobs', ..., run: openBoard })`.
- `gnomlet/kit.ts`.

## Change
- `jobs/board.ts`: add `mount(root: HTMLElement, view: BoardView): () => void` to `JobBoard`, rendering the same content with the kit: one `kitCard` per job row (icon, title, meta lines, a chip where the old card showed a state: 'On duty' tone 'yours', 'No licence' tone 'locked'; buttons as `kitBtn`), `kitSection('Workplaces')` with work cards (level title, XP and earnings as `kitStats`, perks as meta lines, Route / Clear route buttons), and the cab section and calls as the old panel had them; Acorns through `formatAcorns`. While mounted: `isOpen()` is true, `refresh(view)` re-renders into root, and the board's own pad polling does not run (the tablet drives the pad). Remove the old drawer (`#gta-job-board`), its ✕ and CSS if nothing else needs them; `open(view)` then stores the view and calls `openGnomlet('jobs')`.
- `jobs/runtime.ts`: `mountGnomletApp('jobs', (root) => board.mount(root, boardView()))`; `openBoard` becomes `openGnomlet('jobs')`. Keep every `board.refresh(boardView())` call working.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/jobs` passes.

## Out of scope
Every other file (`jobs/hud.ts` too).
