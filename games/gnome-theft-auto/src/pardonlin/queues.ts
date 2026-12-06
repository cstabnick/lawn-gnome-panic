// Pardonlin's queues (FX10, G2#5): the town's defining joke, with gnomes in it. Each queue is a baked crowd
// (crowd.ts bakeGnomeCrowd: one draw call) plus its props (one merged group); a named head of each big queue talks
// (QUEUE_RESIDENTS). life.ts creates it and updates it every frame.
//
// The data is plain: a queue is a few straight `lines` of gnomes, each from a first spot to a last spot on the lane
// beside the rope, all facing the front of the queue. queueMembers() turns that into CrowdMembers (seeded jitter so the
// line is human, not a grid) and is pure, so the test needs no scene.
import * as THREE from 'three';
import { buildStaticPrefabs, type StaticPrefabPlacement } from '@lawn/prefabs';
import type { GnomeLook } from '@lawn/gnome';
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import { heightAt } from '../terrain/terrain';
import { bakeGnomeCrowd, CONTINENTAL_CROWD_LOOKS, type CrowdMember } from './crowd';
import { bakeryQueueOpen } from './clock';
import { seededRandom } from './life';

const PI = Math.PI;

/** A straight run of queuers, `n` of them evenly from `from` to `to` (both inclusive), all facing `yaw`. */
interface QueueLine {
  from: readonly [number, number];
  to: readonly [number, number];
  n: number;
  yaw: number;
}

/** A queuer placed by hand (a picnic sitter): `look` indexes CONTINENTAL_CROWD_LOOKS. */
interface QueueSpecial {
  x: number;
  z: number;
  yaw: number;
  look: number;
  idle: string;
  sit?: boolean;
  /** Metres above the ground (a blanket). */
  lift?: number;
}

export interface QueueDef {
  id: string;
  /** Shown only while the bakery's morning queue stands (clock.ts bakeryQueueOpen). */
  when?: 'morning';
  lines: readonly QueueLine[];
  specials?: readonly QueueSpecial[];
  /** Idle rows handed out in order down the line, round and round. */
  idles: readonly string[];
  /** Props of the queue (blanket, dog, stool, newspaper): merged into one group. `y` is added to the ground. */
  props?: readonly StaticPrefabPlacement[];
  seed: number;
  /** Every n-th queuer (from this index) is a tourist. 0: none. */
  tourists?: readonly number[];
}

/** Tourists: bright hats, glasses, a holiday shirt. */
const TOURIST_LOOKS: readonly Partial<GnomeLook>[] = [
  { hat: 0xe0a030, shirt: 0x3a8f6f, skin: 0xf1c27d, glasses: true },
  { hat: 0xd4452f, shirt: 0xf5efe4, skin: 0xffdbac, glasses: true, beard: 0x8a6a3a },
  { hat: 0x2f8fd0, shirt: 0xe8822e, skin: 0xc68642, glasses: true },
];

// The reading, watching, tapping, phoning, sipping, yawning and waiting a queue is made of.
const IDLES_A = ['check-watch', 'read', 'tap-foot', 'phone-call', 'yawn', 'sip-drink', 'cross-arms', 'idle-pompous', 'eat-snack', 'look-around', 'think'];
const IDLES_B = ['read', 'tap-foot', 'yawn', 'check-watch', 'sip-drink', 'phone-call', 'cross-arms', 'think'];

