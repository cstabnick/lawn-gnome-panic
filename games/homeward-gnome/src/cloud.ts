// Cloud save sync for the world save: a @lawn/cloudsave slot in merge mode mirrors SAVE_KEY (pieces only grow, the
// newer progress wins, tips max). Not signed in, or ?nosave: nothing happens and the game plays from localStorage.
import { createCloudSlot, type CloudDeps, type CloudSlot } from '@lawn/cloudsave';
import { SAVE_KEY } from './config';
import { parseDevFlags } from './dev';
import { mergeWorlds } from './rules/save';
import type { WorldState } from './types';

const SYNC_KEY = 'homeward.cloud.v1';

function parseSave(text: string): Record<string, unknown> | null {
  try {
    const raw: unknown = JSON.parse(text);
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function summarizeSave(text: string): string {
  const raw = parseSave(text);
  if (!raw) return 'New carrier';
  const stats = raw.stats as { delivered?: unknown } | undefined;
  const delivered = typeof stats?.delivered === 'number' ? stats.delivered : 0;
  return `Day ${typeof raw.day === 'number' ? raw.day : 1}, ${delivered} deliveries`;
}

/**
 * Merge for the cloud slot: local (null = none here) and remote (the account's save text) → the new local text.
 * Pure and idempotent. A text that does not parse is ignored in favour of the other side.
 */
export function mergeSaveTexts(local: string | null, remote: string): string {
  if (local === null) return remote;
  const a = parseSave(local);
  const b = parseSave(remote);
  if (!a) return remote;
  if (!b) return local;
  try {
    return JSON.stringify(mergeWorlds(a as unknown as WorldState, b as unknown as WorldState));
  } catch {
    return local;
  }
}

/** A slot with the given environment (the game's own slot uses the defaults; tests pass fakes). */
export function buildCloudSlot(deps?: Partial<CloudDeps>): CloudSlot {
  return createCloudSlot({
    game: 'HOMEWARD_GNOME',
    saveKey: SAVE_KEY,
    syncKey: SYNC_KEY,
    summarize: summarizeSave,
    mode: 'merge',
    merge: mergeSaveTexts,
    deps,
  });
}

let slot: CloudSlot | null = null;

function cloudOff(): boolean {
  return typeof location !== 'undefined' && parseDevFlags(location.search).nosave;
}

function getSlot(): CloudSlot {
  if (!slot) slot = buildCloudSlot();
  return slot;
}

export async function syncCloud(): Promise<void> {
  if (cloudOff()) return;
  try {
    await getSlot().syncAtStartup(4000);
  } catch {
    // never block the game on the cloud
  }
}

export function pushCloud(): void {
  if (cloudOff()) return;
  try {
    getSlot().pushSave();
  } catch {
    // never block the game on the cloud
  }
}
