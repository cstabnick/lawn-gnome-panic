# @lawn/procedural

Engine-free procedural animation. A layer solves a pose every frame from world signals instead of reading a keyframe
row. The package knows nothing about three.js, rigs or any game: parts are strings, poses are number triples.

## Contract

- **Pose**: `Partial<Record<Part, [x, y, z]>> & { lift?: number }`. `Part` is any string your rig uses.
- **Signals**: `Record<string, number | number[]>`. The game decides the names (`speed`, `door`, `target: [x, y, z]`).
- **`createProceduralLayer({ id, parts, rest?, update(dt, signals, state) })`** returns a layer. `layer.update(dt, signals)`
  gives the pose at full weight; with `null`/no signals it returns a copy of `rest` (default `{}`) and `update` is not called.
  `state` is a per-layer object that persists between frames (clocks, springs).
- **`stepSpring(state, target, dt, { rate, damping, max })`**: damped spring on `{ value, vel }` (`newSpring()`); `max` is the
  largest sub-step in seconds.
- **`seatLean(state, decel, dt, { fullDecel, maxLean })`** (`newSeatLean()`): forward lean of a seated body from vehicle
  deceleration. A stop leans positive then settles; no motion stays at 0.
- **`blendPose(from, to, k)`** and **`applyBlend(weight, layerPose, rest)`**: blend a layer in and out. `lerp` is exported too.

A game provides: the signals each frame, a ramped weight (0 to 1 and back), and the binding from a pose to its own rig.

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

## Not in the package

- Any three.js binding (setting `rotation`, `position.y` for `lift`); the game's animator does that.
- World signals (reading speed, doors, targets from a simulation).
- Prefabs, gear, keyframe rows, emotes. Game-specific solvers (Gnome Theft Auto's entry pose) stay in the game.
