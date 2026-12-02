Epic: FX15 wave 2
Depends on: none
Worker: Sonnet (layout + dressing taste)

(Paste `_env.md` here.)

## Goal
Espalier End is built to its lore and stops reading as a ring of tombstones (review G6#20; decision D18). The village's
joke is Judge Quince "deducts points for symmetry, symmetry is for the HOA" - and today it is the most symmetric layout
in the game: 10 houses on a perfect circle, each with the same clipped topiary pair and a grey plinth planter that line
up like headstones from the green; one hedgerow piece, 4 espalier pears, no pear stand; and the `thatched-cottage` roof
reads as an upturned boat on a box.

## Decision D18 (final)
- twelve houses, jittered off the circle, each with a different, lopsided topiary entry;
- a long, wobbly hedge along the road, with No. 3 and No. 4 at two heights (the Feud);
- pear trees in every garden, and pears "in transit" at the road edge;
- a pear stand with a pear-shaped honesty box by the pump;
- fix the thatched-cottage roof proportions in the prefab.

## Read first
- `docs/lore/entries/apocrypha/espalier-end.md` (the lore: twelve houses, "a very long hedge", "more pear trees than gnomes", the pear stand by the pump, hedges kept "a little untidy to show they chose to", the Topiary Contest, the Pear Incident, the Feud). Do not edit lore; report any fact you had to decide.
- `games/gnome-theft-auto/src/living/hamletEspalier.ts` (yours): HOUSE_COUNT, RING_R, `planEspalierEnd` (houses, per-house dressing, the three stories, notice board, residents), `buildEspalierEnd`, `espalierPeople`.
- `games/gnome-theft-auto/src/living/config.ts` HAMLETS (centre (-1080, -420), r 75; the road `wicket-north-approach` runs along z -500 from x -950 to -1400, south of the hamlet). Read only.
- `packages/prefabs/src/catalog/gta-houses.ts` (`thatched-cottage`: you may fix its roof parts), `packages/prefabs/src/catalog/gta-hamlet-kit.ts` (`hedgerow`), `euro-espalier-pear`, topiary prefabs (grep 'topiary'), `packages/prefabs/src/catalog/gta-wild-espalier.ts` (yours, empty).
- `games/gnome-theft-auto/src/living/hamletEspalier.test.ts` if it exists (update counts it pins).

## Change
- `games/gnome-theft-auto/src/living/hamletEspalier.ts`:
  - HOUSE_COUNT 12. Positions jittered off the circle (radius ±4-6 m, angle ±6-10°, deterministic), each yaw turned a few degrees off "face the centre", no two neighbours alike; keep them clear of each other, the green, the pump and the road (check with the existing helpers / colliders).
  - Each house its own lopsided topiary entry: vary which topiary prefabs, their heights (one taller than its partner), a missing one, one leaning, one clipped into an odd shape; drop the grey plinth planters or vary them so they no longer read as headstones.
  - A long wobbly hedge (many `hedgerow` pieces, slight height and offset wobble, a couple of gaps and a gate) along the hamlet's road side; No. 3 and No. 4's shared hedge visibly two heights (the Feud).
  - A pear tree in every garden (a free-standing pear: an existing tree prefab tinted, or add `pear-tree` to `gta-wild-espalier.ts` with a few pear-shaped yellow-green fruit) plus the espaliered ones on walls; a few pears "in transit" at the road edge (fallen pears rolling toward the road, one in a gutter, a wheelbarrow of them).
  - A pear stand by the pump: a little table/stall with crates of pears and a pear-shaped honesty box (add `pear-stand` and `pear-honesty-box` to `gta-wild-espalier.ts` if nothing fits) and a short plate, e.g. "PEARS · PAY THE PEAR".
  - Keep the three stories, the notice board, the residents and any quest/stage spots (grep for `espalier` in `src/quests` to find spots that must stay clear) working.
- `packages/prefabs/src/catalog/gta-houses.ts`: fix the `thatched-cottage` roof so it reads as a thatched roof, not an upturned boat: a proper pitched/hipped thatch with eaves overhanging the walls, a ridge, sensible height for the walls (about 0.9-1.1 of the wall height). Other games use this prefab: keep its footprint and door position.
- `packages/prefabs/src/catalog/gta-wild-espalier.ts`: new prefabs, if any.

## Done when
- `npx vitest run packages/prefabs` passes; `cd games/gnome-theft-auto && npx vitest run src/living` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/E1/): `espalier-2:-1080,-420,0` (from the green: no tombstone line), `espalier-1:-1080,-470,3.1416` (from the road side: the long wobbly hedge, pears in transit), `espalier-pump:` at the pump looking at the stand, `espalier-cottage:` close on a thatched cottage, one 390x844. Compare with `FX15/before/espalier-2.png`.

## Out of scope
`living/config.ts`, other hamlets, other prefab catalog files.
