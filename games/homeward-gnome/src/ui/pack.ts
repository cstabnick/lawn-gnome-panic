// The pack screen: the hod drawn as six slots, drag or tap-then-tap to move cargo, a ground tray, auto-pack,
// the oilcloth toggle and the centre-of-mass dot. Bottom sheet on portrait, right-side sheet on landscape.
import { prefabIconElement } from '@lawn/prefabs';
import { HIP_H, HOD_SLOTS, ITEMS } from '../config';
import { dropLoose } from '../rules/fall';
import { allStacks, autoPack, canPut, centreOfMass, loadRatio, putItem, stackMass, takeItem } from '../rules/load';
import { HOD_SLOT_IDS, type HodSlotId, type ItemKind, type ItemStack, type Sim } from '../types';
import type { UiCtx, UiSystem } from './types';

const GROUND_R = 2;          // loose items within this many metres show in the ground tray
const FLASH_T = 1.5;         // seconds a refused move flashes its reason on the slot
const DRAG_PX = 8;           // pointer travel before a press becomes a drag
const REFRESH = 0.1;         // seconds between checks for a changed screen
const COM_HALF_W = 0.4;      // metres from the centre to the frame edge (for the dot)
const EMOJI: Record<ItemKind, string> = {
  seedSack: '🌱', plank: '🪵', letter: '✉️', mailBundle: '📦', clayJar: '🏺', vaneCasting: '🔩', weatherNotes: '📝',
  postSack: '👝', rope: '🪢', peg: '📌', stone: '🪨', twig: '🌿', seedCake: '🍪', lantern: '🏮',
};
const SLOT_NAME: Record<HodSlotId, string> = {
  high: 'High', mid: 'Mid', low: 'Low', hookL: 'Hook L', hookR: 'Hook R', hands: 'Hands',
};

type Src = { kind: 'slot'; slot: HodSlotId } | { kind: 'loose'; id: string };
type Dst = { kind: 'slot'; slot: HodSlotId } | { kind: 'loose'; id: string } | { kind: 'floor' };

const STYLE = `
#hg-pack { display: none; position: absolute; left: 0; right: 0; bottom: 0; max-height: 42%; overflow-y: auto;
  box-sizing: border-box; padding: 8px calc(8px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom));
  background: rgba(34, 26, 18, 0.96); color: #f4ead2; border-radius: 14px 14px 0 0; font: 13px/1.3 system-ui, sans-serif;
  box-shadow: 0 -4px 18px rgba(0, 0, 0, 0.4); pointer-events: auto; touch-action: pan-y; z-index: 20; }
#hg-pack.open { display: block; }
#hg-pack .hg-pack-body { display: flex; flex-direction: column; gap: 8px; }
#hg-pack .hg-pack-head, #hg-pack .hg-pack-foot { display: flex; align-items: center; gap: 8px; min-height: 44px; }
#hg-pack .hg-pack-title { flex: 1; font-weight: 700; font-size: 16px; }
#hg-pack .hg-pack-r.warn { color: #f0b447; }
#hg-pack .hg-pack-r.bad { color: #ff8a7a; }
#hg-pack button { min-height: 44px; min-width: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid #8a7656;
  background: #4a3c2a; color: inherit; font: inherit; touch-action: manipulation; }
#hg-pack .hg-pack-main { display: flex; gap: 8px; align-items: stretch; }
#hg-pack .hg-pack-frame { position: relative; display: flex; gap: 6px; padding: 6px; border: 2px solid #9a7b4f;
  border-radius: 12px; background: rgba(90, 68, 40, 0.5); }
#hg-pack .hg-pack-stack { display: flex; flex-direction: column; gap: 6px; }
#hg-pack .hg-pack-frame > .hg-pack-slot { align-self: center; }
#hg-pack .hg-pack-hands { display: flex; flex-direction: column; justify-content: center; padding-left: 10px;
  border-left: 1px dashed #8a7656; }
#hg-pack .hg-pack-slot { position: relative; width: 72px; min-height: 64px; box-sizing: border-box; display: flex;
  flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 2px; border: 2px dashed #7d6746;
  border-radius: 10px; background: rgba(20, 14, 8, 0.45); touch-action: none; user-select: none;
  -webkit-user-select: none; font-size: 11px; text-align: center; }
#hg-pack .hg-pack-slot.full { border-style: solid; border-color: #c9a86a; }
#hg-pack .hg-pack-slot.sel { outline: 3px solid #ffd76a; }
#hg-pack .hg-pack-name { opacity: 0.75; }
#hg-pack .hg-pack-flash { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  padding: 2px; border-radius: 8px; background: rgba(140, 30, 20, 0.92); color: #fff; font-size: 10px; }
#hg-pack .hg-pack-com { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%;
  background: #7fd36b; border: 2px solid #fff; box-shadow: 0 0 0 2px #000; pointer-events: none; }
#hg-pack .hg-pack-ground { display: flex; flex-wrap: wrap; gap: 6px; min-height: 56px; padding: 6px;
  border: 1px dashed #8a7656; border-radius: 10px; }
#hg-pack .hg-pack-ground-title { width: 100%; opacity: 0.75; font-size: 11px; }
#hg-pack .hg-pack-tile { min-width: 56px; min-height: 56px; box-sizing: border-box; display: flex; flex-direction: column;
  align-items: center; justify-content: center; border: 2px solid #7d6746; border-radius: 10px;
  background: rgba(20, 14, 8, 0.45); touch-action: none; user-select: none; -webkit-user-select: none; font-size: 11px; }
#hg-pack .hg-pack-tile.sel { outline: 3px solid #ffd76a; }
#hg-pack .hg-pack-note { min-height: 16px; font-size: 12px; opacity: 0.9; }
#hg-pack-ghost { position: fixed; z-index: 30; pointer-events: none; transform: translate(-50%, -50%); padding: 4px 8px;
  border-radius: 10px; background: rgba(40, 30, 18, 0.92); border: 2px solid #ffd76a; font-size: 12px; white-space: nowrap; }
@media (orientation: landscape) {
  #hg-pack { top: calc(env(safe-area-inset-top) + 56px); left: auto; right: 0; bottom: 0; width: 380px; max-height: none;
    padding: 8px calc(8px + env(safe-area-inset-right)) 8px 8px; border-radius: 14px 0 0 14px;
    box-shadow: -4px 0 18px rgba(0, 0, 0, 0.4); }
}
`;

