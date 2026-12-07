// Guard: every progress key literal in src/ is either in GTA_SAVE_KEYS (cloud synced, exported, imported) or in
// DEVICE_ONLY_KEYS on purpose. A new `gta-...-vN` key that is in neither fails here, so it cannot be forgotten again.
import { describe, expect, it } from 'vitest';
import { mergeEntry } from './save/cloudSave';
import { GTA_SAVE_KEYS } from './save/saveIO';

/** Keys that stay on this device on purpose, each with the reason. */
export const DEVICE_ONLY_KEYS: Record<string, string> = {
  'gta-cloud-bundle-v1': 'cloudSave.ts bookkeeping',
  'gta-cloud-sync-v1': 'cloudSave.ts bookkeeping',
  'gta-cloud-paused-v1': 'cloudSave.ts bookkeeping',
  'gta-last-crash-v1': 'crashReport.ts diagnostics',
  'gta-load-stage-v1': 'crashReport.ts diagnostics',
  'gta-race-ghosts-v1': 'streetRace/ghost.ts: recorded laps are large and device-local',
  'gta-perks-v1': 'perks.ts: trainer grants; earned perks come from the quest save',
  'gta-trainer-backup-v1': 'trainer backup',
  'gta-questsim-cheats': 'dev tool',
  'gta-w03-opening-v1': 'worldChanges/rows/greenAndBarn.ts: not yet decided (see roadmap gta-refactor-review.md 3.3)',
  'gta-w03-days-v1': 'worldChanges/rows/greenAndBarn.ts: not yet decided (see roadmap gta-refactor-review.md 3.3)',
};

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
interface Fs {
  readdirSync(p: URL): string[];
  statSync(p: URL): { isDirectory(): boolean };
  readFileSync(p: URL, enc: 'utf8'): string;
}

function sources(fs: Fs, dir: URL, out: URL[] = []): URL[] {
  for (const name of fs.readdirSync(dir)) {
    const p = new URL(name, dir);
    if (fs.statSync(p).isDirectory()) { if (name !== 'node_modules') sources(fs, new URL(`${name}/`, dir), out); continue; }
    if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

describe('save key guard', () => {
  it('every gta-*-vN storage key is cloud-synced or listed as device only', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const known = new Set<string>([...GTA_SAVE_KEYS, ...Object.keys(DEVICE_ONLY_KEYS)]);
    const missing = new Set<string>();
    for (const file of sources(fs, new URL('./', import.meta.url))) {
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(/(?:const|let)\s+\w*(?:KEY|key)\w*\s*(?::\s*string\s*)?=\s*'(gta-[a-z0-9-]+-v\d+)'/g)) {
        if (!known.has(m[1])) missing.add(`${m[1]} (${file.pathname.split('/src/')[1]})`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('merges the new progress keys without losing either side', () => {
    const at = (raw: string) => ({ t: 1, raw });
    expect(JSON.parse(mergeEntry('gta-comedy-v1', at('{"played":2}'), at('{"played":5}'))!.raw!)).toEqual({ played: 5 });
    expect(JSON.parse(mergeEntry('gta-chef-menu-v1', at('["a"]'), at('["b"]'))!.raw!)).toEqual(['a', 'b']);
    expect(JSON.parse(mergeEntry('gta-living-v1', at('{"hides":["x"],"places":[],"rides":[],"birds":[]}'), at('{"hides":["y"],"places":["p"],"rides":[],"birds":[]}'))!.raw!))
      .toEqual({ hides: ['x', 'y'], places: ['p'], rides: [], birds: [] });
    expect(mergeEntry('gta-pl-queue-v1', at('1'), at('0'))!.raw).toBe('1');
  });
  it('every defineStore cloud key is in GTA_SAVE_KEYS, and every device key is not', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const cloud = new Set<string>(GTA_SAVE_KEYS);
    const bad: string[] = [];
    let seen = 0;
    for (const file of sources(fs, new URL('./', import.meta.url))) {
      const text = fs.readFileSync(file, 'utf8');
      // key: 'gta-x-v1' literal, or key: SOME_CONST where the same file has const SOME_CONST = 'gta-x-v1'.
      // Each defineStore( call is read as the next 1200 characters (fallback / parse bodies hold braces of their own).
      for (const at of text.matchAll(/defineStore(?:<[^>]*>)?\(\{/g)) {
        const chunk = text.slice(at.index, at.index + 1200);
        const k = /key:\s*('gta-[a-z0-9-]+'|[A-Za-z_][\w.]*)/.exec(chunk);
        const s = /sync:\s*'(cloud|device)'/.exec(chunk);
        if (!k || !s) continue;
        const m = [chunk, k[1], s[1]];
        let key = m[1].replace(/'/g, '');
        if (!key.startsWith('gta-')) {
          const c = new RegExp(String.raw`(?:const|let)\s+${key.replace('.', String.raw`\.`)}(?![\w])[^=]*=\s*'(gta-[a-z0-9-]+)'`).exec(text);
          if (!c) continue; // key computed elsewhere: the runtime registry (cloudStoreKeys) covers it
          key = c[1];
        }
        seen++;
        if (m[2] === 'cloud' && !cloud.has(key)) bad.push(`${key} is sync 'cloud' but not in GTA_SAVE_KEYS (${file.pathname.split('/src/')[1]})`);
        if (m[2] === 'device' && cloud.has(key)) bad.push(`${key} is in GTA_SAVE_KEYS but sync 'device'`);
      }
    }
    expect(seen).toBeGreaterThan(25);
    expect(bad).toEqual([]);
  });
});
