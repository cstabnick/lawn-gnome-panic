// Street life: towns, outskirts, countryside, coast and wilds. Owned by one writer.
import type * as THREE from 'three';
import type { Actor, EventAnchor, EventDef, EventKit, SpawnContext } from '../types';

interface CastSpec {
  name: string;
  dx: number;
  dz: number;
  look?: { hat?: number; shirt?: number; beard?: number };
}

interface PropSpec {
  id: string;
  dx: number;
  dz: number;
  scale?: number;
}

interface Scene {
  at: EventAnchor;
  kit: EventKit;
  cast: Actor[];
  props: THREE.Object3D[];
}

interface Spec {
  id: string;
  title: string;
  hint: string;
  weight: number;
  cooldown: number;
  duration: number;
  when: (c: SpawnContext) => boolean;
  cast: readonly CastSpec[];
  props?: readonly PropSpec[];
  /** Lines spoken in turn, each by cast[i % cast.length]. */
  lines: readonly string[];
  /** The scene ends by itself after this many seconds (under duration). */
  endAt: number;
  endLine: string;
  /** Paid when the player stands within `radius` of the anchor for `stand` seconds. */
  reward?: { acorns: number; reason: string; stand: number; radius: number; line: string };
  /** Per-frame choreography. */
  motion?(s: Scene, t: number, dt: number): void;
}

/** If any gnome was cracked or knocked over, the rest run off and the event fails. */
function troubled(actors: readonly Actor[], kit: EventKit): boolean {
  if (!actors.some((a) => a.stopped())) return false;
  for (const a of actors) if (!a.stopped()) a.flee(kit.px(), kit.pz());
  return true;
}

function place(kit: EventKit, at: EventAnchor, dx: number, dz: number): { x: number; z: number } {
  return kit.offRoad(at.x + dx, at.z + dz);
}

function make(sp: Spec): EventDef {
  return {
    id: sp.id,
    title: sp.title,
    category: 'scene',
    hint: sp.hint,
    weight: sp.weight,
    cooldown: sp.cooldown,
    duration: sp.duration,
    anchor: 'walk',
    when: sp.when,
    start(kit, at) {
      const cast = sp.cast.map((c) => {
        const p = place(kit, at, c.dx, c.dz);
        return kit.gnome({ x: p.x, z: p.z, name: c.name, look: c.look });
      });
      const props = (sp.props ?? []).map((pr) => {
        const p = place(kit, at, pr.dx, pr.dz);
        const o = kit.prop(pr.id, p.x, p.z, 0, pr.scale);
        return o;
      });
      const scene: Scene = { at, kit, cast, props };
      let lineIdx = 0;
      let nextLine = 1.5;
      let standT = 0;
      let ended = false;
      return {
        update(dt, k) {
          if (troubled(cast, k)) {
            k.say(`${cast[0].name}: "Right, I'm off!"`, at.x, at.z);
            return 'failed';
          }
          if (ended) return 'gone';
          sp.motion?.(scene, k.t, dt);
          if (k.t >= nextLine && lineIdx < sp.lines.length) {
            const who = cast[lineIdx % cast.length];
            k.say(`${who.name}: "${sp.lines[lineIdx]}"`, who.x(), who.z());
            lineIdx++;
            nextLine = k.t + 5;
          }
          if (sp.reward && !k.inVehicle() && k.near(at.x, at.z, sp.reward.radius)) {
            standT += dt;
            if (standT >= sp.reward.stand) {
              k.reward(sp.reward.acorns, sp.reward.reason);
              k.say(`${cast[0].name}: "${sp.reward.line}"`, cast[0].x(), cast[0].z());
              return 'done';
            }
          }
          if (k.t >= sp.endAt) {
            k.say(`${cast[0].name}: "${sp.endLine}"`, cast[0].x(), cast[0].z());
            ended = true;
          }
          return 'running';
        },
        blip: () => ({ x: cast[0].x(), z: cast[0].z() }),
      };
    },
  };
}

/** Move a prop to (x, z) on the ground, facing `yaw`. */
function put(kit: EventKit, o: THREE.Object3D, x: number, z: number, yaw: number, lift = 0): void {
  o.position.set(x, kit.ground(x, z) + lift, z);
  o.rotation.y = yaw;
}

