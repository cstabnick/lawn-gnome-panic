// The jukebox contract: one entry per song from any game, played live with @lawn/music's playSong or rendered to WAV.
import type { SongBuilder } from '@lawn/music';

export interface JukeboxSong {
  /** Unique across the catalog: '<game folder>:<track>', e.g. 'club-gnome:fountain-folk'. */
  id: string;
  /** The game's workspace folder name, e.g. 'club-gnome'. */
  game: string;
  /** The game's display name, e.g. 'Club Gnome'. */
  gameName: string;
  /** The song's title as the list shows it. */
  title: string;
  /** Optional short tag shown after the title, e.g. 'menu', 'battle', 'Turfton FM: Blade'. */
  note?: string;
  /** Loads the song's code and returns a builder ready for playSong or an offline render. */
  load(): Promise<SongBuilder>;
}

/** Download lengths offered, seconds (the songs loop forever, so a download is a fixed-length take). */
export const RENDER_LENGTHS: readonly number[] = [60, 120, 180, 300];
export const DEFAULT_RENDER_SECONDS = 120;
/** Seed every seeded builder gets, so a song sounds the same live and downloaded. */
export const JUKEBOX_SEED = 42;
/** localStorage key for the jukebox mute (@lawn/music setMuteKey). */
export const JUKEBOX_MUTE_KEY = 'music-room-jukebox-muted';
