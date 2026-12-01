// Songs that live inside one game's own source (not in @lawn/music): Gnomokemon's tracks and every Gnome Theft Auto
// radio song. The builders are loaded on demand, so the jukebox only pulls a game's code when that song plays.
import type { SongBuilder } from '@lawn/music';
import type { JukeboxSong } from './types';
import { RADIO_SONGS } from '../../../gnome-theft-auto/src/radio/music/songs/index';

type GnomokemonTracks = typeof import('../../../gnomeokemon/src/music/tracks');
type RadioBuild = typeof import('../../../gnome-theft-auto/src/radio/music/build');

const loadGnomokemon =
  (pick: (m: GnomokemonTracks) => SongBuilder) => (): Promise<SongBuilder> =>
    import('../../../gnomeokemon/src/music/tracks').then(pick);

const GNOMOKEMON_TRACKS: readonly { id: string; title: string; pick: (m: GnomokemonTracks) => SongBuilder }[] = [
  { id: 'lawn', title: 'Lawn', pick: (m) => m.buildGnomokemonLawnTrack },
  { id: 'desert', title: 'Desert', pick: (m) => m.buildGnomokemonDesertTrack },
  { id: 'menu', title: 'Menu', pick: (m) => m.buildGnomokemonMenuTrack },
  { id: 'grading', title: 'Grading', pick: (m) => m.buildGnomokemonGradingTrack },
  { id: 'trance-lawn', title: 'Lawn (Trance)', pick: (m) => m.buildGnomokemonTranceLawn },
  { id: 'trance-desert', title: 'Desert (Trance)', pick: (m) => m.buildGnomokemonTranceDesert },
  { id: 'trance-depths', title: 'Depths (Trance)', pick: (m) => m.buildGnomokemonTranceDepths },
  { id: 'trance-kiln', title: 'Kiln (Trance)', pick: (m) => m.buildGnomokemonTranceKiln },
  { id: 'trance-ocean', title: 'Ocean (Trance)', pick: (m) => m.buildGnomokemonTranceOcean },
  { id: 'ocean-bossa', title: 'Ocean Bossa', pick: (m) => m.buildGnomokemonOceanBossa },
  { id: 'night-nocturne', title: 'Night Nocturne', pick: (m) => m.buildGnomokemonNightNocturne },
  { id: 'frost', title: 'Frost', pick: (m) => m.buildGnomokemonFrostTrack },
];

const GNOMOKEMON_SONGS: readonly JukeboxSong[] = GNOMOKEMON_TRACKS.map((t) => ({
  id: `gnomeokemon:${t.id}`,
  game: 'gnomeokemon',
  gameName: 'Gnomokemon',
  title: t.title,
  load: loadGnomokemon(t.pick),
}));

/** Turfton FM station display names, as on the dial (games/gnome-theft-auto/src/radio/content.ts). */
const STATION_NAMES: Readonly<Record<keyof typeof RADIO_SONGS, string>> = {
  blade: '99.3 The Blade',
  fpr: '88.7 Fescue Public Radio',
  beats: '104.1 HOA Compliance Beats',
  adagio: '96.1 Radio Adagio',
};

const RADIO_LOCAL_SONGS: readonly JukeboxSong[] = (
  Object.keys(RADIO_SONGS) as (keyof typeof RADIO_SONGS)[]
).flatMap((station) =>
  RADIO_SONGS[station].map((spec, index): JukeboxSong => ({
    id: `gnome-theft-auto:${station}-${index}`,
    game: 'gnome-theft-auto',
    gameName: 'Gnome Theft Auto',
    title: spec.title,
    note: `${spec.artist} · Turfton FM: ${STATION_NAMES[station]}`,
    load: () =>
      import('../../../gnome-theft-auto/src/radio/music/build').then(
        (m: RadioBuild): SongBuilder => (T, keep, out) => m.buildRadioSong(T, keep, out, spec),
      ),
  })),
);

export const LOCAL_SONGS: readonly JukeboxSong[] = [...GNOMOKEMON_SONGS, ...RADIO_LOCAL_SONGS];
