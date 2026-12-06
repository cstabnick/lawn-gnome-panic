---
id: taming
name: Taming
kind: concept
tier: game
setting: unplaced
status: canon
games: [dead-grid]
aliases: [tamed, tame, tamed animals]
sources: [games/dead-grid/src/sim/bridge.ts, games/dead-grid/src/ui/economyModal.ts, docs/roadmaps/dead-grid-features.md, docs/lore/rulings.md#r-285]
related: [handler]
---

Taming is the slow work of getting a wild animal to stay. A handler with a base behind them works the animal near home until it no longer runs from people. A tamed animal then belongs to the faction that tamed it, and it keeps to that base.

## What gnomes say
Dead Grid has no gnomes, so this section is empty: the people of the grid say it themselves.

## The truth
Only animals can be tamed, and only by a handler (R-290). A wild animal does not follow anyone; a tamed one stays near its owner's base and does not wander off. The tamed count is kept per faction.

## In the games
- Dead Grid: the society table's Industry column shows each faction's "Tamed" count, the animals that belong to it, next to its "Handlers" count (`tamed` and `handlers` on the faction snapshot in `games/dead-grid/src/sim/bridge.ts`).

## Loose threads
How long the work takes, and whether a tamed animal can be lost back to the wild, is left to the simulation tuning. The grid does not agree whether a tame animal remembers its owner.
