// Street life: crowds, comedy and arguments (city). Owned by one writer.
import type { Actor, EventDef, EventKit } from '../types';

function fwd(yaw: number): { x: number; z: number } {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** If any scene gnome was cracked or knocked over, the rest run off and the event fails. */
function troubled(actors: readonly Actor[], kit: EventKit): boolean {
  if (!actors.some((a) => a.stopped())) return false;
  for (const a of actors) if (!a.stopped()) a.flee(kit.px(), kit.pz());
  return true;
}

/** Tell a gnome's line once the clock passes `t`; returns the next index. */
type Beat = { t: number; who: number; line: string };
function playBeats(beats: readonly Beat[], i: number, kit: EventKit, actors: readonly Actor[]): number {
  if (i < beats.length && kit.t >= beats[i].t) {
    const b = beats[i];
    const a = actors[b.who];
    kit.say(`${a.name}: "${b.line}"`, a.x(), a.z());
    return i + 1;
  }
  return i;
}

/** Counts up while the player is on foot within r of (x, z); resets when they leave. */
function stayTimer(kit: EventKit, dt: number, x: number, z: number, r: number, t: number): number {
  return !kit.inVehicle() && kit.near(x, z, r) ? t + dt : 0;
}

const BUSKER_CROWD: EventDef = {
  id: 'busker-crowd',
  title: 'Busker Crowd',
  category: 'scene',
  hint: 'Stand with the crowd and toss a tip',
  weight: 1.2,
  cooldown: 220,
  duration: 90,
  anchor: 'walk',
  when: (c) => c.biome === 'city' && (c.district === 'downtown' || c.district === 'park-arts'),
  start(kit, at) {
    const f = fwd(at.yaw);
    const star = kit.gnome({ x: at.x, z: at.z, name: 'Basil Spoon' });
    star.face(at.x + f.x * 4, at.z + f.z * 4);
    kit.prop('gsr-upright-bass', at.x - f.x * 1.4, at.z - f.z * 1.4, at.yaw);
    const fans = [0, 1, 2, 3, 4].map((i) => {
      const a = at.yaw + (i - 2) * 0.6;
      const g = kit.gnome({ x: at.x + 4 * Math.sin(a), z: at.z + 4 * Math.cos(a) });
      g.face(at.x, at.z);
      return g;
    });
    const all = [star, ...fans];
    const songs = [
      'This one goes out to the compost heap.',
      'Two chords, five fans, no regrets!',
      'Thank you, thank you, put the acorns in the hat.',
    ];
    let next = 2;
    let stay = 0;
    return {
      update(dt, k) {
        if (troubled(all, k)) return 'failed';
        if (k.t >= next) {
          next = k.t + 7;
          k.say(`${star.name}: "${k.pick(songs)}"`, at.x, at.z);
          k.fx.confetti(at.x, k.ground(at.x, at.z) + 2, at.z);
          k.say(`${k.pick(fans).name}: "*clap clap clap*"`, at.x, at.z);
        }
        stay = stayTimer(k, dt, at.x, at.z, 6, stay);
        if (stay >= 3) {
          k.reward(30, 'Busker crowd tip');
          k.say(`${star.name}: "A generous soul! Everyone, a hand for them!"`, at.x, at.z);
          return 'done';
        }
        return 'running';
      },
    };
  },
};

const BIN_SCENE: EventDef = {
  id: 'bin-scene',
  title: 'Bin Preacher',
  category: 'scene',
  hint: 'A gnome proclaims from a crate. Watch.',
  weight: 1,
  cooldown: 180,
  duration: 60,
  anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    kit.prop('crate', at.x, at.z, at.yaw);
    const orator = kit.gnome({ x: at.x, z: at.z - 0.6, name: 'Thistle Pail' });
    const shooer = kit.gnome({ x: at.x + 9, z: at.z, name: 'Mrs Doily Rake' });
    shooer.face(at.x, at.z);
    const all = [orator, shooer];
    const beats: Beat[] = [
      { t: 2, who: 0, line: 'Hear me! The bins are a lie!' },
      { t: 7, who: 0, line: 'Nobody empties the bins of the mind!' },
      { t: 12, who: 1, line: 'Get down from there, Thistle, that is the compost crate.' },
      { t: 16, who: 0, line: 'I will not be moved by compost!' },
      { t: 20, who: 1, line: 'Shoo! SHOO! Or I fetch the Watch.' },
    ];
    let bi = 0;
    let moved = false;
    return {
      update(_dt, k) {
        if (troubled(all, k)) return 'failed';
        bi = playBeats(beats, bi, k, all);
        if (k.t > 11 && !moved) {
          moved = true;
          shooer.walkTo(at.x + 1.8, at.z);
        }
        if (k.t > 22) {
          orator.walkTo(at.x - 18, at.z - 6);
          shooer.walkTo(at.x + 14, at.z + 8);
        }
        if (k.t > 36) return 'gone';
        return 'running';
      },
    };
  },
};

