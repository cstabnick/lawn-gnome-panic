// Cargo on the hod, in the hands, and loose cargo on the ground (V9, docs/roadmaps/homeward-gnome/E1-areas.md).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { HIP_H, HOD_SLOTS, ITEMS } from '../config';
import type { HodSlotId, ItemKind, ItemStack } from '../types';
import type { CarrierView, ViewCtx, ViewSystem } from './types';

const PIVOT: Record<Exclude<HodSlotId, 'hands'>, string> = {
  low: 'slot-low', mid: 'slot-mid', high: 'slot-high', hookL: 'hook-l', hookR: 'hook-r',
};
const SLOT_IDS: readonly HodSlotId[] = ['low', 'mid', 'high', 'hookL', 'hookR', 'hands'];
const STACK_MAX = 3;
const STACK_FIT = 0.3;                  // metres, the largest side of one copy
const LOST_RING = 0xe8e4d8;             // pale marker for lost items

interface Slot { key: string; obj: THREE.Object3D }
interface Loose { key: string; group: THREE.Group; ring: THREE.Mesh | null }

/** The prefab id for a stack: letters soaked past 1 use the soggy letter. */
function prefabFor(kind: ItemKind, soak: number): { id: string; tint?: number } {
  const def = ITEMS[kind];
  if (kind === 'letter' && soak > 1) return { id: 'soggy-letter', tint: def.tint };
  return { id: def.prefab, tint: def.tint };
}

/** One copy of an item, or a plain box if its prefab is not in the catalog yet. */
function buildUnit(kind: ItemKind, soak: number): THREE.Group {
  const { id, tint } = prefabFor(kind, soak);
  if (getPrefab(id)) return buildPrefab(id, { tint });
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.1, 0.16),
    new THREE.MeshStandardMaterial({ color: tint ?? 0xa08060, roughness: 0.9 }),
  );
  box.position.y = 0.05;
  g.add(box);
  return g;
}

/** A stack of up to STACK_MAX copies, scaled to fit STACK_FIT and standing on y = 0. */
function buildStack(s: ItemStack): THREE.Group {
  const holder = new THREE.Group();
  const unit = buildUnit(s.kind, s.soak);
  const box = new THREE.Box3().setFromObject(unit);
  const size = box.getSize(new THREE.Vector3());
  const k = STACK_FIT / Math.max(size.x, size.y, size.z, 0.001);
  const h = size.y * k;
  const lift = -box.min.y * k;
  const n = Math.max(1, Math.min(STACK_MAX, Math.floor(s.count)));
  for (let i = 0; i < n; i++) {
    const c = i === 0 ? unit : unit.clone(true);
    c.scale.setScalar(k);
    // Each copy sits a little turned and offset, so a stack looks lopsided rather than a tidy column.
    c.position.set(i % 2 ? 0.012 : -0.012, lift + i * h * 0.9, 0);
    c.rotation.y = i * 0.4;
    holder.add(c);
  }
  return holder;
}

export function createCargoView(v: ViewCtx, cv: CarrierView): ViewSystem {
  const root = new THREE.Group();
  root.name = 'cargo';
  v.scene.add(root);

  const slots = new Map<HodSlotId, Slot>();
  const anchors = new Map<HodSlotId, THREE.Object3D>();   // fallback parents on the rig
  const loose = new Map<string, Loose>();
  let hodRef: THREE.Object3D | null = null;
  let pivots = new Map<HodSlotId, THREE.Object3D>();

  /** The object a slot's stack hangs from: its hod pivot, the hands empty, or an anchor on the rig. */
  function parentFor(slot: HodSlotId): THREE.Object3D {
    if (slot === 'hands') return cv.hands;
    if (cv.hod) {
      if (cv.hod !== hodRef) {
        hodRef = cv.hod;
        pivots = new Map();
      }
      const hit = pivots.get(slot);
      if (hit && hit.parent) return hit;
      const found = cv.hod.getObjectByName(PIVOT[slot]) ?? cv.hod;
      pivots.set(slot, found);
      return found;
    }
    let a = anchors.get(slot);
    if (!a) {
      const [x, y, z] = HOD_SLOTS[slot].pos;
      a = new THREE.Group();
      a.name = `cargo-anchor-${slot}`;
      a.position.set(x, y + HIP_H, -z);      // the model faces +z, its back is -z
      cv.model.rig.add(a);
      anchors.set(slot, a);
    }
    return a;
  }

  function updateSlots(): void {
    const hod = v.sim.carrier.hod;
    const hodOn = v.sim.carrier.hodOn;
    for (const slot of SLOT_IDS) {
      const s = hod[slot];
      const key = s ? `${s.kind}:${s.count}:${s.soak > 1 ? 'soggy' : 'dry'}` : '';
      let e = slots.get(slot);
      if (!s) {
        if (e) { e.obj.removeFromParent(); slots.delete(slot); }
        continue;
      }
      if (!e || e.key !== key) {
        if (e) e.obj.removeFromParent();
        const obj = buildStack(s);
        obj.name = `cargo-${slot}`;
        e = { key, obj };
        slots.set(slot, e);
      }
      const parent = parentFor(slot);
      if (e.obj.parent !== parent) parent.add(e.obj);
      // The hod sits on the ground while set down; the hands stay in use.
      e.obj.visible = slot === 'hands' ? true : hodOn;
    }
  }

  function updateLoose(dt: number): void {
    const seen = new Set<string>();
    for (const item of v.sim.world.loose) {
      seen.add(item.id);
      const soggy = item.stack.kind === 'letter' && item.stack.soak > 1;
      const key = `${item.stack.kind}:${soggy ? 'soggy' : 'dry'}`;
      let e = loose.get(item.id);
      if (!e || e.key !== key) {
        if (e) { e.group.removeFromParent(); e.ring?.removeFromParent(); }
        const group = new THREE.Group();
        group.name = `loose-${item.id}`;
        group.add(buildUnit(item.stack.kind, item.stack.soak));
        root.add(group);
        e = { key, group, ring: null };
        loose.set(item.id, e);
      }
      const [x, y, z] = item.pos;
      e.group.position.set(x, y, z);
      const speed = Math.hypot(item.vel[0], item.vel[1]);
      if (speed > 0.05) e.group.children[0].rotation.y += dt * 1.5;

      if (item.lost) {
        if (!e.ring) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.35, 0.45, 24),
            flatLayer(new THREE.MeshBasicMaterial({ color: LOST_RING, transparent: true, opacity: 0.7 }), LAYER.marker),
          );
          ring.rotation.x = -Math.PI / 2;
          root.add(ring);
          e.ring = ring;
        }
        e.ring.position.set(x, v.terrain.heightAt(x, z) + 0.02, z);
      } else if (e.ring) {
        e.ring.removeFromParent();
        e.ring = null;
      }
    }
    for (const [id, e] of loose) {
      if (seen.has(id)) continue;
      e.group.removeFromParent();
      e.ring?.removeFromParent();
      loose.delete(id);
    }
  }

  return {
    update(dt) {
      updateSlots();
      updateLoose(dt);
    },
  };
}
