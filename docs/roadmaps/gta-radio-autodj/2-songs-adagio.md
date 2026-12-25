Epic: 2 (new songs)
Depends on: Epic 1 (done: song fx, fills/ghost, analyzer, auto-DJ deck are in place)

(Read `docs/roadmaps/gta-radio-autodj/_env.md` and `docs/roadmaps/gta-radio-autodj/2-songs-common.md` in full first.)

## Goal
96.1 Radio Adagio gets **six new songs** (appended to the end of the station's array, so existing songs keep their indexes), and its existing songs get tasteful effects, all mixed to sit level with each other.

Station: Pardonlin's classical station, everything a little slow and grand: strings, harpsichord, piano or music box, cello bass, violin/oboe/clarinet/flute leads, no drums (kit 'none'); 50-126 bpm; waltzes, minuets, nocturnes, overtures. Host Maestro Ottavio Lento.

## Change
- `games/gnome-theft-auto/src/radio/music/songs/adagio.ts` only: six new `SongSpec` consts (follow the file's style and header comment; update the header comment if the palette widens), appended to the exported array; an `fx` block (and `fills` where there is a kit) on every existing song without touching its notes.

## Done when
See the common brief: tests, type-check, and the analyzer table for `--station adagio`.
