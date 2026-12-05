Epic: R2-FX06 (one epic). Issue I2: the Boucle's race meet leaves the Opera forecourt; Commissaire Fonce keeps a
kerb table. Worker: sonnet (staging with shots).
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands, shots through the lock wrapper).

## Goal
Ruling D62: "the forecourt belongs to the Opera. Apply `crowdOnlyWhenRacing` to the meet's board, vignettes and regulars
as well. Commissaire Fonce stays, so the race can still be offered: she stands at the Boulevard kerb at the forecourt's
edge, off the portico axis, with a folding table and one small board."

Today the Pardonlin meet (`MEETS.pardonlin`, `streetRace/meets.ts`) always builds a big "LA BOUCLE DE PARDONLIN / Route
fermee. Closed road." board and three other signs, three vignettes (cafe grandstand, cone count, marshals' post), the
cones and tyre pile, and the organiser, bookie, flagger and two residents (`meetScene.ts` `regulars` are always built).
Only the crowd waits for a race. Reviewer's view `lb1` = (-1712, -100) looking east at the Opera Hall (hall at x -1668,
portico axis z = -100): the board fills a third of the frame.

## Decisions already made (do not reopen)
- At a meet with `crowdOnlyWhenRacing: true`, everything except the kerb table group appears only while racing
  (`setRacing(true)`: the book is open or a pickup race from this meet runs): the signs, the vignettes and their props,
  the cones and tyre pile, the flagger, the residents and the crowd.
- The kerb table group stands at all hours: Commissaire Aurelie Fonce (organiser, quest giver id `street-pardonlin`, keep
  the id) and the bookie Monsieur Bastien Pipette beside her (he takes the envelopes; the "Talk to" prompt and the wager
  panel are found by `meet.bookie`'s position, `streetRace/index.ts` `bookieNear`, reach 3.5 m, so the bookie must stand
  at the table), one folding table, and one small board.
- Where: the east kerb of the Boulevard, at the south part of the Opera forecourt, off the portico axis. The Boulevard's
  centre line at z -140 is x about -1697.1 (`pardonlin/districts/leftBank.ts` `BOULEVARD` points `[-1695, -170],
  [-1705, -30]`, linear between them), 7 m wide, so its east kerb is at about x -1693.6 and the pavement runs east to
  about x -1690.4, where the forecourt setts begin (setts x -1698..-1648, z -153..-40). Start from
  `kerbTable: { x: -1692.4, z: -141.5, yaw: -Math.PI / 2 }` (the table, facing west, to the road) with Fonce and Pipette
  standing behind it (east, at about x -1691.3) facing west, and move it by shots until it reads as a little official stand on the kerb
  edge of the forecourt. Keep it within about a 4 x 3 m spot. Keep it clear of the existing props near there: the
  OPERA HALL TONIGHT poster at (-1693, -123), the lamp post at (-1692.5, -118), the ticket kiosk at (-1683, -131) and
  its queue posts (x -1685.4..-1689.9 at z -129.2 and -132.8), the QUEUE HERE menu sign at (-1692.2, -131), the flower
  trough at (-1682.2, -135.2). Stay south of z -136 and north of z -152, and at least 0.5 m off the road edge.
- The small board: one `buildSignText` sign (`kind: 'menu'` or `'poster'`, see `PlanSign` in `pardonlin/plan.ts`), text:
  `LA BOUCLE\nCourse autorisee.\nAsk at the table.` (no accents: the sign font has none). Face it to the Boulevard.
- The folding table: reuse a prefab. Look in `packages/prefabs/src/catalog/` for a small table (for example `table`,
  `side-table` in `furniture.ts`, `groan-cafe-table-small` in `gta-comedy.ts`); `folding-chair` exists in
  `gta-golf-nine-props.ts`. Use `getPrefab(id)` to check it exists. No collider for the table group (decoration only;
  collision belongs to another epic), and do not push any box for it.
- Vignette props at a racing-only meet push no colliders (they come and go; a hidden prop must not be an invisible wall).

## Read first
- `streetRace/meetScene.ts` (whole file): `buildMeet`, `place`, `buildStaticCells`, `buildSignText`, `regulars`,
  `racingOnly`, `setRacing` (how the racing crowd is created on first use and then shown or hidden by `visible`).
- `streetRace/meets.ts` (`MEETS.pardonlin`), `streetRace/types.ts` (`StreetMeet.kerbTable`, already added; `MeetSpot`).
- `streetRace/meetScene.test.ts`, `streetRace/meets.test.ts` (area, road and people checks).
- `streetRace/cast.ts` (`MEET_CAST.pardonlin`: names, signs, vignettes).

## Change
- `streetRace/meets.ts`: on `pardonlin` add `kerbTable`, and move `organiser` and `bookie` to the table (behind it, ~0.8 m
  apart, facing the road). Leave the flagger, crowd, residents, vignettes and signs where they are (they stand only while
  racing). Update the comment.
- `streetRace/meetScene.ts`:
  - At a racing-only meet, build the signs, the vignette props, the cones, the tyre pile, the flagger and the residents
    into objects that are hidden until `setRacing(true)` and hidden again on `setRacing(false)`, the same way the racing
    crowd is (create on first need is fine; static props can be built once and toggled with `visible`). People are
    ambient gnomes (`createAmbientGnomes`): the ones that only stand while racing join the racing crowd's list, so they
    are built, updated and hidden with it.
  - Always build the organiser and the bookie (`always`), plus, when `meet.kerbTable` is set, the table prefab and the
    small board at the table spot (its own `buildStaticCells` batch or one more placement in the always batch).
  - Non-racing-only meets (Skyway Foot, Saltbucket) must look and behave exactly as before.
- `streetRace/meetScene.test.ts`: the "builds the scene, adds colliders" case must accept zero colliders for a
  racing-only meet. Add a case: for a racing-only meet, before `setRacing(true)` no object other than the always group
  (organiser, bookie, table, board) is visible; after `setRacing(true)` the signs, vignettes and people are; after
  `setRacing(false)` they are hidden again. (Mark the always objects with a `name` such as `meet-kerb-pardonlin` so the
  test can tell them apart, or count visible children before and after.)
- `streetRace/meets.test.ts`: the people-inside-the-area check must allow the organiser and bookie of a meet with
  `kerbTable` to stand within 3 m of `kerbTable` instead of inside `area`; they must still be off the road (the existing
  road check covers every spot).

## Shots (look at each)
- `lb1:-1712,-100,1.5708` (east, at the Opera) at the default size: no board, no vignettes, no cones on the forecourt.
- The table: a spot on the forecourt a few metres east and north of it, looking at it, for example
  `kerb:-1690,-134,3.1416` (facing -z) and one on the far pavement looking across, at 960x600 and `--size 390x844`.
  Adjust the table spot until the table, Fonce, Pipette and the board read clearly and nothing intersects a prop.
- `lb1` again with the book open is not possible from a shot; the test covers it.

## Done when
- `npx vitest run src/streetRace/` passes (from `games/gnome-theft-auto`).
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots `lb1` and the table spot saved under `docs/roadmaps/gta-batch-3/review/shots/R2-FX06/I2/`; report the final
  table coordinates.

## Out of scope
`streetRace/index.ts`, `session.ts`, `wagerPanel.ts` (issue I1), `cast.ts` and `types.ts` (the lead), anything under
`pardonlin/` (another epic dresses the forecourt; it keeps the kerb spot clear). No colliders.
