// Gnome Theft Auto's one-shot sound effects. Each tile lazy-imports the game's own modules on first press and plays the
// same function the game plays (play2d on the world bus, audio.ts play / playConeChime / playHorn, gunSounds.ts playGunShot).
//
// Included:
//   - every world sound id in sound/ids.ts (vehicles, gunfire, critters, footsteps, world, region spot sounds, Gnomlet UI),
//     played with play2d. Every recipe there stops itself after its duration, so none is a loop;
//   - the sets their modules register on the bus: workplaces (chef, mechanic, comedy, garbage, fire, Gnomazon), outskirts
//     (Pebblewick), hunting (Tuft), flora (mowing), fishing, golf, country (campsite, farm), court and skate (Drainpipe Court, Gutter Bowls);
//   - audio.ts play() one-shots (the Sfx union), the cone chime, a horn for a handful of vehicle kinds (playHorn),
//     and gunSounds.ts playGunShot for each firearm's stock sound and the four gun-mod sounds.
// Skipped:
//   - birding: its species calls need the bird data (the generic bird-chirp / bird-song recipes are included above);
//   - pardonlin and living: their plays are positional and state-driven (they need the live world);
//   - radio, music and songs: not one-shots;
//   - ambience beds, engines, sirens, the loop pool, setEngine, setSkid, and the sky-traffic engine drones (registerSkySounds): continuous;
//   - playSpatialSfx and playConeChimeAt: need a position and a listener;
//   - playHornVariant: needs a garage horn id.
import type { SoundboardSound, SoundTrigger } from './types';
import type { CountrySoundId } from '../../../gnome-theft-auto/src/country/types';
import type { CourtSoundId } from '../../../gnome-theft-auto/src/court/types';
import type { FishSoundId } from '../../../gnome-theft-auto/src/fishing/types';
import type { GolfSoundId } from '../../../gnome-theft-auto/src/golf/types';
import type { MowSoundId } from '../../../gnome-theft-auto/src/flora/types';
import type { GunSoundId } from '../../../gnome-theft-auto/src/weapons/gunMods';
import type { SkateSoundId } from '../../../gnome-theft-auto/src/skate/types';
import type { HuntSoundId } from '../../../gnome-theft-auto/src/hunting/sounds';
import type { PwSoundId } from '../../../gnome-theft-auto/src/outskirts/sounds';
import type { Jobs3SoundId } from '../../../gnome-theft-auto/src/workplaces/sounds3';
import type { WorkSoundId } from '../../../gnome-theft-auto/src/workplaces/sounds';
import type {
  CombatSoundId, CritterSoundId, RegionSoundId, StepSoundId, UiSoundId, VehicleSoundId, WorldOnlySoundId,
} from '../../../gnome-theft-auto/src/sound/ids';
import type { GunKind, Sfx, VehicleKind } from '../../../gnome-theft-auto/src/types';

const GROUP = 'gnome-theft-auto';
const GROUP_NAME = 'Gnome Theft Auto';

/** [tile title, emoji]. */
type Tile = readonly [title: string, icon: string];
type Trigger = () => Promise<SoundTrigger>;

function sound(id: string, title: string, icon: string, load: Trigger): SoundboardSound {
  return { id: `${GROUP}:${id}`, group: GROUP, groupName: GROUP_NAME, title, icon, load };
}

function tiles<K extends string>(rec: Record<K, Tile>, prefix: string, load: (k: K) => Trigger): SoundboardSound[] {
  return (Object.keys(rec) as K[]).map((k) => sound(prefix + k, rec[k][0], rec[k][1], load(k)));
}

/** Runs a registration once, however many tiles of that module are pressed. */
function once(f: () => Promise<unknown>): () => Promise<unknown> {
  let p: Promise<unknown> | undefined;
  return () => (p ??= f());
}

/** A sound already on the world bus (sound/bus.ts play2d), after its module has registered it. */
function playWorld(id: string, register?: () => Promise<unknown>): Trigger {
  return () =>
    Promise.all([
      import('../../../gnome-theft-auto/src/sound/bus'),
      import('../../../gnome-theft-auto/src/engine/audio'),
      register?.(),
    ]).then(([bus, audio]) => {
      audio.unlockAudio();
      return () => {
        try {
          audio.unlockAudio();
          bus.play2d(id);
        } catch {
          /* a trigger never throws */
        }
      };
    });
}

