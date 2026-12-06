// The soundboard panel: the Gnome Soundboard, a grid of sound tiles grouped by game (campy set first and open).
import { CAMPY_GROUP, SHARE_KEY, type SoundboardSound, type SoundTrigger } from './types';

export interface Soundboard {
  /** Called after a local press started playing. shared = the "Play for the room" toggle is on. */
  onPlay(fn: (sound: SoundboardSound, shared: boolean) => void): void;
  /** Plays a sound another player pressed and shows "<who> played <title>" in the panel. Unknown ids are ignored. */
  playRemote(id: string, who: string, color: number): void;
}

const STYLE_ID = 'mr-soundboard-style';
const STATUS_MS = 3000;
const HIT_MS = 250;

const CSS = `
#mr-soundboard{box-sizing:border-box;width:100%;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom, 0px));background:#2a1f30;border-top:2px solid #3d2f47;color:#f4ecdf;display:flex;flex-direction:column;gap:12px;min-width:0;}
#mr-soundboard [hidden]{display:none !important;}
#mr-soundboard .mr-sb-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;}
#mr-soundboard .mr-sb-title{margin:0;font-size:1.25rem;font-weight:800;}
#mr-soundboard .mr-sb-count{font-size:.85rem;opacity:.7;}
#mr-soundboard .mr-sb-controls{display:flex;flex-wrap:wrap;gap:8px;flex:1 1 260px;justify-content:flex-end;min-width:0;}
#mr-soundboard input[type="search"]{font:inherit;font-size:16px;color:#f4ecdf;background:#1b1420;border:1px solid #5a4a66;border-radius:10px;min-height:44px;padding:8px 10px;box-sizing:border-box;min-width:0;flex:1 1 160px;}
#mr-soundboard .mr-sb-now{background:#1b1420;border:2px solid #ffd54f;border-radius:12px;padding:8px 12px;font-weight:700;overflow-wrap:anywhere;}
#mr-soundboard .mr-sb-now:empty{display:none;}
#mr-soundboard .mr-sb-empty{font-style:italic;opacity:.6;font-size:.9rem;}
#mr-soundboard .mr-sb-group{background:#1b1420;border:1px solid #3d2f47;border-radius:12px;min-width:0;}
#mr-soundboard .mr-sb-group>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 12px;font-weight:700;touch-action:manipulation;}
#mr-soundboard .mr-sb-group>summary::-webkit-details-marker{display:none;}
#mr-soundboard .mr-sb-group>summary::before{content:'\\25B8';display:inline-block;transition:transform .15s;}
#mr-soundboard .mr-sb-group[open]>summary::before{transform:rotate(90deg);}
#mr-soundboard .mr-sb-gcount{font-size:.8rem;font-weight:400;opacity:.65;}
#mr-soundboard .mr-sb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;padding:0 8px 8px;}
#mr-soundboard .mr-sb-tile{font:inherit;font-size:.9rem;color:#f4ecdf;background:#2a1f30;border:2px solid #3d2f47;border-radius:10px;min-height:64px;padding:8px;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;cursor:pointer;touch-action:manipulation;}
#mr-soundboard .mr-sb-tile:disabled{cursor:default;}
#mr-soundboard .mr-sb-tile.mr-sb-broken{opacity:.45;}
#mr-soundboard .mr-sb-tile.mr-sb-hit{background:#ffd54f;border-color:#ffd54f;color:#1b1420;}
#mr-soundboard .mr-sb-icon{font-size:1.5rem;line-height:1;}
#mr-soundboard .mr-sb-name{font-weight:700;overflow-wrap:anywhere;}
#mr-soundboard .mr-sb-share{font:inherit;font-weight:700;font-size:.9rem;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid #5a4a66;background:transparent;color:#f4ecdf;cursor:pointer;touch-action:manipulation;box-sizing:border-box;white-space:nowrap;}
#mr-soundboard .mr-sb-share[aria-pressed="true"]{background:#ffd54f;color:#1b1420;border-color:#ffd54f;}
#mr-soundboard :focus-visible{outline:3px solid #ffd54f;outline-offset:2px;}
`;

