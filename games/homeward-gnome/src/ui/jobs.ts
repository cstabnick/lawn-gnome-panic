// The job board, the stall, the active-job card and the delivery grade card (E1-areas.md U7). Reads the rules;
// acts only through u.actions and u.panels.
import { prefabIconElement } from '@lawn/prefabs';
import { DAY_LEN, DUSK_START, ITEMS, JOBS, PRICES, TRUST } from '../config';
import type { DeliveryReport } from '../events';
import { priceOf, stallKinds } from '../rules/economy';
import { availableJobs } from '../rules/jobs';
import { GNOME_NAMES, SETTLEMENTS } from '../world/locations';
import type { Grade, ItemKind, JobId, SettlementId } from '../types';
import type { PanelId, UiCtx, UiSystem } from './types';

/** Seconds the grade card stays up without a tap. */
const GRADE_SHOW_S = 4;
/** How often the job card text refreshes (s). */
const REFRESH_S = 0.25;
/** Emoji used only when a cargo item has no prefab icon. */
const ITEM_EMOJI: Record<ItemKind, string> = {
  seedSack: '🌱', plank: '🪵', letter: '✉️', mailBundle: '📦', clayJar: '🏺', vaneCasting: '🧭', weatherNotes: '📝',
  postSack: '👝', rope: '🪢', peg: '📌', stone: '🪨', twig: '🌿', seedCake: '🍰', lantern: '🏮',
};
const OILCLOTH_EMOJI = '🧥';
const GRADE_TITLE: Record<Grade, string> = { hatOff: 'Hat off!', manyThanks: 'Many thanks', thanks: 'Thanks' };
const FLAG_LABEL = { keepDry: 'Keep dry', fragile: 'Fragile', heavy: 'Heavy' } as const;