/** A one-shot from audio.ts. */
function playAudio(play: (a: typeof import('../../../gnome-theft-auto/src/engine/audio')) => void): Trigger {
  return () =>
    import('../../../gnome-theft-auto/src/engine/audio').then((audio) => {
      audio.unlockAudio();
      return () => {
        try {
          audio.unlockAudio();
          play(audio);
        } catch {
          /* a trigger never throws */
        }
      };
    });
}

/** One gunshot from gunSounds.ts, with the given gun and gun sound. */
function playGun(gun: GunKind, sound: GunSoundId): Trigger {
  return () =>
    Promise.all([
      import('../../../gnome-theft-auto/src/weapons/gunSounds'),
      import('../../../gnome-theft-auto/src/engine/audio'),
    ]).then(([guns, audio]) => {
      audio.unlockAudio();
      return () => {
        try {
          audio.unlockAudio();
          guns.playGunShot(gun, sound);
        } catch {
          /* a trigger never throws */
        }
      };
    });
}

// Registration of each module's sounds (idempotent; each module's register function runs once).
const regWork = once(() => import('../../../gnome-theft-auto/src/workplaces/sounds').then((m) => m.registerWorkSounds()));
const regJobs3 = once(() => import('../../../gnome-theft-auto/src/workplaces/sounds3').then((m) => m.registerJobs3Sounds()));
const regTown = once(() => import('../../../gnome-theft-auto/src/outskirts/sounds').then((m) => m.registerTownSounds()));
const regHunt = once(() => import('../../../gnome-theft-auto/src/hunting/sounds').then((m) => m.registerHuntSounds()));
const regMow = once(() => import('../../../gnome-theft-auto/src/flora/sounds').then((m) => m.registerMowSounds()));
const regFish = once(() => import('../../../gnome-theft-auto/src/fishing/sounds').then((m) => m.registerFishSounds()));
const regGolf = once(() => import('../../../gnome-theft-auto/src/golf/sounds').then((m) => m.registerGolfSounds()));
const regCountry = once(() => import('../../../gnome-theft-auto/src/country/sounds').then((m) => m.registerCountrySounds()));
const regSports = once(() => import('../../../gnome-theft-auto/src/sports/sounds').then((m) => m.registerSportsSounds()));

// ---- sound/ids.ts (built in: no registration) ----

const VEHICLE: Record<VehicleSoundId, Tile> = {
  'crash-light': ['Crash: light', '💥'],
  'crash-heavy': ['Crash: heavy', '💥'],
  'tyre-squeal': ['Tyre squeal', '🛞'],
  'horn-car': ['Car horn', '📯'],
  'horn-truck': ['Truck horn', '🚚'],
  'horn-bike': ['Bike horn', '🚲'],
  'horn-boat': ['Boat horn', '🚤'],
  'horn-hoa': ['HOA horn', '📣'],
  'siren-whoop': ['Siren whoop', '🚨'],
  backfire: ['Backfire', '💨'],
  'engine-start': ['Engine start', '🔑'],
  'door-slam': ['Car door slam', '🚪'],
  'brake-hiss': ['Brake hiss', '🛑'],
};

const COMBAT: Record<CombatSoundId, Tile> = {
  'gun-pistol': ['Gunfire: pistol', '🔫'],
  'gun-shotgun': ['Gunfire: shotgun', '🔫'],
  'gun-hoa': ['Gunfire: HOA', '🔫'],
  explosion: ['Explosion', '💥'],
  ricochet: ['Ricochet', '🔔'],
  'bullet-whiz': ['Bullet whiz', '💨'],
};

const CRITTER: Record<CritterSoundId, Tile> = {
  moo: ['Moo', '🐄'],
  baa: ['Baa', '🐑'],
  oink: ['Oink', '🐖'],
  cluck: ['Cluck', '🐔'],
  squirrel: ['Squirrel', '🐿️'],
  bear: ['Bear', '🐻'],
  'bee-buzz': ['Bee buzz', '🐝'],
  'bird-chirp': ['Bird chirp', '🐦'],
  'bird-song': ['Bird song', '🎶'],
  crow: ['Crow', '🐦'],
  owl: ['Owl', '🦉'],
  gull: ['Seagull', '🐦'],
  frog: ['Frog', '🐸'],
  cricket: ['Crickets', '🦗'],
  cicada: ['Cicada', '🦗'],
  'critter-thud': ['Critter thud', '🐾'],
  'deer-bark': ['Deer bark', '🦌'],
  'goat-bleat': ['Goat bleat', '🐐'],
};

