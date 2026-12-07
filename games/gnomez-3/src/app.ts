// GnomeZ 3 entry. `?mode=watch` shows the forked Dead Grid sandbox UI (src/watch.ts); the default is the 3D play view.
// The menu choice (E12) will call the same two functions.
import { startPlay } from './play/main3d';
import { startWatch } from './watch';

export type EntryMode = 'play' | 'watch';

export function entryMode(search: string = location.search): EntryMode {
  return new URLSearchParams(search).get('mode') === 'watch' ? 'watch' : 'play';
}

async function boot(): Promise<void> {
  if (entryMode() === 'watch') {
    await startWatch();
  } else {
    await startPlay();
  }
}

void boot();
