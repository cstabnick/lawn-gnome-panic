# CX1: collision audit of every new area (user item L126)

User, 2026-12-04: "I also want you to make sure that collision and such work in all the new areas. I don't want to
walk through objects."

## Goal

Nothing the player can see as solid lets them walk (or drive) through it, in every area added or changed in batch 3
and its fix rounds: Pardonlin and its districts, the coast (Saltbucket, boardwalk, pier), the north (Snowcap,
Capwood, Pail Pond, the High Tarn), the east (Rootwell, the Anthill, Rootwell Field, Pinwheel Ridge, Rutbottom), the
west and wild (Trellisdown, the vineyard and Brassknock Manor, Windfall Croft, Hedgeworth Links, Wader's Rest,
Loamdeep, the Unmown, the hunter camps, the west country fields), Turfton additions (Founders' Green, the Underspan,
Drainpipe Court, building sites, the Double Pot), and new interiors.

## Approach

1. **An automated check first (the foundation).** A test over the built world (`buildSimWorld()` or the layout the
   golden test uses) that lists every placed solid-looking thing: buildings, walls, fences, hedges, tree trunks,
   rocks, monuments, statues, kiosks, stalls, vehicles parked as scenery, benches, bins, lamp posts, signs, big props
   (anything a prefab marks with a footprint, plus hand-built scenery boxes over a height of ~0.5 m and a footprint
   over ~0.3 m). For each, check a collider covers its footprint (box or round, at the right height band). Report
   uncovered items grouped by region/module, with position and source file. Keep an explicit, commented allow-list
   for things meant to be walk-through (tall grass, reeds, flowers, bushes you can run over (L-items), smoke, light
   pools, canopies above head height, decals, water, the D-rulings that say so). The test fails on anything new.
2. **A walk probe.** A headless check that drives the player body (the real movement and `collide.ts` code) toward
   each flagged object from four sides and confirms it stops. Use it to confirm fixes, and spot-check vehicles too.
3. **Fix region by region** with workers (Haiku for mechanical "add the collider" work, Sonnet where a collider shape
   needs judgement: L-shaped buildings, arches, doorways that must stay open, stairs and ramps that must stay
   walkable). Use the prefab footprint (`packages/prefabs`, the field described near `types.ts:98`) where it fits;
   fix wrong footprints in the prefab catalog rather than per instance. Do not block doors, paths, quest spots,
   race routes, roads or vehicle spawns: the quest sim, quest fuzzer, race sims, `parkedRoads`, `interiorGate` and
   quest-spot tests must stay green.
4. **Collider perf.** Many new colliders must not slow the broadphase: check `collide.ts` uses its grid for the new
   ones and run `node tools/gta-perf.mjs` at a phone viewport in the densest areas (GR9: <= +15% frame time; if the
   machine is loaded, note it and move on).

## Known leads

- FX14: bins, coal chutes and bike sheds on Rootwell's building backs were left without colliders on purpose; give
  them colliders unless they block a path.
- Earlier merges hit allotment beds whose colliders clashed with the mowable guard: keep the mowable rules.
- FX15's waist-high grass and FX11/FX13 reeds are meant to be walk-through.

## Done when

The coverage test passes with a short, justified allow-list; the walk probe stops at every covered object; build,
full game tests, quest sim/fuzzer, prefab tests and smoke pass. `result.md` lists per region: objects found, fixed,
allowed through (and why).
