// Driving HUD (E8): speed, fuel and condition of the vehicle you drive. One container (#gz3-drive-hud) under #ui; click-through.
export interface DriveHud {
  /** `v` null hides it. speed in m/s, fuel and hp 0..1. */
  update(v: { name: string; speed: number; fuel: number; hp: number } | null): void;
  dispose(): void;
}

const CSS = `
#gz3-drive-hud{position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));z-index:5;pointer-events:none;display:none;
font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.9);background:rgba(20,28,16,.65);border-radius:10px;padding:6px 12px;min-width:150px;text-align:center}
@media (max-width:600px){#gz3-drive-hud{top:calc(164px + env(safe-area-inset-top,0px))}}
#gz3-drive-hud .sp{font-size:22px;line-height:1.1}
#gz3-drive-hud .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.25);margin-top:4px;overflow:hidden}
#gz3-drive-hud .bar>i{display:block;height:100%}
`;

export function createDriveHud(ui: HTMLElement): DriveHud {
  const root = document.createElement('div');
  root.id = 'gz3-drive-hud';
  const style = document.createElement('style');
  style.textContent = CSS;
  const name = document.createElement('div');
  const sp = document.createElement('div');
  sp.className = 'sp';
  const mk = (color: string): { bar: HTMLElement; fill: HTMLElement } => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('i');
    fill.style.background = color;
    bar.append(fill);
    return { bar, fill };
  };
  const fuel = mk('#d8a03a');
  const hp = mk('#6ac46a');
  root.append(style, name, sp, fuel.bar, hp.bar);
  ui.append(root);
  let shown = false;
  return {
    update(v) {
      if (!v) { if (shown) { root.style.display = 'none'; shown = false; } return; }
      if (!shown) { root.style.display = 'block'; shown = true; }
      name.textContent = v.name;
      sp.textContent = `${Math.round(Math.abs(v.speed) * 3.6)} km/h`;
      fuel.fill.style.width = `${Math.round(Math.max(0, Math.min(1, v.fuel)) * 100)}%`;
      hp.fill.style.width = `${Math.round(Math.max(0, Math.min(1, v.hp)) * 100)}%`;
      fuel.fill.style.background = v.fuel < 0.15 ? '#d9483a' : '#d8a03a';
    },
    dispose() { root.remove(); },
  };
}
