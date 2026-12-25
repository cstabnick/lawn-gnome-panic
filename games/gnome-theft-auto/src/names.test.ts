/// <reference types="vite/client" />
// R2-FX09 name check: two different characters must not share a full name or a distinctive name.
// Read from the named-character tables as source text (quest targets, hunter camps against quad students).
import { describe, expect, it } from 'vitest';

/** Every non-test source file as text, keyed by its path under src/ (vite inlines them; no node types needed). */
const RAW = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const SOURCES = new Map(Object.entries(RAW).map(([k, v]) => [k.replace(/^\.\//, ''), v]));

/** Names shared on purpose (a generic title, or one character listed twice), each with its reason. */
const SHARED_OK = new Set<string>([]);

describe('character names', () => {
  it('no two named quest targets share a full name', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const [rel, text] of SOURCES) {
      if (!rel.startsWith('quests/')) continue;
      for (const m of text.matchAll(/\{ id: '([^']+)', name: '([^']+)', near:/g)) {
        const [, id, name] = m;
        if (SHARED_OK.has(name)) continue;
        const prev = seen.get(name);
        // The same id listed again (a stage file repeating a row) is the same character.
        if (prev && prev.split('#')[1] !== id) clashes.push(`${name}: ${prev} and ${rel}#${id}`);
        else if (!prev) seen.set(name, `${rel}#${id}`);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('the hunter camps do not reuse a student name from the quad', () => {
    const camps = SOURCES.get('country/camps.ts')!;
    const students = SOURCES.get('campus/life.ts')!;
    const clashes: string[] = [];
    for (const m of camps.matchAll(/name: "([A-Z][a-z]+)'s /g)) {
      if (new RegExp(`name: '${m[1]}'`).test(students)) clashes.push(m[1]);
    }
    expect(clashes).toEqual([]);
  });
});
