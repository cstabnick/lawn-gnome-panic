// Compiles assembly/sim.ts like build-wasm.mjs but writes nothing into src/ (output goes to a temp dir).
// For parallel kernel work: `build-wasm.mjs` rewrites the shared src/wasm/simBytes.ts, this does not.
// Usage: npm run check:wasm -w games/gnomez-3
import { main as ascMain } from 'assemblyscript/asc';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const tmp = mkdtempSync(join(tmpdir(), 'gnomez3-wasm-'));

let compiledBytes = null;
const { error, stderr } = await ascMain(
  [
    join(root, 'assembly/sim.ts'),
    '--outFile', 'sim.wasm',
    '--runtime', 'stub',
    '--optimizeLevel', '3',
    '--shrinkLevel', '2',
    '--converge',
    '--noAssert',
    '--initialMemory', '1536',
    '--maximumMemory', '1536',
    '--stackSize', '32768',
  ],
  {
    writeFile(filename, contents) {
      if (filename.endsWith('sim.wasm')) compiledBytes = Buffer.from(contents);
    },
  },
);
rmSync(tmp, { recursive: true, force: true });

if (error || !compiledBytes) {
  console.error(stderr.toString());
  process.exit(1);
}
console.log(`check:wasm ok (gnomez-3 sim.wasm ${compiledBytes.length} bytes, nothing written to src/)`);
