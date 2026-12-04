Epic: FX14 A (the east, parallel) · Issue A8: Rutbottom's jumps throw you (G5#30)
Depends on: none · Agent: Sonnet · Dev port 5548

(The Environment section the lead gave you applies.)

## Goal
Editor (G5#30): "on the Knobbly at full speed (26.9) down the start straight, the bike went over Clary's Hump (s 150, rise 1.5 m) with y going from 2.8 to 3.0 to 2.9. It didn't leave the ground ... The whoops are 0.3 m amplitude: barely felt." Fix: "raise the jumps to about 2.5-3 m with a sharper up-ramp (6-7 m) so a full-speed Knobbly gets 0.6-1 s of air ... Whoops amp 0.5. Tune with a scripted lap and an airtime readout." Brief: "Rutbottom jumps give a full-speed Knobbly 0.6-1 s of air (test)." Risk noted by the planner: raising the jumps changes the dirt race times and tests: update them. Mobile: the jumps must also work at a phone viewport (no new controls).

## Read first
- `src/raceTrack/defs/rutbottom.ts` (the TrackDef: `jumps` with `rise`, `up`, `down`; `whoops` with `amp`), `src/raceTrack/trackDef.ts` around line 320-345 (how a jump adds lift: `rise * ((d + up) / up)^1.6` on the way up, linear down over `down`), `src/raceTrack/rutbottom.test.ts`.
- How a ground vehicle follows the terrain and leaves it: `src/vehicles.ts` (`stepVehicle`, `ARCADE_AIR`), `src/simdrive.ts` if the dirt bike uses it, `src/config.ts` `VEHICLES['dirt-bike']` (the Knobbly Dirt-Mower; its top speed), and `src/airtime.test.ts` (how a test steps a vehicle headless: it mocks `./audio`, sets `globalThis.location`, builds a fake World `{ boxes: [], half: 2000 }`).
- Whether the track's relief reaches `heightAt` (terrain.ts applies the race tracks' relief; check that the jump's height is in `heightAt` along the centre line).
- Other tests that pin Rutbottom times or heights: `grep -rln "rutbottom" games/gnome-theft-auto/src --include=*.test.ts` (raceAi, trackMesh, streetRace, plan tests).

## Change
- `src/raceTrack/defs/rutbottom.ts`: tune `jumps` (rise ~2.5-3, `up` ~6-7, `down` as needed for a landing that does not slam) and `whoops` amp 0.5 (keep them 25 m from every jump and the line: rutbottom.test.ts checks it). A kicker whose lip is too sharp may make the bike nose-dive or the AI crash: check the race AI test still passes.
- New test `src/raceTrack/rutbottomAir.test.ts`: a scripted run of the Knobbly (`VEHICLES['dirt-bike']`, full throttle, steering to follow the centre line, e.g. aim at `T.frame(s + 12)`), started ~60 m before each jump at its top speed, logging and asserting the time between leaving the ground and touching down: 0.6 to 1.0 s for each of the two jumps. Print the measured airtime and the peak height above ground (an "airtime readout") with console.log.
- Update other tests only where their pinned numbers change because of the new profile, and say which in your report.
- `layout.golden.json`: do NOT regenerate it; if `layout.golden.test.ts` fails only because of the jump heights, say so (the lead regenerates it once).

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/raceTrack src/rutbottom src/airtime.test.ts` passes (rerun a timed-out file alone).
- Shots on port 5548: `hump:<a point ~25 m before Clary's Hump on the centre line, facing along the track>` and the same for Teasel's Table (compute the points with `T.frame(s)` from `src/raceTrack/tracks.ts` TRACKS.rutbottom); compare with the editor's `bike-hump.png`. The jump must be visible as a ramp from the approach (another worker adds the lip board and tyre wall; you only shape it).

## Out of scope
`src/rutbottom/*` (plan.ts and index.ts belong to other workers: they place lip markers at your jumps' `s`, so do not rename the jump ids `claryhump` / `teaseltable` or move their `s` by more than 10 m), the terrain paint and kernel (another worker).
