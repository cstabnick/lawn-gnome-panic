Epic: FX20-C (options, sound, loading)
Depends on: none
Findings: G9#22 (should) no music or radio volume; G9#23 (should) the radio is not ducked under mission calls; the call-ring half of G9#25 (should, D40); the slider/note half of G9#21. Read sections 21, 22, 23 and 25 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`, and the sound bible `docs/roadmaps/gta-batch-3/E09/14-sound-bible.md` (§2 mix table, the ducking table, the "a little too earnest" rule).

## Environment
- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ab0d3dbcf3236f524` (Git Bash; if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`). Do not commit, no dev server. Paths are under `games/gnome-theft-auto/src/` unless they start with `docs/`.
- Other workers edit other files at the same time. In particular `sound/ui.ts`, `sound/watchLife.ts`, `sound/recipes/*`, `options.ts`, `optionsRegistry.ts` belong to others. Keep LF line endings.

## Goal
Options > Sound has a "Radio and music" slider (radio player plus `@lawn/music` cutscene pads, saved as `gta.vol.music`, default 100 %); the radio ducks to 0.35 while a mission call/briefing is on (0.3 s in, 0.6 s out), the same way it ducks under cutscenes; an incoming call rings with a sound.

## Read first
- `sound/volumeUi.ts` (39 lines): the Sound section rows.
- `sound/bus.ts`: how `getWorldVolume`/`setWorldVolume` save and apply a volume (copy that pattern for the music volume), and `duck`.
- `radio/player.ts`: `createRadio`, its output gain, and how it is ducked during cutscenes (`grep -rn "duck\|gain" radio/player.ts`, and `grep -rn "radio\." app.ts | grep -i "duck\|cutscene\|level\|gain"` to find the cutscene duck to 0.25).
- `cutscene/cueAudio.ts` ~lines 40-50 and ~650-690: `CUE_LEVEL` and where the `@lawn/music` pad gain is set.
- `briefing/briefing.ts`: `active`, `RING_SECONDS`, the ring step (~line 333).
- `sound/ui.ts`: `playUiSound(kind: UiSound)` with kind `'ring'` (a stub another worker fills; just call it).

## Change
- `sound/bus.ts`: add `getMusicVolume(): number` / `setMusicVolume(v: number): void` (0..1, saved in localStorage `gta.vol.music`, default 1, same pattern as the world volume) and `onMusicVolume(cb: (v: number) => void): () => void` so the radio and cue audio can follow live changes. Additive only.
- `radio/player.ts`: the radio's output gain multiplies by `getMusicVolume()` (live via `onMusicVolume`), and a new duck input: `setCallDuck(on: boolean)` on the Radio interface that ramps the radio to 0.35 of its level (0.3 s in, 0.6 s out), combining with the existing cutscene duck (the deeper wins). Keep the bible's ratios at 100 %.
- `cutscene/cueAudio.ts`: the pad gain is `CUE_LEVEL * getMusicVolume()` (only that line plus the import).
- `briefing/briefing.ts`: while `active`, the radio is call-ducked. Use the existing hooks/deps the briefing has; if it has no handle on the radio, add an optional dep `onActiveChange?(active: boolean): void` and wire it in `app.ts` with a one-line additive edit to `radio.setCallDuck(active)`. When the ring step starts, call `playUiSound('ring')` once.
- `sound/volumeUi.ts`: rows in this order: Sound (mute) 10, World sounds 20, Ambience 30, Voices 40, the note 45 (move the note row right under the sliders: today it is a section body appended first; make it render after the sliders), Radio and music 50 (`id: 'vol-music'`, label 'Radio and music'). Update the NOTE text to mention "Radio and music: the radio and scene music." Values Title Case.
- `docs/roadmaps/gta-batch-3/E09/14-sound-bible.md`: add a row to the ducking table: "Mission call / briefing | radio | 0.35 | 0.3 s in, 0.6 s out", and a line for the new "Radio and music" slider in the mix section.
- Tests: a small test for the music volume (clamp, default 1, persists through a fake localStorage if bus tests already do that; else a pure clamp helper test).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/sound src/radio src/briefing src/cutscene/cueAudio` passes (run the ones that exist).

## Out of scope
`sound/ui.ts`, `sound/watchLife.ts`, `sound/recipes/*`, `surfaces.ts`, `options.ts`, `gnomlet/*`.
