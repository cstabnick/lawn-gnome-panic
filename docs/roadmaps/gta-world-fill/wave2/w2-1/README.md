# W2-1: NPC route following

Goal: show, with numbers, that NPC cars follow planned routes; fix any route over 4 m error or any stuck event.

| Epic | Done when | Issues |
|---|---|---|
| 1 Probe | `src/routeFollow.probe.test.ts` drives one NPC car (`traffic.spawnConvoy` along a `planRoute` node path) over the city, Ring Road and country routes and reports worst lateral error, stuck events, reached | 1 (one new file, under the size line, written by the lead) |
| 2 Fix (conditional) | only if the baseline shows error over 4 m or a stuck event | 0: the baseline passed, so no steering change was made |

No worker agents were spawned: the probe is one file and nothing needed fixing.
Results: [../route-follow.md](../route-follow.md).
