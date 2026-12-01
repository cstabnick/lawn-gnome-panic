// Every song in the jukebox, grouped by game (games A-Z, each game's songs in catalog order).
import { LOCAL_SONGS } from './catalogLocal';
import { SHARED_SONGS } from './catalogShared';
import type { JukeboxSong } from './types';

const all = [...SHARED_SONGS, ...LOCAL_SONGS];
const order = new Map(all.map((s, i) => [s.id, i]));

export const SONGS: readonly JukeboxSong[] = [...all].sort(
  (a, b) => a.gameName.localeCompare(b.gameName) || order.get(a.id)! - order.get(b.id)!,
);
