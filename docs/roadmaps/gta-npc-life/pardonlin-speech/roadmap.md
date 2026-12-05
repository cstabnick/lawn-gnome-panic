# Pardonlin: speech, not signs

Goal: Pardonlin paints no readable sign text. What the 477 sign texts said (shop banners, plaques, menu boards,
posters, street signs in the four district plans) is said by townsfolk instead, near where each sign stood.

## Decisions

- `plan.signs` stays as data (sites and jokes, still checked by `layout.test.ts`), but `town.ts` no longer builds
  the sign prefabs or `buildSignText` for Pardonlin. Other places that call `buildSignText` (Capwood, Brim Gap) are not
  Pardonlin and are untouched.
- Signs were grouped by proximity (22 m, at most 8 per group) into 200 `TalkSpot`s. A spot is one gnome standing in
  front of the nearest sign, on clear ground, saying its lines one per approach (`AmbientGnomeDef.lines`).
- No wayfinding relied on sign text (nothing reads it); district names come from the map and the existing residents.
- Out of scope: the 15 or so `kit.sign` plates inside Pardonlin interiors (`interiors.ts`), left for a follow-up.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 1 Foundation (lead) | `lines` rotation in `ambientGnomes.ts`, `pardonlin/talk.ts`, empty `talk/*.ts`, `town.ts` stops painting signs | 0 (written by the lead) |
| 2 Lines | each `talk/<district>.ts` filled | 4 parallel writers (one per district) |
| 3 Check (lead) | tests for talk data, build, tests, smoke | 0 |

## Issue (one per district, writer agents)

~~~~text
Epic: 2 Lines
Depends on: none

## Goal
Fill games/gnome-theft-auto/src/pardonlin/talk/<file>.ts with TalkSpots: for each draft cluster in <draft file>
(JSON lines: id, district, x, z, yaw, signs[{k,t}]) write one TalkSpot {id, name, x, z, yaw, lines}. Keep id, x, z, yaw
verbatim. Every sign text in the cluster becomes one line a townsgnome says, with the same wit.

## Rules
- Each line at most 90 characters, one or two short sentences, spoken (first or second person, e.g. "Soup of the
  day? Yesterday's. I stand by it."). No signage voice, no ALL CAPS shouting, no "\n".
- Name: a Continental first name plus a pun surname, unique in the file, fitting the cluster (a baker near BREAD signs).
- Search lore first: `npm run lore -- find <word>`; follow docs/lore/canon.md and docs/lore/entries/apocrypha/pardonlin*.md.
- Merge repeated jokes (two identical ANTIQUES banners) into one line or vary them. Keep at least 1 line per cluster.
- Export the const already declared in the stub, same name and type. LF line endings.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin/talk.test.ts` (in games/gnome-theft-auto) passes.
~~~~