const STEP: Record<StepSoundId, Tile> = {
  'step-asphalt': ['Footstep: asphalt', '👣'],
  'step-ice': ['Footstep: ice', '👣'],
  'step-snow': ['Footstep: snow', '👣'],
  'step-sand': ['Footstep: sand', '👣'],
  'step-mud': ['Footstep: mud', '👣'],
  'step-grass': ['Footstep: grass', '👣'],
  'step-farm': ['Footstep: farm', '👣'],
  'step-rock': ['Footstep: rock', '👣'],
  'step-dirt': ['Footstep: dirt', '👣'],
  'step-gravel': ['Footstep: gravel', '👣'],
  'step-water': ['Footstep: shallow water', '👣'],
  'step-wood': ['Footstep: wood', '👣'],
  'step-stone': ['Footstep: stone', '👣'],
};

const WORLD: Record<WorldOnlySoundId, Tile> = {
  'splash-small': ['Splash: small', '💦'],
  'splash-big': ['Splash: big', '🌊'],
  'shop-bell': ['Shop bell', '🔔'],
  'door-creak': ['Door creak', '🚪'],
  cash: ['Cash register', '💵'],
  'event-start': ['Event start', '🎉'],
  'event-end': ['Event end', '🏁'],
  'crowd-cheer': ['Crowd cheer', '👏'],
  'crowd-murmur': ['Crowd murmur', '👥'],
  'smash-wood': ['Smash: wood', '🔨'],
  'smash-glass': ['Smash: glass', '💥'],
  'metal-clang': ['Metal clang', '🔔'],
  'wind-gust': ['Wind gust', '🍃'],
  'water-lap': ['Water lap', '🌊'],
  'bell-toll': ['Bell toll', '🔔'],
};

const REGION: Record<RegionSoundId, Tile> = {
  'surf-wash': ['Surf wash', '🏄'],
  'buoy-bell': ['Buoy bell', '🔔'],
  'snow-creak': ['Snow creak', '❄️'],
  'icicle-tink': ['Icicle tink', '🧊'],
  'cafe-clink': ['Cafe clink', '☕'],
  'chapel-chime': ['Chapel chime', '⛪'],
  'grass-hiss': ['Tall grass hiss', '🌾'],
  'thunder-far': ['Far thunder', '⛈️'],
  'campus-bell': ['Campus bell', '🎓'],
  'sprinkler-tick': ['Garden sprinkler', '🚿'],
  'turbine-whoosh': ['Turbine whoosh', '🌬️'],
  'ant-skitter': ['Ant skitter', '🐜'],
  'telescope-whirr': ['Telescope whirr', '🔭'],
  'weld-crackle': ['Welding crackle', '🔥'],
  'pedal-whirr': ['Pedal whirr', '⚙️'],
  'reed-rustle': ['Reed rustle', '🌿'],
  'flock-hum': ['Flock hum', '🐦'],
  'soil-crumble': ['Soil crumble', '🪴'],
  'lamp-whoomp': ['Lamp whoomp', '💡'],
  'mole-squeak': ['Mole squeak', '🐀'],
  'burrow-drip': ['Burrow drip', '💧'],
};

const UI: Record<UiSoundId, Tile> = {
  'ui-tablet-open': ['Gnomlet: tablet open', '📱'],
  'ui-tablet-close': ['Gnomlet: tablet close', '📱'],
  'ui-tap': ['Gnomlet: tap', '👆'],
  'ui-ring': ['Gnomlet: call ring', '📞'],
  'ui-bird-flap': ['Gnomey Bird: flap', '🐦'],
  'ui-bird-point': ['Gnomey Bird: point', '🐦'],
  'ui-bird-crash': ['Gnomey Bird: crash', '💥'],
};

// ---- sets registered on the world bus by their modules ----

