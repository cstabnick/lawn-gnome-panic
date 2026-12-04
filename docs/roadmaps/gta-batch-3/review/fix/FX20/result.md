# FX20 result: Gnomlet tablet, options, loading screen and UI sound

Branch `fix/FX20` (base `gta-batch-3b`). Roadmap: `roadmap.md`; issues: `issues/`. 12 worker issues plus the lead's
foundation (the `mountGnomletApp` adapter, the `.gnl-*` kit, the regroup, the clock and sound hooks).
Screenshots: `docs/roadmaps/gta-batch-3/review/shots/FX20/` (git-ignored, local).

## Per finding

| ID | Pri | Status | Evidence |
|---|---|---|---|
| G9#4 Exchange rows squash | must | fixed | the overlay is gone; rows are kit cards in `.gnl-list` (children `flex:none`). `port-14-app-kerbside-exchange.png` |
| G9#5 the Gnomlet is a launcher (D37) | must | fixed | `mountGnomletApp` (gnomlet/registry.ts). Bag, Ledger, Kiln-Shield, Jobs, Kerbside Exchange, Quest Journal (musts) and the Field, Hunting and Catch journals (shoulds) render inside the tablet; their old sheets, ✕ buttons and Escape handlers are removed, every key/button/pin routes to `openGnomlet(id)` / `toggleGnomletApp(id)`. Map, taxi and Sling-Lift stay `run()`. The lodge and Bent Pin counters stay sheets (shops). `desk-12-app-bag.png`, `desk-16-app-ledger.png`, `desk-19-app-jobs.png`, `desk-21-app-journal.png`, `desk-22-app-birdJournal.png`; `gnomlet/kit.test.ts` |
| G9#6 no visual kit | must | fixed | `gnomlet/kit.ts` (`KIT_CSS` in `GNOMLET_CSS`, helpers). Race Club, Snowdrop, The Courts, Hedgeworth, Home, Farm and the Unmown Checklist rebuilt from it; no inline styles left. `desk-26/28/29/30-*.png` |
| G9#7 bare empty states | should | fixed | `kitEmpty` with a big icon, a line and one action: Home and Farm (Open Ledger), Kiln-Shield (Open Ledger), Bag (Open Crumbs & Co.), Quest Journal (See open quests) |
| G9#8 wrong first-person key | should | fixed | `viewPrefs.ts` desc uses `fillHint('{firstPerson}')` (F5) |
| G9#9 "Available" tab | could | fixed | the tab is labelled Open; the empty state's button switches to it; stale comment in quests.ts fixed |
| G9#10 Ledger dead end, status unclear | should | fixed | `PropertyDef.remoteBuy` (ownership.ts); the croft has it, so the Ledger shows Buy; chips Yours / For sale; `ledger.test.ts` (`propertyAction`) |
| G9#20 Acorns four ways | should | fixed in the tablet | `formatAcorns` ("5,000 🌰") in the Ledger, Bag, Exchange, Kiln-Shield, Jobs, Home, Sling-Lift and Ledger tile details. The HUD's "Kiln-Debt: 5,000" is FX19's file (left). |
| G9#21 option labels and sections | could | fixed | values Title Case (optionsRegistry), 14 px section top margin, one profiler label, Radio voice moved next to Radio text, the Radio and music slider sits with the other sliders. Partly: the Sound note is a section body, so it still draws after the bird toggles (`port-31-app-options-p2.png`) |
| G9#22 no music/radio volume | should | fixed | "Radio and music" slider (`gta.vol.music`, sound/bus.ts), radio follows it live, cutscene pads take it when their audio graph is built; `sound/musicVolume.test.ts` |
| G9#23 radio not ducked under calls | should | fixed | `radio.setCallDuck` to 0.35 (0.3 s in, 0.6 s out) while a briefing is active; row added to `docs/design/gnome-theft-auto/sound-design.md` |
| G9#24 footsteps ignore the floor | should | fixed | `step-wood` / `step-stone`; `stepSurface()` (interiors, boardwalk and pier → wood; > 1.5 m above terrain → stone); tests in `watchLife.test.ts`. No collider tags exist, so roofs use the height rule. |
| G9#25 the UI is silent (D40) | should | fixed | `sound/ui.ts` + `sound/recipes/ui.ts`: tablet open tok, close, tap tick, call ring, Gnomey Bird flap / point / crash. Not listened to by ear (headless). They play through `play2d` (the world bus), so they duck under cutscenes like other 2D sounds. |
| G9#27 clock shows real time | could | fixed | `setGnomletClock(atmosphere.displayPhase)`; `clockText` test (0.25 → 12:00) |
| G9#28 groups and names | should | fixed | groups Calls and map / Work / Money and home / Sport and places / Journals / Fun / Settings (`GROUP_OF`); Exchange icon 📋; "Turfton Taxi" app → "Kerbstone Cabs"; detail lines sentence case. `desk-02-gnomlet.png` |
| G9#29 profiler and "Cheats" (D41) | should | fixed | "For developers" section with a closed Profiler disclosure, last; "Cheats" → "Handling" with "Silly handling (cheats)" |
| G9#30 loading screen (D42) | should | fixed | 13 facts from existing lore entries, 3 code-drawn pages (Anthill Observatory, Pardonlin rooftops, the Unmown from a hide), stage "Building the Yard", garbled grid fact fixed. `desk-00-loading.png` |
| G9#32 Field journal "?" badge | could | fixed | badge removed; "Rarity unknown" meta line; seen species get a rarity chip |
| G9#33 locked contracts (D43) | should | fixed | `lockedPreview` (next two, then "and N more"; "Later in the story" unless the unlocking quest has a save), tested in `city/exchangeApp.test.ts` |
| G9#34 small text inconsistencies | could | fixed | kit stat rows, "—" for none, Title Case card titles, "·" separators, ✓ / ○ tick glyphs in the checklist |

Also (orchestrator notes after FX19): the Gnomlet, its ☰ and pins take their z-index from `ui/layers.ts` (`Z.panels`,
`Z.hudChrome`); every mounted panel now lives inside it. The achievement toast (`packages/achievements/src/toast.ts`) is
compact and corner-only at ≤ 520 px wide, so it no longer covers the portrait top-left card.

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 6039 passed; the 3 whole-world suites (`layout.golden`, `crowds`, `npcs.social`)
  timed out on the loaded machine and pass when rerun alone; `quests/quests.test.ts` also passes alone.
- `npm test -w packages/achievements`: 22 passed.
- `bash tools/smoke.sh "http://localhost:5520/?offline&no-intro" "#gta-gnomlet" "#ui" canvas`: SMOKE OK.
- `tools/gta-touch-check.mjs` at 960x600, 390x844 and 844x390 for every must app (Bag, Ledger, Kiln-Shield, Jobs,
  Exchange, Journal) plus the journals, sport apps, Home, Farm, Checklist and Options. The only overlaps it reports are
  the ☰/pin buttons under the open tablet (the tablet is on top: `Z.panels` over `Z.hudChrome`) and cards scrolled under
  the tablet's bar (clipped). Back and ⌂ are in the bar of every in-tablet app.
- No scenery, density or lore change: zfight, gta-perf and `npm run lore` not needed (the loading facts paraphrase
  existing entries; no ruling added).

## Known issues / carried over

- The cutscene pads read the music volume when their audio graph is created (a slider change applies to the next scene).
- Call duck and cutscene duck multiply rather than "deepest wins" (the cutscene duck lives in the music engine).
- Unseen fish show ❔ instead of the old CSS silhouette.