const BENCH_SOAPBOX: EventDef = {
  id: 'bench-soapbox',
  title: 'Soapbox Orator',
  category: 'scene',
  hint: 'An orator addresses no one. A heckler agrees.',
  weight: 1,
  cooldown: 200,
  duration: 70,
  anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    kit.prop('table', at.x, at.z, at.yaw);
    const orator = kit.gnome({ x: at.x, z: at.z - 1.2, name: 'Cumin Boothby' });
    const heckler = kit.gnome({ x: at.x + 7, z: at.z + 3, name: 'Pip Dandelion' });
    heckler.face(at.x, at.z);
    const all = [orator, heckler];
    const beats: Beat[] = [
      { t: 2, who: 0, line: 'Fellow gnomes! Friends! Neighbours! ...Anyone?' },
      { t: 8, who: 0, line: 'I say the Yard needs more benches and fewer meetings!' },
      { t: 14, who: 1, line: 'Boo! Meetings are the only warm room in Turfton!' },
      { t: 19, who: 0, line: 'A heckler! My first! I am touched.' },
      { t: 25, who: 1, line: 'Sit down, Cumin. You are standing on a table.' },
      { t: 30, who: 0, line: 'I am elevated, not standing. There is a difference.' },
    ];
    let bi = 0;
    return {
      update(_dt, k) {
        if (troubled(all, k)) return 'failed';
        bi = playBeats(beats, bi, k, all);
        if (k.t > 36) {
          heckler.walkTo(at.x + 18, at.z + 10);
        }
        if (k.t > 42) return 'gone';
        return 'running';
      },
    };
  },
};

const ARGUING_COUPLE: EventDef = {
  id: 'arguing-couple',
  title: 'Lovers Quarrel',
  category: 'scene',
  hint: 'Stay close and you may get dragged in',
  weight: 1.2,
  cooldown: 200,
  duration: 60,
  anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const f = fwd(at.yaw);
    const a = kit.gnome({ x: at.x - f.z * 1.2, z: at.z + f.x * 1.2, name: 'Marigold Tuft' });
    const b = kit.gnome({ x: at.x + f.z * 1.2, z: at.z - f.x * 1.2, name: 'Barnaby Tuft' });
    a.face(b.x(), b.z());
    b.face(a.x(), a.z());
    const all = [a, b];
    const beats: Beat[] = [
      { t: 2, who: 0, line: 'You said you would water the ferns. FERNS, Barnaby.' },
      { t: 7, who: 1, line: 'I watered them! In spirit!' },
      { t: 12, who: 0, line: 'That is it. I am going to Mother Tuft. In Fescue.' },
      { t: 17, who: 1, line: 'Fine! Go! ...Take the umbrella, it looks like rain.' },
    ];
    let bi = 0;
    let stay = 0;
    let asked = false;
    return {
      update(dt, k) {
        if (troubled(all, k)) return 'failed';
        bi = playBeats(beats, bi, k, all);
        if (k.t > 18) a.walkTo(at.x - 20, at.z + 12);
        if (k.t > 20) b.hold();
        stay = stayTimer(k, dt, b.x(), b.z(), 5, stay);
        if (!asked && k.t > 22 && stay >= 1.5) {
          asked = true;
          k.say(`${b.name}: "You saw that, right? Tell me I was being reasonable."`, b.x(), b.z());
        }
        if (asked && stay >= 4) {
          k.reward(20, 'Listened to a sulk');
          k.say(`${b.name}: "You are right. I will fetch the ferns. Take this."`, b.x(), b.z());
          return 'done';
        }
        if (k.t > 40) return 'gone';
        return 'running';
      },
    };
  },
};

