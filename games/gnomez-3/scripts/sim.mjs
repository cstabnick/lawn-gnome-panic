// Balance lab CLI (E12.3).  npm run sim -w games/gnomez-3 -- --days 5 --seed 1337 [--seeds 1337,4242] [--regions 8|16] [--humans N] [--json] [--no-politics]
// Node cannot import the TypeScript, so this bundles src/sim/headlessCli.ts with esbuild (JS API, platform node, esm) into the OS
// temp dir and runs it in-process; the .wasm comes in through src/wasm/simBytes.ts (a plain TS module holding base64).
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'gz3-sim-'));
const out = join(dir, 'headlessCli.mjs');
try {
  await build({
    entryPoints: [join(root, 'src/sim/headlessCli.ts')],
    outfile: out, bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'error',
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  await import(pathToFileURL(out).href);
} finally {
  // The CLI sets its own exit code; remove the bundle once the run settled.
  process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });
}
