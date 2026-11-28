## Environment (same for every issue of epic 2)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`, titled **Metal Gnome**: Vite + TypeScript + three.js 0.187, an original top-down
  stealth game. The player (codename **Garden Snake**, a garden gnome) sneaks through the New Neighbours' yard, guarded
  by Neatline troopers (gnomes in army gear), to stop the Metal Gnome, a two-legged lawn mower.
- Epic 2 is a stealth pass. Play-testing found: troopers spotted the player on the first frame, and a chasing trooper
  saw in every direction, so an alert never ended. This epic makes detection fair, adds quick hiding (tall grass you
  crawl through, upturned flower pots you duck under), gives troopers set patrol routes with pauses and look
  directions, and redesigns the four sneaking stages with a safe start.
- The planner already wrote the shared contract: `src/types.ts` (tile legend with 'g' and 'u', `Pose` 'hidden',
  `Player.hideCell`, `GuardDef.pauses/looks`, `Guard.pauses/looks/sawHide`, `ActContext`, events 'hide' / 'unhide' /
  'found'), `src/config.ts` (new GUARD numbers), `src/sim/grid.ts` ('g' and 'u' count as floor), stubs
  `actContext()` in `src/sim/world.ts`, `onPlayerHide()` in `src/sim/guards.ts`, `Input.setActLabel()` in
  `src/input.ts`, and the wiring in `src/app.ts`. Read them; do not edit `types.ts`, `config.ts`, `grid.ts` or `app.ts`.
- Four other workers edit other files of this game at the same time. Edit ONLY the files your issue lists. Keep every
  exported signature in your files as it is (you may add exports).
- Check your work with `npx tsc --noEmit -p games/hedge-protocol` from the repo root (safe while others edit). If it
  fails ONLY in a file you do not own, ignore that and say so in your report. Run your tests with
  `npx vitest run <path>` from `games/hedge-protocol`. Do not run `vite build`, do not start a dev server, do not commit.
- Simulation files (`src/sim/*`) are pure: no three.js, no DOM, no `window`.
- Directions: yaw 0 faces +z (down the screen), PI faces -z (up the screen), PI/2 faces +x (right), -PI/2 faces -x (left).
  Grid cell [col, row] has its centre at (col + 0.5, row + 0.5); row 0 is the top of the screen.
- All names, story and dialogue are original. Do not reference other video games or their characters.
- Mobile matters: UI targets at least 44 px, works at 390x844 portrait, respects `env(safe-area-inset-*)`.

### The shared contract (already in the code)

```ts
// types.ts (excerpts)
//   'g' tall grass (blocks nothing; a crawling player inside it is hidden beyond GUARD.grassCrawlRange, a standing one
//       is seen at GUARD.grassFactor of the range)
//   'u' upturned flower pot, a hide spot (blocks nothing; press act within reach to duck under it)
export interface GuardDef { id: string; kind: 'guard' | 'camera'; route: Cell[]; facing?: number; sweep?: number;
  /** Seconds to stand at each waypoint (index-matched to route; missing entries use GUARD.waypointPause). */
  pauses?: number[];
  /** Yaw to turn and look at while standing at each waypoint (index-matched; null or missing = keep facing). */
  looks?: (number | null)[]; }
export type ActContext = 'bonk' | 'open' | 'hide' | 'leave';
// Guard gains: pauses: number[]; looks: (number | null)[]; sawHide: boolean;   (createGuards already fills them)
export type Pose = 'stand' | 'crawl' | 'ornament' | 'hidden';
// Player gains: hideCell: Cell | null;   (createWorld sets null)
// GameEvent gains: { type: 'hide' } | { type: 'unhide' } | { type: 'found'; guardId: string }

// config.ts GUARD (new and changed values)
walkSpeed: 1.3, viewRange: 4.5, viewHalfAngle: 0.55, crawlFactor: 0.55, ornamentFactor: 0.3,
grassFactor: 0.6, grassCrawlRange: 1.2, startGrace: 2, chaseRangeFactor: 1.4, chaseHalfAngle: 1.3,
investigateAt: 0.5, seeHideRange: 3, findRange: 0.9, hiddenTimerBoost: 2,
suspicionRate: 0.6, suspicionDecay: 0.4, waypointPause: 1.2, investigateTime: 3
// ALERT: alertTime: 7, evasionTime: 9

// sim/world.ts  (stub, issue B fills)   export function actContext(world: World): ActContext
// sim/guards.ts (stub, issue A fills)   export function onPlayerHide(world: World): void
// input.ts      (stub, issue E fills)   Input.setActLabel(ctx: ActContext): void
// app.ts calls input.setActLabel(actContext(world)) every play frame, and plays sfx for 'hide' / 'unhide' / 'found'.
```
