// E11.8: the Online button and menu (host, join with a code, resume). Appends its own containers to the shared `ui`
// element; `ui` itself is never restyled or hidden. Touch first: every target is at least 44 px, nothing is hover-only.
// Keyboard events that start inside the menu stop at the menu root, so typing a room code never moves the gnome.
import type { OnlineChoice, OnlineMenu } from '../net/api';

export interface OnlineMenuOpts {
  /** False on phones (a phone can join, not host). */
  canHost: boolean;
  /** Saved worlds this browser can resume (newest first). */
  saves: { code: string; tick: number; savedAt: number }[];
  /** Status line shown at the bottom (connection state). */
  status?: string;
  onChoose(c: OnlineChoice): void;
  onClose(): void;
}

const STYLE_ID = 'gz3-online-style';
const CSS = `
.gz3on-btn{position:fixed;z-index:40;top:calc(8px + env(safe-area-inset-top,0px));right:calc(8px + env(safe-area-inset-right,0px));min-width:44px;min-height:44px;padding:8px 12px;box-sizing:border-box;border:2px solid rgba(255,255,255,.7);border-radius:10px;background:rgba(40,52,30,.88);color:#f3efe2;font:600 14px ui-sans-serif,system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.8);cursor:pointer;pointer-events:auto;touch-action:manipulation;}
.gz3on-btn:focus-visible,.gz3on-root button:focus-visible,.gz3on-root input:focus-visible{outline:2px solid #ffd54a;outline-offset:2px;}
.gz3on-root{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(10,12,8,.82);pointer-events:auto;box-sizing:border-box;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));font:15px/1.35 ui-sans-serif,system-ui,sans-serif;color:#f3efe2;}
.gz3on-root *{box-sizing:border-box;}
.gz3on-card{display:flex;flex-direction:column;gap:10px;width:min(480px,100%);max-height:100dvh;max-height:calc(100dvh - 16px);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px;background:#23281c;border:1px solid #5b6644;border-radius:12px;}
.gz3on-title{margin:0;font-size:20px;font-weight:700;}
.gz3on-sec{display:flex;flex-direction:column;gap:6px;padding-top:10px;border-top:1px solid #3d4630;}
.gz3on-sec h3{margin:0;font-size:15px;font-weight:700;}
.gz3on-note{margin:0;color:#cdbf8e;font-size:13px;}
.gz3on-go{display:block;width:100%;min-height:48px;padding:10px;border:0;border-radius:8px;background:#c9a23a;color:#1b1a10;font:inherit;font-weight:700;font-size:16px;cursor:pointer;}
.gz3on-go[disabled]{opacity:.4;cursor:default;}
.gz3on-code{margin:4px 0 0;padding:10px;text-align:center;font:700 32px/1.1 ui-monospace,Consolas,monospace;letter-spacing:.18em;background:#2a3121;border:1px solid #a9bd68;border-radius:10px;user-select:all;}
.gz3on-row{display:flex;gap:8px;align-items:stretch;}
.gz3on-input{flex:1 1 auto;min-width:0;min-height:48px;padding:8px 10px;border:1px solid #5b6644;border-radius:8px;background:#161b10;color:#f3efe2;font:inherit;font-size:16px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;}
.gz3on-input::placeholder{letter-spacing:.04em;font-weight:500;text-transform:none;color:#8d9470;}
.gz3on-join{flex:0 0 auto;min-width:96px;min-height:48px;padding:8px 12px;border:0;border-radius:8px;background:#6c7d3f;color:#f3efe2;font:inherit;font-weight:700;cursor:pointer;}
.gz3on-join[disabled]{opacity:.4;cursor:default;}
.gz3on-saves{display:flex;flex-direction:column;gap:6px;}
.gz3on-save{display:block;width:100%;min-height:48px;padding:8px 10px;border:1px solid #5b6644;border-radius:8px;background:#2a3121;color:inherit;font:inherit;text-align:left;cursor:pointer;}
.gz3on-save:active{background:#37422a;}
.gz3on-save[disabled]{opacity:.45;cursor:default;}
.gz3on-save b{font-family:ui-monospace,Consolas,monospace;letter-spacing:.12em;}
.gz3on-save span{color:#c9ccb8;font-size:13px;}
.gz3on-status{min-height:24px;margin:0;color:#e6dcb0;font-size:14px;}
.gz3on-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;}
.gz3on-close{min-width:96px;min-height:48px;padding:8px 12px;border:1px solid #5b6644;border-radius:8px;background:#2f3724;color:inherit;font:inherit;font-weight:600;cursor:pointer;}
@media (max-width:420px){.gz3on-code{font-size:26px;}}
`;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
const HOST_CODE_LEN = 6;
const MS_MIN = 60_000;

