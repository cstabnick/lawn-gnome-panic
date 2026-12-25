// The HUD's status readouts, one function per panel. The HUD's set() calls them in this order every frame; each writes
// the DOM only when its value changed. Moved verbatim from hud.ts `set` and its helpers (epic 5, 5D).
import { prefabIconElement } from '@lawn/prefabs';
import { GUNS } from '../config';
import { GunKind, HudState } from '../types';
import { activityHidesGun, currentTouchActivity } from '../engine/activityMode';
import { el } from '../core/dom';
import { controlsFor, esc } from '../ui/glyphs';
import { currentGlyphSet } from '../ui/inputSource';
import { drawMeter, pipsSvg } from './faces';
import { clamp01, dryColor, evadeLabel, regionCardText } from './hudText';

const BIOME_SHOW_MS = 3000;
/** D38: how long Kiln-Debt shows after it changes, and the stunt count after a landing, ms. */
const DEBT_SHOW_MS = 4000;
const STUNTS_SHOW_MS = 5000;
/** G7#22: how long a vehicle's name pill shows after you get in, ms. */
const VEHICLE_NAME_MS = 3000;
const VHINT_IDS = new Set<string>([
  'move', 'fire', 'boost', 'handbrake', 'horn', 'banger', 'radio', 'climb', 'descend', 'interact',
]);

/** The per-frame values last written to the DOM, so each panel writes only on change. */
export interface LastState {
  heat?: number; health?: number; ammo?: number; mag?: number; reloading?: boolean; gun?: string;
  vehicle?: string | null; cracked?: number; acorns?: number; debt?: number; prompt?: string | null; online?: string | null;
  altitude?: number | null; speed?: number | null; chute?: boolean; biome?: string; district?: string | null;
  timeLabel?: string; boost?: number | null; buff?: string | null; stunts?: string;
  evadeText?: string | null; evadeFill?: number;
}

/** The elements the panels write to. */
export interface StatusEls {
  evadeEl: HTMLElement;
  evadeLabelEl: HTMLElement;
  evadeFill: HTMLElement;
  wantedRow: HTMLElement;
  wantedEl: HTMLElement;
  pipsEl: HTMLElement;
  hoaEl: HTMLElement;
  lifeEl: HTMLElement;
  clayFill: HTMLElement;
  ammoEl: HTMLElement;
  reloadEl: HTMLElement;
  gunIcon: HTMLElement;
  gunName: HTMLElement;
  acornsEl: HTMLElement;
  debtEl: HTMLElement;
  crackedEl: HTMLElement;
  vehicleEl: HTMLElement;
  vhintEl: HTMLElement;
  promptEl: HTMLElement;
  promptText: HTMLElement;
  online: HTMLElement;
  flightEl: HTMLElement;
  altEl: HTMLElement;
  spdEl: HTMLElement;
  chuteEl: HTMLElement;
  biomeEl: HTMLElement;
  timeEl: HTMLElement;
  stuntsEl: HTMLElement;
  buffEl: HTMLElement;
  boostWrap: HTMLElement;
  boostFill: HTMLElement;
  cross: HTMLElement;
}

export interface StatusPanel {
  /** Clay's face and bar, the Hat Watch and its pips, the evade line. */
  status(s: HudState): void;
  /** The gun, its ammo, and the reload. */
  gun(s: HudState): void;
  /** Top left: acorns, Kiln-Debt, Cracked. */
  stats(s: HudState): void;
  /** The vehicle's name pill and the first-ride control hint. */
  vehicle(s: HudState): void;
  /** The prompt pill and the online line. */
  promptOnline(s: HudState): void;
  /** The flight readout. */
  flight(s: HudState): void;
  /** The region card (once the loading screen is gone). */
  biome(s: HudState): void;
  /** Top left, again: the clock, stunts and the buff. */
  timers(s: HudState): void;
  /** The boost bar. */
  boost(s: HudState): void;
  /** The crosshair (gone while the gun is put away). */
  crosshair(): void;
  /** Kiln-Debt stays on while the objective is about it (set when the objective changes). */
  setObjectiveDebt(v: boolean): void;
}

