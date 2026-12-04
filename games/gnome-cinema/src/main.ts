// Gnomeplex Cinema: the cinema front, then the in-engine Gnome Theft Auto trailer starring the player's own gnome.
import { DEFAULT_LOOK, getMyGnome, loadMyGnome, toModelLook } from '@lawn/gnome';
await loadMyGnome();
import { createAchievementTracker } from '@lawn/achievements';
import { ACH, TIMELINE, type Beat, type ShotFactory, type ShotId } from './config';
import { createStage } from './stage';
import { createDirector } from './director';
import { createFx } from './fx';
import { createOverlay } from './overlay';
import { createScore } from './score';
import { createLobby, createPlayerBar } from './lobby';
import { SKY_SHOTS } from './shots/sky';
import { CHASE_SHOTS } from './shots/chase';
import { CALM_SHOTS } from './shots/calm';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

const look = getMyGnome()?.look ?? toModelLook(DEFAULT_LOOK);
const achievements = createAchievementTracker({ ui });
const { renderer, camera } = createStage(canvas);
const shots: Record<ShotId, ShotFactory> = { ...SKY_SHOTS, ...CHASE_SHOTS, ...CALM_SHOTS };
const fx = createFx();
const overlay = createOverlay(ui);
const score = createScore();

// Preview one shot on a loop, for building and checking shots: ?shot=chase-gun&variant=1&dur=4
const params = new URLSearchParams(location.search);
const previewShot = params.get('shot') as ShotId | null;
const preview: Beat[] | null =
  previewShot && previewShot in shots
    ? [{ shot: previewShot, dur: Number(params.get('dur')) || 4, variant: Number(params.get('variant')) || 0 }]
    : null;

const director = createDirector({
  timeline: preview ?? TIMELINE,
  renderer,
  camera,
  shots,
  fx,
  overlay,
  score,
  look,
  onEnd: () => {
    if (preview) {
      director.play();
      return;
    }
    bar.hide();
    score.stop();
    overlay.clear();
    overlay.setLetterbox(false);
    void achievements.unlock(ACH.premiere);
    void achievements.increment(ACH.encore);
    lobby.show('end');
  },
});

const lobby = createLobby(ui, {
  onPlay: () => {
    lobby.hide();
    bar.show();
    director.play();
  },
});

const bar = createPlayerBar(ui, {
  onSkip: () => {
    director.stop();
    bar.hide();
    overlay.setLetterbox(false);
    void achievements.unlock(ACH.skip);
    lobby.show('end');
  },
  onToggleMute: () => {
    score.setMuted(!score.muted);
    return score.muted;
  },
});

// Deep link for demos and the smoke check: ?autoplay=1 starts the trailer straight away.
if (preview || params.get('autoplay') === '1') {
  bar.show();
  director.play();
} else {
  lobby.show('start');
}
