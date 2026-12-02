# FX20 roadmap: Gnomlet tablet, options, loading screen and UI sound

Brief: `../FX20-gnomlet-options-loading-sound.md`. Decisions D37, D40, D41, D42, D43. Base branch `gta-batch-3b`, branch `fix/FX20`.

## Foundation (lead, before the workers)

- `gnomlet/registry.ts`: `mountGnomletApp(id, mount)` (the D37 adapter: an in-tablet body wins over `run()`, registered
  before or after the app), `blocked?()` on apps (an in-tablet app shows the reason instead of its body), the G9#28
  regroup (`GNOMLET_GROUPS` Calls and map / Work / Money and home / Sport and places / Journals / Fun / Settings, and
  `GROUP_OF` by app id, so modules keep their own `group` field).
- `gnomlet/kit.ts`: the shared `.gnl-*` kit (G9#6) and helpers (`kitCard`, `kitBtn`, `kitStats`, `kitEmpty`, `kitChip`,
  `kitTabs`, `kitMsg`, `formatAcorns`, `NONE`), appended to `GNOMLET_CSS`.
- `gnomlet/gnomlet.ts`: z-order from FX19's `ui/layers.ts` (`Z.panels`, `Z.hudChrome`), game-time clock
  (`setGnomletClock`, G9#27), UI sound hook (`setGnomletSound`, D40), sentence-case detail lines.
- `phone/phone.ts`: phone apps pass `blocked`; new group ids. `app.ts`: clock and sound wiring, taxi app renamed
  "Kerbstone Cabs" (lore `kerbstone-cabs.md`).
- `sound/ui.ts`: stub `playUiSound(kind)` (filled by issue 11).
- `packages/achievements/src/toast.ts`: a compact toast in the top-right corner on portrait phones (the orchestrator's
  note after FX19).

## Shape

| Epic | Issues | Done when |
|---|---|---|
| FX20-A tablet panels (must) | 01 Bag, 02 Ledger (+G9#10, G9#20), 03 Kiln-Shield and Exchange (+G9#4, G9#33, G9#7), 04 Jobs | each opens inside the tablet; build passes |
| FX20-B journals and kit | 05 Quest Journal (+G9#9), 06 Field journal (+G9#32), 07 Hunting and Catch journals, 08 sport/home/farm/checklist kit (G9#6, G9#7, G9#34) | same |
| FX20-C options, sound, loading | 09 Options text (G9#8, G9#21, G9#29), 10 radio volume and call duck (G9#22, G9#23, ring), 11 footsteps and UI sounds (G9#24, G9#25), 12 loading facts and pages (G9#30) | build, tests, lore |

Issues run at most 4 at once (account limits). Issue texts: `issues/NN-*.md`, each with `issues/_common.md` (the
mount contract).
