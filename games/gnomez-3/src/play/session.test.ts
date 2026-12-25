import { describe, expect, it } from 'vitest';
import { tickClock } from './session';
import { snapAgents } from './snaps';
import type { KernelViews } from '../sim/kernelStream';
import type { AgentSnap } from '../game/types';

describe('tickClock', () => {
  it('starts at 7:00 of day 0', () => {
    const c = tickClock(0);
    expect(c.day).toBe(0);
    expect(c.hour).toBe(7);
    expect(c.season).toBe(0);
  });
  it('rolls the day over', () => {
    expect(tickClock(1440).day).toBe(1);
    expect(tickClock(1440).hour).toBe(7);
    expect(tickClock(1439 - 420).hour).toBeCloseTo(24 - 1 / 60, 5);
    expect(tickClock(1440 - 420).hour).toBe(0);
  });
  it('turns the season every 7 days', () => {
    expect(tickClock(1440 * 7).season).toBe(1);
    expect(tickClock(1440 * 28).season).toBe(0);
  });
});

function fake(n: number): KernelViews {
  const v = {
    agUid: new Uint32Array(n), agKind: new Uint8Array(n), agSubkind: new Uint8Array(n),
    agX: new Float32Array(n), agY: new Float32Array(n), agHp: new Uint8Array(n), agState: new Uint8Array(n),
    agInfection: new Uint8Array(n), agMissionFac: new Uint8Array(n), agVx: new Float32Array(n), agVy: new Float32Array(n),
    ctrl: new Uint8Array(n), folk: new Uint8Array(n),
  };
  return v as unknown as KernelViews;
}

describe('snapAgents', () => {
  it('skips dead slots and agents outside the radius, converts to metres', () => {
    const v = fake(8) as unknown as Record<string, number[]>;
    const set = (i: number, x: number, y: number, kind = 1, hp = 100) => {
      v.agUid[i] = i + 1; v.agKind[i] = kind; v.agHp[i] = hp; v.agX[i] = x; v.agY[i] = y;
    };
    set(0, 10, 10); set(1, 10, 10, 0); set(2, 10, 10, 1, 0); set(3, 500, 500); set(4, 11, 10);
    const out: AgentSnap[] = [];
    snapAgents(v as unknown as KernelViews, 8, 20, 20, 10, out);
    expect(out.map((s) => s.uid).sort()).toEqual([1, 5]);
    expect(out.find((s) => s.uid === 5)?.x).toBe(22);
  });
  it('keeps the nearest 600', () => {
    const n = 700;
    const v = fake(n) as unknown as Record<string, number[]>;
    for (let i = 0; i < n; i++) { v.agUid[i] = i + 1; v.agKind[i] = 1; v.agHp[i] = 1; v.agX[i] = i; }
    const out: AgentSnap[] = [];
    snapAgents(v as unknown as KernelViews, n, 0, 0, 1e6, out);
    expect(out.length).toBe(600);
    expect(Math.max(...out.map((s) => s.uid))).toBe(600);
  });
});
