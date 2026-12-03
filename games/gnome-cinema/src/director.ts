// Runs the trailer: cuts from beat to beat on TIMELINE, builds each shot in a fresh scene, fires the overlay and the
// music cues at each cut, and renders. Pure wiring: shots, fx, overlay and score do the work.
import * as THREE from 'three';
import type { GnomeLook } from '@lawn/gnome';
import { TIMELINE, type Beat, type Fx, type Overlay, type Score, type Shot, type ShotFactory, type ShotId } from './config';

export interface Director {
  /** Start from the first beat. */
  play(): void;
  /** Stop now (skip); onEnd is not called. */
  stop(): void;
  readonly playing: boolean;
}

export interface DirectorDeps {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  shots: Record<ShotId, ShotFactory>;
  fx: Fx;
  overlay: Overlay;
  score: Score;
  look: GnomeLook;
  /** Called once the last beat has finished. */
  onEnd(): void;
  timeline?: readonly Beat[];
}

export function createDirector(d: DirectorDeps): Director {
  const timeline = d.timeline ?? TIMELINE;
  let playing = false;
  let index = -1;
  let beatT = 0;
  let scene = new THREE.Scene();
  let shot: Shot | null = null;
  let last = 0;
  let raf = 0;

  const resetCamera = (): void => {
    const c = d.camera;
    c.fov = 50;
    c.near = 0.1;
    c.far = 2000;
    c.position.set(0, 0, 0);
    c.rotation.set(0, 0, 0);
    c.up.set(0, 1, 0);
    c.zoom = 1;
    c.updateProjectionMatrix();
  };

  const cut = (i: number): void => {
    index = i;
    beatT = 0;
    d.fx.clear();
    scene = new THREE.Scene();
    resetCamera();
    const beat = timeline[i];
    if (beat.flash) d.overlay.flash(beat.flash);
    if (beat.music) d.score.play(beat.music);
    if (beat.review) d.overlay.review(beat.review);
    if (beat.title) d.overlay.title(beat.title);
    if (beat.shot === 'end-card') d.overlay.endCard();
    try {
      shot = d.shots[beat.shot]({
        scene,
        camera: d.camera,
        look: d.look,
        fx: d.fx,
        sfx: (n) => d.score.sfx(n),
        dur: beat.dur,
        variant: beat.variant ?? 0,
      });
    } catch (err) {
      console.warn('[cinema] shot failed to build', beat.shot, err);
      shot = null;
    }
  };

  const frame = (now: number): void => {
    if (!playing) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    beatT += dt;
    while (beatT >= timeline[index].dur) {
      const over = beatT - timeline[index].dur;
      if (index + 1 >= timeline.length) {
        playing = false;
        d.onEnd();
        return;
      }
      cut(index + 1);
      beatT = over;
    }
    try {
      shot?.update(beatT, dt);
    } catch (err) {
      console.warn('[cinema] shot update failed', timeline[index].shot, err);
      shot = null;
    }
    d.fx.update(dt);
    d.renderer.render(scene, d.camera);
    raf = requestAnimationFrame(frame);
  };

  return {
    play() {
      cancelAnimationFrame(raf);
      d.overlay.clear();
      d.overlay.setLetterbox(true);
      playing = true;
      cut(0);
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      playing = false;
      cancelAnimationFrame(raf);
      d.fx.clear();
      d.overlay.clear();
      d.score.stop();
    },
    get playing() {
      return playing;
    },
  };
}
