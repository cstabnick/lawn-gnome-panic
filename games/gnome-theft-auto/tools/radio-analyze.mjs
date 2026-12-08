#!/usr/bin/env node
/**
 * Turfton FM mix analyzer: renders songs (and DJ transitions) offline and prints their mix numbers,
 * so a songwriter can check levels, balance and stereo without ears.
 *
 * Usage (from the repo root, or inside games/gnome-theft-auto):
 *   npm run radio:analyze -w games/gnome-theft-auto -- [flags]
 *
 * Flags:
 *   --station blade,fpr,beats,adagio   all songs of these stations (default: all four, when nothing else is given)
 *   --songs blade:0,fpr:3              single songs, station:index (added to --station)
 *   --mix blade:0>blade:3:beatmatch    a transition: song blade:0 from 0 s, deck.queue(blade:3) at 8 s, kind beatmatch
 *                                      (kinds: cut, crossfade, beatmatch, filterSwap, echoOut, dropIn). Repeatable.
 *                                      With --mix and no --station/--songs, only the transitions render.
 *   --duration 40                      seconds rendered per song, and per transition (default 40)
 *   --from 20                          seconds into each song to start (skips the intro; default 20). Not used by --mix.
 *   --wav <dir>                        also write a 16-bit WAV per render
 *   --json <file>                      write the full report as JSON
 *   --no-fail                          always exit 0 (default: exit 1 on clipping or a song > 3 dB from its station median)
 *
 * Output: a table per song (peak, RMS, crest, stereo correlation, four spectral bands, dsp warnings), per station
 * the median RMS with LOUD/QUIET flags for songs > 2 dB away, and per transition its level in 2-second windows
 * (GAP = under -50 dBFS, JUMP = more than 6 dB between windows). LUFS is not printed: src/analyze/dsp.ts does not
 * measure it, so RMS is the loudness number.
 *
 * Examples:
 *   npm run radio:analyze -w games/gnome-theft-auto -- --songs blade:0,fpr:0 --duration 12 --no-fail
 *   npm run radio:analyze -w games/gnome-theft-auto -- --station beats --wav samples/radio --json samples/radio.json
 *   npm run radio:analyze -w games/gnome-theft-auto -- --mix blade:0>blade:3:beatmatch --mix fpr:1>fpr:2:echoOut
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';

const gameDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const musicDir = path.resolve(gameDir, '../../packages/music');

const BROWSERS = [
  process.env.DEMO_BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
].filter(Boolean);

const STATIONS = ['blade', 'fpr', 'beats', 'adagio'];
const KINDS = ['cut', 'crossfade', 'beatmatch', 'filterSwap', 'echoOut', 'dropIn'];
const CLIP_DB = -0.3;
const STATION_SPREAD_DB = 3;
const FLAG_DB = 2;
const GAP_DB = -50;
const JUMP_DB = 6;

function fail(msg) {
  console.error(`radio-analyze: ${msg}`);
  process.exit(2);
}

// ---- arguments ----
const flags = { station: [], songs: [], mix: [], duration: 40, from: 20, wav: null, json: null, noFail: false };
const argv = process.argv.slice(2);
const value = (i) => {
  if (i + 1 >= argv.length) fail(`${argv[i]} needs a value`);
  return argv[i + 1];
};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  switch (a) {
    case '--station': flags.station.push(...value(i).split(',').map((s) => s.trim()).filter(Boolean)); i++; break;
    case '--songs': flags.songs.push(...value(i).split(',').map((s) => s.trim()).filter(Boolean)); i++; break;
    case '--mix': flags.mix.push(...value(i).split(',').map((s) => s.trim()).filter(Boolean)); i++; break;
    case '--duration': flags.duration = Number(value(i)); i++; break;
    case '--from': flags.from = Number(value(i)); i++; break;
    case '--wav': flags.wav = path.resolve(process.cwd(), value(i)); i++; break;
    case '--json': flags.json = path.resolve(process.cwd(), value(i)); i++; break;
    case '--no-fail': flags.noFail = true; break;
    case '--help': case '-h':
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
      break;
    default: fail(`unknown flag ${a} (see --help)`);
  }
}
if (!(flags.duration > 0)) fail('--duration must be a number above 0');
if (!(flags.from >= 0)) fail('--from must be a number, 0 or above');

function parseRef(text) {
  const m = /^([a-z]+):(\d+)$/.exec(text);
  if (!m) fail(`bad song reference "${text}" (want station:index, e.g. blade:0)`);
  if (!STATIONS.includes(m[1])) fail(`unknown station "${m[1]}" (stations: ${STATIONS.join(', ')})`);
  return { station: m[1], index: Number(m[2]) };
}
function parseMix(text) {
  const m = /^(.+)>(.+):([A-Za-z]+)$/.exec(text);
  if (!m) fail(`bad --mix "${text}" (want station:index>station:index:kind, e.g. blade:0>blade:3:beatmatch)`);
  if (!KINDS.includes(m[3])) fail(`unknown transition "${m[3]}" (kinds: ${KINDS.join(', ')})`);
  return { a: parseRef(m[1]), b: parseRef(m[2]), kind: m[3] };
}
for (const st of flags.station) if (!STATIONS.includes(st)) fail(`unknown station "${st}" (stations: ${STATIONS.join(', ')})`);
const explicitSongs = flags.songs.map(parseRef);
const mixes = flags.mix.map(parseMix);

// ---- bundle the game's radio code and the DSP into one browser script ----
const entrySource = `
  import * as Tone from 'tone';
  import { RADIO_SONGS } from ${JSON.stringify(path.join(gameDir, 'src/radio/music/songs/index.ts'))};
  import { buildRadioSong } from ${JSON.stringify(path.join(gameDir, 'src/radio/music/build.ts'))};
  import { buildRadioDeck } from ${JSON.stringify(path.join(gameDir, 'src/radio/dj/deck.ts'))};
  import { analyzeBuffer, encodeWav } from ${JSON.stringify(path.join(musicDir, 'src/analyze/dsp.ts'))};

  const STATION_IDS = ['blade', 'fpr', 'beats', 'adagio'];

  // Same master chain as playSong (engine.ts createMaster, minus the live filters): Volume -> Limiter -> destination.
  function master(keep) {
    const limiter = keep(new Tone.Limiter(-1)).toDestination();
    return keep(new Tone.Volume(-12)).connect(limiter);
  }

  function song(station, index) {
    const list = RADIO_SONGS[station];
    if (!list) throw new Error('unknown station ' + station);
    const spec = list[index];
    if (!spec) throw new Error(station + ':' + index + ' is out of range');
    return spec;
  }

  function windowLevels(L, R, sr, seconds) {
    const n = Math.floor(seconds * sr);
    const out = [];
    for (let s = 0; s + n <= L.length; s += n) {
      let sum = 0, peak = 0;
      for (let i = s; i < s + n; i++) {
        const l = L[i], r = R[i];
        sum += l * l + r * r;
        const a = Math.max(Math.abs(l), Math.abs(r));
        if (a > peak) peak = a;
      }
      out.push({
        t: s / sr,
        rmsDb: 10 * Math.log10(Math.max(sum / (2 * n), 1e-12)),
        peakDb: 20 * Math.log10(Math.max(peak, 1e-12)),
      });
    }
    return out;
  }

  window.__catalog = () => {
    const out = {};
    for (const st of STATION_IDS) out[st] = RADIO_SONGS[st].map((s) => s.title);
    return out;
  };

  window.__render = async (job, wantWav) => {
    const disposables = [];
    const keep = (x) => { disposables.push(x); return x; };
    const duration = job.duration;
    let buffer;
    if (job.kind === 'song') {
      const spec = song(job.station, job.index);
      const from = job.from;
      buffer = await Tone.Offline(({ transport }) => {
        const out = master(keep);
        buildRadioSong(Tone, keep, out, spec, { offsetSeconds: from });
        transport.start(0, from);
      }, duration, 2, 48000);
    } else {
      const first = song(job.a.station, job.a.index);
      const next = song(job.b.station, job.b.index);
      // Parameters as the issue specifies: cut has no bars, beatmatch 8, the rest 4; the throw and crash are fixed.
      const tr = {
        kind: job.transition,
        bars: job.transition === 'cut' ? 0 : job.transition === 'beatmatch' ? 8 : 4,
        align: 'bar',
        throw: 0.5,
        accent: 'crash',
      };
      buffer = await Tone.Offline(({ transport }) => {
        const out = master(keep);
        const deck = buildRadioDeck(Tone, keep, out, first, {});
        transport.scheduleOnce(() => { deck.queue(next, tr); }, 8);
        transport.start(0);
      }, duration, 2, 48000);
    }
    for (const d of disposables) {
      try { d.dispose(); } catch {}
    }

    const L = buffer.getChannelData(0);
    const R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
    const sr = buffer.sampleRate;
    const dsp = analyzeBuffer(L, R, sr, { skipStartS: Math.min(2, duration * 0.1) });

    let wavBase64 = null;
    if (wantWav) {
      const wav = encodeWav(L, R, sr);
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < wav.length; i += chunk) bin += String.fromCharCode(...wav.subarray(i, i + chunk));
      wavBase64 = btoa(bin);
    }

    return {
      peakDb: dsp.peakDb,
      rmsDb: dsp.rmsDb,
      crestDb: dsp.crestDb,
      correlation: dsp.correlation,
      bands: dsp.bands,
      issues: dsp.issues,
      windows: job.kind === 'mix' ? windowLevels(L, R, sr, 2) : null,
      wavBase64,
    };
  };
`;

const built = await esbuild.build({
  stdin: { contents: entrySource, resolveDir: gameDir, loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
});
const bundleCode = built.outputFiles[0].text;

const browserPath = BROWSERS.find((p) => fs.existsSync(p));
if (!browserPath) fail('no Chrome/Edge binary found (set DEMO_BROWSER)');

const browser = await puppeteer.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
});

const songResults = [];
const mixResults = [];
let anyFail = false;
const wantWav = Boolean(flags.wav);
if (wantWav) fs.mkdirSync(flags.wav, { recursive: true });

try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.addScriptTag({ content: bundleCode });

  const catalog = await page.evaluate(() => window.__catalog());
  const checkRef = (ref) => {
    const list = catalog[ref.station];
    if (ref.index >= list.length) fail(`${ref.station}:${ref.index} is out of range (${list.length} songs)`);
    return { ...ref, title: list[ref.index] };
  };

  // Which songs to render: --station/--songs, or every song when nothing is selected (and no --mix only).
  const nothingSelected = flags.station.length === 0 && flags.songs.length === 0;
  const songRefs = [];
  if (!nothingSelected || mixes.length === 0) {
    const stations = flags.station.length ? flags.station : nothingSelected ? STATIONS : [];
    for (const st of stations) {
      for (let i = 0; i < catalog[st].length; i++) songRefs.push({ station: st, index: i });
    }
    songRefs.push(...explicitSongs);
  }
  const seen = new Set();
  const uniqueSongs = songRefs.map(checkRef).filter((r) => {
    const key = `${r.station}:${r.index}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const mixRefs = mixes.map((m) => ({ a: checkRef(m.a), b: checkRef(m.b), kind: m.kind }));

  const saveWav = (name, base64) => {
    if (!base64 || !flags.wav) return;
    fs.writeFileSync(path.join(flags.wav, `${name}.wav`), Buffer.from(base64, 'base64'));
  };

  for (const ref of uniqueSongs) {
    const label = `${ref.station}:${ref.index}`;
    const r = await page.evaluate(
      (job, wav) => window.__render(job, wav),
      { kind: 'song', station: ref.station, index: ref.index, from: flags.from, duration: flags.duration },
      wantWav,
    );
    saveWav(`${ref.station}-${ref.index}`, r.wavBase64);
    delete r.wavBase64;
    songResults.push({ label, station: ref.station, index: ref.index, title: ref.title, ...r });
  }

  for (const m of mixRefs) {
    const label = `${m.a.station}:${m.a.index} > ${m.b.station}:${m.b.index} : ${m.kind}`;
    const r = await page.evaluate(
      (job, wav) => window.__render(job, wav),
      { kind: 'mix', a: m.a, b: m.b, transition: m.kind, duration: flags.duration },
      wantWav,
    );
    saveWav(`mix-${m.a.station}-${m.a.index}-to-${m.b.station}-${m.b.index}-${m.kind}`, r.wavBase64);
    delete r.wavBase64;
    mixResults.push({ label, a: m.a, b: m.b, kind: m.kind, titleA: m.a.title, titleB: m.b.title, ...r });
  }
} finally {
  await browser.close();
}

// ---- station medians and flags ----
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const stationMedian = {};
for (const st of STATIONS) {
  const rows = songResults.filter((r) => r.station === st);
  if (rows.length === 0) continue;
  stationMedian[st] = median(rows.map((r) => r.rmsDb));
  for (const r of rows) {
    r.deltaDb = r.rmsDb - stationMedian[st];
    r.flags = [];
    if (Math.abs(r.deltaDb) > FLAG_DB) r.flags.push(r.deltaDb > 0 ? 'LOUD' : 'QUIET');
    if (Math.abs(r.deltaDb) > STATION_SPREAD_DB) anyFail = true;
  }
}
for (const r of [...songResults, ...mixResults]) {
  if (r.peakDb > CLIP_DB) {
    r.flags = [...(r.flags ?? []), 'CLIP'];
    anyFail = true;
  }
}

// ---- print ----
const f1 = (n) => (n >= 0 ? ' ' : '') + n.toFixed(1);
const title = (s) => (s.length > 26 ? s.slice(0, 25) + '…' : s).padEnd(26);

console.log(`\nTurfton FM mix analysis (duration ${flags.duration}s, songs from ${flags.from}s, 48 kHz stereo)\n`);
if (songResults.length) {
  console.log('Song           | Title                      | Peak dB | RMS dB | Crest | Corr |   Sub | LowMid | HighMid |   Air | Flags');
  console.log('---------------+----------------------------+---------+--------+-------+------+-------+--------+---------+-------+------------');
  for (const r of songResults) {
    const b = r.bands;
    console.log(
      `${r.label.padEnd(14)} | ${title(r.title)} | ${f1(r.peakDb).padStart(7)} | ${f1(r.rmsDb).padStart(6)} | ${f1(r.crestDb).padStart(5)} | ${r.correlation.toFixed(2).padStart(4)} | ${f1(b.subDb).padStart(5)} | ${f1(b.lowMidDb).padStart(6)} | ${f1(b.highMidDb).padStart(7)} | ${f1(b.airDb).padStart(5)} | ${r.flags.join(' ')}`,
    );
  }
  console.log('');
  for (const st of Object.keys(stationMedian)) {
    console.log(`${st.padEnd(8)} median RMS ${f1(stationMedian[st])} dB over ${songResults.filter((r) => r.station === st).length} song(s)`);
  }
  console.log('');
}

if (mixResults.length) {
  console.log('Transitions (blend starts at 8 s):');
  for (const m of mixResults) {
    console.log(`\n[${m.label}]  ${m.titleA} -> ${m.titleB}   peak ${f1(m.peakDb)} dB  rms ${f1(m.rmsDb)} dB  ${(m.flags ?? []).join(' ')}`);
    let prev = null;
    for (const w of m.windows) {
      const flagsHere = [];
      if (w.rmsDb < GAP_DB) flagsHere.push('GAP');
      if (prev !== null && Math.abs(w.rmsDb - prev) > JUMP_DB) flagsHere.push('JUMP');
      prev = w.rmsDb;
      console.log(`   ${String(w.t).padStart(3)}-${String(w.t + 2).padStart(3)}s  rms ${f1(w.rmsDb).padStart(6)}  peak ${f1(w.peakDb).padStart(6)}  ${flagsHere.join(' ')}`);
    }
  }
  console.log('');
}

const allRenders = [...songResults.map((r) => ({ name: r.label, issues: r.issues })), ...mixResults.map((r) => ({ name: r.label, issues: r.issues }))];
for (const r of allRenders) {
  if (!r.issues || r.issues.length === 0) continue;
  console.log(`[${r.name}]`);
  for (const iss of r.issues) console.log(`  ${iss.severity.toUpperCase().padEnd(5)} (${iss.code}): ${iss.message}`);
}

if (flags.json) {
  fs.mkdirSync(path.dirname(flags.json), { recursive: true });
  fs.writeFileSync(flags.json, JSON.stringify({ duration: flags.duration, from: flags.from, stationMedianRmsDb: stationMedian, songs: songResults, transitions: mixResults }, null, 2));
  console.log(`\nWrote JSON report to ${flags.json}`);
}
if (flags.wav) console.log(`Wrote WAV files to ${flags.wav}`);

if (anyFail) {
  console.log(`\nFAIL: clipping (peak above ${CLIP_DB} dBFS) or a song more than ${STATION_SPREAD_DB} dB from its station median.`);
  if (!flags.noFail) process.exit(1);
}
