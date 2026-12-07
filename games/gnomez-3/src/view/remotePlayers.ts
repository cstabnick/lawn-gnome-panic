// E11.6: other players' gnomes (their own colours and gear) and the seated driver pose.
// World metres in (PlayerWire); scene metres out: scene = world - 2 * origin (origin in tiles, 2 m per tile).
import * as THREE from 'three';
import {
  createGnomeLod, createGnomeModel, createLocomotion, GNORMAN_LOOK, onLooksChanged, prefetchLooks, resolveLook,
  type GnomeLod, type GnomeLook, type GnomeModel, type Locomotion, type PlayerState,
} from '@lawn/gnome';
import type { PlayerInfo } from '@lawn/mp/protocol';
import { MOVE } from '../config';
import { VEHICLE_SPECS, type VehicleKind } from '../game/vehicles';
import type { PlayerWire } from '../net/protocol';
import { disposeAgentGnome } from './agentLooks';

export interface RemotePlayersView {
  /** The roster changed (join, leave, looks arrived): rebuild models as needed. */
  setRoster(players: readonly PlayerInfo[]): void;
  /** players: world metres (PlayerWire); originX/Y = the window origin in world tiles of the scene they are drawn in. */
  update(players: readonly PlayerWire[], ctx: { originX: number; originY: number; dt: number; camera: THREE.Camera; vehicleKind(id: number): VehicleKind | null }): void;
  dispose(): void;
}

/** Seconds a player may be missing from the snapshots before the model goes. */
const GONE_AFTER = 2;
/** Beyond this camera distance (m) the cheap LOD stands in; hysteresis avoids flicker at the edge. */
const LOD_FAR = 150;
const LOD_NEAR = 130;
const TAG_FADE_FROM = 50;
const TAG_FADE_TO = 60;
const TAG_HEIGHT = 2.1;
const SEAT_SINK = 0.22;
const CROUCH_Y = 0.82;

/** Scene Y of a gnome: terrain on foot, the wire y (already the seat) when driving, minus the seat sink. */
export function driverSceneY(wireY: number, driving: boolean, groundY: number): number {
  return driving ? wireY - SEAT_SINK : groundY;
}

/** World metres to scene metres for a window origin given in tiles. */
export function worldToScene(w: number, originTiles: number): number {
  return w - 2 * originTiles;
}

interface Entry {
  id: number;
  root: THREE.Group;
  tier: 'full' | 'lod' | null;
  model: GnomeModel | null;
  loco: Locomotion | null;
  lod: GnomeLod | null;
  tag: THREE.Sprite | null;
  tagName: string;
  tagColor: number;
  lastSeen: number;
  lastYaw: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  pose: PlayerState;
}

function makeTag(name: string, color: number): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.strokeText(name, 128, 32, 244);
  g.fillStyle = '#' + (color & 0xffffff).toString(16).padStart(6, '0');
  g.fillText(name, 128, 32, 244);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 10;
  return sprite;
}

function disposeTag(tag: THREE.Sprite | null): void {
  if (!tag) return;
  const m = tag.material as THREE.SpriteMaterial;
  m.map?.dispose();
  m.dispose();
}

