// Social: the per-frame glue. Locks onto a townsgnome, sends the player's compliment or taunt, shows speech bubbles,
// makes townsgnomes answer (and sometimes fight), and makes them respond on their own (bumps, gunfire, aimed guns, remarks).
import * as THREE from 'three';
import type { Npc, Npcs, Player } from '../types';
import { makeBubbleSprite } from '../npc/ambientGnomes';
import { heightAt } from '../terrain/terrain';
import { provoke, reactTo, remarkFor, cool } from './mood';
import { pickLockTarget } from './lockOn';
import { sayLine } from './lines';
import { createSocialHud } from './socialHud';
import { PLAYER_ANIMS, SOCIAL, freshMemory, type ReactionKind, type SocialAction, type SocialContext, type SocialMemory, type Temper } from './types';

export interface SocialDeps {
  scene: THREE.Scene;
  camera: THREE.Camera;
  ui: HTMLElement;
  npcs: Npcs;
  player: Player;
  /** Play a clip on the player's gnome without counting it as an emote (PlayerEmote.playQuiet). */
  playEmote(id: string): void;
  toast(text: string, ms?: number): void;
  unlock(id: string): void;
  increment(id: string, by?: number): void;
}

export interface SocialFrame {
  dt: number;
  /** The player may talk and lock on: on foot, standing, not in a cutscene, menu, interior activity or death. */
  canTalk: boolean;
  /** Aim blend 0..1 (app.ts aimT). */
  aimT: number;
  /** Unit camera aim direction on the ground plane (from chase.aimDir, y dropped and renormalised). */
  aimDirX: number; aimDirZ: number;
  /** A gun is raised (aiming or firing) and not holstered. */
  armed: boolean;
  /** A shot was fired this frame (weapons.ammo dropped). */
  shot: boolean;
  /** Hat Watch heat 0..5 (watch.heat). */
  heat: number;
  /** The player is in a vehicle. */
  inVehicle: boolean;
}

export interface Social {
  update(f: SocialFrame): void;
  /** The locked-on townsgnome, or null. */
  readonly target: Npc | null;
}

/** A speaker's bubble: the sprite, seconds left, and the townsgnome it follows (null for the player). */
interface Bubble { sprite: THREE.Sprite; t: number; npc: Npc | null }

/** A compliment or taunt waiting for the townsgnome to answer it (the answer comes SOCIAL-style after a short beat). */
interface Pending { npc: Npc; action: SocialAction; wasHostile: boolean; delay: number }

const PLAYER_KEY = 'player';
const PLAYER_BUBBLE_Y = 2.2;
const BUBBLE_Y = 2.2;
const MARKER_Y = 1.55;
const SHOT_CHECK_EVERY = 0.5;
const REMARK_CHECK_EVERY = 0.5;
const GIVE_UP_DISTANCE = 25;
const REACTION_DELAY = 0.6;

