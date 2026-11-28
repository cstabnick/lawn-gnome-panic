Epic: 2 (Metal Gnome stealth pass)
Depends on: none

(Paste of `_env.md` goes here when launched.)

## Goal
`src/sim/world.ts` lets the player duck under an upturned flower pot ('u' cell) with the act button and come out
again, and reports what the act button would do (`actContext`) for the button label.

## Read first
- `games/hedge-protocol/src/sim/world.ts`: the whole file (you own it), including the `actContext` stub.
- `games/hedge-protocol/src/sim/world.test.ts`: existing tests (you own it).
- `games/hedge-protocol/src/types.ts`, `src/config.ts` (`PLAYER.reach`), `src/sim/grid.ts` (`cellAt`, `cellCenter`, `tileAt`).
- `games/hedge-protocol/src/sim/guards.ts`: `onPlayerHide(world)` (call it; another worker implements it).

## Change
`games/hedge-protocol/src/sim/world.ts`:
1. Helper `nearestPot(world): Cell | null`: the 'u' cell among the 3x3 cells around the player whose centre is within
   `PLAYER.reach + 0.2` of the player, closest first.
2. `actContext(world)`: pose 'hidden' → 'leave'; else a door from `nearestDoor` → 'open' (locked or not); else
   `nearestPot` → 'hide'; else 'bonk'.
3. In `stepWorld`, before anything that reads the pose:
   - If the player is hidden: when `input.actPressed` or the move input length > 0.5, come out: pose 'stand',
     `hideCell = null`, clear `sawHide` on every guard, push `{ type: 'unhide' }`, and use up that act press (no bonk
     or door the same frame). While still hidden: no movement (vx = vz = 0), no throwing, no pickups, and the pose stays
     'hidden' (do not overwrite it from the input).
   - Otherwise set the pose from the input as now.
4. The act press, when not hidden, follows the `actContext` order: door (open / locked, as now) → pot → bonk. Pot:
   snap the player to the pot cell's centre, pose 'hidden', `hideCell` = that cell, vx = vz = 0, push
   `{ type: 'hide' }`, then call `onPlayerHide(world)` (import from './guards'). This happens before `stepGuards` runs
   in the same frame.
5. Everything else (pickups, pebbles, radio triggers, exit, boss) stays as it is.

`games/hedge-protocol/src/sim/world.test.ts`: add tests with a small custom `StageDef` grid that has a 'u' cell next
to the start ('@'):
- `actContext` is 'hide' next to the pot, 'bonk' away from it, 'leave' while hidden, 'open' next to a 'D'.
- act next to the pot: pose 'hidden', `hideCell` set, the player at the cell centre, a 'hide' event.
- while hidden, move input does nothing below 0.5 and above it comes out with an 'unhide' event; act also comes out.
- while hidden, `throwPressed` does not throw (pebble count unchanged).
- the pose input (crawl / ornament) does not replace 'hidden'.
Set `world.time` past `GUARD.startGrace` where guards matter.

## Contract
Keep `createWorld`, `stepWorld`, `hurtPlayer` and `actContext` signatures:
`export function actContext(world: World): ActContext`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `npx vitest run src/sim/world.test.ts` (from `games/hedge-protocol`) passes.

## Out of scope
`src/sim/guards.ts` (issue A), `src/sim/stages.ts` (issue C), views, UI, `types.ts`, `config.ts`, `grid.ts`, `app.ts`.
