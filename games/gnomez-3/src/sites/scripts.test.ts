import { describe, expect, it } from 'vitest';
import type { PlacedSite } from '../game/types';
import type { Beat, SiteHost, SiteScript } from './scriptTypes';
import { createSiteScripts } from './scripts';

// Glasshouse footprint is 150x100, so its activation radius is 1.5 * 150 = 225 tiles.
const SITE: PlacedSite = { id: 'glasshouse', tileX: 1000, tileY: 1000, rot: 0, seed: 1, faction: -1 };

interface FakeHost extends SiteHost {
  tile: { x: number; y: number };
  active: boolean;
  press: boolean;
  pressCalls: number;
  ownerSlot: number;
  faction: number;
  time: number;
  inv: Record<string, number>;
  giveOk: boolean;
  said: string[];
  notes: string[];
  rumours: number[];
  lit: boolean[];
  taken: [string, number][];
  given: [string, number][];
}

function makeHost(): FakeHost {
  const h: FakeHost = {
    tile: { x: 1000, y: 1000 },
    active: true,
    press: false,
    pressCalls: 0,
    ownerSlot: -1,
    faction: -1,
    time: 12,
    inv: {},
    giveOk: true,
    said: [],
    notes: [],
    rumours: [],
    lit: [],
    taken: [],
    given: [],
    playerTile: () => h.tile,
    playerActive: () => h.active,
    usePressed: () => { h.pressCalls++; return h.press; },
    owner: () => h.ownerSlot,
    playerFaction: () => h.faction,
    hour: () => h.time,
    count: (item) => h.inv[item] ?? 0,
    take: (item, n) => { h.taken.push([item, n]); h.inv[item] = (h.inv[item] ?? 0) - n; return true; },
    give: (item, n) => { if (!h.giveOk) return false; h.given.push([item, n]); return true; },
    say: (text) => { h.said.push(text); },
    note: (title) => { h.notes.push(title); },
    hearRumour: (_site, q) => { h.rumours.push(q); },
    setLit: (_site, on) => { h.lit.push(on); },
  };
  return h;
}

function setup(beats: Beat[], sites: PlacedSite[] = [SITE]) {
  const host = makeHost();
  const script: SiteScript = { id: 'glasshouse', beats };
  const engine = createSiteScripts(host, { glasshouse: script });
  engine.setSites(sites);
  return { host, engine };
}

const here = { dx: 0, dy: 0, r: 3 };

