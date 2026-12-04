// The cinema front (marquee, poster, Watch / Replay) and the bar shown while the trailer plays (Skip, sound).
import { prefabIconElement } from '@lawn/prefabs';
import { TIMELINE, TRAILER_NAME, TRAILER_SECONDS } from './config';

export interface Lobby {
  /** Show the cinema front. 'start' = before the first showing ("Watch the trailer"); 'end' = after one ("Watch again"). */
  show(mode: 'start' | 'end'): void;
  hide(): void;
}

export function createLobby(ui: HTMLElement, handlers: { onPlay(): void }): Lobby {
  injectStyle();

  const root = el('div', 'cin-lobby-root');
  root.style.display = 'none';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Gnomeplex Cinema');

  const curtainL = el('div', 'cin-lobby-curtain cin-lobby-curtain-l');
  const curtainR = el('div', 'cin-lobby-curtain cin-lobby-curtain-r');
  const floor = el('div', 'cin-lobby-floor');

  const stage = el('div', 'cin-lobby-stage');

  // Marquee: a bulb frame around GNOMEPLEX, NOW SHOWING under it.
  const marquee = el('div', 'cin-lobby-marquee-block');
  const frame = el('div', 'cin-lobby-marquee');
  frame.append(bulbRow(9), el('div', 'cin-lobby-sign', 'GNOMEPLEX'), bulbRow(9));
  const nowShowing = el('div', 'cin-lobby-now', 'NOW SHOWING');
  marquee.append(frame, nowShowing);

  // Poster card.
  const poster = el('div', 'cin-lobby-poster');
  const icons = el('div', 'cin-lobby-icons');
  icons.append(
    prefabIconElement('parachute-canopy', '\u{1FA82}', 40),
    prefabIconElement('gta-getaway-car', '\u{1F697}', 40),
  );
  const posterTitle = el('div', 'cin-lobby-ptitle', TRAILER_NAME);
  const posterSub = el('div', 'cin-lobby-psub', 'THE OFFICIAL TRAILER');
  const featured = firstReview();
  const review = el('div', 'cin-lobby-review');
  if (featured) {
    review.append(
      el('div', 'cin-lobby-stars', '★'.repeat(featured.stars) + '☆'.repeat(Math.max(0, 5 - featured.stars))),
      el('div', 'cin-lobby-quote', `“${featured.quote}”`),
      el('div', 'cin-lobby-source', `— ${featured.source}`),
    );
  }
  const credits = el('div', 'cin-lobby-credits', 'Starring YOU. Powered by gnomeAI.');
  poster.append(icons, posterTitle, posterSub, review, credits);

  // Action: the big button and the small info line.
  const action = el('div', 'cin-lobby-action');
  const btn = el('button', 'cin-lobby-btn') as HTMLButtonElement;
  btn.type = 'button';
  btn.textContent = '▶ Watch the trailer';
  btn.addEventListener('click', () => handlers.onPlay());
  const info = el('div', 'cin-lobby-info', `Running time ${Math.round(TRAILER_SECONDS / 60)} min · Rated G for Gnome`);
  action.append(btn, info);

  stage.append(marquee, poster, action);
  root.append(curtainL, curtainR, floor, stage);
  ui.append(root);

  let visible = false;
  let fadeTimer: ReturnType<typeof setTimeout> | undefined;

  // Enter / Space play while the lobby is up. A focused button handles its own key (native click), so skip it here.
  window.addEventListener('keydown', (e) => {
    if (!visible) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target === btn) return;
    e.preventDefault();
    handlers.onPlay();
  });

  return {
    show(mode) {
      btn.textContent = mode === 'start' ? '▶ Watch the trailer' : '↻ Watch again';
      visible = true;
      if (fadeTimer !== undefined) clearTimeout(fadeTimer);
      root.style.display = 'flex';
      root.style.transition = 'none';
      root.style.opacity = '0';
      void root.offsetWidth; // restart the fade
      root.style.transition = 'opacity 0.3s ease';
      root.style.opacity = '1';
      try {
        btn.focus({ preventScroll: true });
      } catch {
        // focus is a nicety; ignore
      }
    },
    hide() {
      visible = false;
      if (fadeTimer !== undefined) clearTimeout(fadeTimer);
      root.style.display = 'none';
    },
  };
}

export interface PlayerBar {
  show(): void;
  hide(): void;
}

