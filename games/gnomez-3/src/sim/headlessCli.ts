// Entry bundled by scripts/sim.mjs: parses argv, runs the headless lab, prints the table (or JSON).
import { formatMeans, formatReport, runHeadless, type HeadlessReport } from './headless';
import { meanValues, scoreValues } from './targets';

// Node globals used by this CLI only (the game tsconfig has no @types/node).
declare const process: { argv: string[]; stderr: { write(s: string): void }; exit(code: number): void };

function arg(name: string): string | undefined {
  const a = process.argv.slice(2);
  const i = a.indexOf(`--${name}`);
  return i >= 0 ? (a[i + 1] ?? '') : undefined;
}
const flag = (name: string): boolean => process.argv.slice(2).includes(`--${name}`);

async function main(): Promise<void> {
  const days = Number(arg('days') ?? 5) || 5;
  const seeds = (arg('seeds') ?? arg('seed') ?? '1337').split(',').map(Number).filter((n) => Number.isFinite(n));
  const regions = arg('regions') === '8' ? 8 : 16;
  const humansArg = arg('humans');
  const json = flag('json');
  const reports: HeadlessReport[] = [];
  for (const seed of seeds) {
    const r = await runHeadless({
      seed, days, regions, politics: !flag('no-politics'), humans: humansArg ? Number(humansArg) : undefined,
      onProgress: (d) => { if (!json) process.stderr.write(`\rseed ${seed}: day ${d}/${days}   `); },
    });
    if (!json) process.stderr.write('\r' + ' '.repeat(40) + '\r');
    reports.push(r);
    if (!json) console.log(formatReport(r) + '\n');
  }
  if (json) {
    console.log(JSON.stringify({ reports, mean: scoreValues(meanValues(reports)) }, null, 1));
  } else if (reports.length > 1) {
    console.log(formatMeans(reports));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