export const QUEUES: readonly QueueDef[] = [
  {
    // The Bean Tower: the front is the ticket kiosk (-1493, -336); the line runs west down the first lane (z -339).
    id: 'bean-tower', seed: 11, idles: IDLES_A, tourists: [1, 6, 9],
    lines: [
      { from: [-1501.2, -340.7], to: [-1507.8, -340.7], n: 6, yaw: PI / 2 },
      { from: [-1511.6, -340.8], to: [-1514.0, -340.8], n: 3, yaw: PI / 2 },
      { from: [-1520.9, -340.7], to: [-1522.2, -340.7], n: 2, yaw: PI / 2 },
    ],
    specials: [
      // A picnic in the line: two gnomes on the blanket.
      { x: -1518.15, z: -340.0, yaw: PI / 2, look: 4, idle: 'sit-ground', sit: true, lift: 0.03 },
      { x: -1516.95, z: -340.45, yaw: -PI / 2 - 0.2, look: 8, idle: 'sit-ground', sit: true, lift: 0.03 },
    ],
    props: [
      { id: 'picnic-blanket-spread', x: -1517.55, z: -340.2, yaw: 0 },
      { id: 'wicker-basket', x: -1517.4, z: -340.55, scale: 1.4, yaw: 0.5 },
      { id: 'pl-dachshund', x: -1514.9, z: -340.1, yaw: PI / 2 - 0.3 },
      { id: 'stool', x: -1524.2, z: -340.9, trim: 0x8a5a2b },
      { id: 'pl-newspaper', x: -1524.2, y: 0.4, z: -340.9, yaw: 0.4, scale: 0.8 },
    ],
  },
  {
    // The carousel: the line stands west of the rope, facing south to the horses.
    id: 'carousel', seed: 23, idles: IDLES_B, tourists: [2],
    lines: [{ from: [-1508.9, -217.2], to: [-1508.9, -222.4], n: 5, yaw: 0 }],
    props: [{ id: 'pl-newspaper', x: -1506.9, z: -219.4, yaw: 0.8 }],
  },
  {
    // The queue for the queue: south of its rope, facing east to the back of the Platz queue.
    id: 'queue-for-queue', seed: 37, idles: ['tap-foot', 'check-watch', 'read', 'yawn', 'cross-arms'], tourists: [],
    lines: [{ from: [-1496.0, -187.8], to: [-1492.2, -187.8], n: 4, yaw: PI / 2 }],
  },
  {
    // The bakery: Brigitte's queue, morning only. West of the rope, facing north to her.
    id: 'bakery', when: 'morning', seed: 41, idles: ['phone-call', 'read', 'check-watch', 'tap-foot', 'yawn', 'sip-drink', 'think'], tourists: [],
    lines: [{ from: [-1521.65, 133.7], to: [-1521.65, 139.3], n: 6, yaw: PI }],
    props: [{ id: 'pl-baguette', x: -1522.9, z: 136.4, y: 0.03, rot: [PI / 2, 0, 0] }],
  },
  {
    // The harbourmaster's kiosk on Basin Quay: three in a short column running down from the window.
    id: 'basin-kiosk', seed: 53, idles: ['check-watch', 'sip-drink', 'yawn', 'tap-foot'], tourists: [],
    lines: [{ from: [-1472.1, 1023.9], to: [-1472.1, 1026.1], n: 3, yaw: PI }],
  },
  {
    // The queue for nothing (Left Bank): four behind Pascal Waite, who faces the wrong way. The line runs west.
    id: 'lb-nothing', seed: 67, idles: ['yawn', 'read', 'cross-arms', 'check-watch', 'tap-foot'], tourists: [],
    lines: [{ from: [-1737.8, -223.1], to: [-1741.8, -223.1], n: 4, yaw: PI / 2 }],
  },
];

/** Every queue's gnomes (pure: no scene). */
export function queueMembers(): { queue: string; members: CrowdMember[] }[] {
  return QUEUES.map((q) => {
    const rand = seededRandom(q.seed);
    const members: CrowdMember[] = [];
    let i = 0;
    for (const ln of q.lines) {
      for (let k = 0; k < ln.n; k++) {
        const f = ln.n === 1 ? 0 : k / (ln.n - 1);
        const x = ln.from[0] + (ln.to[0] - ln.from[0]) * f + (rand() - 0.5) * 0.16;
        const z = ln.from[1] + (ln.to[1] - ln.from[1]) * f + (rand() - 0.5) * 0.16;
        const tourist = q.tourists?.includes(i) ?? false;
        const base = tourist ? TOURIST_LOOKS[i % TOURIST_LOOKS.length] : CONTINENTAL_CROWD_LOOKS[(i * 4 + q.seed) % CONTINENTAL_CROWD_LOOKS.length];
        members.push({
          x: +x.toFixed(2), z: +z.toFixed(2), yaw: ln.yaw + (rand() - 0.5) * 0.3, look: base,
          idle: q.idles[i % q.idles.length], t: +(rand() * 3).toFixed(2),
        });
        i++;
      }
    }
    for (const s of q.specials ?? []) {
      members.push({
        x: s.x, z: s.z, yaw: s.yaw, look: CONTINENTAL_CROWD_LOOKS[s.look], idle: s.idle, sit: s.sit,
        t: +(rand() * 3).toFixed(2), y: s.lift !== undefined ? heightAt(s.x, s.z) + s.lift : undefined,
      });
    }
    return { queue: q.id, members };
  });
}