export function createSocial(deps: SocialDeps): Social {
  const { scene, camera, ui, npcs, player } = deps;
  const hud = createSocialHud(ui);

  const bubbles = new Map<'player' | number, Bubble>();
  let target: Npc | null = null;
  let pending: Pending | null = null;
  let hostileLast = new Set<number>();
  let lastAimedId: number | null = null;
  let lastPX = NaN;
  let lastPZ = NaN;
  let playerSpeed = 0;
  const nextBumpAt = new Map<number, number>();
  let nextShotAt = 0;
  let nextRemarkCheckAt = 0;
  let nextRemarkAt = 0;
  const remarked = new Set<number>();
  let lastTalkAt = -Infinity;
  let now = 0;

  const byId = (id: number): Npc | undefined => npcs.list.find((n) => n.id === id);

  const temperOf = (n: Npc): Temper => npcs.temperOf?.(n) ?? 'normal';
  const memOf = (n: Npc): SocialMemory => npcs.memoryOf?.(n) ?? freshMemory();

  function removeBubble(key: 'player' | number): void {
    const b = bubbles.get(key);
    if (!b) return;
    scene.remove(b.sprite);
    const mat = b.sprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.dispose();
    bubbles.delete(key);
  }

  function say(speaker: 'player' | Npc, name: string, text: string): void {
    const key = speaker === 'player' ? PLAYER_KEY : speaker.id;
    removeBubble(key);
    const sprite = makeBubbleSprite(name, text);
    sprite.scale.set(3.4, 1.18, 1);
    scene.add(sprite);
    bubbles.set(key, { sprite, t: SOCIAL.bubbleSeconds, npc: speaker === 'player' ? null : speaker });
  }

  function stepBubbles(dt: number): void {
    for (const [key, b] of bubbles) {
      b.t -= dt;
      if (b.t <= 0 || (b.npc && b.npc.state === 'ragdoll')) {
        removeBubble(key);
        continue;
      }
      if (b.npc) {
        const n = b.npc;
        b.sprite.position.set(n.x, heightAt(n.x, n.z) + BUBBLE_Y, n.z);
      } else {
        b.sprite.position.set(player.x, player.y + PLAYER_BUBBLE_Y, player.z);
      }
    }
  }

  function react(n: Npc, kind: ReactionKind): void {
    npcs.react?.(n, kind, player.x, player.z);
  }

  function pickRandom<T>(xs: readonly T[]): T {
    return xs[Math.floor(Math.random() * xs.length)];
  }

  npcs.onSwing = (n: Npc) => {
    deps.player.hurt(SOCIAL.punchDamage);
    if (Math.random() < 0.3) say(n, n.name, sayLine('swing'));
  };

  function update(f: SocialFrame): void {
    now += f.dt;

    // Player speed for bump detection (measured every frame, even when talking is off).
    if (Number.isNaN(lastPX)) { lastPX = player.x; lastPZ = player.z; }
    const moved = Math.hypot(player.x - lastPX, player.z - lastPZ);
    playerSpeed = f.dt > 0 ? moved / f.dt : 0;
    lastPX = player.x; lastPZ = player.z;

    for (const n of npcs.list) {
      const mem = npcs.memoryOf?.(n);
      if (mem) cool(mem, f.dt);
    }
    npcs.setPlayerOnFoot?.(!f.inVehicle);

    // Fights end: a gnome that stopped being hostile and is calm again, near the player, gives up with a line.
    const hostileNow = new Set<number>();
    for (const n of npcs.list) if (n.state === 'hostile') hostileNow.add(n.id);
    for (const id of hostileLast) {
      if (hostileNow.has(id)) continue;
      const n = byId(id);
      if (!n || (n.state !== 'idle' && n.state !== 'walk')) continue;
      if (Math.hypot(n.x - player.x, n.z - player.z) < GIVE_UP_DISTANCE) say(n, n.name, sayLine('give-up'));
    }
    hostileLast = hostileNow;

    if (!f.canTalk || f.inVehicle) {
      hud.hide();
      target = null;
      pending = null;
      stepBubbles(f.dt);
      return;
    }

    // Lock-on.
    const cands = npcs.list
      .filter((n) => n.state === 'walk' || n.state === 'idle' || n.state === 'hostile')
      .map((n) => ({ id: n.id, x: n.x, z: n.z }));
    const aiming = f.aimT > 0.5;
    const dirX = aiming ? f.aimDirX : Math.sin(player.yaw);
    const dirZ = aiming ? f.aimDirZ : Math.cos(player.yaw);
    const lockedId = pickLockTarget(cands, { x: player.x, z: player.z, dirX, dirZ, aiming }, target?.id ?? null);
    target = lockedId == null ? null : (byId(lockedId) ?? null);

    // Marker.
    if (target) {
      const t = target;
      const v = new THREE.Vector3(t.x, heightAt(t.x, t.z) + MARKER_Y, t.z).project(camera);
      const onScreen = v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1;
      hud.show({
        x: (v.x + 1) / 2 * window.innerWidth,
        y: (1 - v.y) / 2 * window.innerHeight,
        name: t.name,
        hostile: t.state === 'hostile',
        onScreen,
      });
    } else {
      hud.show(null);
    }

    const ctx: SocialContext = { armed: f.armed, heat: f.heat };

    // Player talks.
    const action = hud.take();
    if (action && target && now - lastTalkAt >= SOCIAL.talkCooldown) {
      lastTalkAt = now;
      say('player', 'You', sayLine(action));
      deps.playEmote(pickRandom(PLAYER_ANIMS[action]));
      pending = { npc: target, action, wasHostile: target.state === 'hostile', delay: REACTION_DELAY };
    }

    // The answer to a compliment or taunt, after a short beat.
    if (pending) {
      pending.delay -= f.dt;
      if (pending.delay <= 0) {
        const p = pending;
        pending = null;
        const n = p.npc;
        if (n.state !== 'ragdoll' && n.state !== 'flee') {
          const mem = memOf(n);
          const kind = reactTo(temperOf(n), p.action, mem, ctx);
          react(n, kind);
          // Turn-taking: the player's line clears so the answer gets the screen (bubbles show at most two at once).
          removeBubble('player');
          say(n, n.name, sayLine(kind));

          if (p.action === 'compliment' && (kind === 'thanks' || kind === 'flattered')) deps.increment('gta-smooth-talker');
          if (p.action === 'taunt' && kind === 'attack') deps.unlock('gta-fighting-words');
          if (p.wasHostile && p.action === 'compliment' && kind !== 'attack' && kind !== 'scared') {
            deps.unlock('gta-peacemaker');
            deps.toast(`${n.name} calms down.`, 2500);
          }
        }
      }
    }

    // Aimed at: a gun raised on a townsgnome it has not already reacted to.
    if (aiming && f.armed && target && target.id !== lastAimedId) {
      lastAimedId = target.id;
      const t = target;
      const r = provoke(temperOf(t), 'aimed-at', memOf(t), ctx);
      if (r) {
        react(t, r);
        say(t, t.name, sayLine(r === 'scared' ? 'aimed-at' : r));
      }
    }

    // Bumped: walking into a townsgnome at speed.
    if (playerSpeed > SOCIAL.bumpSpeed) {
      for (const n of npcs.list) {
        if (n.state !== 'walk' && n.state !== 'idle') continue;
        if (Math.hypot(n.x - player.x, n.z - player.z) > SOCIAL.bumpReach) continue;
        if (now < (nextBumpAt.get(n.id) ?? -Infinity)) continue;
        nextBumpAt.set(n.id, now + SOCIAL.bumpCooldown);
        const r = provoke(temperOf(n), 'bump', memOf(n), ctx);
        if (r) {
          react(n, r);
          say(n, n.name, sayLine(r === 'attack' ? 'attack' : 'bump'));
        }
      }
    }

    // Gunfire nearby.
    if (f.shot && now >= nextShotAt) {
      nextShotAt = now + SHOT_CHECK_EVERY;
      let spoke = false;
      for (const n of npcs.list) {
        if (n.state === 'ragdoll' || n.state === 'flee') continue;
        if (Math.hypot(n.x - player.x, n.z - player.z) > SOCIAL.shotRange) continue;
        const r = provoke(temperOf(n), 'shot-near', memOf(n), ctx);
        if (!r) continue;
        react(n, r);
        if (!spoke) {
          say(n, n.name, sayLine(r === 'scared' ? 'scared' : r));
          spoke = true;
        }
      }
    }

    // Unprompted remarks as the player walks past.
    if (now >= nextRemarkCheckAt) {
      nextRemarkCheckAt = now + REMARK_CHECK_EVERY;
      if (now >= nextRemarkAt) {
        let best: Npc | null = null;
        let bestD: number = SOCIAL.remarkRange;
        for (const n of npcs.list) {
          if (n === target || remarked.has(n.id)) continue;
          if (n.state !== 'walk' && n.state !== 'idle') continue;
          const d = Math.hypot(n.x - player.x, n.z - player.z);
          if (d <= bestD) { bestD = d; best = n; }
        }
        if (best && Math.random() < SOCIAL.remarkChance) {
          const r = remarkFor(temperOf(best), memOf(best), ctx);
          if (r) {
            react(best, r);
            say(best, best.name, sayLine(r));
            remarked.add(best.id);
            nextRemarkAt = now + SOCIAL.remarkCooldown;
          }
        }
      }
    }

    stepBubbles(f.dt);
  }

  return {
    update,
    get target() { return target; },
  };
}
