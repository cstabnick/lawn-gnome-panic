// Race results: the ordinal and clock text, the race HUD, and the finish and fail outcomes. moved verbatim from
// objectivesRace.ts (epic 8).
import { injectStyle } from '../../core/dom';
import { checkpoints } from './laps';
import { fieldSize, place } from './field';
import { GO_TEXT, LAMP_STEP, PODIUM_AFTER, RESULT_HOLD, type RaceRunState } from './state';

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st ... */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

const HUD_CSS = `
#gta-race-hud { position: absolute; top: calc(env(safe-area-inset-top) + 100px); left: 50%; transform: translateX(-50%);
  pointer-events: none; max-width: 92vw; text-align: center; color: #fff; font: 700 15px/1.2 system-ui, sans-serif; z-index: 5; }
@media (max-width: 700px) { #gta-race-hud { top: calc(env(safe-area-inset-top) + 240px); } }
#gta-race-hud .pill { display: inline-block; background: rgba(20, 22, 18, 0.72); border-radius: 999px; padding: 6px 14px; white-space: nowrap; }
#gta-race-hud .lights { display: flex; gap: 10px; justify-content: center; margin-top: 4px; }
#gta-race-hud .lamp { width: 26px; height: 26px; border-radius: 50%; background: #3a1414; border: 2px solid #5a1f1f; }
#gta-race-hud .lamp.on { background: #ff2a2a; border-color: #ffb3b3; box-shadow: 0 0 12px #ff2a2a; }
#gta-race-hud .go { color: #3cff6e; font-size: 30px; font-weight: 900; text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6); }
`;

function ensureHudCss(): void {
  injectStyle('gta-race-hud-css', HUD_CSS);
}

/** The race HUD element, appended to #ui (hidden until the race shows it). */
export function makeHud(): HTMLDivElement {
  ensureHudCss();
  const hud = document.createElement('div');
  hud.id = 'gta-race-hud';
  hud.style.display = 'none';
  (document.getElementById('ui') ?? document.body).appendChild(hud);
  return hud;
}

export function clock(t: number): string {
  const s = (t % 60).toFixed(1).padStart(4, '0');
  return `${Math.floor(t / 60)}:${s}`;
}

export function need(s: RaceRunState): string {
  return s.obj.mustPlace === 1 ? 'the win' : `a top ${s.obj.mustPlace}`;
}

export function failRace(s: RaceRunState, msg: string): void {
  s.say(msg);
  s.phase = 'finished';
  s.failAt = s.raceTime + RESULT_HOLD;
}

export function finishPlayer(s: RaceRunState): void {
  const { p } = place(s);
  s.opts.onEvent?.({ type: 'finish', t: s.raceTime, place: p, of: fieldSize(s) });
  if (s.opts.anyPlace || p <= s.obj.mustPlace) {
    s.deps.hud.banner(`${ordinal(p)} PLACE!`);
    s.deps.play('steal');
    if (!s.opts.anyPlace || p === 1) s.deps.fx?.confetti(s.mine.x, s.mine.y + 1, s.mine.z);
    const gold = s.obj.timeAchievement;
    if (gold && s.raceTime < gold.seconds) {
      s.deps.unlock(gold.id);
      s.deps.hud.toast(`Gold time! ${clock(s.raceTime)}`);
    }
    // A cool-down roll past the crowd, then (on the Speedway) the podium scene (cutscene/scenes/speedway.ts); the quest
    // completes after it.
    s.phase = 'won';
    s.wonAt = s.raceTime + PODIUM_AFTER;
  } else {
    failRace(s, `Finished ${ordinal(p)}. You need ${need(s)} — back to the grid!`);
  }
}

export function drawHud(s: RaceRunState): void {
  const hud = s.hud;
  if (s.phase === 'travel' || s.phase === 'done') {
    hud.style.display = 'none';
    return;
  }
  hud.style.display = '';
  let html = '';
  if (s.phase === 'countdown') {
    const lit = Math.min(5, Math.floor(s.cdT / LAMP_STEP) + 1);
    let dots = '';
    for (let k = 0; k < 5; k++) dots += `<span class="lamp${k < lit ? ' on' : ''}"></span>`;
    html = `<div class="lights">${dots}</div>`;
  } else {
    if (s.raceTime < GO_TEXT) html += '<div class="go">GO!</div>';
    const { p } = place(s);
    const pos = s.opts.pill?.() ?? `POS ${p}/${fieldSize(s)}`;
    if (s.closed) {
      const lap = Math.min(s.obj.laps, s.tracker.laps + 1);
      html += `<div class="pill">${pos}&nbsp; LAP ${lap}/${s.obj.laps}&nbsp; ${clock(s.raceTime)}</div>`;
    } else {
      html += `<div class="pill">${pos}&nbsp; CP ${checkpoints(s)}/${s.cpTotal}&nbsp; ${clock(s.raceTime)}</div>`;
    }
  }
  if (html !== s.hudKey) {
    s.hudKey = html;
    hud.innerHTML = html;
  }
}
