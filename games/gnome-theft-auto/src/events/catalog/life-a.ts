// Street life: street work and petty crime (city). Owned by one writer.
import type { Actor, EventDef, EventKit } from '../types';

/** Unit vector for a yaw (facing is (sin yaw, cos yaw)). */
function fwd(yaw: number): { x: number; z: number } {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** If any scene gnome was cracked or knocked over, the rest run off and the event fails. */
function troubled(actors: readonly Actor[], kit: EventKit): boolean {
  if (!actors.some((a) => a.stopped())) return false;
  for (const a of actors) if (!a.stopped()) a.flee(kit.px(), kit.pz());
  return true;
}

const STREET_SWEEPER: EventDef = {
  id: 'street-sweeper', title: 'Gutter Duty', category: 'scene',
  hint: 'Stand by and keep him company for a tip', weight: 1, cooldown: 200, duration: 50, anchor: 'walk',
  when: (c) => c.biome === 'city' && (c.district === 'old-brick' || c.district === 'downtown'),
  start(kit, at) {
    const f = fwd(at.yaw);
    const sx = f.z;
    const sz = -f.x;
    const sweeper = kit.gnome({ x: at.x - sx * 3, z: at.z - sz * 3, name: 'Ferrol Besom', look: { beard: null } });
    kit.prop('plant', at.x + sx * 4.5, at.z + sz * 4.5);
    let leg = 0;
    let next = 0;
    let nearT = 0;
    let paid = false;
    return {
      update(dt, k) {
        if (troubled([sweeper], k)) return 'failed';
        if (k.t >= next && k.t < 34) {
          next = k.t + 4;
          leg++;
          const d = leg % 2 ? 3 : -3;
          sweeper.walkTo(at.x + sx * d, at.z + sz * d);
          if (leg === 2) k.say(`${sweeper.name}: "Every acorn husk in Turfton ends up in MY gutter."`, sweeper.x(), sweeper.z());
        }
        if (!paid && !k.inVehicle() && k.near(sweeper.x(), sweeper.z(), 4)) nearT += dt;
        else nearT = 0;
        if (!paid && nearT >= 3) {
          paid = true;
          k.say(`${sweeper.name}: "Fine job, that. Have an acorn or two."`, sweeper.x(), sweeper.z());
          k.reward(20, 'Sweeper tip');
          sweeper.walkTo(at.x, at.z);
        }
        if (k.t >= 38) {
          if (paid) return 'done';
          k.say(`${sweeper.name}: "Spotless. Nobody ever notices."`, sweeper.x(), sweeper.z());
          return 'gone';
        }
        return 'running';
      },
    };
  },
};

const PICKPOCKET: EventDef = {
  id: 'pickpocket', title: 'Pickpocket', category: 'crime',
  hint: 'Floor the dip before he slips off', weight: 1.2, cooldown: 200, duration: 60, anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const mark = kit.gnome({ x: at.x, z: at.z, name: 'Quillon Dibber', look: { beard: null } });
    const dip = kit.gnome({ x: at.x + 2.5, z: at.z + 1, name: 'Sleeve Pimm', look: { hat: 0x3a2f4a, shirt: 0x3a2f4a } });
    const away = kit.spot('walk', 40, 80) ?? { x: at.x + 50, z: at.z, yaw: 0 };
    mark.hold();
    mark.face(at.x - 5, at.z - 5);
    let phase: 'sidle' | 'run' = 'sidle';
    return {
      update(_dt, k) {
        if (troubled([mark, dip], k)) {
          if (dip.stopped() && !mark.stopped()) { k.reward(40, 'Purse recovered'); return 'done'; }
          return 'failed';
        }
        if (phase === 'sidle') {
          if (k.t < 1) dip.walkTo(mark.x() + 0.6, mark.z() + 0.4);
          if (k.t < 4) return 'running';
          phase = 'run';
          dip.runTo(away.x, away.z);
          mark.face(dip.x(), dip.z());
          k.say(`${mark.name}: "My purse! Where did it... that gnome!"`, mark.x(), mark.z());
          return 'running';
        }
        if (dip.arrived(3)) { dip.remove(); k.say('The pickpocket melted into the crowd.', mark.x(), mark.z()); return 'failed'; }
        return 'running';
      },
      blip: () => (phase === 'run' ? { x: dip.x(), z: dip.z() } : null),
    };
  },
};

