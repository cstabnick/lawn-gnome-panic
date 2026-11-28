Epic: 2 (Metal Gnome stealth pass)
Depends on: none

(Paste of `_env.md` goes here when launched.)

## Goal
`src/sim/guards.ts` makes detection fair and escapable: a start grace period, tall grass and pot hiding, set patrol
pauses with look directions, a suspicious trooper who walks over to check, and chasing troopers who lose you when the
line of sight breaks.

## Read first
- `games/hedge-protocol/src/sim/guards.ts`: the whole file (you own it).
- `games/hedge-protocol/src/sim/guards.test.ts`: existing tests (you own it).
- `games/hedge-protocol/src/types.ts`, `src/config.ts`, `src/sim/grid.ts` (`tileAt`, `cellAt`, `cellCenter`, `lineOfSight`).
- `games/hedge-protocol/src/sim/world.ts`: `hurtPlayer(world, amount, events)` (import it, as now).

## Change
`games/hedge-protocol/src/sim/guards.ts`:
1. **Start grace:** while `world.time < GUARD.startGrace`, `canSeePlayer` returns false (cameras too).
2. **Hidden:** `canSeePlayer` returns false when `world.player.pose === 'hidden'`.
3. **Tall grass:** let `inGrass` = the tile under the player is 'g' (`tileAt(world, ...cellAt(p.x, p.z))`).
   In `sightRange`: crawling in grass → `GUARD.grassCrawlRange` (a flat range, not a factor); standing in grass →
   range × `GUARD.grassFactor`; ornament keeps × `ornamentFactor`; crawl outside grass keeps × `crawlFactor`.
4. **Chase vision is a cone, not all-round:** in chase, range = `sightRange × GUARD.chaseRangeFactor`, half-angle =
   `GUARD.chaseHalfAngle` (replace the old `Math.PI` and the local `CHASE_RANGE_FACTOR`).
5. **Chasers go to where they last saw you:** `stepChase`: if `g.seesPlayer`, target = the player's position and set
   `world.lastSeen` to it. Otherwise target = `world.lastSeen` (or the guard's own spot if null); when the guard reaches
   that point without seeing the player, switch to `'search'` (target null, wait 0). The guard never homes in on a
   player it cannot see. It still hits within `GUARD.catchRange` only while it sees the player.
6. **Alert / evasion timers:** when nobody sees the player, `world.phaseTimer -= dt * (hidden ? GUARD.hiddenTimerBoost : 1)`
   in both phases (hidden = pose 'hidden'). Keep the events 'evasion' and 'sneaking'.
7. **Suspicion:** gain per second = `GUARD.suspicionRate * (1 + 1.5 * closeness)` (was 2 ×). While seeing the player
   the guard stops and turns towards them (as now). When it loses sight with `suspicion >= GUARD.investigateAt`, it
   switches to `'investigate'` with `target` = the player's position when last seen by it (store it on the guard's
   `target` while seeing), instead of returning to patrol. Below that it stares, decays, and returns to patrol (as now).
   Reaching 1 raises the alert (as now). The 'suspicious' event still fires when suspicion leaves 0.
8. **Patrol pauses and looks:** on reaching waypoint i, `g.wait = g.pauses[i]`; while waiting, if `g.looks[i]` is a
   number, turn towards it at `TURN_RATE` (do not snap). Then go to waypoint i + 1 (looping). Routes of one waypoint:
   stand there, keep turning to its look, never move.
9. **Pulled out of hiding:** implement `export function onPlayerHide(world: World): void`: every walking, non-stunned
   guard with `seesPlayer` true (from the last frame) and within `GUARD.seeHideRange` of the player gets
   `sawHide = true`, `mode = 'chase'`. In the movement pass, a guard with `sawHide` walks (chase speed) to the centre of
   `world.player.hideCell`; within `GUARD.findRange` of it: push `{ type: 'found', guardId }`, set the player's pose to
   'stand' and `hideCell` to null, `hurtPlayer(world, 1, events)`, clear `sawHide` on every guard, and raise the alert
   exactly as a guard seeing the player at suspicion 1 does (alert event, `stats.alerts++`, phase 'alert',
   `phaseTimer = ALERT.alertTime`, `lastSeen` = player, all walkers chase). If the player is no longer hidden
   (`pose !== 'hidden'`), clear `sawHide` and carry on.
10. Cameras keep sweeping; they also get the grace, hidden and grass rules through `canSeePlayer`.

`games/hedge-protocol/src/sim/guards.test.ts`: fix the tests that assumed the old numbers (view range is now 4.5), and
add tests (build worlds with `createWorld` or the existing helpers; set `world.time = 5` to skip the grace):
- grace: at `world.time = 0.5` a guard facing the player at 2 units does not see them; at 5 it does.
- grass: a crawling player on a 'g' cell 2 units in front of a guard is not seen; at 1 unit it is; standing at 2 it is.
- hidden: pose 'hidden' is never seen, even at 1 unit straight ahead.
- chase: an alerted guard whose player moves behind a wall ('#' between them) walks to `world.lastSeen`, not to the
  player, and turns to 'search' on arriving.
- chase cone: a chasing guard does not see a player directly behind it at 2 units.
- timers: with the player hidden and unseen, `phaseTimer` falls twice as fast as when not hidden.
- patrol: a guard with route [[2,2],[6,2]], pauses [2, 0.5], looks [Math.PI, null] stands about 2 s at the first
  waypoint and ends that wait facing within 0.2 rad of PI.
- suspicion → investigate: a guard that saw the player to suspicion ≥ 0.5 and then lost them walks towards that spot.
- found: a guard that sees the player at 2 units, then `onPlayerHide` with the player hidden on a 'u' cell → the guard
  walks over, a 'found' event fires, the player's pose is 'stand', phase is 'alert'.

## Contract
Keep the exports `createGuards`, `canSeePlayer`, `stepGuards`, `hearNoise`, `tryBonk`, `onPlayerHide` with the same
signatures. Do not change `createGuards`' output shape (it already fills pauses / looks / sawHide).

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `npx vitest run src/sim/guards.test.ts` (from `games/hedge-protocol`) passes.

## Out of scope
`src/sim/world.ts` (issue B: the hide / unhide action and `actContext`), `src/sim/stages.ts` (issue C), views, UI,
`types.ts`, `config.ts`, `grid.ts`, `app.ts`.
