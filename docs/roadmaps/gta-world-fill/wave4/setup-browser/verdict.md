# Setup browser check: verdict

Each setup was played with `?cutscene=<id>&setup=100` at 390x844 (`tools/gta-setup-shots.mjs`), frame taken about 2.5 s after load, so the place caption is up. Shots in `shots/`. Captured after the fix below.

Fault found: the setup script had no actors, so the five scenes whose shot is `pushIn('<who>', ..., { toward })` framed nothing (ernie, lou, juniper in m28, loam, chard; plus `toward` ids bracken, watch-a, player). Fixed in `src/setup/prelude.ts`: the setup script now copies the scene's own actor definitions (same id, preset, position, yaw) for every id the authored shot names (`who`, `toward`, `over`). Locked by `src/setup/browserShots.test.ts`. The shots below for the five pushIn scenes are the fixed state.

Legend: place = place visible; speaker = the named speaker is on screen (n/a where the shot is a fixed point and names nobody).

| Scene | Place | Speaker | Notes |
|---|---|---|---|
| m40-the-capwood-run-intro | yes | n/a | Start line, crates and a small gnome (Lulu) mid-frame; wide, clear. |
| cams-cell-intro | yes | n/a | Door with "HOA HOLDING (WAIT HERE)" sign; Cam not in frame; reads as the pen. |
| m67-emergency-assessment-intro | partly | n/a | Park and sign; "City Hall" is not clearly identifiable; Hedda not in frame. |
| m69-the-combine-wakes-intro | yes | yes (Ernie, close) | Fixed. Close push-in, Heap barely visible behind him. |
| four-taps-intro | yes | yes (Big Lou) | Fixed. Gnomecino door only hinted in background. |
| m51-the-flock-stands-intro | yes | n/a | Dawn row, flamingo on the skyline. Clear. |
| m30-cams-big-night-intro | yes | n/a | Apron, brick building. An achievement toast overlaps Skip in the shot (dev state, not the scene). |
| m68-lights-out-intro | yes | n/a (a gnome stands left) | Stairwell door, rules sign. Best frame of the set. |
| m28-sibling-rivalry-intro | partly | yes (Juniper) | Fixed. Close; forecourt only as background. |
| m33-the-bench-lock-intro | yes | n/a | Bench, cone, lamp, Speedway behind. |
| tundra-intro | yes | yes (Loam) | Fixed. Frame was still fading in at capture; Loam under the great log, clear. |
| m50-trellisdown-tasting-intro | partly | n/a | Lamp post and parking sign dominate; the terrace is not clear. Left as authored. |
| m31-granny-cracks-intro | partly | n/a | A tree fills the right half and hides the cellar; barn visible behind. Left as authored. |
| dress-rehearsal-intro | yes | yes (Chard) | Fixed. Site stakes behind; a foreground strip (ground or wall) frames the top and bottom edges. |
| m48-the-groundskeepers-secret-intro | weak | n/a | Mostly empty green and sky with a hedge on the horizon; no ninth-green flag. Left as authored. |

Count: 15 of 15 show some of the place. The 5 shots that name a speaker (ernie, lou, juniper, loam, chard) now show that speaker; before the fix they had no actor to frame. No frame is inside a wall or cut off.

Remaining (authored shots, not touched, content choice): m31 tree occlusion, m48 empty frame, m50 and m67 weak place identification.