const BIKE_THEFT: EventDef = {
  id: 'bike-theft', title: 'Ride-On Theft', category: 'crime',
  hint: 'Steal or wreck the ride-on back', weight: 1, cooldown: 240, duration: 80, anchor: 'road', roadScene: true,
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const car = kit.car({ kind: 'ride-on', x: at.x, z: at.z, yaw: at.yaw, tint: 0x3d8f5a, driver: { hat: 0x2b2e34, shirt: 0x2b2e34 } });
    const owner = kit.gnome({
      x: at.x + Math.cos(at.yaw) * 3.5, z: at.z - Math.sin(at.yaw) * 3.5,
      name: 'Tamsin Pedlow', look: { beard: null },
    });
    let driving = false;
    let nextRun = 0;
    return {
      update(_dt, k) {
        if (owner.stopped()) return 'failed';
        if (car.lost() && (car.stolen() || car.wrecked())) {
          k.say(`${owner.name}: "My ride-on! You're a lifesaver."`, owner.x(), owner.z());
          k.reward(60, 'Ride-on returned');
          return 'done';
        }
        if (!driving) {
          if (k.t < 2) return 'running';
          driving = true;
          const to = k.spot('road', 120, 200) ?? { x: at.x + 160, z: at.z, yaw: 0 };
          car.driveTo(to.x, to.z, 0.8);
          k.say(`${owner.name}: "Stop! That's my ride-on!"`, owner.x(), owner.z());
          return 'running';
        }
        if (car.arrived()) return 'failed';
        if (k.t >= nextRun) {
          owner.runTo(car.v.x, car.v.z);
          nextRun = k.t + 1;
        }
        return 'running';
      },
      blip: () => ({ x: car.v.x, z: car.v.z }),
    };
  },
};

const PARKING_SCUFFLE: EventDef = {
  id: 'parking-scuffle', title: 'Parking Spat', category: 'scene',
  hint: 'Two gnomes, one spot. Let them sort it', weight: 1, cooldown: 220, duration: 60, anchor: 'road', roadScene: true,
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const car = kit.car({ kind: 'ride-on', x: at.x, z: at.z, yaw: at.yaw, tint: 0xd8a82c, driver: null });
    const cx = Math.cos(at.yaw);
    const cz = -Math.sin(at.yaw);
    const a = kit.gnome({ x: at.x + cx * 3, z: at.z + cz * 3, name: 'Pomfrey Hubb', look: { beard: null } });
    const b = kit.gnome({ x: at.x + cx * 5, z: at.z + cz * 5, name: 'Wickham Loam' });
    a.face(b.x(), b.z());
    b.face(a.x(), a.z());
    const lines = [
      `${a.name}: "I was circling that spot first!"`,
      `${b.name}: "Circling is not parking!"`,
      `${a.name}: "Move your ride-on, you turnip."`,
    ];
    let line = 0;
    let next = 2;
    return {
      update(_dt, k) {
        if (troubled([a, b], k)) return 'failed';
        if (car.stolen()) { a.flee(k.px(), k.pz()); b.flee(k.px(), k.pz()); return 'failed'; }
        if (k.t >= next && line < lines.length) {
          next = k.t + 4;
          k.say(lines[line++], a.x(), a.z());
          const d = line % 2 ? 1.2 : 2.2;
          a.walkTo(b.x() - cx * d, b.z() - cz * d);
          a.face(b.x(), b.z());
        }
        if (k.t >= 18) {
          k.say(`${b.name}: "Oh, have it. I'll walk."`, b.x(), b.z());
          const away = k.spot('walk', 30, 60, b.x(), b.z());
          if (away) b.walkTo(away.x, away.z);
          a.hold();
          return 'gone';
        }
        return 'running';
      },
    };
  },
};

const FOOD_NAMES = ['bread-loaf', 'seed-cake'] as const;

