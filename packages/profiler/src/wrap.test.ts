import { afterEach, describe, expect, it, vi } from 'vitest';
import { gpuName, setGpuName, wrapTimed } from './index';
import { device } from './upload';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('wrapTimed (profiler not collecting)', () => {
  it('returns the original result and keeps this', () => {
    const obj = {
      k: 10,
      add(this: { k: number }, x: number) {
        return this.k + x;
      },
    };
    const restore = wrapTimed(obj, 'add', 'obj/add');
    expect(obj.add(5)).toBe(15);
    // A wrapper that lost `this` would read undefined.k here.
    const other = { k: 100, add: obj.add };
    expect(other.add(1)).toBe(101);
    restore();
  });

  it('restore puts the original method back', () => {
    const obj = { f: (x: number) => x * 2 };
    const orig = obj.f;
    const restore = wrapTimed(obj, 'f', 'obj/f');
    expect(obj.f).not.toBe(orig);
    restore();
    expect(obj.f).toBe(orig);
  });

  it('a non-function key is a no-op', () => {
    const obj = { x: 1 as unknown };
    const restore = wrapTimed(obj, 'x', 'obj/x');
    expect(obj.x).toBe(1);
    expect(() => restore()).not.toThrow();
    expect(obj.x).toBe(1);
  });
});

describe('device() GPU name', () => {
  function stubBrowser(): void {
    vi.stubGlobal('navigator', { hardwareConcurrency: 4, userAgent: 'x' });
    vi.stubGlobal('window', { innerWidth: 400, innerHeight: 800 });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  }

  it('gpu is empty by default (no WebGL context is opened for it)', () => {
    stubBrowser();
    expect(gpuName()).toBe('');
    expect(device().gpu).toBe('');
  });

  it('setGpuName is what device() reports', () => {
    stubBrowser();
    setGpuName('X');
    expect(gpuName()).toBe('X');
    expect(device().gpu).toBe('X');
  });
});
