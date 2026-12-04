// On-screen text: letterbox, fake reviews, title cards, flashes and the end card. Pure DOM + CSS.
import { END_CARD, TIMELINE, type Overlay, type Review, type TitleCard } from './config';

const STAR = '★';
const SPARKLE = '✦';
const DASH = '—';
const OPEN_Q = '“';
const CLOSE_Q = '”';

const CSS = `
.cin-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:10;
  --cin-bar:max(0px,calc((100dvh - 100vw / 2.39) / 2));
  --cin-inset:0px;
  font-family:"Impact","Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif}
@media (orientation: portrait){.cin-root{--cin-bar:9dvh}}
.cin-root.cin-lb{--cin-inset:var(--cin-bar)}
.cin-bar{position:absolute;left:0;right:0;height:var(--cin-bar);background:#000;transition:transform .4s ease}
.cin-bar-top{top:0;transform:translateY(-100%)}
.cin-bar-bot{bottom:0;transform:translateY(100%)}
.cin-root.cin-lb .cin-bar-top,.cin-root.cin-lb .cin-bar-bot{transform:none}
.cin-pic{position:absolute;left:env(safe-area-inset-left,0px);right:env(safe-area-inset-right,0px);
  top:max(var(--cin-inset),env(safe-area-inset-top,0px));bottom:max(var(--cin-inset),env(safe-area-inset-bottom,0px));
  transition:top .4s ease,bottom .4s ease}
.cin-review{position:absolute;left:0;right:0;bottom:12%;display:flex;justify-content:flex-start;padding:0 5%;
  animation:cin-shake .3s linear .18s}
.cin-review-in{max-width:70%;color:#fff;text-align:left;animation:cin-slam .18s cubic-bezier(.2,.8,.3,1) both}
.cin-review-in.cin-out{animation:cin-exit .3s ease-in forwards}
.cin-stars{color:#ffcc33;font-family:Arial,sans-serif;font-size:clamp(14px,2.4vw,30px);letter-spacing:.1em;line-height:1.1;
  text-shadow:0 0 10px rgba(255,204,51,.8),0 3px 0 #000}
.cin-quote{margin:.15em 0;font-size:clamp(20px,4.2vw,54px);font-weight:900;font-style:italic;line-height:1.05;
  text-shadow:0 3px 0 #000,0 0 14px #000,0 0 4px #000}
.cin-src{font-size:clamp(11px,1.5vw,18px);letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:#ffe9a6;
  text-shadow:0 2px 0 #000,0 0 8px #000}
@media (orientation: portrait){
  .cin-review{bottom:8%;justify-content:center}
  .cin-review-in{max-width:90%;text-align:center}
}
.cin-title-wrap{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
  text-align:center;padding:0 5%}
.cin-title-in{max-width:100%;animation:cin-zoom .35s ease-out both}
.cin-title-in.cin-out{animation:cin-fade .3s ease-in forwards}
.cin-title{margin:0;padding-left:.25em;font-size:clamp(28px,7vw,110px);font-weight:900;letter-spacing:.25em;line-height:1.05;
  color:#fff;text-shadow:0 5px 0 #000,0 0 28px rgba(0,0,0,.85)}
.cin-sub{margin:.4em 0 0;font-size:clamp(14px,2.6vw,36px);letter-spacing:.2em;color:#ffe9a6;
  text-shadow:0 3px 0 #000,0 0 14px #000}
.cin-flash{position:absolute;inset:0;animation:cin-flash .25s linear forwards}
.cin-flash-white{background:#fff}
.cin-flash-black{background:#000}
.cin-end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;
  text-align:center;padding:4% 5% 5%;color:#fff}
.cin-end-top{display:flex;flex-direction:column;align-items:center;gap:.6em}
.cin-in{animation:cin-in .8s ease-out both}
.cin-end-title{margin:0;font-size:clamp(30px,9vw,120px);font-weight:900;line-height:1;letter-spacing:.04em;
  background:linear-gradient(180deg,#fff8d0 0%,#ffd54a 38%,#9a6b12 52%,#ffe27a 66%,#fff6c2 80%,#b07d1c 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 4px 0 #000) drop-shadow(0 0 14px rgba(0,0,0,.85))}
.cin-end-tag{margin:0;font-size:clamp(12px,2.4vw,28px);letter-spacing:.22em;font-weight:700;
  text-shadow:0 3px 0 #000,0 0 10px #000}
.cin-credits{display:flex;flex-wrap:wrap;justify-content:center;gap:.4em 1.2em;max-width:90%}
.cin-credit{font-size:clamp(11px,1.6vw,18px);color:#ffd54a;font-style:italic;font-weight:700;
  text-shadow:0 2px 0 #000,0 0 8px #000}
.cin-rating{display:inline-block;border:2px solid #fff;padding:.3em .7em;font-size:clamp(9px,1.2vw,13px);
  letter-spacing:.12em;text-shadow:0 1px 0 #000}
.cin-powered{margin:0;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif;font-size:clamp(13px,2vw,22px);
  letter-spacing:.15em;font-weight:600;filter:drop-shadow(0 2px 2px rgba(0,0,0,.8))}
.cin-sheen{background:linear-gradient(100deg,#c9dcf0 0%,#c9dcf0 35%,#ffffff 48%,#7fd4ff 52%,#c9dcf0 65%,#c9dcf0 100%);
  background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
  animation:cin-sheen 3s linear infinite}
.cin-spark{color:#7fd4ff;margin:0 .3em}
@keyframes cin-slam{from{transform:scale(1.6) rotate(-3deg);opacity:0}to{transform:scale(1) rotate(0);opacity:1}}
@keyframes cin-shake{0%,100%{transform:translate(0,0)}20%{transform:translate(-7px,4px)}40%{transform:translate(6px,-4px)}
  60%{transform:translate(-4px,2px)}80%{transform:translate(2px,-1px)}}
@keyframes cin-exit{from{transform:translateX(0);opacity:1}to{transform:translateX(-60px);opacity:0}}
@keyframes cin-zoom{from{transform:scale(.85);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes cin-fade{from{opacity:1}to{opacity:0}}
@keyframes cin-flash{from{opacity:1}to{opacity:0}}
@keyframes cin-in{from{opacity:0}to{opacity:1}}
@keyframes cin-sheen{from{background-position:100% 0}to{background-position:0 0}}
`;

