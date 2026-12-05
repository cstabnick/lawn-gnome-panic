// The Gnomlet's Hedgeworth card (A14): the holes with par and length, the player's best scores, and a button that
// starts a round from the tablet (the runtime refuses with a reason when the player is far from the course).
import { registerGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { kitBtn, kitCard, kitEl, kitSection, NONE } from '../gnomlet/kit';
import { COURSE_PAR, HOLES, HOLE_ORDER, LOST_BALLS, YD, type GolfApi, type GolfSave, type GolfStore } from './types';

export interface GolfAppDeps {
  store(): GolfStore;
  api(): GolfApi | null;
  toast(text: string): void;
}

/** Score to par as text: 'E' for even, else '+n' / '-n'. */
function toParText(n: number): string {
  if (n === 0) return 'E';
  return n > 0 ? `+${n}` : `${n}`;
}

/** Length of each hole's fairway from the tee to the green, in gnome yards. */
function holeYards(index: number): number {
  const path = HOLES[index].path;
  let metres = 0;
  for (let i = 0; i < path.length - 1; i++) {
    metres += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
  }
  return Math.round(metres / YD);
}

function detailText(save: GolfSave): string {
  if (save.bestNine === null) return 'No card yet';
  return `Best nine ${save.bestNine} (${toParText(save.bestNine - COURSE_PAR)})`;
}

/** Register the Hedgeworth Gnomlet app (id `hedgeworth`). */
export function registerGolfApp(deps: GolfAppDeps): void {
  registerGnomletApp({
    id: 'hedgeworth',
    label: 'Hedgeworth',
    icon: '⛳',
    group: 'fun',
    detail: () => detailText(deps.store().data()),
    open: (root: HTMLElement, tablet: GnomletCtx) => {
      const save = deps.store().data();

      root.append(kitSection('Hedgeworth Links'), kitEl('div', 'gnl-note', `Nine holes, at last. Par ${COURSE_PAR}.`));

      // The holes, in card order (1..9): par, length (gnome yards from the tee) and your best.
      let totalYards = 0;
      let totalBest: number | null = 0;
      const holeRows: [string, string][] = [];
      for (const index of HOLE_ORDER) {
        const h = HOLES[index];
        const best = save.best[h.index];
        const yards = holeYards(h.index);
        totalYards += yards;
        if (best === null || best === undefined || totalBest === null) totalBest = null;
        else totalBest += best;
        holeRows.push([`${h.number}. ${h.name}`,
          `Par ${h.par} · ${yards} yd · Best ${best === null || best === undefined ? NONE : best}`]);
      }
      holeRows.push(['Total', `Par ${COURSE_PAR} · ${totalYards} yd · Best ${totalBest === null ? NONE : totalBest}`]);
      root.append(kitCard({ title: 'The Holes', icon: '⛳', stats: holeRows }));

      // The stats.
      const stats: [string, string | number][] = [
        ['Rounds played', save.rounds],
        ['Best round', save.bestNine === null ? NONE : `${save.bestNine} (${toParText(save.bestNine - COURSE_PAR)})`],
      ];
      if (save.bestRound !== null) stats.push(['Old four-hole card', save.bestRound]);
      stats.push(
        ['Holes in one', save.aces],
        ['Lost balls found', `${save.ballsFound.length} / ${LOST_BALLS.length}`],
        ['The Kicked Board', save.boardBroken ? 'Broken' : 'Still standing'],
      );

      const play = kitBtn('Play a round', () => {
        const api = deps.api();
        if (!api) return;
        const reason = api.startRound(0);
        if (reason === null) tablet.close();
        else deps.toast(reason);
      });
      play.disabled = !deps.api();
      root.append(kitCard({ title: 'The Card', stats, actions: [play] }));

      return () => {
        root.replaceChildren();
      };
    },
  });
}
