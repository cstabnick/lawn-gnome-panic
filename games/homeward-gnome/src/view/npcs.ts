// Other gnomes on the Far Beds: one gnome model each, a name label when the carrier is near, a hat-tip icon.
import * as THREE from 'three';
import { createGnomeModel, type GnomeLook, type GnomeModel } from '@lawn/gnome';
import { GNOME_NAMES } from '../world/locations';
import type { GnomeId } from '../types';
import type { ViewCtx, ViewSystem } from './types';

const LABEL_RANGE = 6;
const TIP_RISE = 1;
const TIP_TIME = 1;
const HEAD_Y = 1.25;

const BASE_LOOK: GnomeLook = {
  hat: 0x3f7d3a, shirt: 0x7a5a3a, pants: 0x5b4a3a, skin: 0xf1c7a1, boots: 0x3b2a1e, beard: 0xe8e2d4,
  hair: null, freckles: false, dress: false, glasses: false, bowlCut: null,
};

// Yarrow is heard over the fence and never shown, so he has no look.
const NPC_LOOKS: Partial<Record<GnomeId, { look: GnomeLook; scale: number }>> = {
  burnet: { look: { ...BASE_LOOK, hat: 0x2b4a8c, beard: 0xd8d2c4 }, scale: 1 },
  nettle: { look: { ...BASE_LOOK, hat: 0xe8c12a, beard: 0x6b4a2e }, scale: 1 },
  plantain: { look: { ...BASE_LOOK, hat: 0x6aa84f, beard: null }, scale: 1 },
  sorrel: { look: { ...BASE_LOOK, hat: 0xb4553a, beard: 0x9a6a3a }, scale: 1 },
  cress: { look: { ...BASE_LOOK, hat: 0x8a8a8a, beard: 0xf4f4f4 }, scale: 1 },
  pip: { look: { ...BASE_LOOK, hat: 0xd42a2a, beard: null }, scale: 0.75 },
  comfrey: { look: { ...BASE_LOOK, hat: 0x7ec8f0, beard: null }, scale: 1 },
};

interface NpcEntry {
  model: GnomeModel;
  label: THREE.Sprite;
  scale: number;
  hatColor: number;
  prev: THREE.Vector3 | null;
}

interface TipIcon { sprite: THREE.Sprite; map: THREE.CanvasTexture; t: number; x: number; y: number; z: number }

function labelSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = 'rgba(20, 24, 16, 0.7)';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff6df';
    g.font = 'bold 26px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 34);
  }
  const map = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  sprite.scale.set(1.6, 0.4, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function hatTexture(color: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const css = '#' + color.toString(16).padStart(6, '0');
  if (g) {
    g.fillStyle = css;
    g.beginPath();
    g.moveTo(14, 46); g.lineTo(32, 6); g.lineTo(50, 46); g.closePath();
    g.fill();
    g.fillRect(6, 44, 52, 9);
  }
  return new THREE.CanvasTexture(c);
}

export function createNpcView(v: ViewCtx): ViewSystem {
  const entries = new Map<GnomeId, NpcEntry>();
  const tips: TipIcon[] = [];

  const build = (id: GnomeId): NpcEntry | null => {
    const def = NPC_LOOKS[id];
    if (!def) return null;
    const model = createGnomeModel(def.look);
    model.object.scale.setScalar(def.scale);
    model.object.visible = false;
    v.scene.add(model.object);
    const label = labelSprite(GNOME_NAMES[id]);
    label.visible = false;
    v.scene.add(label);
    const e: NpcEntry = { model, label, scale: def.scale, hatColor: def.look.hat, prev: null };
    entries.set(id, e);
    return e;
  };

  v.bus.on('tipped', ({ pieceId, by }) => {
    if (by !== 'npc') return;
    const piece = v.sim.world.pieces.find((p) => p.id === pieceId);
    if (!piece) return;
    let best: { id: GnomeId; d: number } | null = null;
    for (const npc of v.sim.npcs) {
      if (!npc.visible) continue;
      const d = Math.hypot(npc.pos[0] - piece.a[0], npc.pos[2] - piece.a[2]);
      if (!best || d < best.d) best = { id: npc.id, d };
    }
    if (!best) return;
    const e = entries.get(best.id);
    const npc = v.sim.npcs.find((n) => n.id === best.id);
    if (!e || !npc) return;
    const map = hatTexture(e.hatColor);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
    sprite.scale.set(0.4, 0.4, 1);
    sprite.renderOrder = 11;
    v.scene.add(sprite);
    tips.push({ sprite, map, t: 0, x: npc.pos[0], y: v.terrain.heightAt(npc.pos[0], npc.pos[2]) + HEAD_Y * e.scale, z: npc.pos[2] });
  });

  return {
    update(dt) {
      const c = v.sim.carrier.pos;
      for (const npc of v.sim.npcs) {
        let e = entries.get(npc.id);
        if (!e) e = build(npc.id) ?? undefined;
        if (!e) continue;
        // NPC rules keep x and z; the height comes from the terrain.
        const ground = v.terrain.heightAt(npc.pos[0], npc.pos[2]);
        const pos = new THREE.Vector3(npc.pos[0], ground, npc.pos[2]);
        const vel = new THREE.Vector3();
        if (e.prev && dt > 0) vel.copy(pos).sub(e.prev).divideScalar(dt);
        e.prev = pos.clone();
        e.model.object.visible = npc.visible;
        if (npc.visible) {
          e.model.update({ position: pos, velocity: vel, facing: npc.facing, grounded: true, jumpsUsed: 0 }, dt);
        }
        const near = npc.visible && Math.hypot(npc.pos[0] - c[0], npc.pos[2] - c[2]) < LABEL_RANGE;
        e.label.visible = near;
        if (near) e.label.position.set(npc.pos[0], ground + HEAD_Y * e.scale, npc.pos[2]);
      }
      for (let i = tips.length - 1; i >= 0; i--) {
        const tip = tips[i];
        tip.t += dt;
        const k = Math.min(1, tip.t / TIP_TIME);
        tip.sprite.position.set(tip.x, tip.y + TIP_RISE * k, tip.z);
        if (tip.t >= TIP_TIME) {
          v.scene.remove(tip.sprite);
          tip.map.dispose();
          tips.splice(i, 1);
        }
      }
    },
  };
}