const WORK: Record<WorkSoundId, Tile> = {
  'chef-chop': ['Chef: chop', '🔪'],
  'chef-sizzle': ['Chef: sizzle', '🍳'],
  'chef-stir': ['Chef: stir', '🥄'],
  'chef-pour': ['Chef: pour', '🫗'],
  'chef-bell': ['Chef: order bell', '🛎️'],
  'chef-ticket': ['Chef: ticket', '🧾'],
  'mech-air-wrench': ['Mechanic: air wrench', '🔧'],
  'mech-spray': ['Mechanic: spray', '🎨'],
  'mech-keys': ['Mechanic: keys', '🔑'],
  'crowd-groan': ['Comedy: groan', '😩'],
  'crowd-boo': ['Comedy: boo', '👎'],
  'crowd-cough': ['Comedy: cough', '😷'],
  'crowd-sigh': ['Comedy: sigh', '😮‍💨'],
  'pity-clap': ['Comedy: pity clap', '👏'],
  'comedy-rimshot': ['Comedy: rimshot', '🥁'],
  'tomato-splat': ['Comedy: tomato splat', '🍅'],
  'tomato-whoosh': ['Comedy: tomato whoosh', '🍅'],
};

const JOBS3: Record<Jobs3SoundId, Tile> = {
  'bin-arm-hydraulic': ['Bin lorry: arm', '🗑️'],
  'bin-clank': ['Bin lorry: clank', '🗑️'],
  'bin-tip': ['Bin lorry: tip', '🗑️'],
  'bin-spill': ['Bin lorry: spill', '🗑️'],
  'bin-set-down': ['Bin lorry: set down', '🗑️'],
  'lorry-reverse-beep': ['Lorry: reverse beep', '🚚'],
  'fire-bell': ['Fire: bell', '🔔'],
  'fire-crackle': ['Fire: crackle', '🔥'],
  'hose-spray': ['Fire: hose spray', '🚒'],
  'hose-splash': ['Fire: hose splash', '🚒'],
  'steam-hiss': ['Fire: steam hiss', '♨️'],
  'ladder-clunk': ['Fire: ladder clunk', '🪜'],
  'rescue-cheer': ['Fire: rescue cheer', '🎉'],
  'cat-meow': ['Fire: cat meow', '🐈'],
  'tape-screech': ['Gnomazon: tape screech', '📦'],
  'scanner-beep': ['Gnomazon: scanner beep', '📦'],
  'box-thud': ['Gnomazon: box thud', '📦'],
  'conveyor-clunk': ['Gnomazon: conveyor clunk', '📦'],
  'kippy-chime': ['Gnomazon: Kippy chime', '📦'],
  'kippy-error': ['Gnomazon: Kippy error', '📦'],
  'quota-fanfare': ['Gnomazon: quota fanfare', '🎺'],
};

const PEBBLEWICK: Record<PwSoundId, Tile> = {
  'pw-windmill-creak': ['Pebblewick: windmill creak', '🌬️'],
  'pw-chime': ['Pebblewick: chime', '🔔'],
  'pw-bell': ['Pebblewick: bell', '🔔'],
  'pw-well-plop': ['Pebblewick: well plop', '💧'],
  'pw-well-cough': ['Pebblewick: well cough', '💧'],
  'pw-combine-hum': ['Pebblewick: combine hum', '🚜'],
  'pw-combine-knock': ['Pebblewick: combine knock', '🚜'],
  'pw-diner-clatter': ['Pebblewick: diner clatter', '🍽️'],
  'pw-bus-horn': ['Pebblewick: bus horn', '🚌'],
  'pw-valve-gush': ['Pebblewick: valve gush', '🚰'],
  'pw-hen-cluck': ['Pebblewick: hen cluck', '🐔'],
  'pw-till': ['Pebblewick: till', '💵'],
};

const TUFT: Record<HuntSoundId, Tile> = {
  'hunt-hedgehog': ['Tuft: hedgehog call', '🦔'],
  'hunt-fox': ['Tuft: fox call', '🦊'],
  'hunt-badger': ['Tuft: badger call', '🦡'],
  'hunt-armadillo': ['Tuft: armadillo call', '🐾'],
  'hunt-hare': ['Tuft: hare call', '🐇'],
  'hunt-mallard': ['Tuft: mallard call', '🦆'],
  'hunt-mouse': ['Tuft: mouse call', '🐭'],
  'hunt-pheasant': ['Tuft: pheasant call', '🐓'],
  'hunt-deer': ['Tuft: deer call', '🦌'],
  'hunt-comb': ['Tuft: comb', '💈'],
  'hunt-bounce': ['Tuft: shot bounce', '🎯'],
  'hunt-flush': ['Tuft: wing flush', '🪶'],
  'hunt-sell': ['Tuft: lodge till', '💵'],
};

