# W4-6 audit: where the Pay 'n' Glaze menu decided what to show (before the change)

Paths are under `games/gnome-theft-auto/src/`. Line numbers are from `gta-wave-3` at `c4dcd423`.

| # | Rule | Where | Fate |
|---|---|---|---|
| 1 | `GLAZE_KINDS`: a hand-listed set of 23 vehicle kinds that "get every tab" | `glazeStore.ts:14` | The menu no longer reads it. It stays only as the rig registry (mounts, `vehicles.ts dressed`); `glaze/tags.test.ts` pins it to the tags. |
| 2 | `isGlazeKind(kind)` filter deciding rigged vs not | `glazePanels.ts:29` (`glazePanelsFor`) | Removed, replaced by tags. |
| 3 | `NO_RIG_PANELS = ['repair']`: a kind-less list of tab ids for un-rigged models | `glazePanels.ts:25` | Removed (`repair` is a tag). |
| 4 | `CRAFT_GLAZE_KINDS` + `isCraftKind` as the Slipway's panel filter (`appliesTo: isCraftKind`) | `craft/craftPanels.ts:38`, `glazeStore.ts:28-37` | Removed from the menu code (`craft-paint` tag). The list stays for the saved-look store. |
| 5 | `tuneApplies(kind)`: `isCraftKind(kind) && (boat \|\| air)` choosing the Tune tab | `craft/craftPanels.ts:72` | Removed (`craft-tune` tag). |
| 6 | `isCraftKind(v.kind)` gating whether the Slipway opens | `craft/craftShop.ts:42` | Replaced by `offers(v.spec, 'craft-paint')`. |
| 7 | `Panel.appliesTo(kind)` hook (per-kind predicate on a tab) | `glazeUi.ts:36`, `glazePanels.ts:32` | Replaced by `Panel.tags`. |
| 8 | Implicit rule: every section of Paint/Wheels/Body/Trim shows for every rigged vehicle (no per-vehicle section choice at all) | `glazePanelPaint/Wheels/Body/Trim.ts` | Each section now builds only when `ctx.offers(tag)`. |
| 9 | `glazePanelsFor(kind)` took a kind (callers `glazeShop.ts:321`, `craft/craftShop.ts:227`) | same | Takes the spec. |

Not menu rules, left alone: `civilianMods.ts:44`, `garages.ts:127,277`, `vehicles.ts:293,991`, `lockup/snapshot.ts:52`
(rig building, garage listing, saved look restore). They answer "does it have a rig", not "what does the menu show".

Rules 2 to 7 are hardcoded checks removed (6 code rules plus the implicit all-sections rule, 8); rule 1 and the craft list
survive only as rig registries.

Side effect worth knowing: before the change `glazePanelsFor` dropped the craft tabs (`craft-paint`, `craft-tune`) for
boats and aircraft because their ids were not in `NO_RIG_PANELS` and they are not in `GLAZE_KINDS`. Now they show for any
vehicle tagged `craft-paint` / `craft-tune`.
