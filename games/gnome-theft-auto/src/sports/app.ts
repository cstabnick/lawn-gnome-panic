// Founders' Green Gnomlet card (batch 3 E19): Drainpipe Court and The Gutter Bowls on one tablet app. The records come from
// the sports save; the buttons start a pickup game, a shootaround, a skate line or drop the player's board. A refusal
// from the runtime (too far, already busy) goes to the toast.
import { registerGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { kitBtn, kitCard, kitSection } from '../gnomlet/kit';
import { greenOpen } from '../parks/greenOpen';
import { PICKUP, type CourtApi } from '../court/types';
import { SKATE_LINES, type SkateApi } from '../skate/types';
import type { SportsSave, SportsStore } from './types';

export interface FoundersAppDeps {
  store(): SportsStore;
  court(): CourtApi | null;
  skate(): SkateApi | null;
  toast(text: string): void;
}

function detailText(save: SportsSave): string {
  if (save.jam.games === 0 && save.skate.linesDone === 0) return 'Nothing on the court yet';
  return `Court: ${save.jam.wins} of ${save.jam.games} won · Lines done: ${save.skate.linesDone}`;
}

/**
 * Register the Gnomlet app (id `founders-green`). The label is fixed ("The Courts") because the registry reads it once;
 * the title inside the app switches with greenOpen() (before #15 the court and skate blocks are the condemned blocks).
 */
export function registerFoundersApp(deps: FoundersAppDeps): void {
  registerGnomletApp({
    id: 'founders-green',
    label: 'The Courts',
    icon: '🏀',
    group: 'fun',
    detail: () => detailText(deps.store().data()),
    open: (root: HTMLElement, tablet: GnomletCtx) => {
      const save = deps.store().data();

      // A start that the runtime refuses goes to the toast; one that starts closes the tablet.
      const finish = (reason: string | null): void => {
        if (reason === null) tablet.close();
        else deps.toast(reason);
      };
      const btn = (label: string, onClick: () => void, disabled: boolean, variant: 'primary' | 'ghost' = 'primary'): HTMLButtonElement => {
        const b = kitBtn(label, onClick, variant);
        b.disabled = disabled;
        return b;
      };

      root.append(kitSection(greenOpen() ? "Founders' Green" : 'The Condemned Blocks (the Squat)'));

      // Drainpipe Court.
      const courtApi = deps.court();
      root.append(kitCard({
        title: 'Drainpipe Court',
        icon: '🏀',
        meta: ['Nobody owns the court. Swish is the nearest thing.'],
        stats: [
          ['Games', save.jam.games],
          ['Wins', save.jam.wins],
          ['Threes', save.jam.threes],
          ['Dunks', save.jam.dunks],
          ['Beat Swish', `${save.jam.swishBeaten} times`],
          ['Best winning margin', save.jam.bestMargin],
        ],
        actions: [
          btn(`Pickup game (to ${PICKUP.target})`, () => {
            if (courtApi) finish(courtApi.startGame({ opponents: 'regulars' }));
          }, !courtApi),
          btn('Shootaround', () => {
            if (courtApi) finish(courtApi.startShootaround());
          }, !courtApi, 'ghost'),
        ],
      }));

      // The Gutter Bowls.
      const skateApi = deps.skate();
      root.append(kitCard({
        title: 'The Gutter Bowls',
        icon: '🛹',
        meta: ["It's only a gutter. It's the best gutter in the yard."],
        stats: [
          ['Best combo', save.skate.bestCombo],
          ['Full rails', save.skate.fullRails],
          ['Lines done', save.skate.linesDone],
        ],
      }));
      for (const l of SKATE_LINES) {
        const best = save.skate.lines[l.id];
        root.append(kitCard({
          title: l.name,
          meta: [best === undefined ? 'Not tried yet' : `Best: ${best.toFixed(2)} s`],
          actions: [btn('Skate it', () => {
            if (skateApi) finish(skateApi.startLine(l.id));
          }, !skateApi)],
        }));
      }

      if (skateApi?.boardOwned()) {
        root.append(btn('Drop your board', () => finish(skateApi.dropBoard()), false, 'ghost'));
      }

      return () => {
        root.replaceChildren();
      };
    },
  });
}