/** onToggleMute returns the new muted state, so the button can show it. */
export function createPlayerBar(ui: HTMLElement, handlers: { onSkip(): void; onToggleMute(): boolean }): PlayerBar {
  injectStyle();

  const bar = el('div', 'cin-lobby-bar');
  bar.style.display = 'none';

  let muted = false;
  const sound = el('button', 'cin-lobby-bar-btn', '\u{1F50A}') as HTMLButtonElement;
  sound.type = 'button';
  sound.setAttribute('aria-label', 'Sound on');
  sound.addEventListener('click', () => {
    muted = handlers.onToggleMute();
    sound.textContent = muted ? '\u{1F507}' : '\u{1F50A}';
    sound.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
  });

  const skip = el('button', 'cin-lobby-bar-btn cin-lobby-bar-skip', 'Skip ⏭') as HTMLButtonElement;
  skip.type = 'button';
  skip.addEventListener('click', () => handlers.onSkip());

  bar.append(sound, skip);
  ui.append(bar);

  let shown = false;
  window.addEventListener('keydown', (e) => {
    if (!shown || e.key !== 'Escape') return;
    e.preventDefault();
    handlers.onSkip();
  });

  return {
    show() {
      shown = true;
      bar.style.display = 'flex';
    },
    hide() {
      shown = false;
      bar.style.display = 'none';
    },
  };
}

// ---------------------------------------------------------------- helpers

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function bulbRow(count: number): HTMLElement {
  const row = el('div', 'cin-lobby-bulbs');
  for (let i = 0; i < count; i++) {
    const bulb = el('span', 'cin-lobby-bulb');
    bulb.style.setProperty('--i', String(i % 3));
    row.append(bulb);
  }
  return row;
}

function firstReview(): { quote: string; source: string; stars: number } | undefined {
  for (const beat of TIMELINE) {
    if (beat.review) return beat.review;
  }
  return undefined;
}

const STYLE_ID = 'cin-lobby-style';

function injectStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