export function createRemotePlayersView(scene: THREE.Scene, heightAt: (x: number, z: number) => number): RemotePlayersView {
  const entries = new Map<number, Entry>();
  const roster = new Map<number, PlayerInfo>();
  let clock = 0;
  const camPos = new THREE.Vector3();

  function lookFor(id: number): GnomeLook {
    const info = roster.get(id);
    const base = (info ? resolveLook({ id, character: info.character, userId: info.userId }) : null) ?? GNORMAN_LOOK;
    return info ? { ...base, hat: info.color } : base;
  }

  function dropBody(e: Entry): void {
    if (e.model) { e.root.remove(e.model.object); disposeAgentGnome(e.model); }
    if (e.lod) { e.root.remove(e.lod.object); e.lod.dispose(); }
    e.model = null; e.loco = null; e.lod = null; e.tier = null;
  }

  function buildBody(e: Entry, tier: 'full' | 'lod'): void {
    dropBody(e);
    const look = lookFor(e.id);
    if (tier === 'lod') {
      try {
        e.lod = createGnomeLod(look);
        e.root.add(e.lod.object);
        e.tier = 'lod';
        return;
      } catch { /* no LOD available: use the full model */ }
    }
    e.model = createGnomeModel(look);
    e.model.object.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; });
    e.loco = createLocomotion(e.model, { strideM: 0.7, heightAt });
    e.root.add(e.model.object);
    e.tier = 'full';
  }

  function dropEntry(e: Entry): void {
    dropBody(e);
    if (e.tag) { e.root.remove(e.tag); disposeTag(e.tag); }
    scene.remove(e.root);
    entries.delete(e.id);
  }

  function newEntry(id: number): Entry {
    const root = new THREE.Group();
    root.userData.playerId = id;
    scene.add(root);
    const pos = new THREE.Vector3();
    const vel = new THREE.Vector3();
    const e: Entry = {
      id, root, tier: null, model: null, loco: null, lod: null, tag: null, tagName: '', tagColor: -1,
      lastSeen: clock, lastYaw: 0, pos, vel,
      pose: { position: pos, velocity: vel, facing: 0, grounded: true, jumpsUsed: 0 },
    };
    entries.set(id, e);
    return e;
  }

  function syncTag(e: Entry): void {
    const info = roster.get(e.id);
    const name = info ? info.name : 'Gnome';
    const color = info ? info.color : 0xffffff;
    if (e.tag && e.tagName === name && e.tagColor === color) return;
    if (e.tag) { e.root.remove(e.tag); disposeTag(e.tag); }
    e.tag = makeTag(name, color);
    e.tagName = name;
    e.tagColor = color;
    if (e.tag) e.root.add(e.tag);
  }

  const offLooks = onLooksChanged(() => {
    for (const e of entries.values()) dropBody(e); // rebuilt on the next update
  });

  return {
    setRoster(players) {
      roster.clear();
      for (const p of players) roster.set(p.id, p);
      void prefetchLooks([...players]);
      for (const e of entries.values()) { dropBody(e); syncTag(e); }
    },

    update(players, ctx) {
      clock += ctx.dt;
      ctx.camera.getWorldPosition(camPos);
      const seen = new Set<number>();
      for (const p of players) {
        if (p.alive === 0) continue;
        seen.add(p.id);
        let e = entries.get(p.id);
        if (!e) e = newEntry(p.id);
        e.lastSeen = clock;
        const driving = p.veh >= 0;
        const kind = driving ? ctx.vehicleKind(p.veh) : null;
        const seated = driving && kind !== null;
        const sx = worldToScene(p.x, ctx.originX);
        const sz = worldToScene(p.z, ctx.originY);
        const gy = seated ? p.y : heightAt(sx, sz);
        const sy = driverSceneY(p.y, seated, gy);
        e.root.visible = true;

        const dist = Math.hypot(sx - camPos.x, sz - camPos.z);
        const want: 'full' | 'lod' = dist > (e.tier === 'lod' ? LOD_NEAR : LOD_FAR) ? 'lod' : 'full';
        if (e.tier !== want) buildBody(e, want);
        syncTag(e);

        const closed = seated && VEHICLE_SPECS[kind].closed;
        e.pos.set(sx, sy, sz);
        e.vel.set(p.vx, 0, p.vz);
        e.pose.facing = p.yaw;
        let turn = p.yaw - e.lastYaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        const turnRate = ctx.dt > 0 ? turn / ctx.dt : 0;
        e.lastYaw = p.yaw;

        if (e.model) {
          const m = e.model;
          m.update(e.pose, ctx.dt);
          if (seated) {
            m.object.scale.y = 1;
            m.object.visible = !closed;
          } else {
            m.object.visible = true;
            const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
            const slope = (heightAt(sx + fx * 0.6, sz + fz * 0.6) - gy) / 0.6;
            e.loco?.update({ speed: p.speed, load01: Math.min(1, p.loadKg / MOVE.loadKgMax), slope, turnRate, groundY: gy }, ctx.dt);
            m.object.scale.y = p.stance === 3 ? CROUCH_Y : 1;
          }
        } else if (e.lod) {
          e.lod.object.position.set(sx, sy, sz);
          e.lod.object.rotation.y = p.yaw;
          e.lod.update(seated ? 0 : p.speed, ctx.dt);
          e.lod.object.visible = !closed;
        }

        if (e.tag) {
          e.tag.position.set(sx, sy + TAG_HEIGHT, sz);
          const d = Math.hypot(sx - camPos.x, sy + TAG_HEIGHT - camPos.y, sz - camPos.z);
          const k = Math.max(1, Math.min(d, 80)) * 0.11;
          e.tag.scale.set(k * 4, k, 1);
          (e.tag.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.min(1, (TAG_FADE_TO - d) / (TAG_FADE_TO - TAG_FADE_FROM)));
          e.tag.visible = d < TAG_FADE_TO;
        }
      }
      for (const e of [...entries.values()]) {
        if (seen.has(e.id)) continue;
        e.root.visible = false;
        if (clock - e.lastSeen > GONE_AFTER) dropEntry(e);
      }
    },

    dispose() {
      offLooks();
      for (const e of [...entries.values()]) dropEntry(e);
      roster.clear();
    },
  };
}
