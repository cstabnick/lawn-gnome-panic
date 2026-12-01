// Songs every game plays from @lawn/music. Each entry loads @lawn/music lazily (dynamic import inside load()), so the
// jukebox does not pull the whole library in until a song is picked. Type-only imports cost nothing at runtime.
import type * as MusicNS from '@lawn/music';
import type { ClubGnomeArea, ClubGnomeTrackId, GnomomiaThemeId, GsrTrackId, SongBuilder, Tone } from '@lawn/music';
import { JUKEBOX_SEED, type JukeboxSong } from './types';

type Music = typeof MusicNS;

/** Builds one catalog entry; `make` receives the loaded module and returns the song's builder. */
function song(
  id: string,
  game: string,
  gameName: string,
  title: string,
  note: string | undefined,
  make: (m: Music) => SongBuilder,
): JukeboxSong {
  const load = async (): Promise<SongBuilder> => make(await import('@lawn/music'));
  return note === undefined ? { id, game, gameName, title, load } : { id, game, gameName, title, note, load };
}

/** Stand-ins for a game in progress, so a song sounds alive in the jukebox (see packages/music/tools/analyze.mjs). */
const trickyHooks = (T: Tone) => ({ air: () => T.now() % 6 > 4.8, hype: () => Math.min(1, T.now() / 40) });
const frontHooks = (T: Tone) => ({
  lead: (): 0 | 1 | null => (T.now() % 40 > 20 ? 1 : 0),
  intensity: () => Math.min(1, T.now() / 25),
  combine: () => T.now() > 50 && T.now() < 60,
});
const fcHooks = (T: Tone) => ({ intensity: () => Math.min(1, T.now() / 60) });

/** Club Gnome tracks, in the order an area plays them (same as CLUB_GNOME_TRACKS in @lawn/music). */
const CLUB_GNOME: Record<ClubGnomeTrackId, { title: string; area: ClubGnomeArea }> = {
  'fountain-folk': { title: 'Meet You at the Fountain', area: 'town' },
  'lamplight-waltz': { title: 'Lamplight Waltz', area: 'town' },
  'casino-lounge': { title: 'Cards and Candlelight', area: 'gnomecino' },
  'high-rollers': { title: 'High Rollers', area: 'gnomecino' },
  'arcade-attract': { title: 'Insert Coin', area: 'arcade' },
  'arcade-high-score': { title: 'High Score Rush', area: 'arcade' },
  'park-breeze': { title: 'Fairway Breeze', area: 'park' },
  'dockside-shanty': { title: 'Dockside Shanty', area: 'park' },
};

/** Gnome Set Radio tracks, in the order GSR_TRACKS lists them (title, area name). */
const GSR: Record<GsrTrackId, { title: string; areaName: string }> = {
  'pirate-radio-hub': { title: 'Turfton Signal Bounce', areaName: 'Broadcast Hub' },
  'ivory-jungle-jazz': { title: 'Velvet Keys Break', areaName: 'Velvet Keys Plaza' },
  'bongo-rip-mix': { title: 'Rip-Skin Overpass', areaName: 'Bongo Basin Overpass' },
  'chrome-kiln-funk': { title: 'Kiln-Fired Acid', areaName: 'Chrome Kiln Foundry' },
  'neon-birdbath-liquid': { title: 'Spray & Shimmer', areaName: 'Neon Birdbath Spire' },
  'mulch-alley-chiptune-funk': { title: 'Quarter-Slot Groove', areaName: 'Mulch Alley Arcade' },
  'sky-mall-future-funk': { title: 'Clearance Aisle Strut', areaName: 'Tupperware Sky-Mall' },
  'hoa-bylaw-brass-step': { title: 'Code 404B March', areaName: 'HOA Citadel Terrace' },
  'subsoil-relay-jungle': { title: '108.0 Sky-Leak', areaName: 'Subsoil Relay Tower' },
  'zero-hz-zenith': { title: 'Zero-Hz Encore', areaName: 'The Silent Frequency' },
};

/** Gnomes of Gnomomia chapters: one track per theme id (labels from gnomomia.ts). */
const GNOMOMIA: Record<GnomomiaThemeId, string> = {
  title: 'Gnomomia Overture',
  mossbottom: 'Ch. 1: Mossbottom',
  thatchford: 'Ch. 2: Thatchford',
  keep: 'Ch. 3: The Keep',
  deeps: 'Ch. 4: The Deeps',
  cloverfield: 'Ch. 5: Cloverfield',
  hedgewood: 'Ch. 6: Hedgewood',
  rockery: 'Ch. 7: The Rockery',
  verge: 'Ch. 8: The Verge',
  interior: 'Hearthside Chamber',
};