const BENCH_CRUMBS = make({
  id: 'bench-crumbs',
  title: 'Bench Crumbs',
  hint: 'Sit a while; the squirrel is watching',
  weight: 0.7,
  cooldown: 180,
  duration: 70,
  when: (c) =>
    c.biome === 'parkland' || c.biome === 'campus' || c.biome === 'estate' || (c.biome === 'city' && c.district === 'park-arts'),
  cast: [{ name: 'Dill Crumpet', dx: 0, dz: 0, look: { hat: 0x9a5b3a } }],
  props: [
    { id: 'bread-loaf', dx: 0.8, dz: 0.4 },
    { id: 'squirrel', dx: 2.2, dz: 1.2 },
  ],
  lines: [
    'A crust for you, a crust for me.',
    'Easy now, that is my whole lunch.',
    'He has brought friends. Of course he has.',
  ],
  endAt: 55,
  endLine: 'Out of bread. The squirrel has won.',
  reward: { acorns: 20, reason: 'Kept him company', stand: 6, radius: 5, line: 'Pull up a bench. Here, a crumb for the road.' },
  motion(s, t) {
    // The squirrel creeps up on the loaf, then bolts in little hops.
    const sq = s.props[1];
    const k = Math.min(1, t / 20);
    const x = s.at.x + 2.2 - 1.2 * k + Math.sin(t * 6) * 0.1;
    const z = s.at.z + 1.2 - 0.7 * k;
    put(s.kit, sq, x, z, Math.PI * 1.2, Math.abs(Math.sin(t * 5)) * 0.15);
  },
});

const CAT_CHASE = make({
  id: 'cat-chase',
  title: 'Runaway Cat',
  hint: 'A gnome chases a very smug cat',
  weight: 0.7,
  cooldown: 200,
  duration: 60,
  when: (c) => c.biome === 'parkland' || c.biome === 'estate' || c.biome === 'campus',
  cast: [{ name: 'Maple Tuft', dx: -4, dz: 0, look: { shirt: 0xb04a6a } }],
  props: [{ id: 'squirrel', dx: 0, dz: 0 }],
  lines: ['Biscuit! Come back, you fur-covered menace!', 'She has my whole sausage!', 'Cut her off by the hedge!'],
  endAt: 45,
  endLine: 'She is on the roof again. I give up.',
  reward: { acorns: 25, reason: 'Cheered on a cat chase', stand: 5, radius: 8, line: 'Nobody ever catches her. Thanks for trying.' },
  motion(s, t) {
    // The cat circles the anchor; the gnome runs after it, always one step behind.
    const a = t * 0.9;
    const cx = s.at.x + Math.cos(a) * 7;
    const cz = s.at.z + Math.sin(a) * 7;
    put(s.kit, s.props[0], cx, cz, -a, Math.abs(Math.sin(t * 7)) * 0.12);
    const b = a - 0.7;
    const p = s.kit.offRoad(s.at.x + Math.cos(b) * 7, s.at.z + Math.sin(b) * 7);
    s.cast[0].runTo(p.x, p.z);
  },
});

const GOOSE_CHASE = make({
  id: 'goose-chase',
  title: 'Goose Trouble',
  hint: 'He runs in circles, the goose in charge',
  weight: 0.6,
  cooldown: 220,
  duration: 60,
  when: (c) => c.biome === 'farmland' || c.biome === 'loch',
  cast: [{ name: 'Barley Stoop', dx: 0, dz: 5, look: { hat: 0x7a6a3a } }],
  props: [{ id: 'squirrel', dx: 0, dz: 3, scale: 1.2 }],
  lines: ['HONK-HONK yourself, you feathered tyrant!', 'It is the same goose! It is ALWAYS the same goose!', 'Somebody tell it the pond is public!'],
  endAt: 45,
  endLine: 'The goose has accepted my surrender.',
  reward: { acorns: 25, reason: 'Moral support against a goose', stand: 5, radius: 9, line: 'You stood your ground. Not many do.' },
  motion(s, t) {
    // Gnome runs a circle; the goose snaps at his heels.
    const a = t * 1.1;
    const p = s.kit.offRoad(s.at.x + Math.cos(a) * 6, s.at.z + Math.sin(a) * 6);
    s.cast[0].runTo(p.x, p.z);
    const b = a - 0.55;
    put(s.kit, s.props[0], s.at.x + Math.cos(b) * 6, s.at.z + Math.sin(b) * 6, -b, Math.abs(Math.sin(t * 8)) * 0.1);
  },
});