interface Tile {
  sound: SoundboardSound;
  button: HTMLButtonElement;
  name: HTMLSpanElement;
  hitTimer: number | undefined;
}

interface Group {
  name: string;
  defaultOpen: boolean;
  details: HTMLDetailsElement;
  count: HTMLElement;
  grid: HTMLDivElement;
  tiles: Tile[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function injectStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = el('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function readShare(): boolean {
  try {
    return localStorage.getItem(SHARE_KEY) !== '0';
  } catch {
    return true;
  }
}

function saveShare(on: boolean): void {
  try {
    localStorage.setItem(SHARE_KEY, on ? '1' : '0');
  } catch {
    // storage blocked: the toggle still works for this visit
  }
}

/** Appends the soundboard to `parent` (the shared #ui element; never restyle #ui itself). */
export function createSoundboard(parent: HTMLElement, sounds: readonly SoundboardSound[]): Soundboard {
  injectStyle();

  // ---- state -------------------------------------------------------------------------------------------------------
  let shareOn = readShare();
  const listeners: Array<(sound: SoundboardSound, shared: boolean) => void> = [];
  /** Per sound id: the load promise, cached so a sound is fetched once and a failed one is not retried. */
  const cache = new Map<string, Promise<SoundTrigger>>();
  const tiles = new Map<string, Tile>();
  let statusTimer: number | undefined;
  let query = '';

  // ---- DOM ---------------------------------------------------------------------------------------------------------
  const section = el('section');
  section.id = 'mr-soundboard';
  section.setAttribute('aria-label', 'Gnome Soundboard');

  const head = el('div', 'mr-sb-head');
  const title = el('h2', 'mr-sb-title', 'Gnome Soundboard');
  const count = el('span', 'mr-sb-count');
  const controls = el('div', 'mr-sb-controls');

  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Search sounds';
  search.setAttribute('aria-label', 'Search sounds');
  search.autocomplete = 'off';

  const share = el('button', 'mr-sb-share', 'Play for the room');
  share.type = 'button';

  controls.append(search, share);
  head.append(title, count, controls);

  const now = el('div', 'mr-sb-now');
  now.setAttribute('aria-live', 'polite');

  const empty = el('div', 'mr-sb-empty', 'No sounds match.');
  empty.hidden = true;

  const body = el('div');
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.gap = '8px';

  section.append(head, now, empty, body);

  // ---- groups and tiles --------------------------------------------------------------------------------------------
  const groups = new Map<string, Group>();
  for (const sound of sounds) {
    let group = groups.get(sound.group);
    if (!group) {
      const isCampy = sound.group === CAMPY_GROUP;
      const details = el('details', 'mr-sb-group');
      details.open = isCampy;
      const summary = el('summary');
      const name = el('span', undefined, sound.groupName);
      const gcount = el('span', 'mr-sb-gcount');
      summary.append(name, gcount);
      const grid = el('div', 'mr-sb-grid');
      details.append(summary, grid);
      body.appendChild(details);
      group = { name: sound.groupName, defaultOpen: isCampy, details, count: gcount, grid, tiles: [] };
      groups.set(sound.group, group);
    }
    const tile = makeTile(sound);
    group.tiles.push(tile);
    group.grid.appendChild(tile.button);
    tiles.set(sound.id, tile);
  }

  function makeTile(sound: SoundboardSound): Tile {
    const button = el('button', 'mr-sb-tile');
    button.type = 'button';
    const icon = el('span', 'mr-sb-icon', sound.icon ?? '🔊');
    icon.setAttribute('aria-hidden', 'true');
    const name = el('span', 'mr-sb-name', sound.title);
    button.append(icon, name);
    const tile: Tile = { sound, button, name, hitTimer: undefined };
    button.addEventListener('click', () => void press(tile));
    return tile;
  }

  // ---- behaviour ---------------------------------------------------------------------------------------------------
  /** Loads (once) and fires a sound. Resolves true when it played; a failed load marks its tile broken. */
  function trigger(sound: SoundboardSound): Promise<boolean> {
    let loaded = cache.get(sound.id);
    if (!loaded) {
      try {
        loaded = Promise.resolve(sound.load());
      } catch (err) {
        loaded = Promise.reject(err);
      }
      cache.set(sound.id, loaded);
    }
    return loaded.then(
      (fire) => {
        try {
          fire();
          return true;
        } catch (err) {
          console.warn('soundboard: play failed', sound.id, err);
          return false;
        }
      },
      (err: unknown) => {
        console.warn('soundboard: could not load', sound.id, err);
        markBroken(sound.id);
        return false;
      },
    );
  }

  function markBroken(id: string): void {
    const tile = tiles.get(id);
    if (!tile) return;
    tile.button.disabled = true;
    tile.button.title = 'Could not load';
    tile.button.classList.add('mr-sb-broken');
  }

  function flash(tile: Tile): void {
    tile.button.classList.add('mr-sb-hit');
    if (tile.hitTimer !== undefined) clearTimeout(tile.hitTimer);
    tile.hitTimer = window.setTimeout(() => {
      tile.button.classList.remove('mr-sb-hit');
      tile.hitTimer = undefined;
    }, HIT_MS);
  }

  /** Shows a status line; it clears itself after STATUS_MS. `who` is coloured when given. */
  function setStatus(sound: SoundboardSound, who?: { name: string; color: string }): void {
    now.replaceChildren();
    if (who) {
      const name = el('span', undefined, who.name);
      name.style.color = who.color;
      now.append(name, document.createTextNode(` played ${sound.title}`));
    } else {
      now.textContent = `You played ${sound.title}`;
    }
    if (statusTimer !== undefined) clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      now.replaceChildren();
      statusTimer = undefined;
    }, STATUS_MS);
  }