const CSS = `
#hg-jobs, #hg-stall, #hg-grade, #hg-jobcard { font: 15px/1.3 system-ui, sans-serif; color: #f4efe0; box-sizing: border-box; }
#hg-jobs[hidden], #hg-stall[hidden], #hg-grade[hidden], #hg-jobcard[hidden] { display: none; }
#hg-jobs, #hg-stall {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; max-height: 42vh; overflow-y: auto; touch-action: pan-y;
  padding: 10px calc(env(safe-area-inset-right) + 12px) calc(env(safe-area-inset-bottom) + 10px) calc(env(safe-area-inset-left) + 12px);
  background: #1e2612; border-radius: 14px 14px 0 0; pointer-events: auto;
}
@media (orientation: landscape) { #hg-jobs, #hg-stall { max-height: 60vh; } }
#hg-jobs .hg-head, #hg-stall .hg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-weight: 700; margin-bottom: 8px; }
#hg-jobs .hg-btn, #hg-stall .hg-btn {
  min-height: 44px; min-width: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: #5d8a3a; color: #fff;
  font: inherit; font-weight: 700; touch-action: manipulation;
}
#hg-jobs .hg-btn.hg-x, #hg-stall .hg-btn.hg-x { background: #3a4a30; }
#hg-jobs .hg-card, #hg-stall .hg-row {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: rgba(255, 255, 255, 0.07);
  border-radius: 12px; padding: 8px 10px; margin-bottom: 8px;
}
#hg-jobs .hg-card { flex-direction: column; align-items: stretch; }
#hg-jobs .hg-jtitle, #hg-jobcard .hg-jtitle { font-weight: 700; }
#hg-jobs .hg-jline, #hg-jobs .hg-jflags, #hg-stall .hg-sprice, #hg-jobcard .hg-jline, #hg-jobcard .hg-jtime { font-size: 13px; opacity: 0.85; }
#hg-jobs .hg-chip, #hg-jobcard .hg-chip { display: inline-flex; align-items: center; gap: 4px; margin-right: 10px; }
#hg-stall .hg-stext { flex: 1; min-width: 120px; }
#hg-jobs .hg-empty, #hg-stall .hg-empty, #hg-jobs .hg-note, #hg-stall .hg-note { margin: 6px 0; }
#hg-jobs .hg-note, #hg-stall .hg-note { color: #ffd27a; font-weight: 600; }
#hg-jobcard {
  position: fixed; left: calc(env(safe-area-inset-left) + 8px); top: calc(env(safe-area-inset-top) + 124px); width: 220px;
  max-width: calc(100vw - 16px); z-index: 20; pointer-events: none; padding: 6px 8px; border-radius: 10px;
  background: rgba(20, 24, 16, 0.72);
}
@media (orientation: landscape) {
  #hg-jobcard { top: calc(env(safe-area-inset-top) + 60px); left: calc(env(safe-area-inset-left) + 16px); width: 200px; }
}
#hg-grade {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(320px, 90vw); max-height: 80vh;
  overflow: hidden; z-index: 65; padding: 16px; border-radius: 16px; background: rgba(24, 30, 18, 0.95);
  text-align: center; pointer-events: auto; touch-action: manipulation;
}
#hg-grade .hg-gtitle { font-size: 26px; font-weight: 800; }
#hg-grade .hg-gsub, #hg-grade .hg-gtap { font-size: 13px; opacity: 0.8; }
#hg-grade .hg-grow { display: flex; justify-content: space-between; gap: 10px; padding: 3px 0; text-align: left; }
#hg-grade .hg-gval { font-weight: 700; }
#hg-grade .hg-star { color: #4a4a3a; font-size: 22px; }
#hg-grade .hg-star.hg-on { color: #f2c14e; }
#hg-grade .hg-joined { color: #9fd77e; font-weight: 700; margin-top: 8px; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(label: string, cls: string, onTap: () => void): HTMLButtonElement {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', onTap);
  return b;
}

function mmss(seconds: number): string {
  const t = Math.max(0, Math.round(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function parText(par: number | 'dusk'): string {
  return par === 'dusk' ? 'before dusk' : `${Math.round(par / 60)} min`;
}

function itemIcon(kind: ItemKind, px: number): HTMLElement {
  return prefabIconElement(ITEMS[kind].prefab, ITEM_EMOJI[kind], px);
}

function cargoRow(id: JobId): HTMLElement {
  const row = el('div', 'hg-chips');
  for (const c of JOBS[id].cargo) {
    const chip = el('span', 'hg-chip');
    chip.append(itemIcon(c.kind, 28), el('span', '', `×${c.count} ${ITEMS[c.kind].label}`));
    row.append(chip);
  }
  return row;
}

function cargoKg(id: JobId): number {
  return JOBS[id].cargo.reduce((n, c) => n + c.count * ITEMS[c.kind].mass, 0);
}

/** Time left on the active job against its par (or until dusk for 'dusk' jobs). */
function timeLeftText(u: UiCtx, id: JobId): string {
  const w = u.sim.world;
  const j = JOBS[id];
  if (j.par === 'dusk') {
    if (w.day !== w.jobs.takenDay || w.clock > DUSK_START) return 'Past dusk';
    return `${mmss(DUSK_START - w.clock)} to dusk`;
  }
  const elapsed = (w.day - w.jobs.takenDay) * DAY_LEN + w.clock - w.jobs.takenAt;
  const left = j.par - elapsed;
  return left >= 0 ? `${mmss(left)} left (par ${mmss(j.par)})` : `${mmss(-left)} over par`;
}

function panelHeader(u: UiCtx, title: string, extra: string): HTMLElement {
  const head = el('div', 'hg-head');
  const left = el('span', '', title);
  if (extra) left.append(el('span', '', `  ${extra}`));
  head.append(left, button('×', 'hg-btn hg-x', () => u.panels.close()));
  head.lastElementChild!.setAttribute('aria-label', 'Close');
  return head;
}

function gradeRow(k: string, v: string): HTMLElement {
  const r = el('div', 'hg-grow');
  r.append(el('span', '', k), el('span', 'hg-gval', v));
  return r;
}

export function createJobsUi(u: UiCtx): UiSystem {
  const style = el('style');
  style.textContent = CSS;
  u.root.append(style);

  const jobsBox = el('div');
  jobsBox.id = 'hg-jobs';
  jobsBox.hidden = true;
  const stallBox = el('div');
  stallBox.id = 'hg-stall';
  stallBox.hidden = true;
  const card = el('div');
  card.id = 'hg-jobcard';
  card.hidden = true;
  const grade = el('div');
  grade.id = 'hg-grade';
  grade.hidden = true;
  u.root.append(jobsBox, stallBox, card, grade);

  let openAt: SettlementId = 'pothouse';
  let note = '';
  let renderedAcorns = -1;
  let timer = 0;
  let gradeLeft = 0;
  let shownJob: JobId | null = null;
  let cardTime: HTMLElement | null = null;
  let prevTrust: Record<SettlementId, number> = { ...u.sim.world.trust };

  function noteEl(): HTMLElement {
    const n = el('p', 'hg-note', note);
    n.setAttribute('role', 'status');
    return n;
  }

  function jobCard(id: JobId): HTMLElement {
    const j = JOBS[id];
    const c = el('div', 'hg-card');
    c.append(el('div', 'hg-jtitle', j.title));
    c.append(el('div', 'hg-jline', `To ${GNOME_NAMES[j.receiver]} at ${SETTLEMENTS[j.to].name}`));
    c.append(cargoRow(id));
    c.append(el('div', 'hg-jline', `${cargoKg(id).toFixed(1)} kg · par ${parText(j.par)} · pay 🌰 ${j.base}`));
    if (j.flags.length) c.append(el('div', 'hg-jflags', j.flags.map((f) => FLAG_LABEL[f]).join(' · ')));
    c.append(button('Take', 'hg-btn', () => {
      const r = u.actions.takeJob(id);
      if (r === null) u.panels.close();
      else {
        note = r;
        renderJobs(openAt);
      }
    }));
    return c;
  }

  function renderJobs(at: SettlementId): void {
    openAt = at;
    jobsBox.replaceChildren(panelHeader(u, `${SETTLEMENTS[at].name} job board`, ''));
    const ids = availableJobs(u.sim.world).filter((id) => JOBS[id].from === at);
    if (ids.length === 0) jobsBox.append(el('p', 'hg-empty', 'No deliveries from here right now.'));
    for (const id of ids) jobsBox.append(jobCard(id));
    jobsBox.append(noteEl());
  }

  function stallRow(kind: ItemKind | 'oilcloth'): HTMLElement {
    const row = el('div', 'hg-row');
    const isOil = kind === 'oilcloth';
    const icon = isOil ? prefabIconElement(undefined, OILCLOTH_EMOJI, 40) : itemIcon(kind as ItemKind, 40);
    const label = isOil ? 'Oilcloth sheet' : ITEMS[kind as ItemKind].label;
    const count = isOil ? '' : ` ×${PRICES[kind as ItemKind]?.count ?? 1}`;
    const text = el('div', 'hg-stext', `${label}${count}`);
    text.append(el('div', 'hg-sprice', `🌰 ${priceOf(kind)}`));
    row.append(icon, text, button('Buy', 'hg-btn', () => {
      const r = u.actions.buy(kind);
      note = r ?? `Bought ${label}`;
      renderStall(openAt);
    }));
    return row;
  }

  function renderStall(at: SettlementId): void {
    openAt = at;
    renderedAcorns = u.actions.acorns();
    stallBox.replaceChildren(panelHeader(u, `${SETTLEMENTS[at].name} stall`, `🌰 ${renderedAcorns}`));
    const kinds = stallKinds(u.sim.world, at);
    if (kinds.length === 0) stallBox.append(el('p', 'hg-empty', `Opens at Trust ${TRUST.stall}.`));
    for (const k of kinds) stallBox.append(stallRow(k));
    stallBox.append(noteEl());
  }

  function renderCard(): void {
    const w = u.sim.world;
    const id = w.jobs.active;
    if (id === null) {
      card.hidden = true;
      shownJob = null;
      cardTime = null;
      return;
    }
    card.hidden = false;
    if (shownJob !== id) {
      shownJob = id;
      const j = JOBS[id];
      cardTime = el('div', 'hg-jtime');
      card.replaceChildren(
        el('div', 'hg-jtitle', j.title),
        cargoRow(id),
        el('div', 'hg-jline', `To ${GNOME_NAMES[j.receiver]}, ${SETTLEMENTS[j.to].name}`),
        cardTime,
      );
    }
    if (cardTime) cardTime.textContent = timeLeftText(u, id);
  }

  function showGrade(r: DeliveryReport): void {
    const j = JOBS[r.jobId];
    const joined = !r.lostReturn && (prevTrust[j.to] ?? 0) < TRUST.lit && r.trust >= TRUST.lit;
    const stars = el('div', 'hg-stars');
    for (let i = 1; i <= TRUST.max; i++) stars.append(el('span', i <= r.trust ? 'hg-star hg-on' : 'hg-star', '★'));
    const time = j.par === 'dusk'
      ? (r.late ? 'After dusk' : 'Before dusk')
      : `${mmss(r.ms / 1000)} of ${mmss(j.par)} par${r.late ? ' (late)' : ''}`;
    const kids: HTMLElement[] = [
      el('div', 'hg-gtitle', GRADE_TITLE[r.grade]),
      el('div', 'hg-gsub', r.lostReturn ? `${j.title} · lost parcel returned` : j.title),
      gradeRow('Condition', `${Math.round(r.condition * 100)}%`),
      gradeRow('Time', time),
      gradeRow('Acorns', `+${r.acorns} 🌰`),
      el('div', 'hg-gsub', 'Trust'),
      stars,
    ];
    if (joined) kids.push(el('div', 'hg-joined', 'Joined the Post'));
    kids.push(el('div', 'hg-gtap', 'Tap to close'));
    grade.replaceChildren(...kids);
    grade.hidden = false;
    gradeLeft = GRADE_SHOW_S;
  }

  grade.addEventListener('click', () => {
    grade.hidden = true;
    gradeLeft = 0;
  });

  u.panels.onChange((p: PanelId | null, arg: unknown) => {
    jobsBox.hidden = p !== 'jobs';
    stallBox.hidden = p !== 'stall';
    if (p !== 'jobs' && p !== 'stall') return;
    note = '';
    const at = typeof arg === 'string' ? (arg as SettlementId) : openAt;
    if (p === 'jobs') renderJobs(at);
    else renderStall(at);
  });

  u.bus.on('openPanel', (p) => {
    if (p.panel === 'jobs') u.panels.open('jobs', p.at);
    else u.panels.open('stall', p.at);
  });

  u.bus.on('delivered', (r) => showGrade(r));

  renderCard();

  return {
    update(dt: number) {
      if (gradeLeft > 0) {
        gradeLeft -= dt;
        if (gradeLeft <= 0) grade.hidden = true;
      }
      timer += dt;
      if (timer >= REFRESH_S) {
        timer = 0;
        renderCard();
        if (u.panels.current() === 'stall' && u.actions.acorns() !== renderedAcorns) renderStall(openAt);
      }
      // Trust changes only on delivery, so this is the pre-delivery value when 'delivered' fires.
      prevTrust = { ...u.sim.world.trust };
    },
  };
}
