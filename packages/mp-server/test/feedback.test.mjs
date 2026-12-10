// POST /t/feedback: a fake GitHub records what the server files, and the server is spawned with and without a token.
// Ports are not the ones the issue suggested: otel.test.mjs runs in parallel and owns 8796-8798.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const GH_PORT = 8781;
const PORT = 8782;
const NO_TOKEN_PORT = 8783;
const FEEDBACK = `http://127.0.0.1:${PORT}/t/feedback`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every request the fake GitHub received. */
const gh = [];
let ghServer;
const children = [];
/** Stdout lines of the token server, for the logging test. */
const logLines = [];

before(async () => {
  ghServer = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      gh.push({ method: req.method, path: req.url, headers: req.headers, body: JSON.parse(data || '{}') });
      if (data.includes('GH-FAIL')) {
        res.writeHead(500, { 'content-type': 'text/plain' });
        res.end('boom');
        return;
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ number: 42, html_url: 'https://github.com/x/y/issues/42' }));
    });
  });
  await new Promise((r) => ghServer.listen(GH_PORT, '127.0.0.1', r));

  const withToken = spawnServer(PORT, {
    FEEDBACK_GITHUB_TOKEN: 'test-token',
    FEEDBACK_GITHUB_REPO: 'x/y',
    FEEDBACK_GITHUB_API: `http://127.0.0.1:${GH_PORT}`,
    FEEDBACK_LABELS: 'feedback',
  });
  withToken.stdout.on('data', (chunk) => {
    const parts = (withToken.partial + chunk.toString()).split('\n');
    withToken.partial = parts.pop();
    logLines.push(...parts.filter((l) => l.trim()));
  });
  spawnServer(NO_TOKEN_PORT, { FEEDBACK_GITHUB_TOKEN: '' });
  await Promise.all([waitHealthy(PORT), waitHealthy(NO_TOKEN_PORT)]);
});

after(async () => {
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    await new Promise((resolve) => {
      const force = setTimeout(() => child.kill('SIGKILL'), 2000);
      child.once('exit', () => {
        clearTimeout(force);
        resolve();
      });
      child.kill('SIGTERM');
    });
  }
  await new Promise((r) => ghServer.close(r));
});

function spawnServer(port, env) {
  const child = spawn(process.execPath, ['packages/mp-server/dist/server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.partial = '';
  child.stderr.resume();
  if (!child.stdout.listenerCount('data')) child.stdout.resume();
  children.push(child);
  return child;
}

async function waitHealthy(port) {
  const deadline = Date.now() + 5000;
  for (;;) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/healthz`);
      if (r.status === 200) return;
    } catch {
      // not listening yet
    }
    if (Date.now() > deadline) throw new Error(`server did not start on :${port}`);
    await sleep(100);
  }
}

function post(body, url = FEEDBACK, raw = false) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? body : JSON.stringify(body),
  });
}

test('an oversized body is refused with 413', async () => {
  const r = await post({ text: 'x'.repeat(9000) });
  assert.equal(r.status, 413);
  assert.deepEqual(await r.json(), { error: 'too_large' });
});

test('valid feedback files a GitHub issue and answers 201', async () => {
  const r = await post({
    text: 'Hard to see the ball @someone #12',
    game: 'gnome-golf',
    title: 'Gnome Golf',
    url: 'http://lawn.example/gnome-golf',
    ua: 'UA-marker/1.0',
    contact: 'mail-secret-xyz',
  });
  assert.equal(r.status, 201);
  assert.match(r.headers.get('content-type') ?? '', /application\/json/);
  assert.deepEqual(await r.json(), { number: 42, url: 'https://github.com/x/y/issues/42' });

  assert.equal(gh.length, 1);
  const call = gh[0];
  assert.equal(call.method, 'POST');
  assert.equal(call.path, '/repos/x/y/issues');
  assert.equal(call.headers.authorization, 'Bearer test-token');
  assert.equal(call.headers['user-agent'], 'lawn-gnome-feedback');
  assert.deepEqual(call.body.labels, ['feedback']);
  assert.ok(call.body.title.startsWith('[Feedback] Gnome Golf:'), call.body.title);
  assert.ok(call.body.body.includes('@​someone'), 'mention not defused');
  assert.ok(!call.body.body.includes('@someone'), 'raw mention leaked');
  assert.ok(call.body.body.includes('#​12'), 'issue reference not defused');
  assert.ok(call.body.body.includes('> Hard to see'), 'text not quoted');
});

test('empty text is a 400 bad_feedback', async () => {
  const r = await post({ text: '   ' });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: 'bad_feedback' });
});

test('a body that is not JSON is a 400 bad_feedback', async () => {
  const r = await post('{not json', FEEDBACK, true);
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: 'bad_feedback' });
});

test('a GitHub failure is a 502 github_failed', async () => {
  const r = await post({ text: 'GH-FAIL please' });
  assert.equal(r.status, 502);
  assert.deepEqual(await r.json(), { error: 'github_failed' });
});

test('OPTIONS answers 204 with CORS headers', async () => {
  const r = await fetch(FEEDBACK, { method: 'OPTIONS' });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.equal(r.headers.get('access-control-allow-methods'), 'POST');
  assert.equal(r.headers.get('access-control-allow-headers'), 'content-type');
});

test('without a token a valid POST answers 503 feedback_disabled', async () => {
  const r = await post({ text: 'hello' }, `http://127.0.0.1:${NO_TOKEN_PORT}/t/feedback`);
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: 'feedback_disabled' });
});

test('the log has the issue number and never the text, contact or browser', async () => {
  await sleep(200);
  const line = logLines.find((l) => l.includes('"event.name":"feedback"'));
  assert.ok(line, 'no feedback event logged');
  const rec = JSON.parse(line);
  assert.equal(rec.issue, 42);
  assert.equal(rec.game, 'gnome-golf');
  const all = logLines.join('\n');
  for (const secret of ['Hard to see', 'mail-secret-xyz', 'UA-marker', 'test-token']) {
    assert.ok(!all.includes(secret), `log leaked ${secret}`);
  }
});

test('the sixth submission from one address in 10 minutes is a 429', async () => {
  // Five submissions above already counted (413, valid, empty, bad JSON, GitHub failure); this is the sixth.
  const before = gh.length;
  const sixth = await post({ text: 'sixth note' });
  assert.equal(sixth.status, 429);
  assert.deepEqual(await sixth.json(), { error: 'rate_limited' });
  assert.equal(gh.length, before, 'a refused submission reached GitHub');
});