  async function press(tile: Tile): Promise<void> {
    const sound = tile.sound;
    flash(tile); // at once, so a first press that still loads its game's code does not look dead
    const ok = await trigger(sound);
    if (!ok) return;
    setStatus(sound);
    const shared = shareOn;
    for (const fn of listeners) {
      try {
        fn(sound, shared);
      } catch (err) {
        console.warn('soundboard: onPlay listener failed', err);
      }
    }
  }

  function colorHex(color: number): string {
    return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
  }

  function refreshShare(): void {
    share.setAttribute('aria-pressed', String(shareOn));
  }

  function applyFilter(): void {
    const q = search.value.trim().toLowerCase();
    const searching = q !== '';
    let shown = 0;
    for (const group of groups.values()) {
      let groupShown = 0;
      for (const tile of group.tiles) {
        const hay = `${tile.sound.title} ${group.name}`.toLowerCase();
        const match = !searching || hay.includes(q);
        tile.button.hidden = !match;
        if (match) groupShown++;
      }
      shown += groupShown;
      group.details.hidden = groupShown === 0;
      group.count.textContent = searching
        ? `${groupShown} / ${group.tiles.length}`
        : `${group.tiles.length}`;
      if (searching) {
        // While searching, open the groups that have hits so no match hides in a closed group.
        if (groupShown > 0) group.details.open = true;
      } else if (query !== '') {
        // Search just cleared: restore the default open state.
        group.details.open = group.defaultOpen;
      }
    }
    query = searching ? q : '';
    empty.hidden = shown > 0;
    empty.textContent = sounds.length === 0 ? 'No sounds yet.' : 'No sounds match.';
    count.textContent = searching
      ? `${shown} / ${plural(sounds.length, 'sound', 'sounds')}`
      : plural(sounds.length, 'sound', 'sounds');
  }

  search.addEventListener('input', applyFilter);
  share.addEventListener('click', () => {
    shareOn = !shareOn;
    saveShare(shareOn);
    refreshShare();
  });

  parent.appendChild(section);
  refreshShare();
  applyFilter();

  return {
    onPlay(fn) {
      listeners.push(fn);
    },
    playRemote(id, who, color) {
      const tile = tiles.get(id);
      if (!tile) return;
      const sound = tile.sound;
      void trigger(sound).then((ok) => {
        if (!ok) return;
        flash(tile);
        setStatus(sound, { name: who, color: colorHex(color) });
      });
    },
  };
}
