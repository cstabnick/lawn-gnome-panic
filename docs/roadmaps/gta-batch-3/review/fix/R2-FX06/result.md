# R2-FX06 result: vehicles, jobs and racing

Shots are under `docs/roadmaps/gta-batch-3/review/shots/R2-FX06/` (git-ignored): `I2b/`, `I3/`, `I4b/`, `lead/`.

| Finding | Status | Evidence |
|---|---|---|
| G8#8 + D66 (top stake cap) | fixed | `streetRace/stakeCap.test.ts`, `wagerPanel.test.ts`; Boucle cap line in `cast.ts` |
| G2 N4 + D62 (meet off the forecourt) | fixed | `I2b/lb1.png` (clean forecourt), `I2b/near.png`, `across.png`, `phone.png` (kerb table); `meetScene.test.ts` "shows only the kerb table...", `meets.test.ts` |
| G7#14 + D65 (airtime) | fixed (test only, closed by design) | `ramps.test.ts` "every stunt ramp clears its jump (D65)", all 13 ramps in Arcade and Casual; no gravity or arcadeBoost change |
| G8#5 + G8 N1 (chef phone view) | fixed | `I3/port-chef.png`, `land-chef.png`, `desk-chef.png` |
| G8#6 + G8#29 (D67) | fixed | portrait wide shot `I4b/port.png`; lines audit: only `CLAP_LINE` (Kippy voice) and two `REACTION_WORDS` strings narrated, now in a speaker's voice; the rest were already spoken lines |
| G3#27 (Saltbucket Dash end) | fixed | `streetTracks.test.ts`, `lead/dash-end.png` |
| G7 N3 (Taxi, HOA van, Snail-Coach wheels) | fixed | `driveGrips.test.ts` (no longer in `NO_CONTROL`); no driving shot (no seat hook), test only |
| G7 N4 (Petit Pois passenger hat) | fixed | `gta-euro-fleet.ts` sunroof over both seats, pod on the rear deck; `npm test -w packages/prefabs` |
| G8 N5 (title colons) | fixed | `I4b/land.png`: "Tonight at Le Petit Groan · Hedges: What Is the Deal" |
| G8#30 (boo crowd unseen) | fixed | back-of-room cut on a `boo` reaction at level 5+; `I4b/boo.png`, `booport.png` (dev hook `?comedyboo` holds the cut) |

Carried over (D65 / D67): the Arcade landing squash (could), the react handle for interior NPCs, G7#16 (second lock-up).