export function createPack(u: UiCtx): UiSystem {
  const sim: Sim = u.sim;
  const root = document.createElement('div');
  root.id = 'hg-pack';
  const style = document.createElement('style');
  style.textContent = STYLE;
  const body = document.createElement('div');
  body.className = 'hg-pack-body';
  const ghostHost = root;
  root.append(style, body);
  u.root.append(root);

  let open = false;
  let now = 0;
  let acc = 0;
  let lastKey = '';
  let selected: Src | null = null;
  let flashes: Partial<Record<HodSlotId, { msg: string; until: number }>> = {};
  let note = { text: '', until: 0 };
  let press: { x: number; y: number; src: Src; drag: boolean } | null = null;
  let ghost: HTMLElement | null = null;

  const hod = () => sim.carrier.hod;
  const feet = () => sim.carrier.pos;

  function srcAt(el: Element | null): Src | null {
    const hit = el?.closest<HTMLElement>('[data-slot],[data-loose]');
    if (!hit) return null;
    if (hit.dataset.slot) {
      const slot = hit.dataset.slot as HodSlotId;
      return hod()[slot] ? { kind: 'slot', slot } : null;
    }
    const id = hit.dataset.loose ?? '';
    return sim.world.loose.some((l) => l.id === id) ? { kind: 'loose', id } : null;
  }

  function dstAt(el: Element | null): Dst | null {
    const hit = el?.closest<HTMLElement>('[data-slot],[data-loose],[data-zone]');
    if (!hit) return null;
    if (hit.dataset.slot) return { kind: 'slot', slot: hit.dataset.slot as HodSlotId };
    if (hit.dataset.loose) return { kind: 'loose', id: hit.dataset.loose };
    return { kind: 'floor' };
  }

  function same(a: Src | Dst, b: Src | Dst): boolean {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'slot' && b.kind === 'slot') return a.slot === b.slot;
    if (a.kind === 'loose' && b.kind === 'loose') return a.id === b.id;
    return false;
  }

  function flash(slot: HodSlotId, msg: string): void {
    flashes[slot] = { msg, until: now + FLASH_T };
  }

  // Moves cargo from src to dst, or reports the refusal on the target slot.
  function move(src: Src, dst: Dst): void {
    const h = hod();
    if (src.kind === 'slot') {
      if (dst.kind === 'slot' && dst.slot === src.slot) return;
      const s = takeItem(h, src.slot);
      if (!s) return;
      if (dst.kind !== 'slot') {
        dropLoose(sim, s, feet()[0], feet()[2], feet()[1]);
        return;
      }
      const why = canPut(h, dst.slot, s);
      if (why) {
        putItem(h, src.slot, s);
        flash(dst.slot, why);
        return;
      }
      putItem(h, dst.slot, s);
      return;
    }
    // loose item on the ground: only a slot is a useful target
    if (dst.kind !== 'slot') return;
    const i = sim.world.loose.findIndex((l) => l.id === src.id);
    if (i < 0) return;
    const stack: ItemStack = sim.world.loose[i].stack;
    const why = canPut(h, dst.slot, stack);
    if (why) {
      flash(dst.slot, why);
      return;
    }
    if (putItem(h, dst.slot, stack)) sim.world.loose.splice(i, 1);
  }

  function autoPackNow(): void {
    const res = autoPack(allStacks(hod()));
    for (const k of HOD_SLOT_IDS) hod()[k] = res.hod[k];
    const p = feet();
    for (const s of res.left) dropLoose(sim, s, p[0], p[2], p[1]);
    const text = res.reason ?? (res.left.length ? `${res.left.length} left on the ground` : 'Packed');
    note = { text, until: now + 3 };
  }

  function toggleOilcloth(): void {
    const on = !sim.carrier.oilcloth;
    sim.carrier.oilcloth = on;
    sim.world.carrier.oilcloth = on;
  }

  function nearbyLoose() {
    const p = feet();
    return sim.world.loose.filter((l) => (l.pos[0] - p[0]) ** 2 + (l.pos[2] - p[2]) ** 2 <= GROUND_R * GROUND_R);
  }

  function slotEl(slot: HodSlotId): HTMLElement {
    const h = hod();
    const s = h[slot];
    const el = document.createElement('div');
    el.className = 'hg-pack-slot' + (s ? ' full' : '') + (selected?.kind === 'slot' && selected.slot === slot ? ' sel' : '');
    el.dataset.slot = slot;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', SLOT_NAME[slot]);
    const name = document.createElement('div');
    name.className = 'hg-pack-name';
    name.textContent = SLOT_NAME[slot];
    el.append(name);
    if (s) {
      const def = ITEMS[s.kind];
      el.title = def.label;
      el.append(prefabIconElement(def.prefab, EMOJI[s.kind], 32));
      const info = document.createElement('div');
      info.textContent = `x${s.count} · ${Math.round(s.condition * 100)}%${s.soak > 0.3 ? ' 💧' : ''}`;
      el.append(info);
    } else {
      const empty = document.createElement('div');
      empty.textContent = 'empty';
      empty.style.opacity = '0.5';
      el.append(empty);
    }
    const kg = document.createElement('div');
    kg.textContent = `${stackMass(s).toFixed(1)}/${HOD_SLOTS[slot].max} kg`;
    el.append(kg);
    const f = flashes[slot];
    if (f && f.until > now) {
      const over = document.createElement('div');
      over.className = 'hg-pack-flash';
      over.textContent = f.msg;
      el.append(over);
    }
    return el;
  }

  function looseTile(id: string, label: string, emoji: string, prefab: string, count: number): HTMLElement {
    const el = document.createElement('div');
    el.className = 'hg-pack-tile' + (selected?.kind === 'loose' && selected.id === id ? ' sel' : '');
    el.dataset.loose = id;
    el.setAttribute('role', 'button');
    el.title = label;
    el.append(prefabIconElement(prefab, emoji, 28));
    const n = document.createElement('div');
    n.textContent = `x${count}`;
    el.append(n);
    return el;
  }

  function render(): void {
    const h = hod();
    const oil = sim.carrier.oilcloth;
    const r = loadRatio(h, oil);
    const com = centreOfMass(h, oil);
    const comLeft = Math.min(97, Math.max(3, 50 - (com.side / COM_HALF_W) * 50));
    const comBottom = Math.min(98, Math.max(2, ((com.height - HIP_H) + 0.05) / 0.9 * 100));

    const head = document.createElement('div');
    head.className = 'hg-pack-head';
    const title = document.createElement('div');
    title.className = 'hg-pack-title';
    title.textContent = 'Hod';
    const rr = document.createElement('div');
    rr.className = 'hg-pack-r' + (r > 2 ? ' bad' : r > 1 ? ' warn' : '');
    rr.textContent = `r ${r.toFixed(2)}${r > 1 ? ' · Overloaded' : ''}`;
    const close = document.createElement('button');
    close.dataset.act = 'close';
    close.textContent = 'Close';
    head.append(title, rr, close);

    const frame = document.createElement('div');
    frame.className = 'hg-pack-frame';
    const stack = document.createElement('div');
    stack.className = 'hg-pack-stack';
    stack.append(slotEl('high'), slotEl('mid'), slotEl('low'));
    const dot = document.createElement('div');
    dot.className = 'hg-pack-com';
    dot.style.left = `${comLeft}%`;
    dot.style.top = `${100 - comBottom}%`;
    dot.title = `centre of mass, r ${r.toFixed(2)}`;
    frame.append(slotEl('hookL'), stack, slotEl('hookR'), dot);
    const hands = document.createElement('div');
    hands.className = 'hg-pack-hands';
    hands.append(slotEl('hands'));
    const main = document.createElement('div');
    main.className = 'hg-pack-main';
    main.append(frame, hands);

    const ground = document.createElement('div');
    ground.className = 'hg-pack-ground';
    ground.dataset.zone = 'floor';
    const gt = document.createElement('div');
    gt.className = 'hg-pack-ground-title';
    gt.textContent = 'Ground (drop here)';
    ground.append(gt);
    for (const l of nearbyLoose()) {
      const def = ITEMS[l.stack.kind];
      ground.append(looseTile(l.id, def.label, EMOJI[l.stack.kind], def.prefab, l.stack.count));
    }

    const foot = document.createElement('div');
    foot.className = 'hg-pack-foot';
    const auto = document.createElement('button');
    auto.dataset.act = 'auto';
    auto.textContent = 'Auto-pack';
    foot.append(auto);
    if (sim.world.story.oilclothOwned) {
      const oilBtn = document.createElement('button');
      oilBtn.dataset.act = 'oil';
      oilBtn.textContent = oil ? 'Oilcloth: on' : 'Oilcloth: off';
      oilBtn.setAttribute('aria-pressed', String(oil));
      foot.append(oilBtn);
    }
    const noteEl = document.createElement('div');
    noteEl.className = 'hg-pack-note';
    noteEl.textContent = note.until > now ? note.text : '';

    body.replaceChildren(head, main, ground, foot, noteEl);
  }

  function screenKey(): string {
    const h = hod();
    const loose = nearbyLoose().map((l) => `${l.id}:${l.stack.kind}:${l.stack.count}`).join(',');
    const fl = Object.entries(flashes).filter(([, f]) => f && f.until > now).map(([k, f]) => `${k}=${f?.msg}`);
    const note2 = note.until > now ? note.text : '';
    return JSON.stringify([h, loose, sim.carrier.oilcloth, !!sim.world.story.oilclothOwned, selected, fl, note2,
      Math.round(loadRatio(h, sim.carrier.oilcloth) * 100)]);
  }

  function removeGhost(): void {
    ghost?.remove();
    ghost = null;
  }

  function labelOf(src: Src): string {
    if (src.kind === 'slot') {
      const s = hod()[src.slot];
      return s ? `${ITEMS[s.kind].label} x${s.count}` : '';
    }
    const l = sim.world.loose.find((x) => x.id === src.id);
    return l ? `${ITEMS[l.stack.kind].label} x${l.stack.count}` : '';
  }

  body.addEventListener('pointerdown', (e) => {
    const src = srcAt(e.target as Element);
    if (!src) return;
    press = { x: e.clientX, y: e.clientY, src, drag: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!press) return;
    if (!press.drag) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_PX) return;
      press.drag = true;
      ghost = document.createElement('div');
      ghost.id = 'hg-pack-ghost';
      ghost.textContent = labelOf(press.src);
      ghostHost.append(ghost);
    }
    if (ghost) {
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
    }
  });
  const finish = (e: PointerEvent, cancelled: boolean): void => {
    if (!press) return;
    const p = press;
    press = null;
    removeGhost();
    if (!open || cancelled) return;
    const dst = dstAt(document.elementFromPoint(e.clientX, e.clientY));
    if (p.drag) {
      if (dst && !same(p.src, dst)) move(p.src, dst);
      selected = null;
    } else if (selected) {
      // tap-then-tap: a second tap on the same item cancels, anywhere else moves it
      if (dst && !same(selected, dst)) move(selected, dst);
      selected = null;
    } else {
      selected = p.src;
    }
    lastKey = '';
    render();
    lastKey = screenKey();
  };
  window.addEventListener('pointerup', (e) => finish(e, false));
  window.addEventListener('pointercancel', (e) => finish(e, true));

  body.addEventListener('click', (e) => {
    const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'close') u.panels.close();
    else if (act === 'auto') autoPackNow();
    else if (act === 'oil') toggleOilcloth();
    else return;
    selected = null;
    lastKey = '';
  });

  function setOpen(v: boolean): void {
    open = v;
    root.classList.toggle('open', v);
    selected = null;
    press = null;
    removeGhost();
    lastKey = '';
  }

  return {
    update(dt: number) {
      now += dt;
      const cur = u.panels.current() === 'pack';
      if (cur !== open) setOpen(cur);
      if (!open) return;
      acc += dt;
      if (acc < REFRESH) return;
      acc = 0;
      const key = screenKey();
      if (key !== lastKey) {
        render();
        lastKey = key;
      }
    },
  };
}
