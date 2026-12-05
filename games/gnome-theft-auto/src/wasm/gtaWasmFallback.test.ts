import { afterEach, describe, expect, it, vi } from 'vitest';

// Safari without Wasm SIMD (iOS before 16.4) rejects the kernel at instantiate: the game must still boot on the TS path.
describe('Wasm kernel fallback', () => {
  afterEach(() => vi.restoreAllMocks());

  it('initGtaWasm resolves and the runtime is null when instantiate rejects', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(WebAssembly, 'instantiate').mockRejectedValue(new WebAssembly.CompileError('invalid SIMD opcode'));
    const { initGtaWasm, getGtaKernelRuntime } = await import('./gtaWasm');
    await expect(initGtaWasm()).resolves.toBeUndefined();
    expect(getGtaKernelRuntime()).toBeNull();
  });
});