/** The talking heads of the queues (plans.ts pardonlinResidents adds them to the town's residents). */
export const QUEUE_RESIDENTS: readonly AmbientGnomeDef[] = [
  {
    id: 'pl-tower-queue-head', name: 'Évariste Longuet', x: -1499.6, z: -340.5, yaw: PI / 2, idle: 'wait-bus',
    look: { hat: 0x7a1f2b, shirt: 0xc9b99b, pants: 0x3a3a44, skin: 0xe0ac69, beard: 0xd8d8d8 },
    bubble: 'I joined when the tower was still a bean. The kiosk has not opened since. I am patient.',
  },
  {
    id: 'pl-tower-queue-mid', name: 'Apolline Lenteur', x: -1509.7, z: -340.8, yaw: PI / 2, idle: 'check-watch',
    look: { hat: 0x2e4a2e, shirt: 0xf5efe4, skin: 0xffdbac, dress: true, hair: { color: 0x6b3a1e, style: 'bun' } },
    bubble: 'Third day. We have a rota, a flask and a petition. The petition is about the rota.',
  },
  {
    id: 'pl-queue-for-queue-head', name: 'Mireille Attente', x: -1490.8, z: -187.9, yaw: PI / 2, idle: 'tap-foot',
    look: { hat: 0x1f2a44, shirt: 0xf5efe4, pants: 0x2c3e50, skin: 0xc68642, glasses: true },
    bubble: 'I am first in the queue for the queue. My place in the real one is guaranteed. Eventually.',
  },
];

export interface QueueCrowds {
  update(dt: number, px: number, pz: number): void;
}

/** Beyond this distance (m) from a queue's middle it is hidden. */
const FAR = 220;
const FAR_SQ = FAR * FAR;

interface Built {
  def: QueueDef;
  cx: number;
  cz: number;
  nodes: THREE.Object3D[];
}

/** `phase`: the world clock (clock.ts bakeryQueueOpen shows the bakery's morning queue). */
export function createQueueCrowds(scene: THREE.Scene, phase: () => number): QueueCrowds {
  const built: Built[] = [];
  const all = queueMembers();
  for (let i = 0; i < QUEUES.length; i++) {
    const def = QUEUES[i];
    const { members } = all[i];
    if (!members.length) continue;
    const nodes: THREE.Object3D[] = [];
    const crowd = bakeGnomeCrowd(members, `pl-queue-${def.id}`);
    if (crowd) nodes.push(crowd);
    if (def.props?.length) {
      const placements = def.props.map((p) => ({ ...p, y: heightAt(p.x, p.z) + (p.y ?? 0) }));
      nodes.push(buildStaticPrefabs(placements, { lights: false, name: `pl-queue-props-${def.id}` }));
    }
    let cx = 0, cz = 0;
    for (const m of members) { cx += m.x; cz += m.z; }
    for (const n of nodes) scene.add(n);
    built.push({ def, cx: cx / members.length, cz: cz / members.length, nodes });
  }
  return {
    update(_dt, px, pz) {
      const open = bakeryQueueOpen(phase());
      for (const b of built) {
        const dx = b.cx - px, dz = b.cz - pz;
        const show = dx * dx + dz * dz < FAR_SQ && (b.def.when !== 'morning' || open);
        for (const n of b.nodes) if (n.visible !== show) n.visible = show;
      }
    },
  };
}
