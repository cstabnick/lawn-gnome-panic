// The jukebox panel: every song from every game, grouped by game, to play here or download as a WAV.
import { playSong, setMuteKey, stopSong } from '@lawn/music';
import { downloadBlob, renderWav, wavFileName } from './render';
import { DEFAULT_RENDER_SECONDS, JUKEBOX_MUTE_KEY, RENDER_LENGTHS, type JukeboxSong } from './types';

const STYLE_ID = 'mr-jukebox-style';
const STATUS_MS = 3000;

const CSS = `
#mr-jukebox{box-sizing:border-box;width:100%;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom, 0px));background:#2a1f30;border-top:2px solid #3d2f47;color:#f4ecdf;display:flex;flex-direction:column;gap:12px;min-width:0;}
#mr-jukebox [hidden]{display:none !important;}
#mr-jukebox .mr-jb-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;}
#mr-jukebox .mr-jb-title{margin:0;font-size:1.25rem;font-weight:800;}
#mr-jukebox .mr-jb-count{font-size:.85rem;opacity:.7;}
#mr-jukebox .mr-jb-controls{display:flex;flex-wrap:wrap;gap:8px;flex:1 1 260px;justify-content:flex-end;min-width:0;}
#mr-jukebox input[type="search"],#mr-jukebox select{font:inherit;font-size:16px;color:#f4ecdf;background:#1b1420;border:1px solid #5a4a66;border-radius:10px;min-height:44px;padding:8px 10px;box-sizing:border-box;min-width:0;}
#mr-jukebox input[type="search"]{flex:1 1 160px;}
#mr-jukebox .mr-jb-now{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#1b1420;border:2px solid #ffd54f;border-radius:12px;padding:8px 12px;}
#mr-jukebox .mr-jb-now-text{flex:1 1 200px;min-width:0;overflow-wrap:anywhere;font-weight:700;}
#mr-jukebox .mr-jb-empty{font-style:italic;opacity:.6;font-size:.9rem;}
#mr-jukebox .mr-jb-group{background:#1b1420;border:1px solid #3d2f47;border-radius:12px;min-width:0;}
#mr-jukebox .mr-jb-group>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 12px;font-weight:700;touch-action:manipulation;}
#mr-jukebox .mr-jb-group>summary::-webkit-details-marker{display:none;}
#mr-jukebox .mr-jb-group>summary::before{content:'\\25B8';display:inline-block;transition:transform .15s;}
#mr-jukebox .mr-jb-group[open]>summary::before{transform:rotate(90deg);}
#mr-jukebox .mr-jb-gcount{font-size:.8rem;font-weight:400;opacity:.65;}
#mr-jukebox .mr-jb-list{list-style:none;margin:0;padding:0 8px 8px;display:flex;flex-direction:column;gap:6px;}
#mr-jukebox .mr-jb-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;background:#2a1f30;border:2px solid #3d2f47;border-radius:10px;padding:6px 8px;min-width:0;}
#mr-jukebox .mr-jb-row.mr-jb-playing{border-color:#ffd54f;}
#mr-jukebox .mr-jb-info{flex:1 1 180px;min-width:0;display:flex;flex-direction:column;gap:2px;}
#mr-jukebox .mr-jb-name{font-weight:700;overflow-wrap:anywhere;}
#mr-jukebox .mr-jb-note{font-size:.8rem;opacity:.6;overflow-wrap:anywhere;}
#mr-jukebox .mr-jb-status{font-size:.8rem;color:#ffd54f;min-height:0;}
#mr-jukebox .mr-jb-status:empty{display:none;}
#mr-jukebox .mr-jb-actions{display:flex;gap:6px;flex:0 0 auto;}
#mr-jukebox .mr-btn{font:inherit;font-weight:700;font-size:.9rem;min-width:44px;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid #5a4a66;background:#f4ecdf;color:#1b1420;cursor:pointer;touch-action:manipulation;box-sizing:border-box;white-space:nowrap;}
#mr-jukebox .mr-btn.mr-alt{background:transparent;color:#f4ecdf;}
#mr-jukebox .mr-btn:disabled{opacity:.45;cursor:default;}
#mr-jukebox .mr-btn[aria-pressed="true"]{background:#ffd54f;color:#1b1420;}
#mr-jukebox :focus-visible{outline:3px solid #ffd54f;outline-offset:2px;}
`;