/** True for a room code: 4 to 8 of A-Z 0-9 (already upper-cased). */
export function isRoomCode(s: string): boolean {
  return ROOM_CODE_RE.test(s);
}

/** A fresh 6-character room code from A-Z 0-9, drawn with crypto.getRandomValues (rejection sampling, no modulo bias). */
export function randomRoomCode(): string {
  const cryptoObj = globalThis.crypto;
  const buf = new Uint8Array(1);
  let out = '';
  // 252 = 36 * 7: bytes at or above it would bias the first letters, so they are redrawn.
  while (out.length < HOST_CODE_LEN) {
    cryptoObj.getRandomValues(buf);
    if (buf[0] < 252) out += ALPHABET.charAt(buf[0] % 36);
  }
  return out;
}

/** Relative age for a save line: "just now", "5m ago", "3h ago", "2d ago". Negative input counts as just now. */
export function ageText(ms: number): string {
  if (!(ms >= MS_MIN)) return 'just now';
  const m = Math.floor(ms / MS_MIN);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = CSS;
  document.head.appendChild(st);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function dayOf(tick: number): number {
  return Math.floor(tick / 1440) + 1;
}

/** The small always-visible "Online" button (top right, 44 px target). Returns dispose. */
export function createOnlineButton(ui: HTMLElement, onClick: () => void): { setLabel(text: string): void; dispose(): void } {
  ensureStyle();
  const btn = el('button', 'gz3on-btn', 'Online');
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Online play');
  btn.addEventListener('click', () => onClick());
  ui.appendChild(btn);
  return {
    setLabel(text: string) {
      btn.textContent = text;
    },
    dispose() {
      btn.remove();
    },
  };
}

/** The online menu: host a world, join with a room code, or resume a saved world. Returns setStatus and dispose. */
export function showOnlineMenu(ui: HTMLElement, opts: OnlineMenuOpts): OnlineMenu {
  ensureStyle();
  const root = el('div', 'gz3on-root');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Play online');
  const card = el('div', 'gz3on-card');
  root.appendChild(card);

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    opts.onClose();
  };

  // Keys typed in the menu must not reach the game's own key handlers (movement, bag, hotbar).
  const stopKey = (e: Event): void => {
    e.stopPropagation();
    if (e instanceof KeyboardEvent && e.type === 'keydown' && e.key === 'Escape') close();
  };
  root.addEventListener('keydown', stopKey);
  root.addEventListener('keyup', stopKey);
  // Escape also closes when focus has drifted outside the panel (e.g. a click on the backdrop).
  const onWindowKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onWindowKey);

  // Title
  card.appendChild(el('h2', 'gz3on-title', 'Play online'));

  // Host
  const hostSec = el('section', 'gz3on-sec');
  hostSec.appendChild(el('h3', undefined, 'Host a world'));
  const hostBtn = el('button', 'gz3on-go', 'Host a world');
  hostBtn.type = 'button';
  hostSec.appendChild(hostBtn);
  const hostNote = el('p', 'gz3on-note', opts.canHost ? 'Your browser stays the host. Friends connect through it.' : 'Hosting needs a desktop browser');
  hostSec.appendChild(hostNote);
  const codeBox = el('div', 'gz3on-code');
  codeBox.style.display = 'none';
  const codeHint = el('p', 'gz3on-note', 'Friends join with this code');
  codeHint.style.display = 'none';
  hostSec.append(codeBox, codeHint);
  hostBtn.disabled = !opts.canHost;
  hostBtn.addEventListener('click', () => {
    if (!opts.canHost || hostBtn.disabled) return;
    const code = randomRoomCode();
    codeBox.textContent = code;
    codeBox.style.display = 'block';
    codeHint.style.display = 'block';
    hostBtn.disabled = true;
    opts.onChoose({ kind: 'host', code });
  });
  card.appendChild(hostSec);

  // Join
  const joinSec = el('section', 'gz3on-sec');
  joinSec.appendChild(el('h3', undefined, 'Join a friend'));
  const joinRow = el('div', 'gz3on-row');
  const input = el('input', 'gz3on-input');
  input.type = 'text';
  input.maxLength = 8;
  input.placeholder = 'ROOM CODE';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'characters');
  input.setAttribute('aria-label', 'Room code');
  const joinBtn = el('button', 'gz3on-join', 'Join');
  joinBtn.type = 'button';
  joinBtn.disabled = true;
  joinRow.append(input, joinBtn);
  joinSec.appendChild(joinRow);
  card.appendChild(joinSec);

  const syncJoin = (): void => {
    joinBtn.disabled = !isRoomCode(input.value);
  };
  input.addEventListener('input', () => {
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (input.value !== clean) input.value = clean;
    syncJoin();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && isRoomCode(input.value)) {
      e.preventDefault();
      opts.onChoose({ kind: 'join', code: input.value });
    }
  });
  joinBtn.addEventListener('click', () => {
    if (!isRoomCode(input.value)) return;
    opts.onChoose({ kind: 'join', code: input.value });
  });

  // Resume
  const saveSec = el('section', 'gz3on-sec');
  saveSec.appendChild(el('h3', undefined, 'Resume a saved world'));
  const saveList = el('div', 'gz3on-saves');
  saveSec.appendChild(saveList);
  card.appendChild(saveSec);

  const renderSaves = (): void => {
    saveList.replaceChildren();
    if (opts.saves.length === 0) {
      saveList.appendChild(el('p', 'gz3on-note', 'No saved worlds in this browser yet.'));
      return;
    }
    if (!opts.canHost) {
      saveList.appendChild(el('p', 'gz3on-note', 'Resuming hosts a world: desktop browser only.'));
    }
    const now = Date.now();
    for (const s of opts.saves) {
      const b = el('button', 'gz3on-save');
      b.type = 'button';
      b.disabled = !opts.canHost;
      const name = el('b', undefined, s.code);
      const meta = el('span', undefined, `  day ${dayOf(s.tick)}, saved ${ageText(now - s.savedAt)}`);
      b.append(name, meta);
      b.setAttribute('aria-label', `Resume world ${s.code}, day ${dayOf(s.tick)}`);
      b.addEventListener('click', () => {
        if (!opts.canHost) return;
        opts.onChoose({ kind: 'resume', code: s.code });
      });
      saveList.appendChild(b);
    }
  };
  renderSaves();

  // Status and footer
  const status = el('p', 'gz3on-status', opts.status ?? '');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  card.appendChild(status);

  const foot = el('div', 'gz3on-foot');
  const closeBtn = el('button', 'gz3on-close', 'Close');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', close);
  foot.appendChild(closeBtn);
  card.appendChild(foot);

  ui.appendChild(root);
  (opts.canHost ? hostBtn : input).focus({ preventScroll: true });

  return {
    setStatus(text: string) {
      status.textContent = text;
    },
    dispose() {
      window.removeEventListener('keydown', onWindowKey);
      root.remove();
    },
  };
}
