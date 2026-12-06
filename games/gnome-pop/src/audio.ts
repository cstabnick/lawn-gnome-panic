// STUB (filled by the audio issue). Signatures are final.
import type { SimEvent } from './sim/types';

/** Play sounds for a frame's sim events. Rate-limits itself; never throws. */
export function playEvents(events: readonly SimEvent[]): void {
  void events;
}

/** A short click for HUD buttons. */
export function playUi(): void {}
