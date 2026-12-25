import { describe, expect, it } from 'vitest';
import { searchBlips } from './mapSearch';
import type { Blip } from '../types';

const blip = (over: Partial<Blip>): Blip => ({ x: 0, z: 0, color: '#fff', ...over });
const names = (hits: { name: string }[]) => hits.map((h) => h.name);

describe('searchBlips', () => {
  it('matches case-insensitively', () => {
    const blips = [blip({ quest: 'Old Harbor Mart' })];
    expect(names(searchBlips(blips, 'OLD HARBOR'))).toEqual(['Old Harbor Mart']);
    expect(names(searchBlips(blips, 'old harbor'))).toEqual(['Old Harbor Mart']);
  });

  it('matches any word that starts with the token', () => {
    const blips = [blip({ quest: 'Old Harbor Mart' })];
    expect(names(searchBlips(blips, 'harbor'))).toEqual(['Old Harbor Mart']);
    expect(names(searchBlips(blips, 'mar'))).toEqual(['Old Harbor Mart']);
  });

  it('requires every token to match (AND)', () => {
    const blips = [
      blip({ quest: 'Old Harbor Mart' }),
      blip({ quest: 'Harbor Lights' }),
    ];
    expect(names(searchBlips(blips, 'harbor mart'))).toEqual(['Old Harbor Mart']);
    expect(searchBlips(blips, 'harbor zebra')).toEqual([]);
  });

  it('ranks a whole-name prefix first, then all word-prefix matches, then substring matches', () => {
    const blips = [
      blip({ quest: 'Sharborough Pier' }),      // 2: "harbor" only as a substring of a word
      blip({ quest: 'Harbor Mart' }),           // 0: full name starts with the query
      blip({ quest: 'Old Harbor Mart' }),       // 1: every token is a word prefix
    ];
    const hits = searchBlips(blips, 'harbor');
    expect(names(hits)).toEqual(['Harbor Mart', 'Old Harbor Mart', 'Sharborough Pier']);
    expect(hits.map((h) => h.rank)).toEqual([0, 1, 2]);
  });

  it('breaks rank ties by shorter name, then by lower index', () => {
    const blips = [
      blip({ quest: 'Harbor Long Name' }),   // index 0, longer
      blip({ quest: 'Harbor Hi' }),          // index 1, shorter
      blip({ quest: 'Harbor Hi' }),          // index 2, same as 1
    ];
    const hits = searchBlips(blips, 'harbor');
    expect(hits.map((h) => h.index)).toEqual([1, 2, 0]);
  });

  it('reports index, blip, name and rank on each hit', () => {
    const b = blip({ quest: 'Harbor Mart' });
    const hits = searchBlips([blip({ quest: 'Nope' }), b], 'mart');
    expect(hits).toEqual([{ index: 1, blip: b, name: 'Harbor Mart', rank: 1 }]);
  });

  it('caps results at 12 by default and honours a custom max', () => {
    const blips = Array.from({ length: 20 }, (_, i) => blip({ quest: `Shop ${i}` }));
    expect(searchBlips(blips, 'shop')).toHaveLength(12);
    expect(searchBlips(blips, 'shop', { max: 3 })).toHaveLength(3);
    expect(searchBlips(blips, 'shop', { max: 30 })).toHaveLength(20);
  });

  it('returns [] for a blank or whitespace-only query', () => {
    const blips = [blip({ quest: 'Harbor Mart' })];
    expect(searchBlips(blips, '')).toEqual([]);
    expect(searchBlips(blips, '   ')).toEqual([]);
    expect(searchBlips(blips, '\t\n')).toEqual([]);
  });

  it('falls back to the label, then to the kind name', () => {
    const blips = [
      blip({ label: 'Gas Station' }),
      blip({ kind: 'hospital' }),
    ];
    const kindName = (k: string) => (k === 'hospital' ? 'Hospital' : undefined);
    expect(names(searchBlips(blips, 'gas', { kindName }))).toEqual(['Gas Station']);
    expect(names(searchBlips(blips, 'hosp', { kindName }))).toEqual(['Hospital']);
  });

  it('prefers quest over label and label over kind name', () => {
    const kindName = () => 'Kind Name';
    const withQuest = blip({ quest: 'Quest Name', label: 'Label Name', kind: 'hospital' });
    expect(names(searchBlips([withQuest], 'quest', { kindName }))).toEqual(['Quest Name']);
    expect(searchBlips([withQuest], 'label', { kindName })).toEqual([]);
    expect(searchBlips([withQuest], 'kind', { kindName })).toEqual([]);

    const withLabel = blip({ label: 'Label Name', kind: 'hospital' });
    expect(names(searchBlips([withLabel], 'label', { kindName }))).toEqual(['Label Name']);
    expect(searchBlips([withLabel], 'kind', { kindName })).toEqual([]);
  });

  it('ignores blips with no name', () => {
    const blips = [
      blip({}),
      blip({ kind: 'hospital' }),                // no kindName supplied
      blip({ player: true }),
      blip({ quest: 'Harbor Mart' }),
    ];
    expect(searchBlips(blips, 'hospital')).toEqual([]);
    expect(names(searchBlips(blips, 'harbor'))).toEqual(['Harbor Mart']);
  });

  it('skips blips the skip predicate rejects', () => {
    const blips = [
      blip({ quest: 'Harbor Mart', kind: 'mart' }),
      blip({ quest: 'Harbor Pier' }),
    ];
    const hits = searchBlips(blips, 'harbor', { skip: (b) => b.kind === 'mart' });
    expect(names(hits)).toEqual(['Harbor Pier']);
    expect(hits[0].index).toBe(1);
  });

  it('treats apostrophes as part of a word', () => {
    const blips = [blip({ quest: "Ol' Mack's Bait" })];
    expect(names(searchBlips(blips, "mack's"))).toEqual(["Ol' Mack's Bait"]);
    expect(names(searchBlips(blips, 'bait'))).toEqual(["Ol' Mack's Bait"]);
  });
});
