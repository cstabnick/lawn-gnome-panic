// HB1 (L120): an engine without Wasm SIMD (Safari before iOS 16.4) or without WebAssembly at all (iOS Lockdown Mode)
// must fall back to the JS path instead of rejecting main.ts's startup await (a page stuck on the loader).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGtaKernelRuntime, initGtaWasm, wasmSimdSupported } from './gtaWasm';

describe('Wasm SIMD feature detection', () => {
  afterEach(() => vi.restoreAllMocks());

  it('finds SIMD in Node', () => {
    expect(wasmSimdSupported()).toBe(true);
  });

  it('an engine without SIMD gets the JS path, and startup resolves', async () => {
    vi.spyOn(WebAssembly, 'validate').mockReturnValue(false);
    expect(wasmSimdSupported()).toBe(false);
    await expect(initGtaWasm()).resolves.toBeUndefined();
    expect(getGtaKernelRuntime()).toBeNull();
  });
});
