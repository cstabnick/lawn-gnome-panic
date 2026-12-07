import { describe, expect, it } from 'vitest';
import { KERNEL_SOURCE_HASH } from './kernelBytes';

// The wasm bytes in kernelBytes.ts were compiled from assembly/kernel.ts when the hash was written. If the source changed
// without a rebuild, the bytes are stale: this fails until `npm run build:wasm` is run.
const NODE_FS = 'node:fs';
const NODE_CRYPTO = 'node:crypto';
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';
type Fs = { readFileSync(p: string, enc: 'utf8'): string };
type Crypto = { createHash(alg: string): { update(s: string): { digest(enc: 'hex'): string } } };
type Path = { join(...p: string[]): string; dirname(p: string): string };
type Url = { fileURLToPath(u: string | URL): string };

describe('kernel wasm drift', () => {
  it('kernelBytes.ts was built from the current assembly/kernel.ts', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const crypto = (await import(/* @vite-ignore */ NODE_CRYPTO)) as Crypto;
    const path = (await import(/* @vite-ignore */ NODE_PATH)) as Path;
    const url = (await import(/* @vite-ignore */ NODE_URL)) as Url;
    const here = path.dirname(url.fileURLToPath(import.meta.url));
    const source = fs.readFileSync(path.join(here, '../../assembly/kernel.ts'), 'utf8');
    const hash = crypto.createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex');
    expect(hash, 'assembly/kernel.ts changed: run npm run build:wasm -w games/gnome-theft-auto').toBe(KERNEL_SOURCE_HASH);
  });
});
