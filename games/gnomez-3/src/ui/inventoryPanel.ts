// Bag button and carried-items panel (E6.1). One container (#gz3-inv) is appended to the shared #ui element;
// #ui itself is never restyled. The layer is click-through: only the button, the panel and its controls take pointer events.
import { prefabSpriteElement, prewarmPrefabSprites, SPRITE_STYLE_NAMES, type SpriteStyleName } from '@lawn/prefabs';
import { ITEM_INFO, type ItemId } from '../game/inventory';

export interface InventoryPanel { toggle(): void; isOpen(): boolean; refresh(): void; setMessage(text: string): void; dispose(): void }

export interface InventoryPanelOpts {
  rows: () => { item: ItemId; n: number }[];
  onUse: (item: ItemId) => void;
  onDrink?: () => void;
}

const TOAST_MS = 2500;
const LOOK_KEY = 'gz3.iconStyle';
const ICON_PX = 32;
const ICON_BAKE_SIZE = 64;

/** Looks the Look button cycles through. */
const LOOKS: SpriteStyleName[] = ['toon', 'ink', 'pixel', 'plain'];
const LOOK_LABELS: Record<SpriteStyleName, string> = { toon: 'Toon', ink: 'Ink', pixel: 'Pixel', plain: 'Plain', mono: 'Mono' };

const CSS = `
#gz3-inv{position:fixed;inset:0;pointer-events:none;font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8);}
#gz3-inv button{font:inherit;color:inherit;pointer-events:auto;cursor:pointer;touch-action:manipulation;}
#gz3-inv .gz3-inv-bag{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(110px + env(safe-area-inset-top,0px));width:48px;height:48px;min-width:48px;min-height:48px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(40,52,30,.85);display:flex;align-items:center;justify-content:center;font-size:12px;}
#gz3-inv .gz3-inv-bag:focus-visible,#gz3-inv button:focus-visible{outline:2px solid #ffd54a;outline-offset:2px;}
#gz3-inv .gz3-inv-panel{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(166px + env(safe-area-inset-top,0px));width:280px;max-height:60vh;overflow-y:auto;box-sizing:border-box;padding:10px;border-radius:12px;background:rgba(20,28,16,.92);border:1px solid rgba(255,255,255,.25);display:none;flex-direction:column;gap:6px;}
#gz3-inv .gz3-inv-panel.gz3-open{display:flex;}
#gz3-inv .gz3-inv-head{display:flex;align-items:center;justify-content:space-between;min-height:44px;font-size:15px;}
#gz3-inv .gz3-inv-close{min-width:44px;min-height:44px;border:none;border-radius:8px;background:rgba(255,255,255,.12);}
#gz3-inv .gz3-inv-look{min-width:44px;min-height:44px;padding:0 10px;border:none;border-radius:8px;background:rgba(255,255,255,.12);}
#gz3-inv .gz3-inv-row{display:flex;align-items:center;gap:8px;min-height:44px;}
#gz3-inv .gz3-inv-icon{width:32px;height:32px;flex:0 0 32px;display:flex;align-items:center;justify-content:center;}
#gz3-inv .gz3-inv-icon img{width:32px;height:32px;object-fit:contain;}
#gz3-inv .gz3-inv-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#gz3-inv .gz3-inv-use{min-width:64px;min-height:44px;border:none;border-radius:8px;background:#5a7a3a;}
#gz3-inv .gz3-inv-drink{min-height:44px;border:none;border-radius:8px;background:#2f5f7a;}
#gz3-inv .gz3-inv-empty{opacity:.8;font-weight:500;min-height:44px;line-height:44px;}
#gz3-inv .gz3-inv-toast{position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-width:calc(100% - 32px);padding:8px 14px;border-radius:10px;background:rgba(0,0,0,.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .4s ease;}
#gz3-inv .gz3-inv-toast.gz3-show{opacity:1;}
@media (max-width:600px){
  #gz3-inv .gz3-inv-panel{left:0;right:0;top:auto;bottom:0;width:auto;max-height:55vh;border-radius:14px 14px 0 0;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px));}
}
@media (prefers-reduced-motion:reduce){#gz3-inv .gz3-inv-toast{transition:none;}}
`;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function isLookName(v: string | null | undefined): v is SpriteStyleName {
  return v !== null && v !== undefined && (SPRITE_STYLE_NAMES as readonly string[]).includes(v);
}

