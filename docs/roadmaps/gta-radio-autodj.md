# GTA radio: auto-DJ, low-health detune, more songs

Goal: Turfton FM mixes songs into each other like a DJ (each pair of songs is characterized by tempo, meter, Camelot
key, energy and drums, and gets a fitting transition: cut, crossfade, beat-matched blend, filter swap, echo-out, or a
drop-in after talk); an option detunes the radio when the player is badly hurt; every station gets six new songs, and
every song (old and new) gets per-song effects, fills and ghost notes, mixed level against its station with an
offline analyzer.

Foundation (planner, one commit): `SongFx`/`fills`/`ghost` on `SongSpec`, `music/songFx.ts` stub wired into
`build.ts`, `dj/types.ts` + `dj/profile.ts` + `dj/deck.ts` stubs, `tuner.ts` stub, the detune pref and Options row,
`broadcast.ts nextSlot`, `Radio.setHealth/detune` + `RadioHooks.onMix`, the frame wiring and the two achievement calls.

| Epic | Done when | Issues |
|---|---|---|
| 1 Engine, detune, fx, tooling | game builds, radio tests pass, analyzer renders | 7: 1A deck, 1B planner, 1C song fx + fills, 1D tuner, 1E player, 1F analyzer, 1G achievements |
| 2 Songs | every station has 18+ songs, analyzer within 2 dB per station | 4: one per station file |

No dependencies inside an epic. Online: the broadcast and every transition are deterministic from the broadcast clock
and the song seeds, so players on one station hear the same mix. Mobile: the only UI is one Options toggle.

Issues (full text): `gta-radio-autodj/_env.md` (shared environment), `1A-deck.md` .. `1G-achievements.md`,
`2-songs-common.md` + `2-songs-<station>.md`.