const CSS = `
.cin-lobby-root{position:absolute;inset:0;pointer-events:auto;z-index:20;display:flex;overflow:hidden;
  background:radial-gradient(ellipse at 50% 25%,#4a0f16 0%,#1a0508 60%,#080102 100%);
  font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;box-sizing:border-box}
.cin-lobby-curtain{position:absolute;top:0;bottom:0;width:min(14vw,90px);pointer-events:none;z-index:0;
  box-shadow:inset 0 0 28px rgba(0,0,0,.6)}
.cin-lobby-curtain-l{left:0;background:
  linear-gradient(90deg,rgba(0,0,0,.45),rgba(0,0,0,0) 35%,rgba(255,255,255,.08) 60%,rgba(0,0,0,.35)),
  repeating-linear-gradient(90deg,#7a1020 0 10px,#4a0812 10px 18px,#9a1a2c 18px 22px)}
.cin-lobby-curtain-r{right:0;background:
  linear-gradient(270deg,rgba(0,0,0,.45),rgba(0,0,0,0) 35%,rgba(255,255,255,.08) 60%,rgba(0,0,0,.35)),
  repeating-linear-gradient(270deg,#7a1020 0 10px,#4a0812 10px 18px,#9a1a2c 18px 22px)}
.cin-lobby-floor{position:absolute;left:0;right:0;bottom:0;height:22%;pointer-events:none;z-index:0;
  background:linear-gradient(rgba(26,3,6,0),#1a0306 70%,#0a0102)}
.cin-lobby-stage{position:relative;z-index:1;width:100%;height:100%;box-sizing:border-box;display:grid;
  grid-template-columns:minmax(0,1fr);grid-template-areas:"marquee" "poster" "action";
  justify-items:center;align-items:center;align-content:center;gap:14px;
  padding:calc(env(safe-area-inset-top,0px) + 12px) calc(env(safe-area-inset-right,0px) + 16px)
    calc(env(safe-area-inset-bottom,0px) + 12px) calc(env(safe-area-inset-left,0px) + 16px)}
@media (min-aspect-ratio:1/1){
  .cin-lobby-stage{grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;
    grid-template-areas:"poster marquee" "poster action";column-gap:28px;row-gap:12px}
}
.cin-lobby-marquee-block{grid-area:marquee;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:100%}
.cin-lobby-marquee{box-sizing:border-box;padding:12px 16px;border-radius:14px;max-width:100%;
  background:linear-gradient(#3a0a0a,#1a0505);
  box-shadow:inset 0 0 0 3px #6b4a12,0 0 30px rgba(255,190,60,.35)}
.cin-lobby-bulbs{display:flex;justify-content:space-between;gap:6px;margin:4px 0}
.cin-lobby-bulb{display:block;width:10px;height:10px;border-radius:50%;background:#ffe27a;
  animation:cin-lobby-chase 1.2s ease-in-out infinite;animation-delay:calc(var(--i,0) * 0.4s)}
.cin-lobby-sign{font-size:clamp(30px,9vw,56px);font-weight:900;letter-spacing:.04em;line-height:1.1;text-align:center;
  color:#ffe27a;text-shadow:0 0 12px #ff9a2a,0 3px 0 #7a3b00;padding:4px 6px;white-space:nowrap}
.cin-lobby-now{font-size:14px;font-weight:700;letter-spacing:.4em;color:#ffd98a;text-indent:.4em;text-align:center}
.cin-lobby-poster{grid-area:poster;box-sizing:border-box;container-type:inline-size;
  height:52dvh;max-height:52dvh;aspect-ratio:2/3;max-width:calc(100vw - 32px);
  display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:4px;
  padding:10px 10px 9px;border-radius:10px;text-align:center;
  background:linear-gradient(#1b2a6b 0%,#5b2a7a 38%,#d2511f 74%,#ffb347 100%);
  box-shadow:0 10px 30px rgba(0,0,0,.6),inset 0 0 0 2px rgba(255,220,140,.35)}
.cin-lobby-icons{display:flex;gap:8px;align-items:center;justify-content:center;min-height:40px}
.cin-lobby-ptitle{font-size:14cqw;font-weight:900;line-height:1.02;letter-spacing:.02em;
  background:linear-gradient(#fff6c2,#f2c14e 45%,#b67a12 55%,#ffe38a);-webkit-background-clip:text;background-clip:text;
  color:transparent;filter:drop-shadow(0 2px 0 #6b3d00)}
.cin-lobby-psub{font-size:4.2cqw;font-weight:700;letter-spacing:.2em;color:#ffe9b8;text-shadow:0 1px 2px #000}
.cin-lobby-review{display:flex;flex-direction:column;gap:2px;align-items:center;min-height:0}
.cin-lobby-stars{font-size:5cqw;color:#ffe27a;text-shadow:0 1px 2px #000;letter-spacing:.1em}
.cin-lobby-quote{font-size:4.6cqw;font-style:italic;line-height:1.25;color:#fff;text-shadow:0 1px 3px #000}
.cin-lobby-source{font-size:3.8cqw;color:#ffe9b8;text-shadow:0 1px 2px #000}
.cin-lobby-credits{font-size:3.6cqw;color:#fff3d6;opacity:.9;text-shadow:0 1px 2px #000}
.cin-lobby-action{grid-area:action;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:100%}
.cin-lobby-btn{min-height:56px;min-width:min(260px,80vw);padding:0 28px;border-radius:999px;cursor:pointer;
  font:inherit;font-size:20px;font-weight:800;color:#2a0606;letter-spacing:.02em;
  background:linear-gradient(#ffe88a,#f0b531 55%,#d98e16);border:2px solid #fff3b0;
  box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 22px rgba(255,200,80,.35);touch-action:manipulation}
.cin-lobby-btn:hover{filter:brightness(1.08)}
.cin-lobby-btn:focus-visible{outline:3px solid #fff;outline-offset:3px}
.cin-lobby-btn:active{transform:translateY(1px)}
.cin-lobby-info{font-size:13px;color:#f5d9a0;opacity:.85;text-align:center}
.cin-lobby-bar{position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);right:calc(env(safe-area-inset-right,0px) + 8px);
  z-index:30;display:flex;gap:8px;pointer-events:auto;box-sizing:border-box}
.cin-lobby-bar-btn{min-width:44px;min-height:44px;padding:0 12px;border:1px solid rgba(255,255,255,.25);border-radius:12px;
  background:rgba(20,8,10,.6);color:#fff;font:inherit;font-size:20px;line-height:1;cursor:pointer;
  backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);touch-action:manipulation}
.cin-lobby-bar-skip{font-size:16px;font-weight:700}
.cin-lobby-bar-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}
@keyframes cin-lobby-chase{
  0%,100%{opacity:.35;box-shadow:0 0 2px #ffe27a}
  50%{opacity:1;box-shadow:0 0 10px 3px #ffd34d}
}
@media (prefers-reduced-motion:reduce){.cin-lobby-bulb{animation:none;opacity:1}}
`;