const MOW: Record<MowSoundId, Tile> = {
  'mow-snip': ['Mowing: snip', '✂️'],
  'mow-chop': ['Mowing: chop', '🪓'],
  'mow-thunk': ['Mowing: thunk', '🪵'],
  'mow-rustle': ['Mowing: rustle', '🌿'],
};

const FISH: Record<FishSoundId, Tile> = {
  'fish-cast': ['Fishing: cast', '🎣'],
  'fish-plop': ['Fishing: plop', '💧'],
  'fish-nibble': ['Fishing: nibble', '🐟'],
  'fish-bite': ['Fishing: bite', '🐟'],
  'fish-reel': ['Fishing: reel', '🎣'],
  'fish-splash': ['Fishing: splash', '💦'],
  'fish-land': ['Fishing: land', '🐟'],
  'fish-snap': ['Fishing: line snap', '🪢'],
  'fish-sell': ['Fishing: sell', '💵'],
};

const GOLF: Record<GolfSoundId, Tile> = {
  'golf-tock': ['Golf: tock', '🏌️'],
  'golf-putt': ['Golf: putt', '⛳'],
  'golf-cup': ['Golf: ball in cup', '⛳'],
  'golf-splash-reed': ['Golf: reed splash', '💦'],
  'board-crack': ['Golf: board crack', '🪵'],
  'hedge-rustle': ['Golf: hedge rustle', '🌿'],
  'sprinkler-hiss': ['Golf: sprinkler hiss', '🚿'],
};

const COUNTRY: Record<CountrySoundId, Tile> = {
  'country-campfire': ['Campsite: campfire', '🔥'],
  'country-site-hammer': ['Campsite: site hammer', '🔨'],
  'country-site-mixer': ['Campsite: site mixer', '🏗️'],
  'country-crane-whir': ['Campsite: crane whir', '🏗️'],
  'country-vine-snip': ['Campsite: vine snip', '✂️'],
  'country-deer-bark': ['Country: deer bark', '🦌'],
  'country-goat-bleat': ['Country: goat bleat', '🐐'],
  'country-manor-knocker': ['Country: manor knocker', '🚪'],
  'country-snore': ['Country: snore', '😴'],
  'farm-plant': ['Farm: plant', '🌱'],
  'farm-water': ['Farm: water', '💧'],
  'farm-harvest': ['Farm: harvest', '🌾'],
  'farm-sell': ['Farm: sell', '💵'],
  'farm-oak-shake': ['Farm: oak shake', '🌳'],
};

const JAM: Record<CourtSoundId, Tile> = {
  'jam-bounce': ['Drainpipe Court: bounce', '🏀'],
  'jam-swish': ['Drainpipe Court: swish', '🏀'],
  'jam-clang': ['Drainpipe Court: clang', '🏀'],
  'jam-dunk': ['Drainpipe Court: dunk', '🏀'],
  'jam-whistle': ['Drainpipe Court: whistle', '📯'],
  'jam-cheer': ['Drainpipe Court: cheer', '👏'],
  'jam-drainpipe': ['Drainpipe Court: drainpipe', '🏀'],
};

const SKATE: Record<SkateSoundId, Tile> = {
  'skate-roll': ['Gutter Bowls: roll', '🛼'],
  'skate-pop': ['Gutter Bowls: pop', '🛹'],
  'skate-land': ['Gutter Bowls: land', '🛹'],
  'skate-grind': ['Gutter Bowls: grind', '🛹'],
  'skate-bail': ['Gutter Bowls: bail', '🛹'],
  'skate-push': ['Gutter Bowls: push', '🛼'],
};

// ---- audio.ts and gunSounds.ts ----

