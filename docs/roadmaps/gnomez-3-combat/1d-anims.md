Epic: 1 (weapon system modules)
Depends on: none
Worker: needs taste (animation feel); run on Sonnet.

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
Hand-made procedural keyframe clips for every attack and hit reaction, and the pure sampler that turns a clip and a time into a pose. These replace a crude one-axis arm swing, so the point is FEEL: anticipation (wind-up), a fast strike, follow-through, recovery.

## Read first
- `games/gnomez-3/src/combat/types.ts`: `ClipId`, `CLIP_IDS`, `AnimKey`, `AnimPose`, `AnimClip` (channel meanings are in the doc comments).
- `games/gnomez-3/src/combat/anims.ts`: the stub you replace (keep `CLIPS`, `zeroPose`, `sampleClip`, `clipTiming` with their signatures).
- `packages/gnome/src/model.ts` around `makeArm` and the arm/rig setup (lines ~150-170 and ~460-500): the arms are pivots at the shoulders; `rotation.x` 0 hangs down, negative swings forward and up (-PI/2 points straight ahead, about -2.8 is overhead), positive swings back. The right arm sits at negative x. Work out the sign of `rotation.z` that lifts each arm OUT to the side from that code, and write it in a comment at the top of anims.ts.
- `games/dayg/src/scene/playerView.ts` lines 200-260: an older one-off swing, for reference values only.

## Change
- `games/gnomez-3/src/combat/anims.ts`:
  - `sampleClip(clip, u, out)`: clamp u to 0..1. For each channel of AnimPose separately: take the keys that define that channel; before the first such key and after the last, use 0 if that key is not at t 0 / t 1 respectively (i.e. treat an implicit 0 at t 0 and t 1), otherwise hold. Between two keys use smoothstep easing (`k = x*x*(3-2*x)`). Write all nine channels into `out` and return it.
  - `CLIPS`: one clip per ClipId, with `id` equal to its key. Every clip starts and ends at the rest pose (all channels 0 at t 0 and t 1) so it blends in and out. Attack clips set `hitAt` at the moment of contact and `trail` to the window where the weapon moves fast (it ends at or after hitAt). Reactions: `hitAt` 0, no `trail`.
  - Timings (durationS / hitAt) to use: jab 0.28/0.45, hook 0.36/0.5, uppercut 0.45/0.55, haymaker 0.7/0.62, chop 0.42/0.5, backhand 0.4/0.48, overhead 0.55/0.58, spin-slash 0.7/0.55, thrust 0.38/0.5, double-thrust 0.5/0.72 (two pokes, the blow counts on the second), sweep 0.6/0.55, slam 0.7/0.62, flurry 0.7/0.75 (three quick blows, the last counts), leap-slam 0.95/0.7, react-flinch 0.3, react-stagger 0.55, react-knockdown 1.1, zombie-lunge 0.5/0.55, zombie-swipe 0.45/0.5.
  - What each should look like (right hand holds the weapon; use the left arm and the rig for balance):
    - jab: right fist straight forward and back, small lean in. hook: right arm out to the side and round, torso twist. uppercut: dip, then drive up with arm rising from low to high, small hop. haymaker: big wind-up twist away, step in (lunge), huge round swing.
    - chop: raise forward to about head height, cut down diagonally. backhand: arm across the body, then sweep out to the right with a twist. overhead: both arms up behind the head, lean back, then whip down with lean forward. spin-slash: arm out to the side, a full torso twist (twist sweeps through about 2*PI is not possible on one channel range, so use a big twist one way then the other, with roll) and dip.
    - thrust: pull back, lunge forward with the arm straight ahead. double-thrust: two quick pokes. sweep: low, wide arc from one side to the other with a dip.
    - slam: both arms up high, hop (dip positive), then crash down with a deep dip and lean forward. flurry: three quick alternating short swings (right, left, right). leap-slam: crouch, big hop (dip up to ~0.25), arms overhead, then a hard landing with deep dip and lean.
    - react-flinch: quick lean back and small shove back (lunge negative), arms jerk up a little. react-stagger: bigger lean back, roll to one side, arms flail, step back. react-knockdown: lean far back (about -1.2), drop (dip about -0.3), arms up, hold, then recover.
    - zombie-lunge: both arms reach forward (about -1.5), lean forward and lunge forward ~0.35 m at hitAt. zombie-swipe: right arm claws diagonally across, twist.
  - Keep lean within -1.3..1.0, roll within -0.6..0.6, lunge within -0.6..0.6 m, dip within -0.35..0.3 m, arms within -3.2..1.2.
- `games/gnomez-3/src/combat/anims.test.ts` (new, vitest): every id of CLIP_IDS has a clip with that id; keys sorted by t within 0..1; durationS > 0; hitAt within 0..1; attack clips (the first 14 ids) have a trail window containing hitAt; sampleClip at u 0 and 1 gives all channels ~0 for every clip; the channel ranges above hold when sampling 50 points; a hand-made two-key clip interpolates with smoothstep (u 0.5 gives the midpoint) and holds/implicit-zero rules work.

## Contract
```ts
export const CLIPS: Record<ClipId, AnimClip>;
export function zeroPose(): AnimPose;
export function sampleClip(clip: AnimClip, u: number, out?: AnimPose): AnimPose;
export function clipTiming(id: ClipId): { durationS: number; hitAt: number };
```
Pure: imports only from `./types`. No three.js.

## Done when
- `cd games/gnomez-3 && npx vitest run src/combat/anims.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
Every other file (the view code that applies poses is another worker's).
