# W4-9 underglow audit (before the change)

**Drawn by:** `packages/glaze/src/fittings.ts`, `buildFittings`, the `loadout.underglow !== null` block. Not game code: `games/gnome-theft-auto/src/vehicles.ts` only builds the rig (`attachLoadout`), and the shop (`src/glazePanelPaint.ts`) only sets `loadout.underglow`.

**How:** one flat `PlaneGeometry` (0.95 x body width, 0.95 x body length) with a `MeshBasicMaterial`: car colour, opacity 0.45, additive blending, `depthWrite` false, `flatLayer(..., LAYER.marker)`, laid at y = 0.06 under the body. It sits in the `ground` group on the body root, so it stays at road level whatever the ride height. One material per car.

**Colours:** `UNDERGLOW_COLORS` in `packages/glaze/src/catalog.ts`, ten swatches (Glow-Worm Green, Moth Blue, Bramble Pink, Marigold, Violet Hour, Ember Red, Sunset Smoke, Frost Cyan, Lilac Fog, Lemon Zing), or `null` for none. `PRICES.underglow` = 120.

**Patterns:** one only. Every car pulses opacity `0.4 + 0.12 sin(3t)`; no per-car or per-kind variation. The glow is a hard-edged rectangle, it lights nothing (no real light, no effect on the road or nearby props), and it is as visible by day as by night.

**How many at once:** no cap. Every car with underglow in the loaded world draws its quad (parked player cars, traffic and race cars that carry a loadout). Cost is one transparent draw each.

**Gap against the brief:** nothing in the scene is actually lit by the glow. Fix: a fixed pool of real point lights lent to the nearest cars (`games/gnome-theft-auto/src/lights/pool.ts`), a halo plus edge strips for the emissive side, and a pulse for lowriders only.
