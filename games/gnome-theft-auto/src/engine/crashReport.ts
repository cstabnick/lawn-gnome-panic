// Crash reporting (HB1, L120/L121): a thrown error or rejected promise anywhere shows a small readable panel instead of a
// dead page, and is kept in localStorage so a tab the browser killed (iOS Safari: "A problem repeatedly occurred") can
// say on the next load how far the last one got. main.ts installs it before anything else; app.ts's frame loop reports
// its throws here and carries on. Imports nothing.

const LAST_KEY = 'gta-last-crash-v1';
const STAGE_KEY = 'gta-load-stage-v1';
const MAX_SHOWN = 3;

let installed = false;
let panel: HTMLElement | null = null;
let list: HTMLElement | null = null;
const seen = new Set<string>();

/** One line for an error: its message plus the first stack frame that points into the game. */
export function describeError(e: unknown): string {
  if (e instanceof Error) {
    const frame = (e.stack ?? '').split('\n').map((l) => l.trim()).find((l) => /\.(ts|js)\b/.test(l) && !l.startsWith(e.name));
    return frame ? `${e.name}: ${e.message} (${frame.replace(/^at\s+/, '').slice(0, 160)})` : `${e.name}: ${e.message}`;
  }
  if (typeof e === 'string') return e;
  try { return JSON.stringify(e) ?? String(e); } catch { return String(e); }
}

function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* private mode / storage full: nothing to keep */ }
}
function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function ensurePanel(): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (panel?.isConnected && list) return list;
  panel = document.createElement('div');
  panel.id = 'gta-crash';
  panel.setAttribute('role', 'alert');
  panel.style.cssText = [
    'position:fixed', 'z-index:2147483000', 'left:calc(env(safe-area-inset-left,0px) + 8px)',
    'right:calc(env(safe-area-inset-right,0px) + 8px)', 'top:calc(env(safe-area-inset-top,0px) + 8px)',
    'max-height:40vh', 'overflow:auto', 'padding:10px 12px', 'border-radius:10px', 'pointer-events:auto',
    'background:rgba(40,12,16,.92)', 'color:#ffe9e0', 'font:12px/1.35 ui-monospace,Menlo,Consolas,monospace',
    'box-shadow:0 4px 16px rgba(0,0,0,.4)', 'touch-action:manipulation',
  ].join(';');
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:6px;font:700 13px system-ui,sans-serif';
  const title = document.createElement('span');
  title.textContent = 'Something cracked.';
  title.style.flex = '1';
  const btn = (label: string, fn: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'min-width:44px;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:#ffd966;color:#3a1a10;font:700 13px system-ui,sans-serif';
    b.addEventListener('click', fn);
    return b;
  };
  head.append(title, btn('Reload', () => location.reload()), btn('Hide', () => { if (panel) panel.style.display = 'none'; }));
  list = document.createElement('div');
  list.style.whiteSpace = 'pre-wrap';
  list.style.wordBreak = 'break-word';
  panel.append(head, list);
  (document.getElementById('ui') ?? document.body).appendChild(panel);
  return list;
}

function show(line: string): void {
  const l = ensurePanel();
  if (!l || !panel) return;
  panel.style.display = '';
  if (l.childElementCount >= MAX_SHOWN) return;
  const row = document.createElement('div');
  row.textContent = line;
  l.appendChild(row);
}

/** How long the "last visit" notice stays before it hides itself (a live error stays until Hide). */
const LAST_VISIT_HIDE_MS = 8000;

/** Report an error (once per distinct message): log it, keep it for the next load, and show it on screen. */
export function reportCrash(e: unknown, where = 'error'): void {
  const line = `[${where}] ${describeError(e)}`;
  if (seen.has(line)) return;
  seen.add(line);
  console.error('[gta crash]', line, e);
  store(LAST_KEY, JSON.stringify({ at: new Date().toISOString(), line, stage: recentStage(Infinity), ua: navigator.userAgent }));
  show(line);
}

/** Note how far loading got. A load that never reaches markLoaded() is reported on the next visit (the tab was killed). */
export function markLoadStage(stage: string): void {
  store(STAGE_KEY, `${Date.now()}|${stage}`);
}
/** The breadcrumb's stage, if it was left in the last `maxAgeMs` (a tab closed long ago mid-load is not a crash). */
function recentStage(maxAgeMs: number): string | null {
  const raw = read(STAGE_KEY);
  const bar = raw ? raw.indexOf('|') : -1;
  if (!raw || bar < 0) return null;
  const t = Number(raw.slice(0, bar));
  return Number.isFinite(t) && Date.now() - t < maxAgeMs ? raw.slice(bar + 1) : null;
}
/** The game is up: clear the load breadcrumb. */
export function markLoaded(): void {
  store(STAGE_KEY, null);
}

/** Install the global handlers; shows what stopped the previous visit, if anything did. Idempotent. */
export function installCrashReport(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  // index.html's early handler steps aside once this one is up.
  (window as unknown as { __gtaCrashReport?: boolean }).__gtaCrashReport = true;
  window.addEventListener('error', (ev) => {
    // Resource load errors (an <img> 404) have no error object and are not crashes.
    if (!ev.error && !ev.message) return;
    reportCrash(ev.error ?? ev.message, 'error');
  });
  window.addEventListener('unhandledrejection', (ev) => reportCrash(ev.reason, 'promise'));
  const stage = recentStage(10 * 60_000);
  if (stage) {
    // The last visit started loading and never finished, with no error to show: the browser killed the tab (memory).
    const line = `[last visit] the page stopped while "${stage}" (the browser may have run out of memory)`;
    console.warn('[gta crash]', line);
    queueMicrotask(() => {
      show(line);
      // A past crash is only news: it must not sit over the controls until someone finds Hide.
      setTimeout(() => { if (panel && list && list.childElementCount <= 1) panel.style.display = 'none'; }, LAST_VISIT_HIDE_MS);
    });
  }
}
