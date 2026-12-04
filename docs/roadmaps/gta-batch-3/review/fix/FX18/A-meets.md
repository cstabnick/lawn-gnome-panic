Epic: FX18 Jobs and racing · Issue A: the meets' own crowds, cheers and the Saltbucket pull-in
Depends on: none · Worker: Sonnet (taste) · Port: 5583

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
Each street-race meet has its own crowd voice naming its own flagger; Pardonlin's crowd stands only while a race is offered
there (the Opera forecourt belongs to the Opera the rest of the time); the Saltbucket Lay-By gets a tarmac pull-in with sand
drift so it reads as a lay-by.

## Decisions (final)
- D10 (race meet): each meet gets its own cheers, with the flagger's name taken from `cast.ts`; Pardonlin's cheers get a
  Continental flavour ("Pardon! Pardon! Faster, pardon!"); Pardonlin's crowd shows only while a race is offered.
- D15 (b): keep the Saltbucket meet's position, give it a tarmac pull-in with sand-drift decals under the meet. (Another
  issue extends the Dash to the sea and updates the lore; not you.)

## Contract (already in streetRace/types.ts, written by the lead; do not change types.ts)
```ts
// StreetMeet:
  crowdOnlyWhenRacing?: boolean;   // the crowd stands only while the book is open or a pickup race from this meet runs
  pad?: { x: number; z: number; hw: number; hd: number; yaw: number };  // a tarmac pull-in pad under the meet
// MeetCast:
  cheers?: readonly string[];      // this meet's crowd cheers (one per spectator, by index)
```

## Change
- streetRace/cast.ts: give each of the three meets `cheers` (6 each). Flaggers: skyway-foot "Wick "Chequers" Lisle" (Turfton,
  after dark, Carburettors), pardonlin "Odette Marchand" (Continental, Quai de la Boucle), saltbucket "Spade Ormerod" (the
  coast road, sand, gulls). Use the flagger's short name from `MEET_CAST[id].flagger.name` in the text (write it literally;
  keep them in sync). Turfton keeps today's lines (they are in meetScene.ts `CHEERS`, move them), Pardonlin gets Continental
  ones (pardons, queues, the Boulevard, geraniums; gently, no mockery), Saltbucket gets sea-and-sand ones. Before writing,
  run `npm run lore -- find Odette` and `npm run lore -- find Saltbucket` (from the repo root) and follow what lore says.
- streetRace/meetScene.ts: `spectator()` takes the bubble from `cast.cheers ?? CHEERS` (keep a generic fallback without any
  flagger name). For a meet with `crowdOnlyWhenRacing`, build the crowd lazily like the night crowd (createAmbientGnomes the
  first time it is needed) and only update/show it while racing is on; when it goes off, hide it: the ambient gnome API has
  no hide, so check `ambientGnomes.ts` for what `createAmbientGnomes` returns (if it has a root object or a dispose, use
  that; if not, keep the group's objects and set `.visible`). Add to the returned Area a method
  `setRacing(on: boolean): void` (export an extended type `MeetArea = Area & { setRacing(on: boolean): void }` from
  meetScene.ts). Lay `meet.pad` if present: a flat tarmac quad (dark grey, slight roughness) the size of the pad, following
  the terrain (`heightAt`) with a small lift and `flatLayer(material, LAYER.<the road/decal layer>)` from @lawn/depth (read
  packages/depth and docs/rendering.md for the layer names), plus 4-6 sand-drift decals (pale sand, irregular blobs,
  flatLayer one step above the pad) along its edges. Check: no z-fighting with the ground or the road.
- streetRace/meets.ts: set `crowdOnlyWhenRacing: true` on `pardonlin`; add `pad` to `saltbucket`: the meet sits east of the
  band road (flagger at x 949 on the road edge, organiser/bookie at x 979, centre (975, 140), area hw/hd 22). Make the pad a
  pull-in from the road edge east to under the organiser/bookie (e.g. centre ~ (966, 140), hw ~ 16 along x, hd ~ 18 along z,
  yaw 0), entirely off the road carriageway; adjust after looking. `meets.test.ts` checks spots against the world: keep it
  passing (add a test that the pad stays inside `area` and off roads, if roads are reachable from the test as the existing
  tests do).
- streetRace/index.ts: each frame, for every meet call `setRacing(on)` with on = (the wager panel is open for that meet) or
  (`session.active()?.meetId === meet.id`). Track which meet the open panel belongs to (openBook(meet)).

## Files you own
streetRace/cast.ts, streetRace/meetScene.ts, streetRace/meetScene.test.ts, streetRace/meets.ts, streetRace/meets.test.ts,
streetRace/index.ts, streetRace/index.test.ts.

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/streetRace` passes.
- Shots (port 5583): Pardonlin forecourt `lb1:-1712,-100,1.5` shows no race crowd; Saltbucket `sb:960,140,1.6` and
  `sb2:975,170,3.14` show the pull-in and sand drift, no flicker (also `npm run zfight -- http://localhost:5583/` with the
  query `?at=966,140,1.6` if that tool accepts a URL with a query; if it times out twice, note it and move on).

## Out of scope
streetRace/session.ts, streetRace/types.ts, quests/objectivesRace.ts, raceTrack/** (other issues).
