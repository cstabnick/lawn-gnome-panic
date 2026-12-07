// Winter sports (E12): the "Snowdrop" Gnomlet app (best times, runs, ice catches, "drop my sled here") and the Hot
// Cocoa snack item.
import { registerGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { formatAcorns, kitBtn, kitCard, kitEl, kitMsg, kitSection, NONE, sentenceCase } from '../gnomlet/kit';
import { itemDef, registerItem } from '../save/inventory';
import type { WinterStore } from './save';
import type { RunId } from './types';
import { formatTime } from './course';
import {
  BEAR_HUG_TARGET,
  BLACK_DIAMOND_S,
  ICE_STATION_TARGET,
  NURSERY_RUN,
  TEA_TRAY_RUN,
  WINTER_APP_ID,
  WOOL_RUN,
} from './types';

export const HOT_COCOA_ID = 'hot-cocoa';

/** Register the Hot Cocoa item (inventory.ts registerItem). Safe to call more than once. */
export function registerWinterItems(): void {
  if (itemDef(HOT_COCOA_ID)) return;
  registerItem({
    id: HOT_COCOA_ID,
    name: 'Hot Cocoa',
    prefab: 'cocoa-mug',
    kind: 'snack',
    heal: 0.35,
    price: 6,
    blurb: 'Brown, sweet and too hot. Gentian says three marshmallows is a rule.',
  });
}

export interface WinterAppCtx {
  store(): WinterStore;
  /** Drop the player's own sled at their feet and sit on it. Null on success, else why not (no sled owned, not on snow...). */
  dropSled(): string | null;
  /** Put the player on a run's ride at its start (WinterApi.startRun). */
  startRun(id: RunId): string | null;
  toast(text: string): void;
}

/** Register the Gnomlet app (id WINTER_APP_ID). */
export function registerWinterApp(ctx: WinterAppCtx): void {
  registerGnomletApp({
    id: WINTER_APP_ID,
    label: 'Snowdrop',
    icon: '🎿',
    group: 'fun',
    order: 30,
    detail: () => {
      const best = ctx.store().data().best[WOOL_RUN.id];
      return best === undefined ? 'No runs yet' : formatTime(best);
    },
    open: (root: HTMLElement, tablet: GnomletCtx) => {
      const store = ctx.store();
      const data = store.data();

      const status = kitMsg();
      // Null from a ride action means it worked: close the tablet. A string is why it did not.
      const act = (result: string | null): void => {
        if (result === null) tablet.close();
        else status.textContent = result;
      };

      root.append(kitSection('Snowdrop Slope'));

      for (const run of [WOOL_RUN, NURSERY_RUN, TEA_TRAY_RUN]) {
        const best = data.best[run.id];
        const stats: [string, string | number][] = [
          ['Best', best === undefined ? NONE : formatTime(best)],
          ['Runs finished', data.runs[run.id] ?? 0],
        ];
        if (run.id === WOOL_RUN.id) {
          const tick = best !== undefined && best <= BLACK_DIAMOND_S && data.clean > 0 ? ' ✓' : '';
          stats.push(['Black Diamond', `Clean in ≤ ${BLACK_DIAMOND_S.toFixed(1)} s${tick}`]);
        }
        root.append(kitCard({
          title: sentenceCase(run.name),
          icon: run.ride === 'snow-skis' ? '🎿' : '🛷',
          meta: best === undefined ? ['Not tried yet'] : undefined,
          stats,
          actions: [kitBtn(run.ride === 'snow-skis' ? 'Ski it' : 'Sled it', () => act(ctx.startRun(run.id)))],
        }));
      }

      root.append(
        kitCard({
          title: 'Pail Pond',
          icon: '🎣',
          stats: [['Ice catches', `${data.iceCatches} / ${ICE_STATION_TARGET}`], ['Holes drilled', data.holes]],
        }),
        kitCard({
          title: 'Bears',
          icon: '🐻',
          meta: ['They will barely notice.'],
          stats: [['Bears hugged', `${data.hugged.length} / ${BEAR_HUG_TARGET}`]],
        }),
      );

      if (store.hasSled()) {
        root.append(kitBtn('Drop my sled here', () => act(ctx.dropSled())));
      } else {
        root.append(kitEl('div', 'gnl-note', 'Buy a tea tray to keep at the Woolly Sock Lodge (' + formatAcorns(30) + ').'));
      }

      root.append(status);

      return () => {
        root.replaceChildren();
      };
    },
  });
}
