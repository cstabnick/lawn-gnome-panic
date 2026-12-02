Epic: FX10 wave 2 - F Pardonlin's two roundabouts, and a Continental warden (G2#21, G2#29)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
Place du Pot's island is a brown soil disc with coloured spheres, and the Hatwheel has the same planter as every
Turfton roundabout and no hat. The Pardonlin warden, Herr-Monsieur Lupin Pardoux, wears HOA green in a town that is not
an HOA town. After this issue: the Hatwheel's island carries a giant bronze gnome hat on a stone plinth with an "Allow
Several Laps" sign; Place du Pot's island carries an empty plinth with the plaque "Pot Not Included"; both islands have a
cobbled belt round their edge; the Turfton islands are unchanged. The Pardonlin warden wears a navy Continental uniform,
white gloves and a kepi visibly taller than the Turfton wardens' hats.

## Read first
- `roundaboutIslands.ts` (all; `buildRoundaboutIslands` builds every ring: grass disk, kerb, planter, the Hatwheel's
  lost-tourist vignette, a round collider). Pardonlin's rings: 'roundabout/hatwheel' (-1555, -30), island radius 16;
  'roundabout/place-du-pot' (-1500, 450), island radius 10.
- `pardonlin/ground.ts` (`pavingTexture('cobble')`, a procedural cobble CanvasTexture) and `@lawn/depth`
  (`flatLayer`, `LAYER`: the grass disk is on `LAYER.area`; put the belt one layer up, e.g. `LAYER.decal`).
- `pardonlin/town.ts` `buildSignText(signs)` (text on 'euro-poster-board' / 'euro-street-sign' faces, or free plaques)
  and `packages/prefabs/src/catalog/gta-pardonlin-platz.ts` for prefab style.
- `trafficDirectorsView.ts` (`buildWarden`: `randomTownLook({ hat, shirt: HOA_GREEN })`, `look.equipment = { head:
  'hoa-traffic-hat', hand: 'stop-go-paddle' }`), `trafficDirectors.ts` (`DIRECTORS`: the Pardonlin one has id
  'pardonlin-haute-cross'), `trafficDirectorsView.test.ts`; the hat prefab 'hoa-traffic-hat' in
  `packages/prefabs/src/catalog/cosmetics-head-b.ts` (copy its fit/anchor so the new hat sits on the head the same
  way; check `packages/gnome/README.md` for head-gear rules and `gear-clearance`).
- Lore: `docs/lore/entries/apocrypha/the-hatwheel.md`, `place-du-pot.md`, `traffic-hat-wardens.md` (read only).

## Change
- `packages/prefabs/src/catalog/gta-pardonlin-monuments.ts` (your file, registered): `pl-bronze-hat-monument` (a stone
  plinth ~2.4 m square, 1.6 m tall, with a cornice, and on it a giant bronze gnome hat ~4.5 m tall, slightly bent at
  the tip, verdigris at the brim; bronze/'gold-dark'-ish palette swatches) and `pl-empty-plinth` (the same plinth style,
  1.4 m, with a pale rectangle on top where a pot once stood and a small brass plaque face on the front). Full
  `PrefabDef`s with examine lines in the house voice.
- `packages/prefabs/src/catalog/gta-pardonlin-uniform.ts` (your file, registered): `pl-warden-kepi`, a head item like
  'hoa-traffic-hat' but navy with white bands and a gold badge, at least 40% taller than it ("too short", says
  Pardonlin), with a white peak. Use the same `uses`/category/anchor conventions as 'hoa-traffic-hat'.
- `roundaboutIslands.ts`: for the two Pardonlin rings only: no `roundabout-planter`; the monument in the middle (scaled
  to the island), a cobbled belt (an annulus from R - 2.2 to R - 0.25 with the cobble texture, repeat set so a cobble
  is ~0.2 m, on a layer above the grass), a few clipped box balls kept from the vignette on the Hatwheel, and the
  signs: "ALLOW SEVERAL LAPS" on the Hatwheel (a 'euro-street-sign' on the island facing the main approach, text via
  `buildSignText`), "PLACE DU POT\n(Pot Not Included)" as a plaque on the plinth's front. Keep the colliders. Keep the
  lost-tourist vignette's suitcase and signpost (move them clear of the plinth).
- `trafficDirectorsView.ts`: the director with id 'pardonlin-haute-cross' gets `{ hat: 0x1f2a44, shirt: 0x1f2a44 }`
  (navy), pants navy, `equipment.head: 'pl-warden-kepi'`; white gloves: two small white spheres (r ~0.065) added to
  `gnome.arms.left` / `gnome.arms.right` at the hand position (local (0, -0.32, 0)), built once. Turfton wardens keep
  HOA green. Extend `trafficDirectorsView.test.ts` if it builds wardens (the Pardonlin one is navy with the kepi).

## Contract
- `buildRoundaboutIslands(scene, boxes)` and `createDirectorViews(scene)` keep their signatures.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/roundabouts.test.ts src/trafficDirectorsView.test.ts src/trafficDirectors.test.ts`
  (from the game folder) passes; `npm test -w packages/prefabs` passes.
- Shots (desktop and one `--size 390x844`): `hatwheel:-1525,-30,-1.57`, `potfountain:-1500,425,0`,
  `warden2:-1462,-12,3.14` (the warden from the front), and a Turfton warden `warden1:60,18,3.14` unchanged. The hat
  reads as a hat at a glance; the belt does not flicker.
- `npm run zfight -- "http://localhost:5510/?at=-1530,-30,-1.57"` clean for your pieces (if it times out, say so).

## Out of scope
Everything except `roundaboutIslands.ts`, `trafficDirectorsView.ts`, `trafficDirectorsView.test.ts`, and the two
catalog files named above. Do not edit `roundabouts.ts`, `trafficDirectors.ts`, `pardonlin/` files or the lore.
