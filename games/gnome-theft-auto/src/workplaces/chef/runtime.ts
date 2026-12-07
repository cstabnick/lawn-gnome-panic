// E24 chef job runtime: starts a shift when the kitchen's "Work a shift" spot fires, runs the kitchen, then pays, books
// the career, takes good dishes home as snacks and unlocks the chef achievements. Plan: docs/roadmaps/gta-batch-3/E24/.
import { play2d } from '../../sound/bus';
import { addItem, registerItem } from '../../save/inventory';
import { currentInterior, interiorToWorld } from '../../interiors';
import { enterInterior } from '../../interiors/runtime';
import { sharedJobsStore } from '../../jobs/career';
import { WORK_ACHIEVEMENTS, WORK_JOBS, workTitle } from '../../jobs/workDefs';
import { finishShift, workLevel } from '../shift';
import { registerWorkSounds } from '../sounds';
import type { WorkDeps, WorkJobRuntime } from '../types';
import { SAGE_LINES, DISHES, isRush, makeTickets } from './menu';
import { openKitchen } from './kitchenUi';
import { CHEF_KITCHEN_ID, CHEF_START_EVENT, DISH_IDS, dishItemId, type KitchenSession, type ShiftSummary } from './types';
import { notifySaveChanged } from '../../save/saveHook';
import { flag } from '../../core/flags';

/** Localstorage key: the dish ids the player has ever served (The Whole Menu). */
const MENU_KEY = 'gta-chef-menu-v1';
/** Dishes taken home from one shift, at most. */
const BAG_MAX = 3;
/** Tickets served in all before a rush shift can happen. */
const RUSH_AFTER = 8;
/** Seconds between tickets on the very first shift. */
const FIRST_GAP_S = 18;
/** Acorns for a rush shift with no walkouts and no quit. */
const RUSH_BONUS = 20;

/** Camera yaw: from the line side (the north wall is cut away) looking south over the hob to Sage and the pass (tuned with shots). */
const CAM_YAW = 0;

/**
 * Showroom presets for the fixed workstation view. The camera looks at (x, y + radius * 0.55, z) from `distance` at
 * pitch `fixedPitch`; camera.ts then slides the picture up by 0.29 of the height in portrait (the bottom sheet covers
 * the lower half) or right by about a fifth of the width on a landscape phone (the sheet sits on the right).
 * x, z are interior-local; the look point is chosen so the hob (x -0.4, z -4.3) and the pass (z 0.5) both land in the
 * clear band, and Sage (1.0, -1.0) stays whole.
 */
interface ChefView { lx: number; lz: number; y: number; radius: number; pitch: number; distance: number }
/** Portrait phone: narrow picture, so pull far back and up and aim between the hob and Sage; the offset lifts it clear of the sheet. */
const VIEW_PORTRAIT: ChefView = { lx: 0.3, lz: 1.2, y: 0.6, radius: 1.5, pitch: 0.6, distance: 11 };
/** Landscape phone: wide but short and the sheet takes the right edge, so a lower pitch and the look point left of Sage. */
const VIEW_LANDSCAPE: ChefView = { lx: 0.3, lz: -2.4, y: 0.9, radius: 1.5, pitch: 0.5, distance: 8.5 };
/** Desktop: a roomy 16:10 picture; close enough that the line and the pass fill it, high enough to see the floor between. */
const VIEW_DESKTOP: ChefView = { lx: 0.3, lz: 2.8, y: 0.6, radius: 1.5, pitch: 0.6, distance: 12 };

function chefView(): ChefView {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (h > w) return VIEW_PORTRAIT;
  return h <= 500 ? VIEW_LANDSCAPE : VIEW_DESKTOP;
}

const pick = (a: readonly string[]): string => a[Math.floor(Math.random() * a.length)] ?? '';