describe('site script engine', () => {
  it('enter fires once when the player steps into the area', () => {
    const { host, engine } = setup([
      { id: 'hello', when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'hi' }] },
    ]);
    host.tile = { x: 1010, y: 1000 };
    engine.step(0.1);
    expect(host.said).toEqual([]);
    host.tile = { x: 1001, y: 1001 };
    engine.step(0.1);
    engine.step(0.1);
    expect(host.said).toEqual(['hi']);
  });

  it('hold needs continuous time and resets when the player leaves', () => {
    const { host, engine } = setup([
      { id: 'wait', when: [{ kind: 'hold', area: here, seconds: 2 }], then: [{ do: 'say', text: 'held' }] },
    ]);
    engine.step(1);
    expect(host.said).toEqual([]);
    engine.step(1);
    expect(host.said).toEqual(['held']);
  });

  it('hold timer resets when the player is outside', () => {
    const { host, engine } = setup([
      { id: 'wait', when: [{ kind: 'hold', area: here, seconds: 2 }], then: [{ do: 'say', text: 'held' }] },
    ]);
    engine.step(1);
    host.tile = { x: 1100, y: 1000 };
    engine.step(1);
    host.tile = { x: 1000, y: 1000 };
    engine.step(1);
    expect(host.said).toEqual([]);
    engine.step(1);
    expect(host.said).toEqual(['held']);
  });

  it('use with an item needs the press and the item count, takes it, and reports consumedUse', () => {
    const { host, engine } = setup([
      {
        id: 'light', once: true,
        when: [{ kind: 'use', area: here, label: 'Light the boiler', item: 'meds', n: 2, take: true }],
        then: [{ do: 'lit', on: true }],
      },
    ]);
    host.press = true;
    host.inv.meds = 1;
    expect(engine.step(0.1).consumedUse).toBe(false);
    expect(host.lit).toEqual([]);
    expect(host.taken).toEqual([]);

    host.inv.meds = 2;
    host.press = false;
    expect(engine.step(0.1).consumedUse).toBe(false);

    host.press = true;
    expect(engine.step(0.1)).toEqual({ consumedUse: true });
    expect(host.taken).toEqual([['meds', 2]]);
    expect(host.lit).toEqual([true]);
  });

  it('reads usePressed once per step', () => {
    const { host, engine } = setup([]);
    engine.step(0.1);
    engine.step(0.1);
    expect(host.pressCalls).toBe(2);
  });

  it('owns respects who: player needs the player faction, any needs some owner', () => {
    const { host, engine } = setup([
      { id: 'mine', when: [{ kind: 'owns', who: 'player' }], then: [{ do: 'say', text: 'mine' }] },
      { id: 'theirs', when: [{ kind: 'owns', who: 'any' }], then: [{ do: 'say', text: 'theirs' }] },
    ]);
    host.ownerSlot = 3;
    host.faction = 5;
    engine.step(0.1);
    expect(host.said).toEqual(['theirs']);
    host.faction = 3;
    engine.step(0.1);
    expect(host.said).toEqual(['theirs', 'mine']);
  });

  it('time window wraps past midnight', () => {
    const { host, engine } = setup([
      { id: 'night', once: false, cooldownS: 0, when: [{ kind: 'time', fromHour: 22, toHour: 6 }], then: [{ do: 'say', text: 'night' }] },
    ]);
    host.time = 12;
    engine.step(0.1);
    expect(host.said).toEqual([]);
    host.time = 23;
    engine.step(0.1);
    host.time = 3;
    engine.step(0.1);
    expect(host.said).toEqual(['night', 'night']);
  });

  it('a flag set by an earlier beat triggers a later beat in the same step', () => {
    const { host, engine } = setup([
      { id: 'first', when: [{ kind: 'enter', area: here }], then: [{ do: 'flag', key: 'open' }] },
      { id: 'second', when: [{ kind: 'flag', key: 'open' }], then: [{ do: 'say', text: 'second' }] },
    ]);
    engine.step(0.1);
    expect(host.said).toEqual(['second']);
  });

  it('once false refires after the cooldown; once true never refires', () => {
    const { host, engine } = setup([
      { id: 'loop', once: false, cooldownS: 2, when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'loop' }] },
      { id: 'single', when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'single' }] },
    ]);
    engine.step(0.1);
    expect(host.said).toEqual(['loop', 'single']);
    engine.step(1);
    expect(host.said).toEqual(['loop', 'single']);
    engine.step(1);
    expect(host.said).toEqual(['loop', 'single', 'loop']);
    engine.step(0.1);
    engine.step(5);
    expect(host.said).toEqual(['loop', 'single', 'loop', 'loop']);
  });

  it('a give that fails keeps the beat pending and says the bag is full', () => {
    const { host, engine } = setup([
      { id: 'gift', when: [{ kind: 'enter', area: here }], then: [{ do: 'give', item: 'food', n: 1 }, { do: 'say', text: 'thanks' }] },
    ]);
    host.giveOk = false;
    engine.step(0.1);
    expect(host.said).toEqual(['Your bag is full.']);
    expect(host.given).toEqual([]);
    host.giveOk = true;
    engine.step(0.1);
    expect(host.given).toEqual([['food', 1]]);
    expect(host.said).toEqual(['Your bag is full.', 'thanks']);
    engine.step(0.1);
    expect(host.said.length).toBe(2);
  });

  it('hint returns the label of the nearest waiting use beat, and null once done', () => {
    const { host, engine } = setup([
      { id: 'lamp', once: true, when: [{ kind: 'use', area: here, label: 'Light the lamp' }], then: [] },
    ]);
    host.tile = { x: 1010, y: 1000 };
    expect(engine.hint()).toBe(null);
    host.tile = { x: 1001, y: 1000 };
    expect(engine.hint()).toBe('Light the lamp');
    host.press = true;
    engine.step(0.1);
    expect(engine.hint()).toBe(null);
  });

  it('hint ignores a use beat whose other triggers do not hold', () => {
    const { host, engine } = setup([
      { id: 'gated', when: [{ kind: 'flag', key: 'nope' }, { kind: 'use', area: here, label: 'Open' }], then: [] },
    ]);
    expect(engine.hint()).toBe(null);
    host.tile = { x: 1000, y: 1000 };
    expect(engine.hint()).toBe(null);
  });

  it('state and load round-trip flags and done beats', () => {
    const beats: Beat[] = [
      { id: 'set', when: [{ kind: 'enter', area: here }], then: [{ do: 'flag', key: 'seen' }] },
    ];
    const a = setup(beats);
    a.engine.step(0.1);
    const saved = a.engine.state();
    expect(saved.glasshouse).toEqual({ flags: ['seen'], done: ['set'] });

    const b = setup(beats);
    b.engine.load(saved);
    expect(b.engine.state()).toEqual(saved);
    b.engine.step(0.1);
    expect(b.host.said).toEqual([]);
    expect(b.engine.state()).toEqual(saved);
  });

  it('a site far from the player is not evaluated', () => {
    const { host, engine } = setup([
      { id: 'near', when: [{ kind: 'enter', area: { dx: 0, dy: 0, r: 1000 } }], then: [{ do: 'say', text: 'x' }] },
    ], [{ ...SITE, tileX: 5000, tileY: 5000 }]);
    host.tile = { x: 1000, y: 1000 };
    engine.step(0.1);
    expect(host.said).toEqual([]);
  });

  it('an inactive player runs no beats and resets hold timers', () => {
    const { host, engine } = setup([
      { id: 'wait', when: [{ kind: 'hold', area: here, seconds: 1 }], then: [{ do: 'say', text: 'held' }] },
    ]);
    engine.step(0.6);
    host.active = false;
    engine.step(0.6);
    host.active = true;
    engine.step(0.6);
    expect(host.said).toEqual([]);
    engine.step(0.6);
    expect(host.said).toEqual(['held']);
  });

  it('addBeats appends beats and skips duplicate ids', () => {
    const { host, engine } = setup([
      { id: 'a', when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'a' }] },
    ]);
    engine.addBeats('glasshouse', [
      { id: 'a', when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'dup' }] },
      { id: 'b', when: [{ kind: 'enter', area: here }], then: [{ do: 'say', text: 'b' }] },
    ]);
    engine.step(0.1);
    expect(host.said).toEqual(['a', 'b']);
  });
});