const SHOUTING_MATCH_BREAKUP: EventDef = {
  id: 'shouting-match-breakup',
  title: 'Shouting Match',
  category: 'scene',
  hint: 'Two gnomes shout. A third tries to calm them.',
  weight: 1,
  cooldown: 220,
  duration: 60,
  anchor: 'walk',
  when: (c) => c.biome === 'city' && c.district !== 'greenhouse',
  start(kit, at) {
    const a = kit.gnome({ x: at.x - 1.1, z: at.z, name: 'Hob Sprocket' });
    const b = kit.gnome({ x: at.x + 1.1, z: at.z, name: 'Dill Mudge' });
    const peace = kit.gnome({ x: at.x, z: at.z + 7, name: 'Sister Clover' });
    a.face(b.x(), b.z());
    b.face(a.x(), a.z());
    peace.face(at.x, at.z);
    const all = [a, b, peace];
    const beats: Beat[] = [
      { t: 2, who: 0, line: 'That parking spot was MINE, Dill!' },
      { t: 6, who: 1, line: 'It is a wheelbarrow, Hob! It does not have a spot!' },
      { t: 10, who: 0, line: 'It has a SPIRIT!' },
      { t: 14, who: 2, line: 'Gentlegnomes! Gentlegnomes! Breathe like a mushroom.' },
      { t: 19, who: 1, line: 'Do not mushroom me, Clover!' },
      { t: 23, who: 0, line: 'I am leaving! Come, wheelbarrow!' },
    ];
    let bi = 0;
    let stepped = false;
    return {
      update(_dt, k) {
        if (troubled(all, k)) return 'failed';
        bi = playBeats(beats, bi, k, all);
        if (k.t > 13 && !stepped) {
          stepped = true;
          peace.walkTo(at.x, at.z);
        }
        if (k.t > 24) {
          a.walkTo(at.x - 20, at.z - 5);
          b.walkTo(at.x + 20, at.z + 5);
          peace.face(at.x - 5, at.z);
        }
        if (k.t > 38) return 'gone';
        return 'running';
      },
    };
  },
};

const SLOGANS = [
  'Down with the mowers!',
  'Blades off our lawns!',
  'Long grass, long life!',
  'What do we want? Taller turf! When? Before Thursday!',
];

const SIGN_PROTESTER: EventDef = {
  id: 'sign-protester',
  title: 'Sign Protest',
  category: 'scene',
  hint: 'Join the tiny rally for a while',
  weight: 1,
  cooldown: 240,
  duration: 90,
  anchor: 'walk',
  when: (c) => c.biome === 'city' && (c.district === 'downtown' || c.district === 'park-arts'),
  start(kit, at) {
    kit.prop('barricade', at.x, at.z, at.yaw, 0.7);
    const leader = kit.gnome({ x: at.x + 2, z: at.z, name: 'Nettle Brae' });
    const mates = [
      kit.gnome({ x: at.x - 2.5, z: at.z + 1, name: 'Poppy Hoe' }),
      kit.gnome({ x: at.x, z: at.z - 3 }),
    ];
    const all = [leader, ...mates];
    let leg = 0;
    let chant = 3;
    let walkT = 0;
    let stay = 0;
    return {
      update(dt, k) {
        if (troubled(all, k)) return 'failed';
        walkT += dt;
        if (walkT >= 4) {
          walkT = 0;
          leg++;
          const s = leg % 2 === 0 ? 2 : -2;
          leader.walkTo(at.x + s, at.z + 1);
        }
        for (const m of mates) m.face(leader.x(), leader.z());
        if (k.t >= chant) {
          chant = k.t + 6;
          const who = k.pick(all);
          k.say(`${who.name}: "${k.pick(SLOGANS)}"`, at.x, at.z);
        }
        stay = stayTimer(k, dt, at.x, at.z, 6, stay);
        if (stay >= 8) {
          k.reward(25, 'Joined the rally');
          k.say(`${leader.name}: "Four gnomes! A movement! Take this for the cause."`, at.x, at.z);
          return 'done';
        }
        if (k.t > 70) return 'gone';
        return 'running';
      },
    };
  },
};

