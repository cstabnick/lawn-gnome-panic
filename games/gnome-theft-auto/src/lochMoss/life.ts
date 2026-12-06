// Eelwick's residents (W3-3): five named gnomes standing by their doors, each speaking one line when the player comes near.
// Follows country/trellisLife.ts. Lazy: GLEN_HOUSES may be empty until the layout lands, so spawn at the first update that has them.
import type * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import { makeBubbleSprite } from '../npc/ambientGnomes';
import { gnomeState, makeGnome } from '../npc/gnomes';
import type { JobsDeps } from '../jobs/types';
import { heightAt } from '../terrain/terrain';
import type { Blip } from '../types';
import { speakAt } from '../voice/speech';
import { voiceFor } from '../voice/voices';
import { GLEN_HOUSES } from './layout';
import { GLEN_RESIDENTS, type GlenResident } from './residents';
import { GLEN_ROAD_START } from './glen';

const BASE_LOOK: GnomeLook = {
  hat: 0xd93636, shirt: 0x3b6ea5, pants: 0x2c3e50, skin: 0xf1c27d, boots: 0x222222, beard: 0xdddddd,
  hair: null, freckles: false, dress: false, glasses: false, bowlCut: null,
};
const TALK_RANGE = 6;
const COOLDOWN = 20;
const SLEEP_DIST = 200;
const BUBBLE_SHOW = 5;

interface Standing {
  r: GlenResident;
  x: number;
  z: number;
  y: number;
  yaw: number;
  model: GnomeModel;
  bubble: THREE.Sprite;
  voice: ReturnType<typeof voiceFor>;
  lineIdx: number;
  last: number;
  shownUntil: number;
}

export function installGlenLife(deps: JobsDeps): { update?(dt: number, t: number): void; blips?(): Blip[] } {
  const { scene, player } = deps;
  let cast: Standing[] | null = null;

  const spawn = (): Standing[] => {
    const out: Standing[] = [];
    for (const r of GLEN_RESIDENTS) {
      const h = GLEN_HOUSES.find((g) => g.resident === r.id);
      if (!h) continue;
      // Face the road (the spur's end) from the door.
      const yaw = Math.atan2(GLEN_ROAD_START[0] - h.door.x, GLEN_ROAD_START[1] - h.door.z);
      const model = makeGnome(scene, { ...BASE_LOOK, ...r.look });
      const y = heightAt(h.door.x, h.door.z);
      model.update(gnomeState(h.door.x, y, h.door.z, yaw, 0), 1);
      const bubble = makeBubbleSprite(r.name, r.lines[0]);
      bubble.position.set(h.door.x, y + 2.25, h.door.z);
      bubble.scale.set(3.4, 1.18, 1);
      bubble.visible = false;
      scene.add(bubble);
      out.push({ r, x: h.door.x, z: h.door.z, y, yaw, model, bubble, voice: voiceFor(r.name), lineIdx: 0, last: -Infinity, shownUntil: -Infinity });
    }
    return out;
  };

  return {
    update(dt, t) {
      if (!cast) {
        if (GLEN_HOUSES.length === 0) return;
        cast = spawn();
      }
      for (const s of cast) {
        const d = Math.hypot(player.x - s.x, player.z - s.z);
        const awake = d <= SLEEP_DIST;
        s.model.object.visible = awake;
        if (!awake) {
          s.bubble.visible = false;
          continue;
        }
        // Idle in place, turning to look at the player when close.
        const face = d <= TALK_RANGE ? Math.atan2(player.x - s.x, player.z - s.z) : s.yaw;
        s.model.update(gnomeState(s.x, s.y, s.z, face, 0), dt);
        if (d <= TALK_RANGE && t - s.last >= COOLDOWN) {
          const line = s.r.lines[s.lineIdx % s.r.lines.length];
          s.lineIdx++;
          s.last = t;
          s.shownUntil = t + BUBBLE_SHOW;
          scene.remove(s.bubble);
          s.bubble = makeBubbleSprite(s.r.name, line);
          s.bubble.position.set(s.x, s.y + 2.25, s.z);
          s.bubble.scale.set(3.4, 1.18, 1);
          scene.add(s.bubble);
          speakAt(line, s.voice, s.x, s.z, 16);
        }
        s.bubble.visible = t < s.shownUntil;
      }
    },
    // No blips: the village is found by wandering.
    blips: () => [],
  };
}