/** Dish ids served before (localStorage; empty when unavailable). */
function loadMenu(): Set<string> {
  try {
    const raw = localStorage.getItem(MENU_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveMenu(s: Set<string>): void {
  try {
    localStorage.setItem(MENU_KEY, JSON.stringify([...s]));
    notifySaveChanged();
  } catch {
    // Storage is full or blocked: the achievement just cannot remember this time.
  }
}

export function installChef(deps: WorkDeps): WorkJobRuntime {
  registerWorkSounds();
  for (const id of DISH_IDS) {
    const d = DISHES[id];
    registerItem({ id: dishItemId(id), name: d.name, prefab: d.prefab, kind: 'snack', heal: d.heal, blurb: d.blurb });
  }

  let session: KitchenSession | null = null;

  function onEnd(summary: ShiftSummary): void {
    deps.showroom(null);
    const dishes = summary.served.reduce((n, s) => n + s.dishes.length, 0);
    const fiveStarTickets = summary.served.filter((s) => s.stars === 5).length;
    const rushBonus = summary.rush && !summary.quit && summary.walkouts === 0;
    finishShift(deps, 'chef', {
      units: summary.served.map((s) => ({ stars: s.stars })),
      extra: { dishes, fiveStarDishes: fiveStarTickets },
      bonus: rushBonus ? RUSH_BONUS : 0,
      bonusNote: rushBonus ? 'Rush bonus' : undefined,
      quote: summary.quit || dishes === 0 ? pick(SAGE_LINES.quit) : pick(SAGE_LINES.end),
    });

    // Good dishes (4+ stars) go home in the bag, in order, up to BAG_MAX.
    const took: string[] = [];
    for (const s of summary.served) {
      if (s.stars < 4) continue;
      for (const id of s.dishes) {
        if (took.length >= BAG_MAX) break;
        addItem(dishItemId(id), 1);
        took.push(DISHES[id].name);
      }
    }
    if (took.length) deps.hud.toast(`Took home: ${took.join(', ')}`, 3500);

    if (dishes > 0) deps.increment(WORK_ACHIEVEMENTS.chef, dishes);
    if (summary.served.length >= 6 && summary.served.every((s) => s.stars === 5)) {
      deps.unlock(WORK_ACHIEVEMENTS.fiveStarRush);
    }
    const menu = loadMenu();
    let fresh = 0;
    for (const s of summary.served) {
      for (const id of s.dishes) {
        if (!menu.has(id)) {
          menu.add(id);
          fresh++;
        }
      }
    }
    if (fresh > 0) {
      saveMenu(menu);
      deps.increment(WORK_ACHIEVEMENTS.fullMenu, fresh);
    }
  }

  function start(): void {
    if (session?.isOpen()) return;
    const reason = deps.blocked();
    if (reason) {
      deps.hud.toast(reason);
      return;
    }
    const level = workLevel('chef');
    // Career tickets served so far: no rush before RUSH_AFTER, and the very first shift is slow and gentle.
    const doneSoFar = sharedJobsStore().get().work.chef.done;
    const first = doneSoFar === 0;
    const rush = doneSoFar >= RUSH_AFTER && isRush(deps.timeLabel());
    const tickets = makeTickets(level, rush, Date.now() & 0xffff, first ? { gapS: FIRST_GAP_S } : undefined);
    // Fixed camera on the pass and the hob, from the dining side looking north (only from inside the kitchen).
    const aim = (): void => {
      if (currentInterior() !== CHEF_KITCHEN_ID) return;
      const v = chefView();
      const [cx, cz] = interiorToWorld(CHEF_KITCHEN_ID, v.lx, v.lz);
      deps.showroom({ x: cx, y: v.y, z: cz, radius: v.radius, fixedYaw: CAM_YAW, fixedPitch: v.pitch, distance: v.distance });
    };
    aim();
    // A phone turned on its side (or a resized window) needs the other preset while the shift is open.
    window.addEventListener('resize', aim);
    window.addEventListener('orientationchange', aim);
    const unaim = (): void => {
      window.removeEventListener('resize', aim);
      window.removeEventListener('orientationchange', aim);
    };
    session = openKitchen(deps.ui, {
      level,
      title: workTitle('chef', level),
      rush,
      tickets,
      intro: first ? pick(SAGE_LINES.gentle) : undefined,
      // Sage speaks in the kitchen panel's own speech strip (kitchenUi.ts); a toast would sit behind it.
      say: () => {},
      onServe: (_t, stars) => play2d(stars >= 4 ? 'chef-bell' : 'chef-ticket'),
      onEnd: (summary) => {
        unaim();
        onEnd(summary);
      },
    });
  }

  window.addEventListener(CHEF_START_EVENT, start);

  // Dev hook: ?chefshift walks into the diner kitchen, then starts a shift 2 s later (screenshots and smoke tests).
  if (flag('chefshift', { doc: 'Dev hook: walk into the diner kitchen and start a shift (screenshots, smoke tests).', kind: 'dev' }) !== null) {
    setTimeout(() => {
      enterInterior(CHEF_KITCHEN_ID);
      setTimeout(start, 2000);
    }, 1500);
  }

  const def = WORK_JOBS.chef;
  return {
    update(dt) {
      if (!session) return;
      session.update(dt);
      if (!session.isOpen()) session = null;
    },
    isOpen: () => !!session?.isOpen(),
    blips: () => [{ x: def.place.x, z: def.place.z, color: def.color, label: '🍳 Acorn Diner (chef)', kind: 'shop' }],
  };
}
