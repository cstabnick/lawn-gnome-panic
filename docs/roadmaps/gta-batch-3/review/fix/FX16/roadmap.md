# FX16 roadmap: Hedgeworth Links, Loamdeep, the Flock's tent and the manor hall

Brief: [../FX16-hedgeworth-and-west-interiors.md](../FX16-hedgeworth-and-west-interiors.md). Findings: G6#5, #6, #7, #14,
#15 (must), #16, #17, #19, #21, #24, plus the orchestrator's additions (Moleman's KICK DRUM sign via `layoutPlate`, the
golf tee camera G6#25).

## Foundation (lead, before the wave)

- `interiors/kit.ts` `sign`: words wrap with FX01's `layoutPlate` (every interior sign, incl. Moleman's KICK DRUM one).
- `golf/view.ts`: the tee camera stands higher and further back (more in portrait), looks 40 m ahead (G6#25).
- `golf/greens.ts` `buildCourseGround` returns `update(dt, t)` (stub), called from `golf/runtime.ts` (water animation).
- `golf/clubhouse.ts`: the cafe parasol becomes `golf-umbrella-drying` at 0.6 m by the wall (G6#19). The parasol had
  no `c: 'tint'` part, so the blue tint never applied.
- `societies/config.ts` `MOLEMAN_BURROW`: 9 x 9 x 3.4 m cell, decks and Moleman at the north wall (D19).
- `packages/prefabs`: two empty catalog files registered (`gta-golf-dressing.ts`, `gta-west-rooms.ts`).

## Wave 1 (one epic, all parallel; one shared dev server on port 5546)

| Issue | Worker | Files | Findings |
|---|---|---|---|
| [P1](issues/P1-golf-prefabs.md) | haiku | `gta-golf-dressing.ts` | G6#19, G6#6, G6#5 (prefabs) |
| [P2](issues/P2-room-prefabs.md) | haiku | `gta-west-rooms.ts` | G6#14-17 (prefabs) |
| [G1](issues/G1-rough-mounds-giants.md) | sonnet | `golf/yard.ts` | G6#5, G6#7, G6#24 (corridor) |
| [G2](issues/G2-tees-and-water.md) | sonnet | `golf/greens.ts` | G6#6, G6#24 |
| [L1](issues/L1-moleman-burrow.md) | sonnet | `loamdeep/moleman.ts` | G6#14 (D19) |
| [L2](issues/L2-loamdeep-tunnels.md) | sonnet | `loamdeep/interior.ts`, `earth.ts`, `halls*.ts` | G6#15 (D58, must) |
| [L3](issues/L3-burrow-door.md) | sonnet | `loamdeep/door.ts`, `surface.ts` | G6#21 |
| [T1](issues/T1-flock-tent.md) | sonnet | `flock/tent.ts` | G6#16 |
| [M1](issues/M1-manor-hall.md) | sonnet | `country/manorInterior.ts` | G6#17 |

Environment and rules shared by every issue: [issues/_env.md](issues/_env.md). New prefabs are guarded with
`getPrefab` in the consumers, so P1/P2 and the consumers run at the same time.

## After the wave (lead)

Lore rulings and entries, build, tests, smoke, zfight at changed spots, perf at Hedgeworth (phone, `--cpu 4`),
re-shoot every re-check spot, iterate, result.md, commit.