/** Faster Than Lawn sector themes, in SECTOR_THEMES order (the index is the theme option). */
const SECTOR_NAMES: readonly string[] = ['Garden Sector', 'Deep Soil', 'Sprinkler Works', 'Rotary Front', 'Gnome Fleet'];

const clubGnomeEntries: JukeboxSong[] = (Object.keys(CLUB_GNOME) as ClubGnomeTrackId[]).map((id) =>
  song(`club-gnome:${id}`, 'club-gnome', 'Club Gnome', CLUB_GNOME[id].title, CLUB_GNOME[id].area, (m) =>
    (T, keep, out) => m.buildClubGnomeTrack(T, keep, out, JUKEBOX_SEED, id),
  ),
);

const gsrEntries: JukeboxSong[] = (Object.keys(GSR) as GsrTrackId[]).map((id) =>
  song(`gnome-set-radio:${id}`, 'gnome-set-radio', 'Gnom Set Radio', GSR[id].title, GSR[id].areaName, (m) =>
    (T, keep, out) => m.buildGnomeSetRadioTrack(T, keep, out, id, 1, {}),
  ),
);

const gnomomiaEntries: JukeboxSong[] = (Object.keys(GNOMOMIA) as GnomomiaThemeId[]).map((id) =>
  song(`gnomes-of-gnomomia:${id}`, 'gnomes-of-gnomomia', 'Gnomes of Gnomomia', GNOMOMIA[id], undefined, (m) =>
    (T, keep, out) => m.buildGnomomiaTheme(T, keep, out, id),
  ),
);

const sectorEntries: JukeboxSong[] = SECTOR_NAMES.flatMap((name, i) => {
  const slug = name.toLowerCase().replace(/\s+/g, '-');
  return [
    song(`faster-than-lawn:${slug}`, 'faster-than-lawn', 'Faster Than Lawn', name, 'explore', (m) =>
      (T, keep, out) => {
        m.buildSectorTrack(T, keep, out, JUKEBOX_SEED, { theme: i, battle: () => false });
      },
    ),
    song(`faster-than-lawn:${slug}-battle`, 'faster-than-lawn', 'Faster Than Lawn', name, 'battle', (m) =>
      (T, keep, out) => {
        m.buildSectorTrack(T, keep, out, JUKEBOX_SEED, { theme: i, battle: () => true });
      },
    ),
  ];
});

