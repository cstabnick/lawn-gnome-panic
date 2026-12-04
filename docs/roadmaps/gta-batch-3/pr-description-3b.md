## Gnome Theft Auto batch 3, part 2: hotfixes and the editorial-review fix round

Follow-up to #372 (merged). Continues the batch-3 plan (`docs/roadmaps/gta-batch-3.md`) on branch `gta-batch-3b`.

### Merged
- **HB1 hotfixes:** ferris-wheel crash fixed (NaN in the engine sound froze the game loop); iPhone memory roughly halved (prefab batcher), Wasm falls back to JS without SIMD, a readable crash panel; you can always leave a stopped or wrecked plane; loading postcards respond while the world loads; the distant camera no longer wobbles on slopes. *Not verified on a real iPhone.*
- **FX16:** Hedgeworth's tees, rough and water; Moleman's burrow, Loamdeep's tunnels, the Burrow Door, the Big Tent and the manor hall dressed.

- **HB2 golf play:** the invisible ball fixed (the culler skipped the golf view), curved fairways, no club clipping, a proper swing, a predicted-flight trail and putting line, a ball tag/arrow and minimap blip, a club badge and per-type club models, golf carts with "Drive to ball".

- **HB3 NPC driving:** cars no longer overshoot turns (worst 24–36 m off the lane before, under 2 m now), the same on every handling preset; police and scripted drivers on the same model; four broken traffic collision pairs fixed.

- **FX17 vehicle content:** Pay 'n' Glaze works on every ride the Forecourt sells, hats fit the cabs (sunroof on the Petit Pois), police follow roads, Respray no longer undercuts Repair, more breakable parts, round tarmac at roundabouts, horns.

- **FX07 Turfton landmarks:** City Hall is an upside-down terracotta pot, the Double Pot two terracotta pots, Founders' Green stays "the condemned blocks" until quest #15, and the Even-Estates sites go from surveyed plot to build to cancelled or beige.

- **FX08 Turfton homes:** Kerb Row, Patio Heights and Saucer Court as terracotta-and-glaze pot houses with new neighbours, Pip's corner and the penthouse key in Flat 3B, a stocked Bodega, the Gutter Bowls mural and spectators, the Underspan's yard and gliders, warm shop windows at night.

- **FX13 Capwood and the Hatbrim:** the Capwood Run re-laid as one hairpin and a flowing loop (no more six parallel straights), Capwood reads as a forest with a faint night glow, Brim Gap's slopes broken up with rocks and walls, Gill Ford a real stream crossing.

- **FX10 Pardonlin life:** full, moving queues (the town's main joke now lands), cyclists round the Hatwheel, townsfolk on balconies and in doorways, shop names that don't repeat, the church bell on the hour, district sounds, lit windows at night, a bronze hat monument, a customs officer at the Wicket.

- **FX14 the east:** Rootwell's quad dressed, the Field Station built, the Anthill rounded with a re-graded road, pinwheels with real sails, the ants' door that opens, Rutbottom's jumps that launch, ruts and mud, the Impound full of taped lowriders.

- **FX18 jobs and racing:** job pay balanced (five jobs at 20-25 Acorns a minute), wagers capped, job screens show their rooms, the comedy camera shows the crowd, race rivals on the new driving model, the court and fishing on the touch activity mode.

- **FX15 the Unmown and the west country:** waist-high grass in the preserve, the manor's back with a door, a reedy Wader's Rest, a denser Oldroot Wood, an asymmetric Espalier End, hedged fields, copses and a deer pond across the west.

- **FX19 HUD, map and phone layout:** no more overlapping buttons on phones (checked at 390x844 and 844x390), big-map labels no longer pile up and the phone map fills the screen, a decluttered minimap, one toast queue, the Options and Ledger fixes.

- **FX20 the Gnomlet:** every menu-like panel (Bag, Ledger, Kiln-Shield, Jobs, Kerbside Exchange, all journals) now opens inside the tablet with one look and Back/Home; regrouped tiles, game-time clock, a music volume slider, radio ducking under calls, wood and stone footsteps, tablet sounds; compact achievement toasts on phones.

- **FX24 story act IV and the lore:** the finale plays as one run (each part starts where the last ended), the PA code from #62 used, four epilogue variants for both endings and Cam's choice, no spoken "Previously:" or needless fees in act IV, and the lore brought in line with the shipped finale (ruling R-273).

- **FX23 story act III:** the crew is back (a Tansy or Pip call after each part is cut, Tansy's raised voice about the bay, Pip's one "Okay, hear me out"), #46 flown through a checkpoint over the dome, #50 an on-foot run with no more "first meeting" slip, #44's run home chased by the HOA boat, #53 renamed "The Stopping Stone", no spoken "Previously:" or needless fees in act III.

- **FX22 story acts I-II:** no spoken "Previously:" or needless fees in quests #1-#35, no more than two passenger runs in a row, the Founder's Boot told in order (a float the size of a shed), the #35 betrayal revealed once, Pip's moment in #14 visible, scene weather and light per scene.

All 24 fix epics of round 1 are merged.

### In progress
- **HB1 hotfixes (done, see above)** for reports after #372: crash on iPhone Safari, crash on the Spokewheel ferris wheel, can't leave a crashed plane ("too close to ground"), loading-screen postcards not clickable, distant camera shaking when walking down a slope.
- **Editorial-review fix epics** still open: FX07, FX08, FX10, FX13–FX20, FX22–FX24 (`docs/roadmaps/gta-batch-3/review/fix-plan.md`), plus **HB2** golf play (fairway shapes, club clipping, swing animation, aim trail, ball visibility and finder, club shown, golf cart) and **HB3** NPC driving (turn overshoot, traffic collision gaps).
- Then a second editor pass, the requirements audit of L01–L125, demos.

### Tested
Each merge: game build, full test suite, package tests, lore, smoke. Not tested on a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
