# UI standards: first pass

Goal: write the UI standard (`docs/ui-standards.md`, from the "LLM UI Smells" guide) and apply it to Club Gnome and
Gnome Blackjack as the first examples.

| Epic | Done when | Issues |
|---|---|---|
| 0 Foundation (planner) | `docs/ui-standards.md`, `packages/ui` (`@lawn/ui` icon set + `setIconLabel`) with its test, dependency added to both games | 0 (written directly) |
| 1 Apply | Both games build and test; no emoji, uppercase eyebrows, gradients or infinite pulses left in chrome | 5, all parallel |

Epic 1 issues (cut by file ownership, no shared files; full text in `ui-standards/`):

- [CG-1 Club Gnome HUD](ui-standards/cg-hud.md): `hud.ts`, the HUD calls in `main.ts` (`setAccount(name)` contract change)
- [CG-2 Club Gnome guide, panels, overlay, name tags](ui-standards/cg-panels.md): `guide.ts`, `panel.ts`, `overlay.ts`, `avatars.ts`
- [CG-3 Club Gnome wallet and shops](ui-standards/cg-wallet.md): `walletHud.ts`, `shops/cashier.ts`, `shops/shopGrid.ts`
- [BJ-1 Gnome Blackjack table HUD](ui-standards/bj-hud.md): `hud.ts`
- [BJ-2 Gnome Blackjack slots HUD and camera toggle](ui-standards/bj-slots.md): `slots/hud.ts`, `camera.ts`, one label in `app.ts`

Left for later: the `bj-sprint` party slice's own buttons, Club Gnome's coming-soon shop items (emoji item pictures
until they get prefabs), other games.
