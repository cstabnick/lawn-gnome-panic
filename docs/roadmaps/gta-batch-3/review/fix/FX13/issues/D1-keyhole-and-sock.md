Epic: FX13 wave 1, issue D1 (Sonnet): the Keyhole becomes a rock arch; the lodge sock reads as a sock
Depends on: none
Findings: G4#25 (should); FX12 hand-off (the Woolly Sock Lodge's sock reads as a striped chimney from some angles)

(Paste of `_env.md` goes here when launched.) Your port: 5524. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-D1\`.
Editor shots (before): `keyhole.png`, `phoneKey.png`; FX12's lodge shot shows the sock problem (no file: look at the lodge yourself).

## Goal
1. The Keyhole (the Spine Cut's named landmark, achievement) reads as "a rock arch left standing over the road", part of
   the ridge, not a concrete footbridge: today it is an 18 m flat box lintel on box pillars 12.5 m tall, standing on the
   road bed of a 25 m-deep gorge, its top floating halfway up the cut, flat dark grey with a green underside.
2. The giant knitted sock hung over the Woolly Sock Lodge's door reads as a sock from every side, not as a striped
   chimney (today: a vertical stack of red/white boxes with a small foot).

## The editor's fix (#25)
Rebuild the arch from irregular stacked rock blobs (balls and rotated boxes in the stone, slate and moss palette) with a
curved soffit (the underside an arch, not a flat beam). Scale it (about 2.2) or set it higher so the lintel's top joins
both gorge rims, so it reads as the ridge left standing. Keep the 8.5 m clearance over the road. Put the red ribbon and
the bird nest on top where the camera sees them.

## Read first
- `packages/prefabs/src/catalog/gta-mountain-places.ts` around line 105: the `keyhole-arch` `PrefabDef` (`parts`:
  `{ s: 'box'|'ball'|'cyl'|..., d: [...], at: [x, y, z], rot?: [deg...], c: '<palette colour>', scale?, seg? }`;
  `footprint`, `about`, `examine`). Read `packages/prefabs/README.md` for the part shapes and palette names, and
  `docs/roadmaps/prefab-library/_common.md` for the catalog rules (part count limits, `about` must match the shape).
- `games/gnome-theft-auto/src/mountainRoutes/spinePlan.ts` lines 20-70: `ARCH_SCALE = 1.1`, `ARCH_PILLAR_X = 7.5`,
  `ARCH_PILLAR_R = 1.6`, `ARCH_PILLAR_H = 12`, the arch prop and its two pillar colliders (`solids`).
- `games/gnome-theft-auto/src/mountainRoutes/defs/spineCut.ts`: `SPINE_CUT_SPOTS.keyhole = { x: 576.5, z: -1195.8,
  yaw: 1.317 }` (the deepest point of the cut; yaw is the road's direction; the arch's local x spans the road), the
  route's `width` 7 and `shoulder`.
- `games/gnome-theft-auto/src/mountainRoutes/spinePlan.test.ts` and `spine.geometry.test.ts` (arch tests: one arch at
  the keyhole, lintel across the road, pillars clear of the road, clearance).
- `packages/prefabs/src/catalog/gta-winter-lodge.ts` lines 7-60: `woolly-sock-lodge`; the sock is parts at lines 42-54
  (boom, hanger, seven stripe boxes 1.1 × 0.3 × 0.46, cuff, heel, foot, toe) at x -2.6, z 4.15, y 2.3-4.9.

## Change
- `keyhole-arch` (prefab): rebuild as irregular stacked rock: each pillar 4-6 overlapping rock pieces (balls squashed
  with `scale`, boxes rotated a few degrees, sizes varying) that widen towards the foot; a lintel of 5-8 overlapping
  pieces whose underside forms a curved soffit (lower at the shoulders, highest over the middle); moss/lichen on the
  top surfaces and in patches; the bird nest and a red ribbon on top of the lintel. Keep the opening at least 11 m wide
  and 8.5 m high at prefab scale 1 (you may change these numbers only if `ARCH_SCALE` changes to keep the same
  clearance in the world). Update `footprint`, `about` (it must describe the new shape and sizes) and keep `examine`.
  Mind the part budget in `_common.md`.
- `spinePlan.ts`: choose `ARCH_SCALE` (about 2.0-2.4) and, if needed, a vertical offset, so that at the keyhole the
  lintel's top meets the gorge rims on both sides. Measure the rim: in a probe test print `heightAt` along the road
  normal at the keyhole (lat −30..+30 m every 2 m) and the road top. The arch must not float: its pillar feet sit on the
  road bed/verges (or, if you set it higher, the pillar feet sink into the cut walls) and the lintel top is within ~1 m
  of the rim heights. Keep the world clearance over the road ≥ 8.5 m and the road edge plus verge clear of rock (the
  existing tests). Update the pillar `solids` (`ARCH_PILLAR_X`, `_R`, `_H` × scale) to match the new pillars.
- `spinePlan.test.ts` / `spine.geometry.test.ts`: keep green; update constants only where the new scale forces it, and
  add a test that the arch's top (prefab height × scale + base) is within 1.5 m of the lower gorge rim at the keyhole.
- `woolly-sock-lodge` (prefab): reshape the sock so it reads as a sock from any side: a rounded leg (`cyl` parts,
  red/white rings, slightly tapering) hanging from the hanger, a clear bend at the heel, a foot pointing forward
  (+x or +z away from the wall) with a rounded toe (`ball`), a turned-down white cuff at the top, and hung a little
  tilted (rot a few degrees) so it does not read as a vertical column. Keep it on the boom (same attach point), keep
  it clear of the roof/chimney (≥ 0.3 m from the chimney in every direction), and do not change any other part of the
  lodge. Update the `about` only if it mentions the sock's shape.

## Done when
- `npm test -w packages/prefabs` passes (exit 0).
- `cd games/gnome-theft-auto && npx vitest run src/mountainRoutes/spinePlan.test.ts src/mountainRoutes/spine.geometry.test.ts src/winter/hill.test.ts` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5524): the Keyhole from the road both ways and from the pull-in: `keyhole:530,-1210,1.32`,
  `keyholeBack:620,-1185,-1.82`, `keyholePull:514.6,-1226.4,1.2`, plus `keyhole` at `--size 390x844`; the gallery
  check: `npm run dev -w games/prefab-gallery` is optional. The lodge (the lodge stands near (-360, -1010); find it with
  `grep -rn "woolly-sock-lodge" games/gnome-theft-auto/src/winter/`): three shots from the front, the side and
  three-quarter back. Look at each; iterate until the arch reads as natural rock joined to the ridge and the sock as a
  sock. Run the z-fight check (see Environment) at the keyhole.

## Out of scope
Any other prefab, `src/winter/*.ts` (the lodge's placement), the Spine Cut road def, the Spine plan's signs and gags.