/** The loading screen (loading/loader.ts) is still up or fading. */
export const loading = (): boolean => document.getElementById('gta-loader') !== null;

export function createStatusPanel(e: StatusEls, last: LastState): StatusPanel {
  // ---- Gun icon --------------------------------------------------------------------------------------------------------
  let gunShown: string | null = null;
  function setGun(name: string) {
    if (name === gunShown) return;
    gunShown = name;
    const kind = (Object.keys(GUNS) as GunKind[]).find((k) => GUNS[k].name === name);
    let node: HTMLElement | null = null;
    try {
      node = prefabIconElement(kind ? GUNS[kind].prefab : undefined, '🔫', 40);
    } catch {
      node = null;
    }
    if (!node) {
      node = el('span', undefined, '🔫');
    }
    e.gunIcon.replaceChildren(node);
    e.gunName.textContent = name;
  }

  // ---- Biome label -----------------------------------------------------------------------------------------------------
  let biomeTimer = 0;
  function showBiome(name: string) {
    e.biomeEl.textContent = name;
    e.biomeEl.classList.add('show');
    clearTimeout(biomeTimer);
    biomeTimer = window.setTimeout(() => e.biomeEl.classList.remove('show'), BIOME_SHOW_MS);
  }
  let pendingCard: string | null = null;

  // D38: the stats card's timed lines.
  let debtUntil = 0;
  let debtShown = false;
  let objectiveIsDebt = false;
  let crackedShown = false;
  let stuntsUntil = 0;
  let stuntsShown = false;
  let lastLifeLevel = -1;
  let vehicleTimer = 0;
  let crossHidden = false;

  // The vehicle hint: the controls of a car or aircraft, shown for 6 s when the player enters one (keyboard / pad only),
  // at most twice per mode per session.
  let lastMode: 'foot' | 'drive' | 'fly' = 'foot';
  const vhintShows: Record<'drive' | 'fly', number> = { drive: 0, fly: 0 };
  let vhintTimer = 0;
  function showVehicleHint(mode: 'drive' | 'fly') {
    const device = currentGlyphSet();
    if (device === 'touch' || vhintShows[mode] >= 2) return;
    const items = controlsFor(device, mode).filter((r) => VHINT_IDS.has(r.id) && r.html !== '');
    if (items.length === 0) return;
    vhintShows[mode]++;
    e.vhintEl.innerHTML = items.map((r) => `${r.html} ${esc(r.label)}`).join(' · ');
    e.vhintEl.style.display = '';
    clearTimeout(vhintTimer);
    vhintTimer = window.setTimeout(() => {
      e.vhintEl.style.display = 'none';
    }, 6000);
  }

  return {
    status(s: HudState) {
      {
        const text = s.search ? evadeLabel(s.search) : null;
        if (text !== last.evadeText) {
          last.evadeText = text;
          e.evadeEl.classList.toggle('on', text !== null);
          e.evadeLabelEl.textContent = text ?? '';
        }
        const fill = s.search ? Math.round(clamp01(s.search.evade) * 100) : 0;
        if (fill !== last.evadeFill) {
          last.evadeFill = fill;
          e.evadeFill.style.width = `${fill}%`;
        }
      }
      if (s.heat !== last.heat) {
        last.heat = s.heat;
        const isHoa = s.heat >= 4;
        const tier = isHoa ? 4 : Math.min(3, Math.max(0, Math.floor(s.heat)));
        const color = isHoa ? '#d4af37' : tier >= 3 ? '#ff5a4d' : '#2f55d4';
        // The Hat Watch row shows only under the watch (G9#16): the cop's face and the hat pips, GTA's stars.
        e.wantedRow.classList.toggle('on', s.heat > 0);
        if (s.heat > 0) {
          drawMeter(e.wantedEl, 'wanted', tier, color);
          e.pipsEl.innerHTML = pipsSvg(s.heat);
        }
        e.pipsEl.classList.toggle('hot', s.heat >= 1);
        e.wantedEl.classList.toggle('hoa', isHoa);
        e.hoaEl.classList.toggle('on', isHoa);
      }
      if (s.health !== last.health) {
        last.health = s.health;
        const v = clamp01(s.health);
        // Clay's stage counts up from crumbled to smug; the 3D face's damage level counts the other way.
        const level = 4 - Math.min(4, Math.floor(v * 5));
        if (level !== lastLifeLevel) {
          lastLifeLevel = level;
          drawMeter(e.lifeEl, 'life', level, dryColor(v));
        }
        e.clayFill.style.width = `${Math.round(v * 100)}%`;
        e.clayFill.style.backgroundColor = dryColor(v);
      }
    },

    gun(s: HudState) {
      if (s.ammo !== last.ammo || s.mag !== last.mag) {
        last.ammo = s.ammo;
        last.mag = s.mag;
        e.ammoEl.textContent = `${s.ammo} / ${s.mag}`;
      }
      if (s.reloading !== last.reloading) {
        last.reloading = s.reloading;
        e.reloadEl.classList.toggle('on', s.reloading);
      }
      if (s.gun !== last.gun) {
        last.gun = s.gun;
        setGun(s.gun);
      }
    },

    stats(s: HudState) {
      if (s.acorns !== last.acorns) {
        last.acorns = s.acorns;
        if (s.acorns === undefined) {
          e.acornsEl.style.display = 'none';
        } else {
          e.acornsEl.style.display = '';
          e.acornsEl.textContent = `🌰 ${s.acorns.toLocaleString()}`;
        }
      }
      // D38: Kiln-Debt shows for 4 s after it changes (the Ledger always shows it) and while the objective is about it.
      const now = performance.now();
      if (s.debt !== last.debt) {
        if (last.debt !== undefined && s.debt !== undefined) debtUntil = now + DEBT_SHOW_MS;
        last.debt = s.debt;
        if (s.debt !== undefined && s.debt > 0) e.debtEl.textContent = `Kiln-Debt: ${s.debt.toLocaleString()}`;
      }
      const debtOn = s.debt !== undefined && s.debt > 0 && (now < debtUntil || objectiveIsDebt);
      if (debtOn !== debtShown) {
        debtShown = debtOn;
        e.debtEl.style.display = debtOn ? '' : 'none';
      }
      // "Cracked" only while the Hat Watch is on you.
      if (s.cracked !== last.cracked) {
        last.cracked = s.cracked;
        e.crackedEl.textContent = `Cracked: ${s.cracked}`;
      }
      const crackedOn = s.heat > 0;
      if (crackedOn !== crackedShown) {
        crackedShown = crackedOn;
        e.crackedEl.style.display = crackedOn ? '' : 'none';
      }
    },

    vehicle(s: HudState) {
      if (s.vehicle !== last.vehicle) {
        last.vehicle = s.vehicle;
        e.vehicleEl.style.display = s.vehicle === null ? 'none' : '';
        e.vehicleEl.textContent = s.vehicle ?? '';
        // The name shows as you get in, then fades so it never sits on a small vehicle (G7#22).
        e.vehicleEl.classList.remove('gone');
        clearTimeout(vehicleTimer);
        if (s.vehicle !== null) vehicleTimer = window.setTimeout(() => e.vehicleEl.classList.add('gone'), VEHICLE_NAME_MS);
      }
      // Entering a car or aircraft (only changes call into this; nothing runs on other frames).
      const mode: 'foot' | 'drive' | 'fly' = s.altitude !== null ? 'fly' : s.vehicle !== null ? 'drive' : 'foot';
      if (mode !== lastMode) {
        lastMode = mode;
        if (mode !== 'foot') showVehicleHint(mode);
      }
    },

    promptOnline(s: HudState) {
      if (s.prompt !== last.prompt) {
        last.prompt = s.prompt;
        e.promptEl.style.display = s.prompt === null ? 'none' : '';
        e.promptText.textContent = s.prompt ?? '';
      }
      if (s.online !== last.online) {
        last.online = s.online;
        e.online.style.display = s.online === null ? 'none' : '';
        e.online.textContent = s.online ?? '';
      }
    },

    flight(s: HudState) {
      // Flight panel: only while altitude is known (flying or falling).
      const alt = s.altitude === null ? null : Math.round(s.altitude);
      if (alt !== last.altitude) {
        last.altitude = alt;
        e.flightEl.style.display = alt === null ? 'none' : '';
        e.altEl.textContent = alt === null ? '' : `ALT ${alt} m`;
      }
      const spd = s.speed === null ? null : Math.round(s.speed);
      if (spd !== last.speed) {
        last.speed = spd;
        e.spdEl.style.display = spd === null ? 'none' : '';
        e.spdEl.textContent = spd === null ? '' : `SPD ${spd}`;
      }
      if (s.chute !== last.chute) {
        last.chute = s.chute;
        e.chuteEl.style.display = s.chute ? '' : 'none';
      }
    },

    biome(s: HudState) {
      // The region card waits for the loading screen to finish fading (G9#31), and names the biome once.
      if (s.biome !== last.biome || s.district !== last.district) {
        last.biome = s.biome;
        last.district = s.district;
        pendingCard = regionCardText(s.biome, s.district);
      }
      if (pendingCard !== null && !loading()) {
        showBiome(pendingCard);
        pendingCard = null;
      }
    },

    timers(s: HudState) {
      if (s.timeLabel !== last.timeLabel) {
        last.timeLabel = s.timeLabel;
        e.timeEl.textContent = s.timeLabel ?? '';
      }
      // D38: stunts show for 5 s after one lands.
      const now = performance.now();
      const stuntText = s.stunts ? `Stunts: ${s.stunts.done}/${s.stunts.total}` : '';
      if (stuntText !== last.stunts) {
        if (last.stunts !== undefined && stuntText !== '') stuntsUntil = now + STUNTS_SHOW_MS;
        last.stunts = stuntText;
        e.stuntsEl.textContent = stuntText;
      }
      const stuntsOn = stuntText !== '' && now < stuntsUntil;
      if (stuntsOn !== stuntsShown) {
        stuntsShown = stuntsOn;
        e.stuntsEl.style.display = stuntsOn ? '' : 'none';
      }
      if (s.buff !== last.buff) {
        last.buff = s.buff;
        e.buffEl.style.display = s.buff ? '' : 'none';
        e.buffEl.textContent = s.buff ? `⚡ ${s.buff}` : '';
      }
    },

    boost(s: HudState) {
      // Skates, skis and sleds have no boost bar (G8 N3).
      const boostVal = s.boost === undefined || s.boost === null || currentTouchActivity() !== null || activityHidesGun() ? null : Math.round(s.boost);
      if (boostVal !== last.boost) {
        last.boost = boostVal;
        e.boostWrap.style.display = boostVal === null ? 'none' : 'block';
        if (boostVal !== null) e.boostFill.style.width = `${Math.max(0, Math.min(100, boostVal))}%`;
      }
    },

    crosshair() {
      // Crosshair: gone while the gun is put away (G8 N2).
      const crossHide = activityHidesGun() || document.body.dataset.holster !== undefined;
      if (crossHide !== crossHidden) {
        crossHidden = crossHide;
        e.cross.style.display = crossHide ? 'none' : '';
      }
    },

    setObjectiveDebt(v: boolean) {
      objectiveIsDebt = v;
    },
  };
}
