// A touch-friendly radio button: tap to switch the radio on, tap again to change station, last tap is off.
// One container (#gz3-radio) appended to the shared #ui element; #ui itself is never restyled. The button is the only
// click target; the caption and root are click-through. The R key does the same as a tap (ignored while typing).

export interface RadioPanelOpts {
  /** audio.setRadio: 0 = off, 1..n = station id. */
  setRadio(station: number): void;
  /** RADIO_STATIONS entries (id 0 is Off). */
  stations: readonly { id: number; name: string; tagline: string }[];
}
export interface RadioPanel { current(): number; cycle(): void; dispose(): void }

/** How long the caption stays up after a change. */
export const RADIO_CAPTION_MS = 4000;

/** Next station id in the cycle: off (0) -> 1 -> ... -> last -> off. `ids` must be the station ids in order, starting at 0. */
export function nextRadioStation(current: number, ids: readonly number[]): number {
  if (ids.length === 0) return 0;
  const i = ids.indexOf(current);
  // Unknown id: start from off.
  if (i < 0) return ids[0];
  return ids[(i + 1) % ids.length];
}

/** Caption text for a station id; "Radio off" for id 0 or an unknown id. */
export function radioCaption(id: number, stations: RadioPanelOpts['stations']): string {
  const s = stations.find((st) => st.id === id);
  if (!s || id === 0) return 'Radio off';
  return `${s.name}: ${s.tagline}`;
}

const CSS = `
#gz3-radio{position:fixed;inset:0;pointer-events:none;z-index:6;font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9);}
#gz3-radio .gz3-r-btn{position:absolute;left:calc(8px + env(safe-area-inset-left,0px));top:calc(200px + env(safe-area-inset-top,0px));width:48px;height:48px;min-width:44px;min-height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(20,30,20,.55);color:#fff;font:700 13px ui-sans-serif,system-ui,sans-serif;letter-spacing:.5px;padding:0;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;cursor:pointer;}
#gz3-radio .gz3-r-btn.gz3-r-on{background:rgba(255,213,74,.85);color:#1a1a10;border-color:#fff;}
#gz3-radio .gz3-r-btn:focus-visible{outline:2px solid #ffd54a;outline-offset:2px;}
#gz3-radio .gz3-r-cap{position:absolute;left:calc(8px + env(safe-area-inset-left,0px));top:calc(254px + env(safe-area-inset-top,0px));max-width:min(60vw,240px);padding:4px 8px;border-radius:8px;background:rgba(20,28,16,.7);line-height:16px;display:none;}
`;

export function createRadioPanel(ui: HTMLElement, opts: RadioPanelOpts): RadioPanel {
  const ids = opts.stations.map((s) => s.id);
  let station = 0;
  let capTimer: ReturnType<typeof setTimeout> | null = null;

  const root = document.createElement('div');
  root.id = 'gz3-radio';
  const style = document.createElement('style');
  style.textContent = CSS;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gz3-r-btn';
  btn.setAttribute('aria-label', 'Radio');
  btn.textContent = 'FM';

  const cap = document.createElement('div');
  cap.className = 'gz3-r-cap';
  cap.setAttribute('role', 'status');

  root.append(style, btn, cap);
  ui.append(root);

  const paint = (): void => {
    btn.classList.toggle('gz3-r-on', station !== 0);
    btn.setAttribute('aria-pressed', station !== 0 ? 'true' : 'false');
  };

  const showCaption = (): void => {
    cap.textContent = radioCaption(station, opts.stations);
    cap.style.display = 'block';
    if (capTimer) clearTimeout(capTimer);
    capTimer = setTimeout(() => {
      capTimer = null;
      cap.style.display = 'none';
    }, RADIO_CAPTION_MS);
  };

  const cycle = (): void => {
    station = nextRadioStation(station, ids);
    opts.setRadio(station);
    paint();
    showCaption();
  };

  const onClick = (): void => cycle();
  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyR' && e.key !== 'r' && e.key !== 'R') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    cycle();
  };

  btn.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  paint();

  return {
    current: () => station,
    cycle,
    dispose() {
      if (capTimer) clearTimeout(capTimer);
      capTimer = null;
      btn.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
  };
}