export const SHARED_SONGS: readonly JukeboxSong[] = [
  song('aether-board:tricky-big-beat', 'aether-board', 'Aether Board', 'Tricky Big Beat', undefined, (m) =>
    (T, keep, out) => m.buildTrickyTrack(T, keep, out, JUKEBOX_SEED, trickyHooks(T)),
  ),
  ...clubGnomeEntries,
  song('dayg:mossgrave-score', 'dayg', 'DAYG', 'Mossgrave Score', undefined, (m) =>
    (T, keep, out) => m.buildDaygScore(T, keep, out, JUKEBOX_SEED, {}),
  ),
  song('dayg:title-hymn', 'dayg', 'DAYG', 'Title Hymn', 'menu', (m) =>
    (T, keep, out) => m.buildDaygTitle(T, keep, out, JUKEBOX_SEED),
  ),
  ...sectorEntries,
  song('gnome-billiards:gnomecino-pool', 'gnome-billiards', 'Gnome Billiards', 'Gnomecino Pool', undefined, (m) =>
    (T, keep, out) => m.buildGnomecinoPool(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-blackjack:blackjack-jazz', 'gnome-blackjack', 'Gnome Blackjack', 'Blackjack Jazz', undefined, (m) =>
    (T, keep, out) => m.buildBlackjackJazz(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-bowling:bowling-ambient', 'gnome-bowling', 'Gnome Bowling', 'Bowling Ambient', undefined, (m) =>
    (T, keep, out) => m.buildBowlingAmbient(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-creator:trance', 'gnome-creator', 'Gnome Creator', 'Trance', undefined, (m) =>
    (T, keep, out) => m.buildTranceTrack(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-front:fanfare-march', 'gnome-front', 'Gnome Front', 'Fanfare March', 'menu', (m) =>
    (T, keep, out) => m.buildGnomeFrontMenu(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-front:battle', 'gnome-front', 'Gnome Front', 'Battle', undefined, (m) =>
    (T, keep, out) => m.buildGnomeFrontBattle(T, keep, out, JUKEBOX_SEED, frontHooks(T)),
  ),
  song('gnome-golf:golf-ambient', 'gnome-golf', 'Gnome Golf', 'Golf Ambient', undefined, (m) =>
    (T, keep, out) => m.buildGolfAmbient(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnome-sweet-gnome:garden-lullaby', 'gnome-sweet-gnome', 'Gnome Sweet Gnome', 'Garden Lullaby', undefined, (m) =>
    (T, keep, out) => m.buildGardenLullaby(T, keep, out, JUKEBOX_SEED),
  ),
  ...gsrEntries,
  ...gnomomiaEntries,
  song('gnomelock:twilight-nocturne', 'gnomelock', 'Gnomelock', 'Twilight Nocturne', 'lobby', (m) =>
    (T, keep, out) => m.buildTwilightNocturne(T, keep, out, JUKEBOX_SEED),
  ),
  song('gnomelock:battle-march', 'gnomelock', 'Gnomelock', 'Battle March', undefined, (m) =>
    (T, keep, out) => m.buildGnomeFrontTrack(T, keep, out, JUKEBOX_SEED, frontHooks(T)),
  ),
  song('nothing-left-to-collect:hold-music', 'nothing-left-to-collect', 'Nothing Left to Collect', 'Hold Music', undefined, (m) =>
    (T, keep, out) => {
      m.buildFcHoldMusic(T, keep, out, JUKEBOX_SEED, fcHooks(T));
    },
  ),
  song('nothing-left-to-collect:synergy-loop', 'nothing-left-to-collect', 'Nothing Left to Collect', 'Synergy Loop', undefined, (m) =>
    (T, keep, out) => {
      m.buildFcSynergyLoop(T, keep, out, JUKEBOX_SEED, fcHooks(T));
    },
  ),
  song('nothing-left-to-collect:shellshore', 'nothing-left-to-collect', 'Nothing Left to Collect', 'Shellshore', undefined, (m) =>
    (T, keep, out) => {
      m.buildFcShellshore(T, keep, out, JUKEBOX_SEED, fcHooks(T));
    },
  ),
  song('sample-3d:jungle-run', 'sample-3d', 'Lawn Gnome Panic', 'Jungle Run', undefined, (m) =>
    (T, keep, out) => m.buildRunTrack(T, keep, out, JUKEBOX_SEED),
  ),
  song('sample-3d:desert-sands', 'sample-3d', 'Lawn Gnome Panic', 'Desert Sands', undefined, (m) =>
    (T, keep, out) => m.buildDesertSands(T, keep, out, JUKEBOX_SEED),
  ),
  song('sample-3d:menu-theme', 'sample-3d', 'Lawn Gnome Panic', 'Menu Theme', 'menu', (m) => m.buildMenuTheme),
  song('gnome-theft-auto:dj-moleman-set', 'gnome-theft-auto', 'Gnome Theft Auto', 'DJ Moleman Set', 'Subsoil Radio', (m) =>
    (T, keep, out) => m.buildUndergroundSet(T, keep, out, JUKEBOX_SEED),
  ),
  // Song builders in @lawn/music that no game above plays.
  song('music:acoustic-menu-theme', 'music', 'Lawn Music Library', 'Acoustic Menu Theme', undefined, (m) => m.buildAcousticMenuTheme),
  song('music:meadow-waltz', 'music', 'Lawn Music Library', 'Meadow Waltz', undefined, (m) =>
    (T, keep, out) => m.buildMeadowWaltz(T, keep, out, JUKEBOX_SEED),
  ),
  song('music:gnome-fanfare', 'music', 'Lawn Music Library', 'Gnome Fanfare', undefined, (m) =>
    (T, keep, out) => m.buildGnomeFanfare(T, keep, out, JUKEBOX_SEED),
  ),
  song('music:acoustic-jungle', 'music', 'Lawn Music Library', 'Acoustic Jungle', undefined, (m) =>
    (T, keep, out) => m.buildAcousticJungle(T, keep, out, JUKEBOX_SEED),
  ),
];