const DROPPED_SHOPPING_CHASE: EventDef = {
  id: 'dropped-shopping-chase', title: 'Runaway Loaf', category: 'scene',
  hint: 'Help catch the loaf: stand near the shopper', weight: 1.2, cooldown: 180, duration: 50, anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const f = fwd(at.yaw);
    const shopper = kit.gnome({ x: at.x, z: at.z, name: 'Marrow Sprigg', look: { beard: null } });
    kit.prop('sack', at.x + 0.8, at.z, at.yaw);
    const goods = [0, 1, 2].map((i) =>
      kit.prop(FOOD_NAMES[i % 2], at.x + 1 + i * 0.7, at.z + (i - 1) * 0.8, kit.rand() * 6));
    const loaf = kit.prop('bread-loaf', at.x + f.x * 2, at.z + f.z * 2, at.yaw);
    const rollTo = kit.offRoad(at.x + f.x * 22, at.z + f.z * 22);
    const start = { x: loaf.position.x, z: loaf.position.z };
    let nearT = 0;
    let caught = false;
    return {
      update(dt, k) {
        if (troubled([shopper], k)) return 'failed';
        if (k.t < 2) return 'running';
        const p = Math.min(1, (k.t - 2) / 18);
        if (!caught) {
          const lx = start.x + (rollTo.x - start.x) * p;
          const lz = start.z + (rollTo.z - start.z) * p;
          loaf.position.set(lx, k.ground(lx, lz), lz);
          loaf.rotation.y += dt * 8;
          shopper.runTo(lx, lz);
        }
        if (k.t >= 2 && k.t < 2.2) k.say(`${shopper.name}: "My loaf! Come back, you crusty so-and-so!"`, shopper.x(), shopper.z());
        if (!caught && !k.inVehicle() && k.near(loaf.position.x, loaf.position.z, 3)) nearT += dt;
        else nearT = 0;
        if (!caught && nearT >= 0.5) {
          caught = true;
          shopper.walkTo(loaf.position.x, loaf.position.z);
          k.say(`${shopper.name}: "Nabbed it! Take this for your trouble."`, shopper.x(), shopper.z());
          k.reward(30, 'Loaf caught');
          return 'done';
        }
        if (p >= 1 && shopper.arrived(3)) {
          k.say(`${shopper.name}: "Sourdough, you were my favourite."`, shopper.x(), shopper.z());
          for (const g of goods) k.dropProp(g);
          return 'gone';
        }
        return 'running';
      },
    };
  },
};

const JAMMED_DELIVERY_CART: EventDef = {
  id: 'jammed-delivery-cart', title: 'Stuck Cart', category: 'scene',
  hint: 'Stand close to lend a shoulder', weight: 1, cooldown: 200, duration: 60, anchor: 'walk',
  when: (c) => c.biome === 'city' && c.district !== 'greenhouse',
  start(kit, at) {
    const f = fwd(at.yaw);
    kit.prop('wheelbarrow', at.x, at.z, at.yaw);
    kit.prop('crate', at.x + f.x * 1.2, at.z + f.z * 1.2, at.yaw);
    const hand = kit.gnome({ x: at.x - f.x * 2, z: at.z - f.z * 2, name: 'Ludo Axlerod', look: { beard: null } });
    hand.face(at.x, at.z);
    let nextKick = 3;
    let helpT = 0;
    return {
      update(dt, k) {
        if (troubled([hand], k)) return 'failed';
        if (k.t >= nextKick && k.t < 40) {
          nextKick = k.t + 7;
          hand.walkTo(at.x - f.x * 1.2, at.z - f.z * 1.2);
          k.say(`${hand.name}: "Blasted wheel! Jammed again!"`, hand.x(), hand.z());
        }
        if (!k.inVehicle() && k.near(at.x, at.z, 3.5)) helpT += dt;
        else helpT = Math.max(0, helpT - dt);
        if (helpT >= 4) {
          k.say(`${hand.name}: "Free at last! Cheers, pal."`, hand.x(), hand.z());
          k.reward(40, 'Cart unstuck');
          return 'done';
        }
        if (k.t >= 42) {
          k.say(`${hand.name}: "I'll just carry it. Again."`, hand.x(), hand.z());
          return 'gone';
        }
        return 'running';
      },
    };
  },
};

