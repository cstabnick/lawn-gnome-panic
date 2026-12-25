# @lawn/procedural

Engine-free procedural animation. A layer solves a pose every frame from world signals instead of reading a keyframe
row. The package knows nothing about three.js, rigs or any game: parts are strings, poses are number triples, signals
are plain numbers. `src/generic.test.ts` is a second consumer (a fake rig, no engine) that proves it.

## Contract

- **`Signals`**: `Record<string, number | number[]>`. The one and only signal type. The game picks the names (`speed`,
  `door`) and encodes everything as numbers: a point is `[x, y, z]`, a flag is 0 or 1. No objects, booleans or strings.
- **`Pose<Part>`**: `Partial<Record<Part, [x, y, z]>> & { lift?: number }`. `Part` is any string your rig uses.
- **Layer spec**: `createProceduralLayer<Part>({ id, parts, rest?, update(dt, signals, state) })`.
  - `parts`: the parts the layer drives; the rest of the rig is left alone.
  - `rest`: the pose when the world gives no signals (default `{}`).
  - `update`: solves the pose at full weight. `state` is a per-layer object kept between frames (clocks, springs).
  - The layer: `layer.update(dt, signals)` returns the pose; with `null`/no signals it returns a copy of `rest` and
    does not call `update`. Also `layer.id`, `layer.parts`, `layer.rest`.
- **Blend**: `blendPose(from, to, k)` per part (a part missing on one side counts as `[0, 0, 0]`, `lift` as 0) and
  `applyBlend(weight, layerPose, rest)` (weight clamped to 0..1; 0 gives `rest`, 1 gives the layer). `lerp` too.
- **Springs**: `stepSpring(state, target, dt, { rate, damping, max })` on `{ value, vel }` (`newSpring()`), `max` being
  the largest sub-step in seconds. `seatLean(state, decel, dt, { fullDecel, maxLean, spring?, accelRate?, backFraction? })`
  with `newSeatLean()`: the forward lean of a seated body from vehicle deceleration (a stop leans forward then settles,
  no motion stays at 0). `state` holds `value` (the lean), `vel` and `decel` (smoothed); reset by zeroing them.

## What the game provides

1. **The mapping from its objects to plain numbers**, in one function at the seam, called each frame before
   `layer.update` (e.g. `target: {x, y, z}` becomes `[x, y, z]`, `seated: true` becomes 1). Keep it the only place that
   knows both worlds, so no casts are needed.
2. **A ramped weight** (0 to 1 and back) and `applyBlend(weight, pose, rest)` to fade a layer in and out.
3. **Its own `applyPose`**: writing a pose to the engine (three.js rotations, `lift` as height), plus any
   game-specific limits (an arm clamp). The blend math itself must come from the package, not be rewritten.
4. Its tuning (a `SeatLeanConfig`, spring constants) and any game-specific solver.

## Adoption example

```ts
import { applyBlend, createProceduralLayer } from '@lawn/procedural';

const rig = { parts: { tail: [0, 0, 0], head: [0, 0, 0] } as Record<string, number[]> };
const wag = createProceduralLayer({
  id: 'wag',
  parts: ['tail'],
  update(dt, s, state) {
    state.t = (state.t ?? 0) + dt * Number(s.excited ?? 0);
    return { tail: [0, Math.sin(state.t * 10) * 0.5, 0] };
  },
});
let weight = 0;
function frame(dt: number, excited: number) {
  weight = Math.min(1, weight + dt / 0.2);                   // blend in over 0.2 s
  const pose = applyBlend(weight, wag.update(dt, { excited }), wag.rest);
  for (const p of wag.parts) rig.parts[p] = pose[p] ?? [0, 0, 0]; // your binding
}
```

## Body kit (`src/body.ts`)

A body of 3 spheres (hips, chest, head) and its contact response against boxes, so a pose can be checked for clipping.

- `bodySpheres(pose, sizes)`: sphere centres from a `Pose` (`hips`, `chest`, `head` rotations, x pitches forward, z
  rolls, angles add up the spine; `lift` raises all) and `BodySizes` (`hipsHeight`, `chestLen`, `headLen`, `radii`,
  optional `at` origin and `yaw`). Returns `[{ c, r }, ...]`.
- `skinned(sphere, skin = 0.05)`: the sphere inflated by a forgiving margin.
- `collideBoxes(spheres, boxes)`: `Contact[]` of `{ sphere, box, depth, normal }` for each overlap with an
  axis-aligned `{ min, max }` box. The normal points out of the box. Pass skinned spheres to be forgiving.
- `resolveContacts(targets, contacts, freeSpots)`: each target whose sphere index has a contact moves to the nearest
  free spot, others are copied unchanged. A blocked body re-solves to a free point instead of freezing.

The game provides: the boxes (its obstacles in world space), the free spots (points it knows are clear, such as a stand
spot or a seat), the pose and sizes, and the mapping of limb targets to sphere indices (0 hips, 1 chest, 2 head).

## Not in the package

- Any three.js binding (setting `rotation`, `position.y` for `lift`); the game's animator does that.
- World signals (reading speed, doors, targets from a simulation) and their conversion to numbers.
- Prefabs, gear, keyframe rows, emotes, game-specific solvers (Gnome Theft Auto's entry pose lives in the game).
