## Songwriting brief (every Epic 2 song issue)

You are writing game radio music for Turfton FM in Gnome Theft Auto: songs players will hear for many, many hours while
driving. Each one must be **fun, thematic and distinct**: a hook you would hum, a groove that moves, and a mix that sounds
produced (space, width, warmth, movement), never a bland bed. Comedy lives in the titles and artists; the music itself is played straight and well.

How songs work (read these files):
- `games/gnome-theft-auto/src/radio/music/spec.ts`: `SongSpec` (every field documented), `SongFx` (effects), `fills`, `ghost`.
- `games/gnome-theft-auto/src/radio/music/compose.ts`: `checkSpec` rules (bpm 56..170, tonic 43..57, 6..12 four-bar parts, last part ends on the tonic, no diminished/augmented chords in the progressions, loop 40..130 s, drum rows exactly 16 long in 4/4 or 12 in 3/4).
- `games/gnome-theft-auto/src/radio/music/compose.test.ts`: the station identity rules (`IDENTITY`: allowed chord voices, kits, bpm range per station) and variety rules your songs must pass.
- Your station file under `games/gnome-theft-auto/src/radio/music/songs/` (the existing 12 or 13 songs: match their voice, avoid copying them).

Craft checklist for every new song:
- A clear **form with a journey**: intro at low energy, build, a peak part (`up: true` on the melody somewhere), at least one breakdown (`brk: true`) or drop-down in songs with drums, an outro that settles. Two or three progressions (A/B/C), not one.
- Progressions that suit the mode and genre (borrow from the existing ones' grammar; use half-bar chords `[x, y]` for movement).
- Drums that groove: real kick/snare/hat/open rows (syncopation, not just four on the floor), `fills: true` on songs with a kit, `ghost` 0.15..0.5 where it suits (jazz, breaks).
- **Effects with intent** (`fx`), at least three fields per song, chosen for the genre: e.g. mower rock: `tape` 0.3-0.5, `bassDrive`, `drumRoom`, `phaser` on organ; big beat: `crush`, `pingPong` on the whistle, `sweepBars`; jazz: `chorus` on rhodes, `tape` 0.2, `drumRoom`, `width` 0.4; lullaby: `chorus` on strings, `pingPong` on bells, `width` 0.5, `tremolo` on music box; classical: `width` 0.4-0.6, `leadDouble` for sections, light `tape`. Keep `pump` 0..0.3 except big beat.
- `reverb` and `echo` that suit the tempo (slower songs, longer reverb).
- Vary across your six: tempo spread over the station's range, at least two modes, two meters if the station allows waltzes, different chord voices and lead voices, different keys (spread the tonics) so the auto-DJ gets a mix of easy key matches and contrasts.
- Titles and artists: funny, in the station's voice, unique across all stations. Before inventing an artist, `npm run lore -- find <word>` (repo root) for existing Turfton/Pardonlin names; reuse existing station artists where it fits (the file already has a roster) and invent at most two new acts. Do not create lore files; if you invent an act, list it in your report.

Also refresh the existing songs of your station: give **every existing song** in your file an `fx` block (two or three fields that suit it, modest values) and `fills: true` where it has a kit. Do not change their notes (title, bpm, tonic, mode, progressions, form, comp, bass, melody, drums stay the same: the broadcast plays the same tunes).

Mix check (required): from the repo root run
`npm run radio:analyze -w games/gnome-theft-auto -- --station <yours> --duration 30`.
Every song (old and new) must be within 2 dB RMS of the station median, no clipping, and no low-mid mud warning. Fix by setting `trim` (dB, -12..12) on the song, after the fx are final; existing songs may get a `trim` too (that is not a note change). Aim for the station median of the *new* station set, every song within 2 dB.
Stereo: today's songs measure a correlation of ~0.99 (nearly mono). Use `width`, `chorus`, `pingPong` and `leadDouble` so each song lands around 0.6..0.9 (never below 0.4: phones sum to mono). Also render two transitions involving your new songs, e.g. `--mix <st>:12><st>:13:beatmatch` and one `echoOut`, and check there is no level hole or jump in the 2-second windows. Paste the final tables in your report.

Done when:
- `npx vitest run src/radio` passes and `npx tsc --noEmit -p .` passes (in `games/gnome-theft-auto`).
- The analyzer table shows every song of your station within 2 dB of the median with no clipping.

Out of scope: every file except your one station file. Other workers are writing the other stations in parallel.