interface Row {
  song: JukeboxSong;
  item: HTMLLIElement;
  play: HTMLButtonElement;
  download: HTMLButtonElement;
  status: HTMLElement;
  statusTimer: number | undefined;
}

interface Group {
  name: string;
  details: HTMLDetailsElement;
  count: HTMLElement;
  list: HTMLUListElement;
  rows: Row[];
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

function lengthLabel(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Appends the jukebox to `parent` (the shared #ui element; never restyle #ui itself). */
export function createJukebox(parent: HTMLElement, songs: readonly JukeboxSong[]): void {
  injectStyle();
  try {
    setMuteKey(JUKEBOX_MUTE_KEY);
  } catch {
    // mute storage blocked: the jukebox still plays
  }

  // ---- state -------------------------------------------------------------------------------------------------------
  let playingId: string | null = null;
  let loadingId: string | null = null;
  let renderingId: string | null = null;
  let rendering = false;
  /** Bumped by every stop or new pick, so a slow load that finishes late is ignored. */
  let ticket = 0;
  const rows = new Map<string, Row>();

  // ---- DOM ---------------------------------------------------------------------------------------------------------
  const section = el('section');
  section.id = 'mr-jukebox';
  section.setAttribute('aria-label', 'Jukebox');

  const head = el('div', 'mr-jb-head');
  const title = el('h2', 'mr-jb-title', 'Jukebox');
  const count = el('span', 'mr-jb-count');
  const controls = el('div', 'mr-jb-controls');

  const search = el('input');
  search.type = 'search';
  search.placeholder = 'Search songs';
  search.setAttribute('aria-label', 'Search songs');
  search.autocomplete = 'off';

  const lengthSel = el('select');
  lengthSel.setAttribute('aria-label', 'Download length');
  for (const s of RENDER_LENGTHS) {
    const opt = el('option', undefined, lengthLabel(s));
    opt.value = String(s);
    lengthSel.appendChild(opt);
  }
  lengthSel.value = String(DEFAULT_RENDER_SECONDS);

  controls.append(search, lengthSel);
  head.append(title, count, controls);

  const now = el('div', 'mr-jb-now');
  now.hidden = true;
  const nowText = el('div', 'mr-jb-now-text');
  const nowStop = el('button', 'mr-btn', 'Stop');
  nowStop.type = 'button';
  now.append(nowText, nowStop);

  const empty = el('div', 'mr-jb-empty', 'No songs match.');
  empty.hidden = true;

  const body = el('div');
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.gap = '8px';

  section.append(head, now, empty, body);

  // ---- groups and rows ---------------------------------------------------------------------------------------------
  const groups = new Map<string, Group>();
  for (const song of songs) {
    let group = groups.get(song.game);
    if (!group) {
      const details = el('details', 'mr-jb-group');
      details.open = groups.size === 0;
      const summary = el('summary');
      const name = el('span', undefined, song.gameName);
      const gcount = el('span', 'mr-jb-gcount');
      summary.append(name, gcount);
      const list = el('ul', 'mr-jb-list');
      details.append(summary, list);
      body.appendChild(details);
      group = { name: song.gameName, details, count: gcount, list, rows: [] };
      groups.set(song.game, group);
    }
    const row = makeRow(song);
    group.rows.push(row);
    group.list.appendChild(row.item);
    rows.set(song.id, row);
  }
  count.textContent = `${plural(songs.length, 'song', 'songs')} from ${plural(groups.size, 'game', 'games')}`;

  function makeRow(song: JukeboxSong): Row {
    const item = el('li', 'mr-jb-row');
    const info = el('div', 'mr-jb-info');
    const name = el('span', 'mr-jb-name', song.title);
    const status = el('span', 'mr-jb-status');
    status.setAttribute('role', 'status');
    info.append(name);
    if (song.note) info.append(el('span', 'mr-jb-note', song.note));
    info.append(status);

    const actions = el('div', 'mr-jb-actions');
    const play = el('button', 'mr-btn', 'Play');
    play.type = 'button';
    play.setAttribute('aria-label', `Play ${song.title} (${song.gameName})`);
    const download = el('button', 'mr-btn mr-alt', 'Download');
    download.type = 'button';
    download.setAttribute('aria-label', `Download ${song.title} (${song.gameName}) as WAV`);
    actions.append(play, download);
    item.append(info, actions);

    const row: Row = { song, item, play, download, status, statusTimer: undefined };
    play.addEventListener('click', () => void togglePlay(row));
    download.addEventListener('click', () => void downloadSong(row));
    return row;
  }

  // ---- behaviour ---------------------------------------------------------------------------------------------------
  function setStatus(row: Row, text: string): void {
    row.status.textContent = text;
    if (row.statusTimer !== undefined) clearTimeout(row.statusTimer);
    row.statusTimer = window.setTimeout(() => {
      row.status.textContent = '';
      row.statusTimer = undefined;
    }, STATUS_MS);
  }

  /** Brings every row, the now-playing bar and the buttons in line with the state. */
  function refresh(): void {
    for (const row of rows.values()) {
      const id = row.song.id;
      const isPlaying = id === playingId;
      const isLoading = id === loadingId;
      row.item.classList.toggle('mr-jb-playing', isPlaying);
      row.play.textContent = isPlaying ? 'Stop' : isLoading ? 'Loading' : 'Play';
      row.play.setAttribute('aria-pressed', String(isPlaying));
      row.play.disabled = rendering;
      row.download.disabled = rendering;
      row.download.textContent =
        rendering && renderingId === id ? `Rendering... ${lengthLabel(Number(lengthSel.value))}` : 'Download';
    }
    const playing = playingId ? rows.get(playingId) : undefined;
    now.hidden = !playing;
    if (playing) nowText.textContent = `Now playing: ${playing.song.title} (${playing.song.gameName})`;
  }

  /** Stops live playback and invalidates any pending load. */
  function stopPlayback(): void {
    ticket++;
    playingId = null;
    loadingId = null;
    try {
      stopSong();
    } catch {
      // music must never break the page
    }
    refresh();
  }

  async function togglePlay(row: Row): Promise<void> {
    if (rendering) return;
    const id = row.song.id;
    if (playingId === id || loadingId === id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const my = ticket;
    loadingId = id;
    refresh();
    try {
      const build = await row.song.load();
      if (my !== ticket) return;
      playSong(build);
      loadingId = null;
      playingId = id;
      refresh();
    } catch (err) {
      console.warn('jukebox: play failed', err);
      if (my !== ticket) return;
      stopPlayback();
      setStatus(row, 'Could not play');
    }
  }

  async function downloadSong(row: Row): Promise<void> {
    if (rendering) return;
    stopPlayback();
    rendering = true;
    renderingId = row.song.id;
    refresh();
    try {
      const seconds = Number(lengthSel.value);
      const blob = await renderWav(await row.song.load(), seconds);
      downloadBlob(blob, wavFileName(row.song.gameName, row.song.title));
    } catch (err) {
      console.warn('jukebox: render failed', err);
      setStatus(row, 'Could not render');
    } finally {
      rendering = false;
      renderingId = null;
      refresh();
    }
  }

  function applyFilter(): void {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const group of groups.values()) {
      let groupShown = 0;
      for (const row of group.rows) {
        const hay = `${row.song.title} ${row.song.note ?? ''} ${row.song.gameName}`.toLowerCase();
        const match = q === '' || hay.includes(q);
        row.item.hidden = !match;
        if (match) groupShown++;
      }
      shown += groupShown;
      group.details.hidden = groupShown === 0;
      group.count.textContent = `${groupShown} / ${group.rows.length}`;
      // While searching, open the groups that have hits so a match is never hidden in a closed group.
      if (q !== '' && groupShown > 0) group.details.open = true;
    }
    empty.hidden = shown > 0;
    empty.textContent = songs.length === 0 ? 'No songs yet.' : 'No songs match.';
  }

  search.addEventListener('input', applyFilter);
  nowStop.addEventListener('click', () => stopPlayback());

  parent.appendChild(section);
  applyFilter();
  refresh();
}
