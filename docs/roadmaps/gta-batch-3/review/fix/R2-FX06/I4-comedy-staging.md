Epic: R2-FX06 (one epic). Issue I4: Le Petit Groan on a phone, its title, and the booing crowd seen. Worker: sonnet
(camera staging, iterated with shots).
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands, shots through the lock wrapper).

## Goal
Three findings on the comedy job (Le Petit Groan, a cellar club in Pardonlin):
1. **G8 N5**: the stage UI head reads "Tonight at Le Petit Groan: Hedges: What Is the Deal" (two colons). Make it
   "Tonight at Le Petit Groan · Hedges: What Is the Deal" (`workplaces/comedy/stageUi.ts`, the `su-head` line).
2. **G8#6 (phone part)**: on a portrait phone (390x844) the wide shot loses the front row of the audience (round 1 noted
   it falls out of frame). The interior NPCs cannot react (a react handle is deferred by ruling D67), so the audience's
   backs in the front row are what sells "a crowd watching": keep the stage, the comedian and the front row's backs in
   the clear band between the stage UI's head and its bottom controls, in portrait (390x844), landscape phone (844x390)
   and desktop (960x600).
3. **G8#30**: at comedian level 5 and up ("Cult Disappointment", `BOO_LEVEL` in `material.ts`) a crowd that came to boo
   stands at the back of the room (`BOO_CROWD`, interior-local x +-5..6.4, z 4.9..5.2, facing the stage), but the wide
   shot looks at the stage from in front of the audience, so they are never seen. Make them seen: for example, when a
   beat's crowd reaction is `boo` (or the first bad reaction of a set) at level >= BOO_LEVEL, cut for about 2 s to a
   shot from the stage looking at the back of the room (the same `deps.showroom({... centered: true })` way the
   heckler cut works, `cutSeat` / `cutUntil` in `cameraShot()`), or widen the opening shot so the back row shows.
   Pick what reads best in the shots. Do not move `BOO_CROWD` (`material.ts` belongs to another issue).

## Read first
- `workplaces/comedy/runtime.ts`: `WIDE`, `cameraShot()` (wide shot, the heckler cut, the followed tomato), the poster and
  `buildBooCrowd()`, the dev hook `?comedyset` (about line 59 and 265: it walks into the club and starts a set; at
  level >= BOO_LEVEL it builds the boo crowd).
- `workplaces/comedy/stageUi.ts`: the head line and the layout (head height, bottom controls) in portrait and landscape.
- `workplaces/comedy/club.ts`: the room (`CLUB.stage`, `CLUB.seats`, `CLUB.size`).
- `workplaces/comedy/material.ts` (read only): `BOO_LEVEL`, `BOO_CROWD`.
- `camera.ts` lines 160-180 (`ShowroomTarget`) and `stepShowroom` (about 453-500), read only: with `centered: true` the
  camera looks at (x, y + radius * 0.55, z) from `distance` at `fixedYaw` / `fixedPitch`, no view offset.
- `workplaces/shift.ts` `workLevel` and `jobs/career.ts` (`sharedJobsStore`): where comedy XP is saved, so a shot can
  start at level 5 (the shot tool's `--storage <file.json>` writes localStorage keys before load).

## Change
- `workplaces/comedy/stageUi.ts`: the title separator (item 1); a smaller head in portrait only if the framing needs it.
- `workplaces/comedy/runtime.ts`: a portrait preset of `WIDE` (chosen by the window shape when a set starts and on resize,
  named constants with a why comment) that keeps the front row in frame; the boo-crowd cut or framing (item 3).

## Shots (look at each; iterate)
From the worktree root, url `http://localhost:5546/?comedyset`, spot `groan:0,0,0` (the hook does the rest), `--wait 14`:
- `desk-comedy` (960x600), `port-comedy` (`--size 390x844`), `land-comedy` (`--size 844x390`): stage, comedian and the
  front row's backs between the head and the controls; the head reads "Tonight at Le Petit Groan · ...".
- `boo-comedy`: the same at level 5 (a `--storage` JSON file in your shot folder that sets the jobs save so comedy is
  level 5; work out the key and shape from `jobs/career.ts`), with `--wait` long enough to reach a boo (try 25-40): the
  boo crowd visible. If a boo is too random to catch in a shot, add a dev-only `?comedyboo` query that forces the cut
  once a few seconds into a dev set, and say so.
Save under `docs/roadmaps/gta-batch-3/review/shots/R2-FX06/I4/`.

## Done when
- The shots above meet the bar (say what each shows).
- `npx vitest run src/workplaces/comedy/` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.

## Out of scope
`workplaces/comedy/material.ts` and `workplaces/gnomazon/**` (issue I5 rewrites lines there), `camera.ts`,
`club.ts` (unless a camera needs one small light; say so), every other workplace.
