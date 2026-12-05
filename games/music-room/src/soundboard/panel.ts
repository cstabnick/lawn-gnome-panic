// STUB (filled by a worker): the soundboard panel UI.
import type { SoundboardSound } from './types';

export interface Soundboard {
  /** Called after a local press started playing. shared = the "Play for the room" toggle is on. */
  onPlay(fn: (sound: SoundboardSound, shared: boolean) => void): void;
  /** Plays a sound another player pressed and shows "<who> played <title>" in the panel. Unknown ids are ignored. */
  playRemote(id: string, who: string, color: number): void;
}

export function createSoundboard(parent: HTMLElement, sounds: readonly SoundboardSound[]): Soundboard {
  void parent;
  void sounds;
  return { onPlay() {}, playRemote() {} };
}
