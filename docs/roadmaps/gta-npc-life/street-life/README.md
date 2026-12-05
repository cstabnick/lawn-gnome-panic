# GTA street life: scripted townsgnome events

Goal: about 24 short self-resolving townsgnome events in `games/gnome-theft-auto/src/events/catalog/`, busiest in the city.

| Epic | Done when | Issues |
|---|---|---|
| 0 Foundation (lead) | `life.ts` joins `life-a/b/c.ts` stubs, registered in `index.ts` | 0 |
| 1 Events | each file holds 8 events; build + tests pass | A city street work and petty crime (Sonnet); B city crowds and comedy (Sonnet); C outside the city (Sonnet); D `life.test.ts` distribution test (Haiku) |

File ownership: A owns `life-a.ts`, B `life-b.ts`, C `life-c.ts`, D `life.test.ts`. No kit changes. Category is `scene` or `crime` (existing union). Weights: city-only events 1.0 to 1.4; outside events 0.3 to 0.8 and gated to their biomes, so the city wins the eligible-weight total.