const SCARECROW_PRANK = make({
  id: 'scarecrow-prank',
  title: 'Scarecrow Prank',
  hint: 'Two farmhands, one very still scarecrow',
  weight: 0.7,
  cooldown: 240,
  duration: 80,
  when: (c) => c.biome === 'farmland',
  cast: [
    { name: 'Hob Furrow', dx: -2, dz: 1, look: { hat: 0x8a6a3a } },
    { name: 'Tansy Rake', dx: -3, dz: 2.5, look: { hat: 0x8a6a3a, shirt: 0x6b8e3a } },
    { name: 'Old Gorse', dx: 2, dz: 0, look: { hat: 0xc9a85a, shirt: 0xb8a070 } },
    { name: 'Pip Straw', dx: 0, dz: 8, look: { hat: 0x5a4a2a } },
  ],
  props: [{ id: 'crate', dx: 3, dz: 0.5 }],
  lines: [
    'Shh. He has not clocked him yet.',
    'Stand dead still, Gorse. Think of turnips.',
    'Here he comes. Wait for it...',
    'BOO! Ha! Got him! Fell straight in the furrow!',
  ],
  endAt: 60,
  endLine: 'That is the third time this week. He never learns.',
  reward: { acorns: 30, reason: 'Kept the prank secret', stand: 7, radius: 6, line: 'Not a word to Pip. Here, for your silence.' },
  motion(s, t) {
    // Pip wanders in from the field towards the scarecrow, jumps at the reveal, flees; the scarecrow never moves.
    const pip = s.cast[3];
    const scare = s.cast[2];
    scare.hold(s.at.x + 2, s.at.z);
    if (t < 22) {
      const p = s.kit.offRoad(s.at.x + 2, s.at.z + 3);
      pip.walkTo(p.x, p.z);
    } else if (t < 30) {
      pip.runTo(s.at.x + 12, s.at.z + 12);
    }
  },
});

const SHORE_ANGLER = make({
  id: 'shore-angler',
  title: 'Shore Angler',
  hint: 'Stand by and watch what he reels in',
  weight: 0.8,
  cooldown: 180,
  duration: 80,
  when: (c) => c.biome === 'coast' || c.biome === 'loch',
  cast: [{ name: 'Kelp Dabbler', dx: 0, dz: 0, look: { hat: 0x3a6a8a, shirt: 0x4a7a9a } }],
  props: [{ id: 'crate', dx: -1.2, dz: 0.4, scale: 0.6 }],
  lines: [
    'Big one. I can feel it. Something big.',
    'Steady, steady... it is pulling like a barge!',
    'It is... a boot. Fourth one this season.',
    'Left boot again. Where is the right?',
  ],
  endAt: 65,
  endLine: 'Back in it goes. The fish can keep the right one.',
  reward: { acorns: 35, reason: 'Witnessed the great boot', stand: 6, radius: 7, line: 'A witness! Have a tip: never fish by the shoe shop.' },
  motion(s, t) {
    s.cast[0].face(s.at.x + 6, s.at.z + 6);
    // The catch (a sack, a boot in all but name) is pulled up after 15 s.
    const k = Math.min(1, Math.max(0, (t - 15) / 8));
    put(s.kit, s.props[0], s.at.x + 6 - 5 * k, s.at.z + 6 - 5 * k, t, k > 0 ? 0.1 : -5);
  },
});

