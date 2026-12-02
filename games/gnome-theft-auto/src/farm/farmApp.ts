// The Farm app on the Gnomlet tablet (E16 D4): Windfall Croft at a glance. Not owned: the sale line and where to buy it.
// Owned: the eight beds, the oak, the crate and the seed picker. No farming actions here: the croft is worked in person.
import { registerGnomletApp } from '../gnomlet/registry';
import { openGnomlet } from '../gnomlet/gnomlet';
import { formatAcorns, kitBtn, kitCard, kitEl, kitEmpty, kitSection, NONE } from '../gnomlet/kit';
import type { FarmRuntime } from './runtime';
import { bedSecondsLeft, bedStatus, oakReady, oakSecondsLeft } from './state';
import { BED_CROPS, BEDS, CROPS, FARM, cropDef, type FarmState } from './types';

const FARM_APP_ID = 'farm';
const REFRESH_MS = 1000;

/** m:ss from seconds (rounded up, so a timer never reads 0:00 while still growing). */
function mmss(seconds: number): string {
  const t = Math.ceil(seconds);
  const r = t % 60;
  return `${Math.floor(t / 60)}:${r < 10 ? '0' : ''}${r}`;
}

/** Produce names for the crate line: "3 radishes", "1 pumpkin". */
function produceCount(name: string, n: number): string {
  return n === 1 ? `1 ${name.toLowerCase().replace(/s$/, '')}` : `${n} ${name.toLowerCase()}`;
}

function bedText(s: FarmState, bed: number): { title: string; status: string } {
  const b = s.beds[bed];
  const st = bedStatus(s, bed);
  if (!b.crop) return { title: 'Empty', status: `Empty · plant ${cropDef(s.seed).name.toLowerCase()}` };
  const title = cropDef(b.crop).name;
  if (st === 'ripe') return { title, status: 'Ripe!' };
  if (st === 'dry') return { title, status: 'Needs water' };
  return { title, status: `Growing ${mmss(bedSecondsLeft(s, bed))}` };
}

function oakText(s: FarmState): { status: string; ready: boolean } {
  if (!s.oak.planted) return { status: 'Not planted', ready: false };
  if (s.oak.stage < 2) return { status: `Growing ${mmss(oakSecondsLeft(s))}`, ready: false };
  if (oakReady(s)) return { status: 'Ready to shake!', ready: true };
  return { status: `Acorns in ${mmss(oakSecondsLeft(s))}`, ready: false };
}

function crateText(s: FarmState): string {
  const parts = CROPS.filter((c) => (s.crate[c.id] ?? 0) > 0).map((c) => produceCount(c.name, s.crate[c.id] ?? 0));
  return parts.length ? parts.join(', ') : NONE;
}

interface Screen {
  update(): void;
}

function buildSale(root: HTMLElement): Screen {
  root.append(
    kitCard({
      title: FARM.name,
      icon: '🌱',
      meta: [FARM.blurb],
      stats: [
        ['Price', formatAcorns(FARM.price)],
        ['Down payment', formatAcorns(FARM.down)],
        ['Loan', `The rest at ${Math.round(FARM.interest * 100)}% from the First Kiln Bank`],
      ],
    }),
    kitEmpty({
      icon: '🌱',
      text: 'Windfall Croft is for sale: sign at the For Sale board by the croft gate, or in the Ledger.',
      action: { label: 'Open Ledger', run: () => openGnomlet('ledger') },
    }),
  );
  return { update: () => undefined };
}

function buildOwned(root: HTMLElement, farm: FarmRuntime): Screen {
  root.append(kitSection(FARM.name));

  // The beds, the oak and the crate repaint every second; the seed picker below is built once.
  const live = kitEl('div', 'gnl-list');
  root.append(live);

  root.append(kitSection('Seed'));
  const seedButtons = BED_CROPS.map((id) => {
    const c = cropDef(id);
    const min = Number((c.growS / 60).toFixed(1));
    const b = kitBtn('Choose', () => {
      farm.selectSeed(id);
      update();
    }, 'ghost');
    root.append(kitCard({
      title: c.name,
      meta: [`Seed ${formatAcorns(c.seedCost)} · ${min} min · sells ${formatAcorns(c.sell)} × ${c.yield}`],
      actions: [b],
    }));
    return { id, b };
  });

  root.append(kitEl('div', 'gnl-note', 'Plant, water and harvest at the croft. Sell at the stall by the gate.'));

  function update(): void {
    const s = farm.state();
    const oak = oakText(s);
    live.replaceChildren(
      kitCard({
        title: 'Beds',
        icon: '🌱',
        stats: BEDS.map((bed) => {
          const t = bedText(s, bed.index);
          return [`Bed ${bed.index + 1}`, t.title === 'Empty' ? t.status : `${t.title} · ${t.status}`] as [string, string];
        }),
      }),
      kitCard({ title: 'Oak', icon: '🌳', stats: [['Status', oak.status]] }),
      kitCard({ title: 'Crate', icon: '📦', stats: [['Holds', crateText(s)]] }),
    );
    for (const { id, b } of seedButtons) {
      const on = s.seed === id;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? 'Chosen' : 'Choose';
    }
  }

  return { update };
}

function countBeds(s: FarmState): { growing: number; ripe: number; needs: number } {
  let growing = 0;
  let ripe = 0;
  let needs = 0;
  BEDS.forEach((bed) => {
    const st = bedStatus(s, bed.index);
    if (st === 'ripe') ripe += 1;
    else if (st === 'dry') needs += 1;
    if (st === 'dry' || st === 'growing') growing += 1;
  });
  return { growing, ripe, needs };
}

/** Register the Gnomlet app (id 'farm'). */
export function registerFarmApp(farm: FarmRuntime): void {
  registerGnomletApp({
    id: FARM_APP_ID,
    label: 'Farm',
    icon: '🌱',
    group: 'money',
    detail: () => {
      if (!farm.owned()) return 'Croft for sale';
      const c = countBeds(farm.state());
      return `${c.growing} growing, ${c.ripe} ripe`;
    },
    badge: () => {
      if (!farm.owned()) return null;
      const s = farm.state();
      const c = countBeds(s);
      const n = c.needs + c.ripe + (oakReady(s) ? 1 : 0);
      return n > 0 ? n : null;
    },
    open: (root: HTMLElement) => {
      let mode: 'sale' | 'owned' | null = null;
      let screen: Screen | null = null;
      const tick = (): void => {
        const owned = farm.owned();
        const want = owned ? 'owned' : 'sale';
        if (want !== mode) {
          mode = want;
          root.replaceChildren();
          screen = owned ? buildOwned(root, farm) : buildSale(root);
        }
        screen?.update();
      };
      tick();
      const timer = window.setInterval(tick, REFRESH_MS);

      return () => {
        window.clearInterval(timer);
        root.replaceChildren();
      };
    },
  });
}
