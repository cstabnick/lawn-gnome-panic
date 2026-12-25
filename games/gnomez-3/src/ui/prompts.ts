// Play-loop prompts (E6.8): a centred-low text line, a thin progress bar while searching, and a red bite vignette.
// One container (#gz3-prompts) appended to the shared #ui element; click-through. #ui itself is never restyled.

export interface Prompts {
  /** The standing hint (e.g. "Hold Use to search the kitchen"); null clears it. Hidden while a message shows. */
  setHint(text: string | null): void;
  /** Search progress 0..1; null (or 0) hides the bar. */
  setProgress(p: number | null): void;
  /** A message for `ms` (default 3000) that replaces the hint. */
  say(text: string, ms?: number): void;
  /** Red vignette flash (250 ms fade). */
  bite(): void;
  dispose(): void;
}

const CSS = `
#gz3-prompts{position:fixed;inset:0;pointer-events:none;z-index:5;font:600 15px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9);}
#gz3-prompts .gz3-p-line{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(172px + env(safe-area-inset-bottom,0px));max-width:min(86vw,420px);text-align:center;padding:6px 12px;border-radius:10px;background:rgba(20,28,16,.7);display:none;}
#gz3-prompts .gz3-p-bar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(160px + env(safe-area-inset-bottom,0px));width:min(60vw,240px);height:6px;border-radius:3px;background:rgba(255,255,255,.25);display:none;overflow:hidden;}
#gz3-prompts .gz3-p-bar>i{display:block;height:100%;width:0;background:#ffd54a;}
#gz3-prompts .gz3-p-bite{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center,rgba(180,0,0,0) 40%,rgba(200,0,0,.65) 100%);transition:opacity .25s ease-out;}
@media (min-width:900px) and (pointer:fine){#gz3-prompts .gz3-p-line{bottom:calc(90px + env(safe-area-inset-bottom,0px));}#gz3-prompts .gz3-p-bar{bottom:calc(78px + env(safe-area-inset-bottom,0px));}}
`;

export function createPrompts(ui: HTMLElement): Prompts {
  const root = document.createElement('div');
  root.id = 'gz3-prompts';
  const style = document.createElement('style');
  style.textContent = CSS;
  const line = document.createElement('div');
  line.className = 'gz3-p-line';
  line.setAttribute('role', 'status');
  const bar = document.createElement('div');
  bar.className = 'gz3-p-bar';
  const fill = document.createElement('i');
  bar.append(fill);
  const vignette = document.createElement('div');
  vignette.className = 'gz3-p-bite';
  root.append(style, vignette, bar, line);
  ui.append(root);

  let hint: string | null = null;
  let msg: string | null = null;
  let msgUntil = 0;
  let shown = '';
  let biteTimer: ReturnType<typeof setTimeout> | null = null;
  let msgTimer: ReturnType<typeof setTimeout> | null = null;

  const render = (): void => {
    const text = msg ?? hint ?? '';
    if (text === shown) return;
    shown = text;
    line.textContent = text;
    line.style.display = text ? 'block' : 'none';
  };

  return {
    setHint(text) { hint = text; render(); },
    setProgress(p) {
      if (p === null || p <= 0) { bar.style.display = 'none'; return; }
      bar.style.display = 'block';
      fill.style.width = `${Math.round(Math.min(1, p) * 100)}%`;
    },
    say(text, ms = 3000) {
      msg = text;
      msgUntil = performance.now() + ms;
      if (msgTimer) clearTimeout(msgTimer);
      msgTimer = setTimeout(() => { if (performance.now() >= msgUntil - 5) { msg = null; render(); } }, ms);
      render();
    },
    bite() {
      vignette.style.transition = 'none';
      vignette.style.opacity = '1';
      void vignette.offsetWidth;
      vignette.style.transition = 'opacity .25s ease-out';
      if (biteTimer) clearTimeout(biteTimer);
      biteTimer = setTimeout(() => { vignette.style.opacity = '0'; }, 30);
    },
    dispose() {
      if (biteTimer) clearTimeout(biteTimer);
      if (msgTimer) clearTimeout(msgTimer);
      root.remove();
    },
  };
}
