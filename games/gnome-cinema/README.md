# Gnomeplex Cinema

The Yard's picture house. Walk into the GNOMEPLEX in Club Gnome's Links Park (or open this game directly) and watch the
official trailer for **Gnome Theft Auto**: about a minute, rendered live in three.js, starring your own gnome.

- Act one: a skydive from a crop duster, the parachute pops, and the plane explodes behind you. You don't look back.
- Act two: a high-speed gun chase with the Hat Watch, ending in a slow-motion jump.
- Act three: the calm. A sunset bench, a nap in a meadow.
- Act four: the montage, the walk-away-from-the-explosion shot, and the end card ("Powered by gnomeAI").

Fake five-star reviews slam onto the screen throughout. The score is three songs from Gnome Theft Auto's radio
(The Blade's "Thatch Attack" and "Born to Be Mowed", Fescue Public Radio's "Cloverfield at Dusk"), generated live with
`@lawn/music`; sound effects are synthesised with Web Audio.

## Run

```bash
npm run dev -w games/gnome-cinema          # http://localhost:5211
npm run build -w games/gnome-cinema
npm test -w games/gnome-cinema
```

URL options: `?autoplay=1` starts the trailer at once; `?shot=<id>&variant=<n>&dur=<s>` loops one shot (ids in
`src/config.ts`). `node games/gnome-cinema/snap.mjs "<url>" <out-prefix> 1 2.5` takes screenshots with headless Chromium.

## Files

| File | What |
|---|---|
| `src/config.ts` | Every shared type, the `TIMELINE` (beats, reviews, title cards, music cues), `END_CARD`, achievement ids |
| `src/director.ts` | Cuts beat to beat, builds each shot in a fresh scene, fires overlay and music cues |
| `src/shots/sky.ts`, `chase.ts`, `calm.ts` | The shots (one factory per shot id, variants for the montage) |
| `src/sets.ts` | Shared set dressing: sky dome, lights, clouds, ground, road, the hero gnome |
| `src/fx.ts` | Explosions, muzzle flashes, sparks, smoke, speed lines |
| `src/overlay.ts` | Letterbox, reviews, title cards, flashes, the end card |
| `src/score.ts` | GTA radio songs and synthesised sfx |
| `src/lobby.ts` | The cinema front (marquee, poster, Watch button) and the Skip / sound bar |

To re-cut the trailer, edit `TIMELINE` in `src/config.ts`.

Mobile: yes (tap Watch, Skip and sound buttons; the layout fits portrait and landscape phones). Online: no; it is a
film to watch alone, there is nothing to sync yet. Party slice: none (no verb to play).
