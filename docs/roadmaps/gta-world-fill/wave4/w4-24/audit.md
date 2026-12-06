# W4-24 fog audit

## Where fog is set

- `src/world.ts` (buildWorld): `scene.fog = new THREE.Fog(COLORS.sky, VIEW.fogNear, VIEW.fogFar)`. Linear fog (three's `smoothstep(near, far, depth)`), near 150, far 420 (`VIEW` in `src/config.ts`). `camera.far` 900.
- `src/atmosphere.ts`: `computeAtmosphereState` blends the keyframe fog colour and near/far scales by time of day and biome; `applyWeatherLook` shrinks near/far and greys the colour for overcast and mist; `createAtmosphere.update` eases the values and writes `scene.fog.color/near/far`. The drawn fog colour was `lerp(fogHex, skyHex, FOG_TO_SKY = 0.8)`, one number for every hour and weather.
- Other writers of the same Fog object: `easterEggs.ts` (porch pulls far to 180), `interiors/runtime.ts` (indoor 80..600), cutscene directors (own Fog 14..40, restored after), `minigames/gta-getaway.ts` (own scene).
- Sky: `scene.background` is a flat colour (`skyHex`). There is no sky dome.

## Cull and skyline against the fog

- `src/cull.ts` `CULL_DIST` draw distances: tiny 80, detail 140, prop 220, gnome 170, vehicle 300, tree 340, cell 420, building 520, landmark infinite. `TERRAIN.chunkViewDistance` 560. All but the small classes end at or beyond fog far (420), so the big cull edges were already inside full fog. The small-class pops (80 to 340 m) sat in thin fog (0 to 50 percent).
- Skyline towers are `landmark` (never culled) and use fogged materials, so past 420 they are the fog colour; only `camera.far` 900 clips them.

## Where the abrupt edge came from

1. Fog colour != sky colour. 20 percent of the time-of-day fog colour (paler or warmer than the sky) survived at the far end, so the fully fogged ground made a visible silhouette line against the flat sky at the horizon.
2. The fog started late (150 m). On a low camera looking along the ground, 150 to 420 m covers only a few pixel rows near the horizon; every nearer metre is unfogged, so the ground colour runs right up to the horizon and the whole fade happens in a thin strip.
3. The smoothstep curve is steep in the middle (a wall) and flat at 1.0 exactly at far.
4. One colour weight for every time and weather (a sunset horizon and a rain horizon were treated the same).

Not an issue: no visible clip plane (fog is 1.0 well before 900) and the 520 and 560 cull edges are inside full fog.

## Baseline shots (shots-before, 390x844, Dust Flats road hill at 545,30 facing west, and the Turfton main street at 0,-60)

- hill-noon: the tan desert runs unfogged to a crisp line against a paler sky; a hard horizon edge.
- street-noon: the street ends in a pale blob; far towers sit as faint ghosts against a slightly different sky tone.
- hill-golden: orange ground meets a lighter orange sky in a sharp band at the horizon.
- street-rain: buildings stop at a flat grey wall of fog a few blocks out, then a lighter grey sky.

## Fix (this PR)

- `src/atmosphere/fogTable.ts`: the curve (`1 - exp(-(2.2 t)^2)`, `t = (d - near) / (far - near)`: zero with zero slope at near, 0.992 at far), installed by patching three's `fog_fragment` chunk so the existing `THREE.Fog` object and its animation keep working; and the table `FOG_TO_SKY_TABLE` (6 times of day x clear/mist/rain/snow, eased by phase and weather intensity). Colour: `horizonHex(fogHex, skyHex, weight)`.
- `VIEW.fogNear` 150 to 70 and `fogFar` 420 to 430 so the haze starts early enough to show on a grazing view (the cull edges of props at 140 to 340 m now sit in 25 to 85 percent fog).
- `app.ts` passes the weather kind and intensity to `setWeatherLook` (wiring only; the weather logic is unchanged).
- Not changed: world geometry, weather schedule, `applyWeatherLook` range numbers (kept as the weather fog ranges).
- Known limit: the camera far plane (900) is not hidden by name, but the fade is at 1.0 by 430, so nothing past it is distinguishable from the sky except the 3 to 12 percent table gap, which is the intended horizon glow.
