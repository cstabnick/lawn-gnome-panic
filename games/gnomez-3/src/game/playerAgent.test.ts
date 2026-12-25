import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { newPlayer } from './types';
import {
  bindPlayer, findPlayerAgent, playerSlot, readNeeds, unbindPlayer, writePlayer,
} from './playerAgent';

const N = 32;

interface Agent {
  uid: number; kind?: number; hp?: number; ctrl?: number; folk?: number;
  x?: number; y?: number; hunger?: number; thirst?: number; energy?: number;
  infection?: number; serum?: number;
}

/** Fake KernelViews with only the arrays the player-agent module touches. */
function fakeViews(agents: Agent[]): KernelViews {
  const v = {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agX: new Float32Array(N), agY: new Float32Array(N),
    agVx: new Float32Array(N), agVy: new Float32Array(N), agTargetX: new Uint16Array(N), agTargetY: new Uint16Array(N),
    agHp: new Uint8Array(N), agHunger: new Uint8Array(N), agThirst: new Uint8Array(N), agEnergy: new Uint8Array(N),
    agInfection: new Uint8Array(N), ctrl: new Uint8Array(N), folk: new Uint8Array(N), serum: new Uint8Array(N),
  };
  agents.forEach((a, i) => {
    v.agUid[i] = a.uid;
    v.agKind[i] = a.kind ?? 1;
    v.agHp[i] = a.hp ?? 100;
    v.ctrl[i] = a.ctrl ?? 0;
    v.folk[i] = a.folk ?? 0;
    v.agX[i] = a.x ?? 0;
    v.agY[i] = a.y ?? 0;
    v.agHunger[i] = a.hunger ?? 100;
    v.agThirst[i] = a.thirst ?? 100;
    v.agEnergy[i] = a.energy ?? 100;
    v.agInfection[i] = a.infection ?? 0;
    v.serum[i] = a.serum ?? 0;
  });
  return v as unknown as KernelViews;
}

describe('findPlayerAgent', () => {
  it('picks the nearest living ctrl-0 gnome human and ignores the rest', () => {
    const views = fakeViews([
      { uid: 1, x: 10, y: 10 },                 // far gnome human
      { uid: 2, x: 50, y: 25, kind: 2 },        // zombie, nearest but wrong kind
      { uid: 3, x: 50, y: 25, folk: 1 },        // goblin
      { uid: 4, x: 50, y: 25, hp: 0 },          // dead
      { uid: 5, x: 50, y: 25, ctrl: 1 },        // near tier, not kernel-controlled
      { uid: 6, x: 26, y: 13 },                 // nearest valid: scene (52, 26)
    ]);
    expect(findPlayerAgent(views, 6, 50, 25)).toBe(6);
  });

  it('returns -1 when there is no candidate', () => {
    const views = fakeViews([{ uid: 2, kind: 2 }, { uid: 3, folk: 1 }]);
    expect(findPlayerAgent(views, 2, 0, 0)).toBe(-1);
  });

  it('respects activeCount', () => {
    const views = fakeViews([{ uid: 1, x: 5, y: 5 }, { uid: 2, x: 50, y: 50 }]);
    expect(findPlayerAgent(views, 1, 0, 0)).toBe(1);
  });
});

describe('bindPlayer / unbindPlayer', () => {
  it('sets ctrl 2 on the slot', () => {
    const views = fakeViews([{ uid: 7 }, { uid: 8 }]);
    bindPlayer(views, 8);
    expect(views.ctrl[1]).toBe(2);
    expect(views.ctrl[0]).toBe(0);
  });

  it('throws for an unknown uid and for an hp-0 agent', () => {
    const views = fakeViews([{ uid: 7 }, { uid: 8, hp: 0 }]);
    expect(() => bindPlayer(views, 99)).toThrow(/no live agent/);
    expect(() => bindPlayer(views, 8)).toThrow(/no live agent/);
  });

  it('unbindPlayer restores ctrl 0', () => {
    const views = fakeViews([{ uid: 7 }]);
    bindPlayer(views, 7);
    unbindPlayer(views, 7);
    expect(views.ctrl[0]).toBe(0);
  });
});

describe('writePlayer', () => {
  it('writes tile coordinates, halves velocity and re-asserts ctrl 2', () => {
    const views = fakeViews([{ uid: 9 }]);
    bindPlayer(views, 9);
    const p = newPlayer(9, 101, 51);
    p.vel = { x: 3.4, y: 0, z: -1 };
    views.ctrl[0] = 0; // simulate a reset by a streamer re-import
    writePlayer(views, p, 0, 0);
    expect(views.agX[0]).toBeCloseTo(50.5, 5);
    expect(views.agY[0]).toBeCloseTo(25.5, 5);
    expect(views.agVx[0]).toBeCloseTo(1.7, 5);
    expect(views.agVy[0]).toBeCloseTo(-0.5, 5);
    expect(views.agTargetX[0]).toBe(50);
    expect(views.agTargetY[0]).toBe(25);
    expect(views.ctrl[0]).toBe(2);
  });

  it('writes nothing when another uid takes the slot, and finds the player again after it moves', () => {
    const views = fakeViews([{ uid: 9, x: 1, y: 1 }, { uid: 10, x: 2, y: 2 }]);
    bindPlayer(views, 9);
    // Another agent takes slot 0; the player moves to slot 2.
    views.agUid[0] = 77;
    views.agX[0] = 3;
    views.agUid[2] = 9;
    views.agHp[2] = 100;
    const before = Array.from(views.agX);
    writePlayer(views, newPlayer(9, 20, 40), 0, 0);
    expect(views.agX[0]).toBe(before[0]);
    expect(views.agX[2]).toBeCloseTo(10, 5);
    expect(views.agY[2]).toBeCloseTo(20, 5);
    expect(playerSlot(views, 9)).toBe(2);
  });

  it('does nothing when the player agent is gone', () => {
    const views = fakeViews([{ uid: 9, x: 1, y: 1 }]);
    bindPlayer(views, 9);
    views.agUid[0] = 0;
    const before = Array.from(views.agX);
    writePlayer(views, newPlayer(9, 20, 40), 0, 0);
    expect(Array.from(views.agX)).toEqual(before);
    expect(playerSlot(views, 9)).toBe(-1);
  });
});

describe('readNeeds', () => {
  it('maps the need fields', () => {
    const views = fakeViews([{ uid: 4, hp: 80, hunger: 60, thirst: 50, energy: 40, infection: 200, serum: 3 }]);
    expect(readNeeds(views, 4)).toEqual({ hp: 80, hunger: 60, thirst: 50, energy: 40, infection: 200, serum: 3 });
  });

  it('returns hp 0 and zeros when the agent is gone', () => {
    const views = fakeViews([{ uid: 4, hp: 80 }]);
    expect(readNeeds(views, 5)).toEqual({ hp: 0, hunger: 0, thirst: 0, energy: 0, infection: 0, serum: 0 });
  });
});