const LOST_HIKER = make({
  id: 'lost-hiker',
  title: 'Lost Hiker',
  hint: 'Point the way for a map held upside-down',
  weight: 0.8,
  cooldown: 200,
  duration: 90,
  when: (c) =>
    c.biome === 'highland' || c.biome === 'forest' || c.biome === 'preserve' || c.biome === 'tundra' || c.biome === 'desert',
  cast: [{ name: 'Ferndale Plod', dx: 0, dz: 0, look: { hat: 0xc04a2a, shirt: 0x2a6a4a } }],
  lines: [
    'Excuse me, is this the way to the Big Lump?',
    'The map says I am in a lake. I am not in a lake.',
    'Ah. It was upside down. That explains the lake.',
  ],
  endAt: 70,
  endLine: 'North is that way. Probably. Cheerio!',
  reward: { acorns: 40, reason: 'Pointed a hiker home', stand: 4, radius: 5, line: 'You are a lifesaver. Take this trail money.' },
  motion(s, t) {
    // Turns slowly on the spot, hunting for a landmark, until the player is close.
    const near = s.kit.near(s.at.x, s.at.z, 8);
    if (near) s.cast[0].face(s.kit.px(), s.kit.pz());
    else s.cast[0].face(s.at.x + Math.cos(t * 0.6) * 10, s.at.z + Math.sin(t * 0.6) * 10);
  },
});

const ROADSIDE_STAND_ARGUMENT = make({
  id: 'roadside-stand-argument',
  title: 'Roadside Haggle',
  hint: 'Two gnomes, one seed-cake, no mercy',
  weight: 0.7,
  cooldown: 220,
  duration: 70,
  when: (c) => c.biome === 'farmland' || c.biome === 'estate' || c.biome === 'continental',
  cast: [
    { name: 'Marjoram Till', dx: 0, dz: 0, look: { hat: 0xd9a84a } },
    { name: 'Sedge Burrow', dx: 1.8, dz: 0.2, look: { shirt: 0x5a4a8a } },
  ],
  props: [
    { id: 'table', dx: 0.9, dz: -0.8 },
    { id: 'seed-cake', dx: 0.9, dz: -0.8 },
  ],
  lines: [
    'Six Acorns for a seed-cake? It is mostly seed!',
    'Seed is the expensive bit, madam!',
    'Four, and I will not mention the crumbs.',
    'Five and you carry it yourself. Final offer.',
  ],
  endAt: 55,
  endLine: 'Fine. Five. Highway robbery, this.',
  reward: { acorns: 20, reason: 'Settled a haggle', stand: 5, radius: 6, line: 'You break the tie! Split the cake. Take a slice.' },
  motion(s, t) {
    s.cast[0].face(s.cast[1].x(), s.cast[1].z());
    s.cast[1].face(s.cast[0].x(), s.cast[0].z());
    put(s.kit, s.props[1], s.props[0].position.x, s.props[0].position.z, 0, 0.8);
    void t;
  },
});

const CAMPUS_PRANK = make({
  id: 'campus-prank',
  title: 'Statue Hat Heist',
  hint: 'Students borrow the founder\'s pointy hat',
  weight: 0.7,
  cooldown: 220,
  duration: 80,
  when: (c) => c.biome === 'campus',
  cast: [
    { name: 'Thistle Quill', dx: -3, dz: 1.5, look: { hat: 0x2a3a8a } },
    { name: 'Rowan Inkwell', dx: -3.5, dz: -1, look: { hat: 0x8a2a3a } },
  ],
  props: [{ id: 'crate', dx: 0, dz: 0, scale: 1.4 }],
  lines: [
    'Keep watch. I am going up for the pointy-hat.',
    'It is not stealing. It is a long-term loan.',
    'Done! He looks better bareheaded. Run!',
  ],
  endAt: 60,
  endLine: 'The hat will be back by morning. Mostly.',
  reward: { acorns: 30, reason: 'Kept lookout for students', stand: 6, radius: 7, line: 'Good lookout. The dean never knew. Cheers!' },
  motion(s, t) {
    const a = s.cast[0];
    const b = s.cast[1];
    if (t < 20) {
      a.walkTo(s.at.x - 1.2, s.at.z + 0.6);
      b.face(s.at.x - 8, s.at.z - 8);
    } else if (t < 32) {
      a.runTo(s.at.x - 14, s.at.z + 6);
      b.runTo(s.at.x - 14, s.at.z - 6);
    }
  },
});

export const LIFE_OUTSIDE: readonly EventDef[] = [
  BENCH_CRUMBS,
  CAT_CHASE,
  GOOSE_CHASE,
  SCARECROW_PRANK,
  SHORE_ANGLER,
  LOST_HIKER,
  ROADSIDE_STAND_ARGUMENT,
  CAMPUS_PRANK,
];
