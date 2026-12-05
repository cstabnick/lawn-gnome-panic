// Game sound effects for the soundboard, loaded lazily from each game's own audio module (read-only imports).
// Included: gnaft (all sfx), gnome-golf (all sfx), gnome-bowling (sfx + ambient one-shots at laneX 0),
//   sample-3d (all playSfx), lawn-prix (one-shot methods), peak-climb (one-shot methods),
//   gnome-company (all soundEngine kinds), incregnomtal (one-shot methods).
// Skipped: none.
// Left out on purpose inside the included games: setEngine/setRain (gnaft), createAudioSystem (gnome-golf),
//   announcer/speech and updateAmbientRoll (gnome-bowling), setEngineLevel (sample-3d), engine(), stopEngine() (lawn-prix).
import type { SoundTrigger, SoundboardSound } from './types';
import { napAfterIdle } from './nap';

/** Runs a sound and swallows any error: a soundboard press must never break anything. */
const safe = (fn: () => void): SoundTrigger => () => {
  try {
    fn();
  } catch {
    // Audio must never throw into the room.
  }
};

// ---- Gnaft -------------------------------------------------------------------------------------------

type GnaftAudio = typeof import('../../../gnaft/src/audio');
const gnaft = (name: Parameters<GnaftAudio['sfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../gnaft/src/audio').then((m) => {
    gnaftWake ??= napAfterIdle(() => m.startAudio()); // startAudio starts a looping ocean bed: nap it
    const wake = gnaftWake;
    return safe(() => {
      wake();
      m.sfx(name);
    });
  });
let gnaftWake: (() => void) | undefined;

// ---- Gnome Golf --------------------------------------------------------------------------------------

type GolfAudio = typeof import('../../../gnome-golf/src/audio');
const golf = (name: Parameters<GolfAudio['sfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../gnome-golf/src/audio').then((m) => {
    golfWake ??= napAfterIdle(() => m.startAudio()); // startAudio starts a looping ambience bed: nap it
    const wake = golfWake;
    return safe(() => {
      wake();
      m.sfx(name);
    });
  });
let golfWake: (() => void) | undefined;

// ---- Gnome Bowling -----------------------------------------------------------------------------------

type BowlAudio = typeof import('../../../gnome-bowling/src/audio');
const bowlSfx = (name: Parameters<BowlAudio['sfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../gnome-bowling/src/audio').then((m) => {
    m.startAudio();
    return safe(() => m.sfx(name));
  });
const bowlAmbient = (kind: Parameters<BowlAudio['playAmbientSfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../gnome-bowling/src/audio').then((m) => {
    m.startAudio();
    return safe(() => m.playAmbientSfx(kind, 0));
  });

// ---- Lawn Gnome Panic (sample-3d) --------------------------------------------------------------------

type SampleAudio = typeof import('../../../sample-3d/src/audio');
const sample = (name: Parameters<SampleAudio['playSfx']>[0]) => (): Promise<SoundTrigger> =>
  import('../../../sample-3d/src/audio').then((m) => safe(() => m.playSfx(name)));

// ---- Lawn Prix ---------------------------------------------------------------------------------------

type PrixAudio = typeof import('../../../lawn-prix/src/audio');
type PrixRace = ReturnType<PrixAudio['createAudio']>;
let prixRace: PrixRace | null = null;
const prix = (play: (a: PrixRace) => void) => (): Promise<SoundTrigger> =>
  import('../../../lawn-prix/src/audio').then((m) => {
    if (!prixRace) {
      prixRace = m.createAudio();
      prixRace.start();
    }
    const race = prixRace;
    return safe(() => play(race));
  });

// ---- Mt. Gnome (peak-climb) --------------------------------------------------------------------------

type PeakAudio = typeof import('../../../peak-climb/src/audio');
let peakEngine: InstanceType<PeakAudio['SoundEngine']> | null = null;
let peakWake: (() => void) | undefined;
const peak = (play: (e: InstanceType<PeakAudio['SoundEngine']>) => void) => (): Promise<SoundTrigger> =>
  import('../../../peak-climb/src/audio').then((m) => {
    if (!peakEngine) {
      // The engine makes its context (and a looping wind bed) on first use, in a private ensureContext(): call it
      // inside napAfterIdle so the context is captured and naps between presses.
      peakWake = napAfterIdle(() => {
        const e = new m.SoundEngine();
        (e as unknown as { ensureContext(): unknown }).ensureContext();
        peakEngine = e;
      });
    }
    const engine = peakEngine;
    const wake = peakWake;
    if (!engine) return safe(() => {});
    return safe(() => {
      wake?.();
      play(engine);
    });
  });

// ---- Gnome Company -----------------------------------------------------------------------------------

type CompanyAudio = typeof import('../../../gnome-company/src/audio');
type CompanyKind = Parameters<CompanyAudio['soundEngine']['play']>[0];
const company = (kind: CompanyKind) => (): Promise<SoundTrigger> =>
  import('../../../gnome-company/src/audio').then((m) => {
    m.soundEngine.unlock();
    return safe(() => m.soundEngine.play(kind));
  });

// ---- Incregnomtal ------------------------------------------------------------------------------------

type IncAudio = typeof import('../../../incregnomtal/src/audio');
type IncSound = 'snip' | 'splash' | 'pop' | 'golden' | 'bark' | 'bell' | 'problem' | 'wish';
const inc = (name: IncSound) => (): Promise<SoundTrigger> =>
  import('../../../incregnomtal/src/audio').then((m: IncAudio) => safe(() => m.audio[name]()));

// ---- The catalog -------------------------------------------------------------------------------------

const s = (
  group: string,
  groupName: string,
  sound: string,
  title: string,
  icon: string,
  load: () => Promise<SoundTrigger>,
): SoundboardSound => ({ id: `${group}:${sound}`, group, groupName, title, icon, load });

const GNAFT = ['gnaft', 'Gnaft'] as const;
const GOLF = ['gnome-golf', 'Gnome Golf'] as const;
const BOWL = ['gnome-bowling', 'Gnome Bowling'] as const;
const SAMPLE = ['sample-3d', 'Lawn Gnome Panic'] as const;
const PRIX = ['lawn-prix', 'Lawn Prix'] as const;
const PEAK = ['peak-climb', 'Mt. Gnome'] as const;
const COMPANY = ['gnome-company', 'Gnome Company: Chapel of Mulch'] as const;
const INC = ['incregnomtal', 'Incregnomtal'] as const;

export const GAME_SOUNDS_B: readonly SoundboardSound[] = [
  // Gnaft
  s(...GNAFT, 'throw', 'Cast', '🎣', gnaft('throw')),
  s(...GNAFT, 'reel', 'Reel', '🧵', gnaft('reel')),
  s(...GNAFT, 'catch', 'Catch', '🐟', gnaft('catch')),
  s(...GNAFT, 'place', 'Place', '📦', gnaft('place')),
  s(...GNAFT, 'cut', 'Cut line', '🌿', gnaft('cut')),
  s(...GNAFT, 'craft', 'Craft', '🔨', gnaft('craft')),
  s(...GNAFT, 'spot', 'Spot', '👀', gnaft('spot')),
  s(...GNAFT, 'dock', 'Dock', '⚓', gnaft('dock')),
  s(...GNAFT, 'loot', 'Loot', '💰', gnaft('loot')),
  s(...GNAFT, 'error', 'Error', '⛔', gnaft('error')),
  s(...GNAFT, 'click', 'Click', '🖱', gnaft('click')),
  s(...GNAFT, 'splash', 'Splash', '💦', gnaft('splash')),
  s(...GNAFT, 'thunder', 'Thunder', '⚡', gnaft('thunder')),
  s(...GNAFT, 'gull', 'Gull', '🐦', gnaft('gull')),
  s(...GNAFT, 'shark', 'Shark', '🦈', gnaft('shark')),
  s(...GNAFT, 'bonk', 'Bonk', '💥', gnaft('bonk')),
  s(...GNAFT, 'win', 'Win', '🏆', gnaft('win')),
  s(...GNAFT, 'bottle', 'Bottle', '🍾', gnaft('bottle')),
  s(...GNAFT, 'chomp', 'Chomp', '🦷', gnaft('chomp')),
  s(...GNAFT, 'quack', 'Quack', '🦆', gnaft('quack')),
  s(...GNAFT, 'swim', 'Swim', '🏊', gnaft('swim')),

  // Gnome Golf
  s(...GOLF, 'swing', 'Club swing', '💨', golf('swing')),
  s(...GOLF, 'hit', 'Full swing hit', '🎯', golf('hit')),
  s(...GOLF, 'putt', 'Putt', '⛳', golf('putt')),
  s(...GOLF, 'bounce', 'Bounce on grass', '🌱', golf('bounce')),
  s(...GOLF, 'sand', 'Sand trap', '🟨', golf('sand')),
  s(...GOLF, 'splash', 'Water splash', '💦', golf('splash')),
  s(...GOLF, 'cup', 'Ball in cup', '⭕', golf('cup')),
  s(...GOLF, 'tick', 'Club change', '🔘', golf('tick')),
  s(...GOLF, 'click', 'Meter tap', '🖱', golf('click')),
  s(...GOLF, 'cheer', 'Birdie cheer', '🎉', golf('cheer')),
  s(...GOLF, 'light', 'Cigarillo light', '🔥', golf('light')),
  s(...GOLF, 'crack', 'Can cracked', '🥫', golf('crack')),
  s(...GOLF, 'sip', 'Gulp', '🥤', golf('sip')),
  s(...GOLF, 'whirl', 'Disc whirl', '🌀', golf('whirl')),
  s(...GOLF, 'wheee', 'Wheee!', '🤸', golf('wheee')),
  s(...GOLF, 'flail', 'Flail', '🤾', golf('flail')),
  s(...GOLF, 'chains', 'Basket chains', '🧺', golf('chains')),
  s(...GOLF, 'thud', 'Face-plant thud', '💢', golf('thud')),

  // Gnome Bowling
  s(...BOWL, 'click', 'Click', '🖱', bowlSfx('click')),
  s(...BOWL, 'tick', 'Tick', '⏱', bowlSfx('tick')),
  s(...BOWL, 'swoosh', 'Swoosh', '🌬', bowlSfx('swoosh')),
  s(...BOWL, 'thud', 'Thud', '💥', bowlSfx('thud')),
  s(...BOWL, 'release', 'Ball release', '🎳', bowlAmbient('release')),
  s(...BOWL, 'ball-pin', 'Ball hits pin', '💥', bowlAmbient('ballPin')),
  s(...BOWL, 'pin-pin', 'Pin hits pin', '🎯', bowlAmbient('pinPin')),
  s(...BOWL, 'pin-fall', 'Pins fall', '📉', bowlAmbient('pinFall')),
  s(...BOWL, 'gutter', 'Into the gutter', '🕳', bowlAmbient('gutter')),
  s(...BOWL, 'pit', 'Pit', '🕳', bowlAmbient('pit')),
  s(...BOWL, 'crowd-cheer', 'Crowd cheer', '🎉', bowlAmbient('cheer')),
  s(...BOWL, 'crowd-groan', 'Crowd groan', '😩', bowlAmbient('groan')),
  s(...BOWL, 'pinsetter', 'Pinsetter', '🔧', bowlAmbient('pinsetter')),

  // Lawn Gnome Panic
  s(...SAMPLE, 'start', 'Start', '🚩', sample('start')),
  s(...SAMPLE, 'jump', 'Jump', '🦘', sample('jump')),
  s(...SAMPLE, 'pickup', 'Pickup', '✨', sample('pickup')),
  s(...SAMPLE, 'hit', 'Hit', '💥', sample('hit')),
  s(...SAMPLE, 'hurt', 'Hurt', '😣', sample('hurt')),
  s(...SAMPLE, 'shoot', 'Shoot', '🔫', sample('shoot')),
  s(...SAMPLE, 'enemy-hit', 'Enemy hit', '👊', sample('enemyHit')),
  s(...SAMPLE, 'enemy-die', 'Enemy dies', '💀', sample('enemyDie')),
  s(...SAMPLE, 'xp', 'XP', '⭐', sample('xp')),
  s(...SAMPLE, 'level-up', 'Level up', '🆙', sample('levelUp')),
  s(...SAMPLE, 'boss-warning', 'Boss warning', '🚨', sample('bossWarning')),
  s(...SAMPLE, 'buy', 'Buy', '🛒', sample('buy')),
  s(...SAMPLE, 'splash', 'Splash', '💦', sample('splash')),
  s(...SAMPLE, 'boom', 'Boom', '💣', sample('boom')),
  s(...SAMPLE, 'victory', 'Victory', '🏆', sample('victory')),

  // Lawn Prix
  s(...PRIX, 'countdown-beep', 'Countdown beep', '🚦', prix((a) => a.beep(false))),
  s(...PRIX, 'go-beep', 'GO beep', '🏁', prix((a) => a.beep(true))),
  s(...PRIX, 'boost', 'Boost', '🚀', prix((a) => a.boost())),
  s(...PRIX, 'bump', 'Bump', '💥', prix((a) => a.bump())),
  s(...PRIX, 'lap', 'Lap', '🔁', prix((a) => a.lap())),
  s(...PRIX, 'finish', 'Finish', '🏆', prix((a) => a.finish())),
  s(...PRIX, 'hop', 'Hop', '🦘', prix((a) => a.hop())),
  s(...PRIX, 'item-pickup', 'Item box', '🎁', prix((a) => a.pickup())),
  s(...PRIX, 'throw-acorn', 'Throw acorn', '🌰', prix((a) => a.throwAcorn())),
  s(...PRIX, 'acorn-hit', 'Acorn hit', '😵', prix((a) => a.hit(false))),
  s(...PRIX, 'big-hit', 'Big hazard hit', '💫', prix((a) => a.hit(true))),

  // Mt. Gnome
  s(...PEAK, 'grab', 'Grab hold', '🧗', peak((e) => e.playGrab())),
  s(...PEAK, 'climb-step', 'Climb step', '🥾', peak((e) => e.playClimbStep())),
  s(...PEAK, 'lunge', 'Lunge', '💪', peak((e) => e.playLunge())),
  s(...PEAK, 'slip', 'Slip', '😬', peak((e) => e.playSlip())),
  s(...PEAK, 'impact-light', 'Light impact', '🪨', peak((e) => e.playImpact(0.3))),
  s(...PEAK, 'impact-heavy', 'Heavy impact', '🪨', peak((e) => e.playImpact(1))),
  s(...PEAK, 'ping', 'Ping', '🔔', peak((e) => e.playPing())),
  s(...PEAK, 'piton', 'Piton', '📌', peak((e) => e.playPiton())),
  s(...PEAK, 'summit', 'Summit', '🏔', peak((e) => e.playSummit())),

  // Gnome Company
  s(...COMPANY, 'sermon', 'Sermon', '⛪', company('sermon')),
  s(...COMPANY, 'tithe', 'Tithe', '🪙', company('tithe')),
  s(...COMPANY, 'pickup', 'Pickup', '✨', company('pickup')),
  s(...COMPANY, 'bonk', 'Bonk', '🔨', company('bonk')),
  s(...COMPANY, 'airhorn', 'Airhorn', '📯', company('airhorn')),
  s(...COMPANY, 'bark', 'Bark', '🐕', company('bark')),
  s(...COMPANY, 'acorn-throw', 'Acorn throw', '🌰', company('acorn_throw')),
  s(...COMPANY, 'worm-erupt', 'Worm erupts', '🪱', company('worm_erupt')),
  s(...COMPANY, 'mower-rev', 'Mower rev', '🚜', company('mower_rev')),
  s(...COMPANY, 'spider-hiss', 'Spider hiss', '🕷', company('spider_hiss')),
  s(...COMPANY, 'cultist-chant', 'Cultist chant', '🕯', company('cultist_chant')),
  s(...COMPANY, 'hurt', 'Hurt', '😣', company('hurt')),
  s(...COMPANY, 'die', 'Gnome shatters', '🏺', company('die')),
  s(...COMPANY, 'bell', 'Bell', '🔔', company('bell')),
  s(...COMPANY, 'pray', 'Pray', '🙏', company('pray')),
  s(...COMPANY, 'portal', 'Portal', '🌀', company('portal')),

  // Incregnomtal
  s(...INC, 'snip', 'Snip', '🪒', inc('snip')),
  s(...INC, 'splash', 'Splash', '💦', inc('splash')),
  s(...INC, 'pop', 'Pop', '🫧', inc('pop')),
  s(...INC, 'golden', 'Golden', '✨', inc('golden')),
  s(...INC, 'bark', 'Bark', '🐕', inc('bark')),
  s(...INC, 'bell', 'Bell', '🔔', inc('bell')),
  s(...INC, 'problem', 'Problem', '🚧', inc('problem')),
  s(...INC, 'wish', 'Wish', '🌠', inc('wish')),
];