const WOBBLY_GNOME_HELP: EventDef = {
  id: 'wobbly-gnome-help',
  title: 'Wobbly Gnome',
  category: 'scene',
  hint: 'Stand by him for 3 seconds to help him up',
  weight: 1.1,
  cooldown: 200,
  duration: 60,
  anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const wob = kit.gnome({ x: at.x, z: at.z, name: 'Old Juniper Bottle' });
    const spot = kit.spot('walk', 4, 7) ?? { x: at.x + 5, z: at.z, yaw: 0 };
    let seated = false;
    let stay = 0;
    return {
      update(dt, k) {
        if (troubled([wob], k)) return 'failed';
        if (!seated) {
          wob.walkTo(spot.x, spot.z);
          if (k.t > 1 && k.t % 4 < 0.1) k.say(`${wob.name}: "Whoa, the pavement is rocking..."`, wob.x(), wob.z());
          if (k.t > 6 || wob.arrived(1.5)) {
            seated = true;
            wob.hold();
            k.say(`${wob.name}: "I shall sit. Only for a moment. Only for ever."`, wob.x(), wob.z());
          }
          return 'running';
        }
        stay = stayTimer(k, dt, wob.x(), wob.z(), 3.5, stay);
        if (stay >= 3) {
          k.heal(0.4);
          k.reward(40, 'Helped a wobbly gnome');
          k.say(`${wob.name}: "Bless you! Elderberry cordial. Never again. Maybe Thursday."`, wob.x(), wob.z());
          wob.walkTo(wob.x() + 12, wob.z() + 6);
          return 'done';
        }
        if (k.t > 45) return 'gone';
        return 'running';
      },
    };
  },
};

const LOST_TOURIST: EventDef = {
  id: 'lost-tourist',
  title: 'Lost Tourist',
  category: 'scene',
  hint: 'Stand near and point the way',
  weight: 1,
  cooldown: 240,
  duration: 80,
  anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const tourist = kit.gnome({
      x: at.x,
      z: at.z,
      name: 'Wilbur Postlethwaite',
      look: { hat: 0xe8c64a },
    });
    const wander = [0, 1, 2].map((i) => {
      const s = kit.spot('walk', 5 + i * 3, 12 + i * 3);
      return s ?? { x: at.x + 6 * (i + 1), z: at.z + (i % 2 ? 5 : -5), yaw: 0 };
    });
    let leg = 0;
    let legT = 0;
    let stay = 0;
    let asked = false;
    return {
      update(dt, k) {
        if (troubled([tourist], k)) return 'failed';
        const near = !k.inVehicle() && k.near(tourist.x(), tourist.z(), 6);
        if (near && !asked) {
          asked = true;
          tourist.hold();
          tourist.face(k.px(), k.pz());
          k.say(`${tourist.name}: "Pardon me! Which way to the famous Giant Mushroom?"`, tourist.x(), tourist.z());
        }
        if (!asked) {
          legT += dt;
          if (legT >= 6 || tourist.arrived(1.5)) {
            legT = 0;
            leg = (leg + 1) % wander.length;
            tourist.walkTo(wander[leg].x, wander[leg].z);
          }
          if (k.t > 55) return 'gone';
          return 'running';
        }
        tourist.face(k.px(), k.pz());
        stay = stayTimer(k, dt, tourist.x(), tourist.z(), 4.5, stay);
        if (stay >= 3) {
          k.reward(25, 'Pointed the way');
          k.say(`${tourist.name}: "Ah, the other way! Of course! Cheers!"`, tourist.x(), tourist.z());
          tourist.walkTo(tourist.x() + 15, tourist.z() - 9);
          return 'done';
        }
        if (k.t > 60) return 'gone';
        return 'running';
      },
    };
  },
};

export const LIFE_CITY_B: readonly EventDef[] = [
  BUSKER_CROWD,
  BIN_SCENE,
  BENCH_SOAPBOX,
  ARGUING_COUPLE,
  SHOUTING_MATCH_BREAKUP,
  SIGN_PROTESTER,
  WOBBLY_GNOME_HELP,
  LOST_TOURIST,
];