const SFX: Record<Sfx, Tile> = {
  squirt: ['Squirt', '💦'],
  crack: ['Crack', '🥚'],
  steal: ['Steal', '🤏'],
  door: ['Door', '🚪'],
  alarm: ['Alarm', '🚨'],
  whistle: ['Whistle', '🎵'],
  washed: ['Washed', '🧼'],
  bump: ['Bump', '💢'],
  gunshot: ['Gunshot (plain)', '🔫'],
  shotgun: ['Shotgun (plain)', '💥'],
  reload: ['Reload', '🔄'],
  chute: ['Parachute', '🪂'],
  handbrake: ['Handbrake', '🅿️'],
  'handbrake-release': ['Handbrake release', '🅿️'],
  boom: ['Boom', '💥'],
  boost: ['Boost', '🚀'],
  stunt: ['Stunt', '🤸'],
  splash: ['Splash', '💦'],
  shutter: ['Shutter', '📸'],
  smash: ['Smash', '💥'],
  drink: ['Drink', '🥤'],
  'hoa-shot': ['HOA shot', '🔫'],
  'gnome-hit': ['Gnome hit', '🤕'],
  'player-crack': ['Player crack', '💢'],
};

/** Gun shots: one tile per firearm with its stock sound, then the four gun-mod sounds on a pistol. */
const SHOTS: readonly [id: string, title: string, icon: string, gun: GunKind, sound: GunSoundId][] = [
  ['shot-pistol', 'Pistol shot', '🔫', 'pistol', 'stock'],
  ['shot-smg', 'SMG burst', '🔫', 'smg', 'stock'],
  ['shot-shotgun', 'Shotgun blast', '💥', 'shotgun', 'stock'],
  ['shot-rifle', 'Rifle shot', '🎯', 'rifle', 'stock'],
  ['shot-suppressed', 'Suppressed shot', '🤫', 'pistol', 'suppressed'],
  ['shot-heavy', 'Heavy boom shot', '💣', 'pistol', 'heavy'],
  ['shot-kazoo', 'Kazoo shot', '🎺', 'pistol', 'kazoo'],
  ['shot-squeak', 'Squeak shot', '🦆', 'pistol', 'squeak'],
];

/** Horns of a few vehicle kinds (playHorn plays the kind's own horn). */
const HORNS: readonly [kind: VehicleKind, title: string, icon: string][] = [
  ['push-bike', 'Horn: bicycle bell', '🔔'],
  ['ride-on', 'Horn: ride-on mower', '🚜'],
  ['combine', 'Horn: combine', '🚜'],
  ['lowrider', 'Horn: lowrider', '🚗'],
  ['hoa-van', 'Horn: HOA van', '📣'],
  ['taxi', 'Horn: taxi', '🚕'],
  ['walnut-dinghy', 'Horn: walnut dinghy', '⛵'],
  ['golf-cart', 'Horn: golf cart', '⛳'],
];

export const GTA_SOUNDS: readonly SoundboardSound[] = [
  ...tiles(VEHICLE, '', (k) => playWorld(k)),
  ...tiles(COMBAT, '', (k) => playWorld(k)),
  ...tiles(CRITTER, '', (k) => playWorld(k)),
  ...tiles(STEP, '', (k) => playWorld(k)),
  ...tiles(WORLD, '', (k) => playWorld(k)),
  ...tiles(REGION, '', (k) => playWorld(k)),
  ...tiles(UI, '', (k) => playWorld(k)),
  ...tiles(WORK, '', (k) => playWorld(k, regWork)),
  ...tiles(JOBS3, '', (k) => playWorld(k, regJobs3)),
  ...tiles(PEBBLEWICK, '', (k) => playWorld(k, regTown)),
  ...tiles(TUFT, '', (k) => playWorld(k, regHunt)),
  ...tiles(MOW, '', (k) => playWorld(k, regMow)),
  ...tiles(FISH, '', (k) => playWorld(k, regFish)),
  ...tiles(GOLF, '', (k) => playWorld(k, regGolf)),
  ...tiles(COUNTRY, '', (k) => playWorld(k, regCountry)),
  ...tiles(JAM, '', (k) => playWorld(k, regSports)),
  ...tiles(SKATE, '', (k) => playWorld(k, regSports)),
  ...tiles(SFX, 'sfx-', (k) => playAudio((a) => a.play(k))),
  sound('cone-chime', 'Ice cream van chime', '🍦', playAudio((a) => a.playConeChime())),
  ...SHOTS.map(([id, title, icon, gun, s]) => sound(id, title, icon, playGun(gun, s))),
  ...HORNS.map(([kind, title, icon]) => sound(`vehicle-horn-${kind}`, title, icon, playAudio((a) => a.playHorn(kind)))),
];