type Key = 'review' | 'title' | 'end';

/** One on-screen element and the timers that will remove it. */
interface Slot {
  el: HTMLElement;
  timers: number[];
  key?: Key;
}

/** The credits: the five-star sources from the timeline, in order, no repeats. */
function fiveStarSources(): string[] {
  const out: string[] = [];
  for (const b of TIMELINE) {
    const r = b.review;
    if (r && r.stars >= 5 && !out.includes(r.source)) out.push(r.source);
  }
  return out;
}

export function createOverlay(parent: HTMLElement): Overlay {
  const doc = parent.ownerDocument;

  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.head.append(style);

  const root = el('div', 'cin-root');
  const barTop = el('div', 'cin-bar cin-bar-top');
  const barBot = el('div', 'cin-bar cin-bar-bot');
  const pic = el('div', 'cin-pic');
  root.append(barTop, barBot, pic);
  parent.append(root);

  const slots = new Set<Slot>();
  const current: Partial<Record<Key, Slot>> = {};

  function newSlot(host: HTMLElement, node: HTMLElement, key?: Key): Slot {
    const s: Slot = { el: node, timers: [], key };
    slots.add(s);
    if (key) {
      kill(current[key]);
      current[key] = s;
    }
    host.append(node);
    return s;
  }

  function later(s: Slot, ms: number, fn: () => void): void {
    s.timers.push(window.setTimeout(fn, ms));
  }

  function kill(s: Slot | undefined): void {
    if (!s) return;
    for (const id of s.timers) window.clearTimeout(id);
    s.timers = [];
    s.el.remove();
    slots.delete(s);
    if (s.key && current[s.key] === s) delete current[s.key];
  }

  return {
    setLetterbox(on: boolean) {
      root.classList.toggle('cin-lb', on);
    },

    review(r: Review) {
      const stars = Math.max(0, Math.min(5, Math.round(r.stars)));
      const wrap = el('div', 'cin-review');
      const inner = el('div', 'cin-review-in');
      const starRow = el('div', 'cin-stars', STAR.repeat(stars));
      const quote = el('p', 'cin-quote', `${OPEN_Q}${r.quote}${CLOSE_Q}`);
      const src = el('div', 'cin-src', `${DASH} ${r.source}`);
      inner.append(starRow, quote, src);
      wrap.append(inner);
      const s = newSlot(pic, wrap, 'review');
      later(s, r.hold * 1000, () => {
        inner.classList.add('cin-out');
        later(s, 300, () => kill(s));
      });
    },

    title(t: TitleCard) {
      const wrap = el('div', 'cin-title-wrap');
      const inner = el('div', 'cin-title-in');
      inner.append(el('h2', 'cin-title', t.text));
      if (t.sub) inner.append(el('p', 'cin-sub', t.sub));
      wrap.append(inner);
      const s = newSlot(pic, wrap, 'title');
      later(s, t.hold * 1000, () => {
        inner.classList.add('cin-out');
        later(s, 300, () => kill(s));
      });
    },

    flash(kind: 'white' | 'black') {
      const f = el('div', `cin-flash cin-flash-${kind}`);
      const s = newSlot(root, f);
      later(s, 260, () => kill(s));
    },

    endCard() {
      const wrap = el('div', 'cin-end');
      const top = el('div', 'cin-end-top');

      const titleW = fadeIn(0, el('h1', 'cin-end-title', END_CARD.title));
      const tagW = fadeIn(0.3, el('p', 'cin-end-tag', END_CARD.tagline));

      const credits = el('div', 'cin-credits');
      for (const src of fiveStarSources()) {
        credits.append(el('span', 'cin-credit', `${STAR.repeat(5)} ${src}`));
      }
      const creditsW = fadeIn(0.6, credits);
      const ratingW = fadeIn(0.75, el('div', 'cin-rating', END_CARD.rating));

      const poweredP = el('p', 'cin-powered');
      poweredP.append(
        el('span', 'cin-spark', SPARKLE),
        el('span', 'cin-sheen', END_CARD.poweredBy),
        el('span', 'cin-spark', SPARKLE),
      );
      const poweredW = fadeIn(1.2, poweredP);

      top.append(titleW, tagW, creditsW, ratingW);
      wrap.append(top, poweredW);
      newSlot(pic, wrap, 'end');
    },

    clear() {
      for (const s of [...slots]) kill(s);
    },
  };
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Wraps a node in a block that fades in after `delay` seconds (the end card stagger). */
function fadeIn(delay: number, child: HTMLElement): HTMLElement {
  const w = el('div', 'cin-in');
  w.style.animationDelay = `${delay}s`;
  w.append(child);
  return w;
}