/** URL param `icons`, then the saved choice, then 'toon'. */
function initialLook(): SpriteStyleName {
  const fromUrl = new URLSearchParams(location.search).get('icons');
  if (isLookName(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(LOOK_KEY);
    if (isLookName(saved)) return saved;
  } catch {
    // storage blocked: fall through to the default
  }
  return 'toon';
}

function iconFor(item: ItemId, look: SpriteStyleName): HTMLElement {
  const info = ITEM_INFO[item];
  try {
    const el = prefabSpriteElement(info.prefab, info.name.charAt(0), ICON_PX, { style: look });
    el.classList.add('gz3-inv-icon');
    return el;
  } catch {
    const span = document.createElement('span');
    span.className = 'gz3-inv-icon';
    span.textContent = info.name.charAt(0);
    return span;
  }
}

export function createInventoryPanel(ui: HTMLElement, opts: InventoryPanelOpts): InventoryPanel {
  const root = document.createElement('div');
  root.id = 'gz3-inv';
  const style = document.createElement('style');
  style.textContent = CSS;
  root.append(style);

  let look: SpriteStyleName = initialLook();
  const uniquePrefabIds = [...new Set(Object.values(ITEM_INFO).map((info) => info.prefab))];
  let cancelPrewarm: () => void = () => {};
  function prewarm(): void {
    cancelPrewarm();
    cancelPrewarm = prewarmPrefabSprites(uniquePrefabIds, { size: ICON_BAKE_SIZE, style: look });
  }

  const bag = document.createElement('button');
  bag.type = 'button';
  bag.className = 'gz3-inv-bag';
  bag.textContent = 'Bag';
  bag.setAttribute('aria-label', 'Bag');
  bag.setAttribute('aria-expanded', 'false');

  const panel = document.createElement('div');
  panel.className = 'gz3-inv-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Bag');

  const head = document.createElement('div');
  head.className = 'gz3-inv-head';
  const title = document.createElement('span');
  title.textContent = 'Bag';
  const lookBtn = document.createElement('button');
  lookBtn.type = 'button';
  lookBtn.className = 'gz3-inv-look';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'gz3-inv-close';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close bag');
  head.append(title, lookBtn, close);

  function showLook(): void {
    const label = LOOK_LABELS[look];
    lookBtn.textContent = `Look: ${label}`;
    lookBtn.setAttribute('aria-label', `Icon look: ${label}`);
  }
  showLook();

  const list = document.createElement('div');
  list.className = 'gz3-inv-list';
  panel.append(head, list);

  let drinkBtn: HTMLButtonElement | null = null;
  if (opts.onDrink) {
    drinkBtn = document.createElement('button');
    drinkBtn.type = 'button';
    drinkBtn.className = 'gz3-inv-drink';
    drinkBtn.textContent = 'Drink from water';
    const onDrink = opts.onDrink;
    drinkBtn.addEventListener('click', () => {
      onDrink();
      refresh();
    });
    panel.append(drinkBtn);
  }

  const toast = document.createElement('div');
  toast.className = 'gz3-inv-toast';
  toast.setAttribute('role', 'status');
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  root.append(bag, panel, toast);
  ui.append(root);

  let open = false;

  function refresh(): void {
    if (!open) return;
    const rows = opts.rows();
    list.replaceChildren();
    if (rows.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'gz3-inv-empty';
      empty.textContent = 'Nothing carried.';
      list.append(empty);
      return;
    }
    rows.forEach((row, i) => {
      const info = ITEM_INFO[row.item];
      const line = document.createElement('div');
      line.className = 'gz3-inv-row';
      const name = document.createElement('span');
      name.className = 'gz3-inv-name';
      name.textContent = `${i + 1}. ${info.name} x${row.n}`;
      name.title = info.about;
      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'gz3-inv-use';
      use.textContent = 'Use';
      use.setAttribute('aria-label', `Use ${info.name}`);
      use.addEventListener('click', () => {
        opts.onUse(row.item);
        refresh();
      });
      line.append(iconFor(row.item, look), name, use);
      list.append(line);
    });
  }

  function setOpen(v: boolean): void {
    open = v;
    panel.classList.toggle('gz3-open', v);
    bag.setAttribute('aria-expanded', v ? 'true' : 'false');
    if (v) refresh();
  }

  function toggle(): void {
    setOpen(!open);
  }

  bag.addEventListener('click', toggle);
  close.addEventListener('click', () => setOpen(false));

  lookBtn.addEventListener('click', () => {
    const i = LOOKS.indexOf(look);
    look = i < 0 ? LOOKS[0] : LOOKS[(i + 1) % LOOKS.length];
    try {
      localStorage.setItem(LOOK_KEY, look);
    } catch {
      // storage blocked: the look still changes for this session
    }
    showLook();
    prewarm();
    refresh();
  });

  function onKey(e: KeyboardEvent): void {
    if (isTyping(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'i' || e.key === 'I') {
      toggle();
      return;
    }
    if (e.key === 'Escape') {
      if (open) setOpen(false);
      return;
    }
    if (e.key >= '1' && e.key <= '9') {
      const row = opts.rows()[Number(e.key) - 1];
      if (!row) return;
      opts.onUse(row.item);
      refresh();
    }
  }
  window.addEventListener('keydown', onKey);

  function setMessage(text: string): void {
    toast.textContent = text;
    toast.classList.add('gz3-show');
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('gz3-show');
      toastTimer = null;
    }, TOAST_MS);
  }

  function dispose(): void {
    window.removeEventListener('keydown', onKey);
    if (toastTimer !== null) clearTimeout(toastTimer);
    cancelPrewarm();
    root.remove();
  }

  prewarm();
  // URL param bag=open: open the panel once so demos can screenshot it.
  if (new URLSearchParams(location.search).get('bag') === 'open') setOpen(true);

  return {
    toggle,
    isOpen: () => open,
    refresh,
    setMessage,
    dispose,
  };
}
