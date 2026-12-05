import { beforeEach, describe, expect, it } from 'vitest';
import { formatAcorns, groupThousands, sentenceCase } from './kit';
import { clockText } from './gnomlet';
import { _resetGnomletApps, getGnomletApp, groupOf, listGnomletApps, mountGnomletApp, registerGnomletApp } from './registry';

describe('Gnomlet kit', () => {
  it('writes Acorns one way (G9#20)', () => {
    expect(formatAcorns(5000)).toBe('5,000 🌰');
    expect(formatAcorns(70)).toBe('70 🌰');
    expect(groupThousands(1234567)).toBe('1,234,567');
    expect(groupThousands(-1500)).toBe('-1,500');
  });
  it('sentence-cases detail lines', () => {
    expect(sentenceCase('no runs yet')).toBe('No runs yet');
    expect(sentenceCase('')).toBe('');
  });
  it('shows game time on the clock (G9#27)', () => {
    expect(clockText(0.25)).toBe('12:00');
    expect(clockText(0)).toBe('06:00');
    expect(clockText(0.75)).toBe('00:00');
    expect(clockText(0.5)).toBe('18:00');
  });
});

describe('mountGnomletApp (D37)', () => {
  beforeEach(() => _resetGnomletApps());
  it('gives a run() app an in-tablet body, before or after it registers', () => {
    const body = (): void => {};
    mountGnomletApp('ledger', body);
    registerGnomletApp({ id: 'ledger', label: 'Ledger', icon: 'l', run: () => {} });
    expect(getGnomletApp('ledger')?.open).toBe(body);
    registerGnomletApp({ id: 'bag', label: 'Bag', icon: 'b', run: () => {} });
    expect(getGnomletApp('bag')?.open).toBeUndefined();
    mountGnomletApp('bag', body);
    expect(listGnomletApps().find((a) => a.id === 'bag')?.open).toBe(body);
  });
  it('regroups known apps whatever group they asked for (G9#28)', () => {
    expect(groupOf({ id: 'kerbside-exchange', group: 'money' })).toBe('work');
    expect(groupOf({ id: 'race-club', group: 'fun' })).toBe('sport');
    expect(groupOf({ id: 'new-thing', group: 'phone' })).toBe('calls');
    expect(groupOf({ id: 'new-thing' })).toBe('work');
  });
});
