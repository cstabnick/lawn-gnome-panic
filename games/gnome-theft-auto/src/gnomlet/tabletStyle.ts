// The Gnomlet's tablet look (W4-19): bezel, glass glare, inner shadow, status bar, shutter, pressed tiles. Generated CSS
// only (no image files). Appended after GNOMLET_CSS, so it overrides the plain frame there. The glare moves with the
// device tilt (--tilt-x / --tilt-y, -1..1, set from deviceorientation) or sweeps slowly when there is no tilt sensor.

export const TABLET_CSS = `
#gta-gnomlet{background:rgba(0,0,0,0);backdrop-filter:blur(0);-webkit-backdrop-filter:blur(0);
transition:background .22s ease,backdrop-filter .22s ease,-webkit-backdrop-filter .22s ease;--tilt-x:0;--tilt-y:0;}
#gta-gnomlet[data-shut="open"]{background:rgba(0,0,0,.55);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);}
#gta-gnomlet .gnl-tab{position:relative;border:10px solid transparent;border-radius:34px;
background:
radial-gradient(circle at 18% 12%,rgba(255,210,63,.16),transparent 40%),
radial-gradient(circle at 85% 90%,rgba(124,240,255,.12),transparent 45%),
linear-gradient(160deg,#1f4a35,#16302a 55%,#122126) padding-box,
linear-gradient(145deg,#6a6e78 0%,#2b2d33 18%,#16171b 50%,#34363d 82%,#7c808a 100%) border-box;
box-shadow:0 0 0 1px #9aa0ab,0 0 0 3px #1a1b1f,0 0 0 4px #565a63,0 22px 55px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.14);
transform:scale(.88);opacity:0;filter:blur(8px);
transition:transform .26s cubic-bezier(.2,.9,.25,1.1),opacity .2s ease,filter .26s ease;transform-origin:50% 55%;}
#gta-gnomlet[data-shut="open"] .gnl-tab{transform:none;opacity:1;filter:none;}
#gta-gnomlet .gnl-tab::before{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;border-radius:24px;
box-shadow:inset 0 0 22px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.06);}
#gta-gnomlet .gnl-tab::after{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;border-radius:24px;
background:linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.13) 44%,rgba(255,255,255,.04) 52%,rgba(255,255,255,0) 62%);
background-size:260% 100%;background-position:calc(50% + var(--tilt-x) * 38%) calc(50% + var(--tilt-y) * 20%);
animation:gnl-sweep 7s ease-in-out infinite;mix-blend-mode:screen;}
#gta-gnomlet[data-tilt="1"] .gnl-tab::after{animation:none;}
@keyframes gnl-sweep{0%,100%{background-position:80% 50%}50%{background-position:20% 50%}}
#gta-gnomlet .gnl-status{display:flex;align-items:center;justify-content:space-between;flex:0 0 auto;height:20px;padding:0 14px;
box-sizing:border-box;background:rgba(0,0,0,.4);font:700 11px system-ui,sans-serif;letter-spacing:.02em;}
#gta-gnomlet .gnl-status .gnl-clock{padding:0;opacity:.9;}
#gta-gnomlet .gnl-cam{width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#3b4a6b,#0b0d14 60%);
box-shadow:0 0 0 2px #050608,0 0 0 3px rgba(255,255,255,.08);}
#gta-gnomlet .gnl-batt{position:relative;display:inline-block;width:22px;height:11px;box-sizing:border-box;
background:linear-gradient(90deg,#7bd67b 0,#7bd67b 78%,transparent 78%) no-repeat 3px 50%/calc(100% - 12px) 5px;
border:1.5px solid rgba(255,255,255,.7);border-radius:3px;max-width:22px;margin-left:22px;}
#gta-gnomlet .gnl-batt::after{content:"";position:absolute;right:-4px;top:2px;width:2px;height:4px;border-radius:0 2px 2px 0;background:rgba(255,255,255,.7);}
#gta-gnomlet .gnl-bar{background:rgba(0,0,0,.28);box-shadow:0 1px 0 rgba(255,255,255,.06);}
#gta-gnomlet .gnl-app{transition:transform .08s ease,background-color .12s ease;}
#gta-gnomlet .gnl-app:active{transform:scale(.94);background:rgba(0,0,0,.3);}
#gta-gnomlet .gnl-app:active .gnl-ic{filter:brightness(.72);transform:scale(.94);}
#gta-gnomlet .gnl-icon-btn:active,#gta-gnomlet .gnl-btn:active{transform:scale(.94);filter:brightness(.75);}
@media (max-height:500px){#gta-gnomlet .gnl-tab{border-width:7px;border-radius:24px;}
#gta-gnomlet .gnl-tab::before,#gta-gnomlet .gnl-tab::after{border-radius:17px;}#gta-gnomlet .gnl-status{height:16px;font-size:10px;}}
@media (prefers-reduced-motion:reduce){
#gta-gnomlet .gnl-tab::after{animation:none;}
#gta-gnomlet,#gta-gnomlet .gnl-tab,#gta-gnomlet .gnl-app,#gta-gnomlet .gnl-icon-btn,#gta-gnomlet .gnl-btn{transition:none;}
#gta-gnomlet .gnl-tab{transform:none;filter:none;opacity:1;}}
`;