const FIRECRACKER_PRANK: EventDef = {
  id: 'firecracker-prank', title: 'Firecracker Prank', category: 'scene',
  hint: 'Watch the bin... or catch the prankster', weight: 1, cooldown: 220, duration: 45, anchor: 'walk',
  when: (c) => c.biome === 'city',
  start(kit, at) {
    const f = fwd(at.yaw);
    kit.prop('barricade', at.x, at.z, at.yaw, 0.6);
    const kid = kit.gnome({ x: at.x - f.x * 2, z: at.z - f.z * 2, name: 'Pip Tinderbox', look: { beard: null } });
    const victim = kit.gnome({ x: at.x + f.x * 6, z: at.z + f.z * 6, name: 'Gaffer Stoop' });
    victim.face(at.x, at.z);
    const hide = kit.spot('walk', 25, 45) ?? { x: at.x + 30, z: at.z, yaw: 0 };
    let phase: 'set' | 'bang' | 'scamper' = 'set';
    return {
      update(_dt, k) {
        if (kid.stopped()) {
          if (!victim.stopped()) { k.say(`${victim.name}: "Caught him! The little firebug."`, victim.x(), victim.z()); }
          victim.flee(k.px(), k.pz());
          k.reward(30, 'Prankster caught');
          return 'done';
        }
        if (victim.stopped()) { kid.flee(k.px(), k.pz()); return 'failed'; }
        if (phase === 'set') {
          kid.walkTo(at.x - f.x * 0.8, at.z - f.z * 0.8);
          if (k.t < 3) return 'running';
          phase = 'bang';
          kid.runTo(hide.x, hide.z);
          victim.walkTo(at.x + f.x * 3, at.z + f.z * 3);
          return 'running';
        }
        if (phase === 'bang') {
          if (k.t < 6) return 'running';
          phase = 'scamper';
          k.sfx('crack');
          k.say(`${victim.name}: "GAH! Who put a banger in the bin?!"`, victim.x(), victim.z());
          victim.flee(at.x, at.z);
          return 'running';
        }
        if (kid.arrived(3)) {
          k.say(`${kid.name}: "Hee hee hee."`, kid.x(), kid.z());
          kid.remove();
          return 'gone';
        }
        return k.t >= 30 ? 'gone' : 'running';
      },
      blip: () => (phase === 'scamper' ? { x: kid.x(), z: kid.z() } : null),
    };
  },
};

const WALL_PAINTER: EventDef = {
  id: 'wall-painter', title: 'Wall Painter', category: 'scene',
  hint: 'Admire the work for a tip', weight: 1, cooldown: 220, duration: 60, anchor: 'walk',
  when: (c) => c.biome === 'city' && (c.district === 'park-arts' || c.district === 'old-brick' || c.district === 'patio-heights'),
  start(kit, at) {
    const f = fwd(at.yaw);
    const sx = f.z;
    const sz = -f.x;
    kit.prop('rug', at.x + f.x * 1.5, at.z + f.z * 1.5, at.yaw);
    const painter = kit.gnome({ x: at.x, z: at.z, name: 'Saffron Daub', look: { beard: null } });
    const critic = kit.gnome({ x: at.x + sx * 4, z: at.z + sz * 4, name: 'Rennet Sourly' });
    painter.face(at.x + f.x * 3, at.z + f.z * 3);
    critic.face(at.x, at.z);
    const lines: [Actor, string][] = [
      [painter, 'Another coat of Lawn Green. Nobody will notice.'],
      [painter, 'Oops. A drip. Call it texture.'],
      [critic, 'Too much green, dear. Far too much green.'],
      [painter, 'You try a roller in this wind!'],
    ];
    let i = 0;
    let next = 2;
    let nearT = 0;
    let paid = false;
    return {
      update(dt, k) {
        if (troubled([painter, critic], k)) return 'failed';
        if (k.t >= next && i < lines.length) {
          next = k.t + 5;
          const [who, text] = lines[i++];
          k.say(`${who.name}: "${text}"`, who.x(), who.z());
          painter.walkTo(at.x + sx * (i % 2 ? 1.5 : -1.5), at.z + sz * (i % 2 ? 1.5 : -1.5));
          painter.face(at.x + f.x * 3, at.z + f.z * 3);
        }
        if (!paid && !k.inVehicle() && k.near(painter.x(), painter.z(), 4)) nearT += dt;
        else nearT = 0;
        if (!paid && nearT >= 3) {
          paid = true;
          k.say(`${painter.name}: "A fan! Here, for the encouragement."`, painter.x(), painter.z());
          k.reward(25, 'Art patron');
          return 'done';
        }
        if (k.t >= 32) {
          critic.walkTo(at.x + sx * 30, at.z + sz * 30);
          return 'gone';
        }
        return 'running';
      },
    };
  },
};

export const LIFE_CITY_A: readonly EventDef[] = [
  STREET_SWEEPER, PICKPOCKET, BIKE_THEFT, PARKING_SCUFFLE,
  DROPPED_SHOPPING_CHASE, JAMMED_DELIVERY_CART, FIRECRACKER_PRANK, WALL_PAINTER,
];
