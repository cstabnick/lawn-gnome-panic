import { describe, expect, it } from 'vitest';
import type { RoomSaves } from '@lawn/cloudsave/room';
import type { WorldSaveData } from '../net/api';
import { createWorldSaver, packSave, unpackSave } from './save';
import { createSocietyAdapter, type AdapterDeps } from '../play/societyAdapter';
import { exportFactionNames, nameOfFaction, setFactionNames } from './factionNames';

function sample(code: string, tick = 100, savedAt = 1000): WorldSaveData {
  return {
    v: 1, code, seed: 7, preset: 'town' as WorldSaveData['preset'], regions: 8, tick, savedAt,
    store: new Uint8Array([1, 2, 3, 250, 0, 9]), vehicles: [],
    society: { soc: { trust: { 3: 40 }, followers: [3] }, pol: {}, recruited: 2, names: { '1': 'The Kettle Lot' } },
    sites: { a: 1 }, map: null,
    seats: [{ key: 'n:bo', name: 'Bo', uid: 5, items: { food: 2 }, torchLit: 0, wx: 1, wz: 2 }], hostPos: { wx: 3, wz: 4 },
  };
}

function fakeRooms(cloud: { data: Uint8Array; tick: number } | null): RoomSaves & { pushed: number } {
  const r = {
    pushed: 0,
    available: () => true,
    create: async () => { throw new Error('x'); },
    join: async () => { throw new Error('x'); },
    list: async () => [],
    pull: async () => (cloud ? { data: cloud.data, revision: 1, tick: cloud.tick, summary: '' } : null),
    push: async () => { r.pushed++; return { ok: false as const, reason: 'stale' as const }; },
    local: { get: async () => null, put: async () => {} },
  };
  return r as unknown as RoomSaves & { pushed: number };
}

describe('packSave / unpackSave', () => {
  it('round trips exactly', () => {
    const d = sample('ABCD');
    const back = unpackSave(packSave(d));
    expect(back).toEqual(d);
    expect(back.store).toEqual(d.store);
  });
  it('rejects corrupt inputs with readable errors', () => {
    const good = packSave(sample('ABCD'));
    expect(() => unpackSave(new Uint8Array(3))).toThrow(/short/);
    const badMagic = good.slice(); badMagic[0] = 0;
    expect(() => unpackSave(badMagic)).toThrow(/magic/);
    const badVer = good.slice(); badVer[4] = 9;
    expect(() => unpackSave(badVer)).toThrow(/version/);
    expect(() => unpackSave(good.slice(0, good.length - 2))).toThrow(/truncated/);
    expect(() => unpackSave(good.slice(0, 20))).toThrow(/truncated/);
    const badJson = good.slice(); badJson[12] = 0x7e;
    expect(() => unpackSave(badJson)).toThrow(/corrupt/);
  });
});

describe('createWorldSaver', () => {
  it('saves and loads locally, lists newest first', async () => {
    const s = createWorldSaver();
    expect(await s.save(sample('AAAA', 10, 1))).toBe(true);
    expect(await s.save(sample('BBBB', 20, 2))).toBe(true);
    expect((await s.load('AAAA'))?.tick).toBe(10);
    expect(await s.load('ZZZZ')).toBeNull();
    const l = await s.list();
    expect(l.map((x) => x.code).slice(0, 2)).toEqual(['BBBB', 'AAAA']);
    expect(l[0].summary).toBe('Day 1, 2 players');
  });
  it('a stale cloud push never fails the local save', async () => {
    const rooms = fakeRooms(null);
    expect(await createWorldSaver({ rooms }).save(sample('CCCC'))).toBe(true);
    expect(rooms.pushed).toBe(1);
  });
  it('load takes the newer of local and cloud', async () => {
    await createWorldSaver().save(sample('DDDD', 50));
    const newer = createWorldSaver({ rooms: fakeRooms({ data: packSave(sample('DDDD', 90)), tick: 90 }) });
    expect((await newer.load('DDDD'))?.tick).toBe(90);
    const older = createWorldSaver({ rooms: fakeRooms({ data: packSave(sample('DDDD', 10)), tick: 10 }) });
    expect((await older.load('DDDD'))?.tick).toBe(50);
    const junk = createWorldSaver({ rooms: fakeRooms({ data: new Uint8Array(40), tick: 999 }) });
    expect((await junk.load('DDDD'))?.tick).toBe(50);
  });
});

describe('society state round trip', () => {
  const mk = (founded: number) => {
    const facFounded = new Uint32Array(32); facFounded[3] = founded;
    const deps = {
      kernel: { views: { facFounded }, activeAgents: 0 }, origin: () => ({ x: 0, y: 0 }), tick: () => 0, playerUid: () => -1,
      playerTile: () => ({ x: 0, y: 0 }), wallet: () => ({}), sites: () => [], say: () => {}, ach: {}, spawnCtx: () => ({}),
    } as unknown as AdapterDeps;
    return createSocietyAdapter(deps);
  };
  it('keeps trust, followers, recruited and the faction name', () => {
    setFactionNames({});
    const a = mk(100);
    a.state.trust[7] = 55; a.state.followers.push(7);
    a.politics.pledge(3, { warStance: 2 });
    const name = nameOfFaction(3, 100);
    const json = JSON.parse(JSON.stringify({ ...a.societyState(), recruited: 4 }));
    expect(json.names['3']).toBe(name);

    setFactionNames({});
    const b = mk(555);
    b.restoreState(json);
    expect(b.state.trust[7]).toBe(55);
    expect(b.state.followers).toEqual([7]);
    expect(b.societyState().recruited).toBe(4);
    expect(b.societyState().pol).toEqual(a.societyState().pol);
    expect(nameOfFaction(3, 555)).toBe(name);
    expect(exportFactionNames()['3']).toBe(name);
  });
  it('ignores corrupt parts', () => {
    const a = mk(1);
    a.state.followers.push(1);
    a.restoreState({ soc: 'bad', pol: 12, recruited: NaN, names: 5 as unknown as Record<string, string> });
    expect(a.state.followers).toEqual([1]);
  });
});