const STYLE_ID = 'gta-tablet-style';
const SHUT_MS = 260;
const hideTimers = new WeakMap<HTMLElement, number>();

function reducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** The status strip: the clock (passed in, so the tablet keeps updating it), a camera dot and a CSS battery. */
export function buildStatusBar(clock: HTMLElement): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'gnl-status';
  const cam = document.createElement('span');
  cam.className = 'gnl-cam';
  const batt = document.createElement('span');
  batt.className = 'gnl-batt';
  batt.setAttribute('role', 'img');
  batt.setAttribute('aria-label', 'Battery');
  bar.append(clock, cam, batt);
  return bar;
}

/** Injects the CSS (after GNOMLET_CSS, so call it from createGnomlet) and follows the device tilt for the glare. Returns a disposer. */
export function applyTabletStyle(panel: HTMLElement): () => void {
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = TABLET_CSS;
    document.head.append(s);
  }
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return () => {};
  let raf = 0;
  let tx = 0;
  let ty = 0;
  const paint = (): void => {
    raf = 0;
    panel.style.setProperty('--tilt-x', tx.toFixed(3));
    panel.style.setProperty('--tilt-y', ty.toFixed(3));
  };
  const onTilt = (e: DeviceOrientationEvent): void => {
    if (e.gamma === null || e.beta === null || reducedMotion()) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 30));
    ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    panel.dataset.tilt = '1';
    if (!raf) raf = requestAnimationFrame(paint);
  };
  window.addEventListener('deviceorientation', onTilt);
  return () => {
    window.removeEventListener('deviceorientation', onTilt);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Opens the shutter: shows the panel, then lets the scale and blur transition run. */
export function showShutter(panel: HTMLElement): void {
  const t = hideTimers.get(panel);
  if (t) { clearTimeout(t); hideTimers.delete(panel); }
  panel.style.display = 'flex';
  if (reducedMotion()) { panel.dataset.shut = 'open'; return; }
  void panel.offsetWidth; // commit the closed state so the transition starts from it
  requestAnimationFrame(() => { panel.dataset.shut = 'open'; });
}

/** Closes the shutter: runs the transition out, then hides the panel. */
export function hideShutter(panel: HTMLElement): void {
  delete panel.dataset.shut;
  if (reducedMotion()) { panel.style.display = 'none'; return; }
  const t = window.setTimeout(() => { hideTimers.delete(panel); if (panel.dataset.shut !== 'open') panel.style.display = 'none'; }, SHUT_MS);
  hideTimers.set(panel, t);
}
