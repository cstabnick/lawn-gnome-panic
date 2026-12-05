// Sound effects imported read-only from other games' own audio modules. Each game's module is loaded lazily,
// on the first press of one of its tiles, and its unlock/init runs inside that click.
//
// Included (every standalone one-shot the module can play by itself):
//   faster-than-lawn, sample-dodge, gnome-sweet-gnome (playSfx + playMatch), cooking-gnoma, giant-pup, snigms,
//   nothing-left-to-collect (plain effects only, speech skipped), gnome-billiards, gnome-blackjack (slot sounds).
// Skipped: none.
import type { SoundboardSound, SoundTrigger } from './types';

type Load = () => Promise<SoundTrigger>;
interface Game {
  folder: string;
  name: string;
}

const FTL: Game = { folder: 'faster-than-lawn', name: 'Faster Than Lawn' };
const SAMPLE: Game = { folder: 'sample-dodge', name: 'Sample Dodge' };
const GSG: Game = { folder: 'gnome-sweet-gnome', name: 'Gnome Sweet Gnome' };
const COOK: Game = { folder: 'cooking-gnoma', name: 'Cooking Gnoma' };
const PUP: Game = { folder: 'giant-pup', name: 'Giant Pup' };
const SNIGMS: Game = { folder: 'snigms', name: 'Snigms' };
const NOTHING: Game = { folder: 'nothing-left-to-collect', name: 'Nothing Left to Collect' };
const BILLIARDS: Game = { folder: 'gnome-billiards', name: 'Gnome Billiards' };
const BLACKJACK: Game = { folder: 'gnome-blackjack', name: 'Gnome Blackjack' };

function tile(g: Game, id: string, title: string, icon: string, load: Load): SoundboardSound {
  return { id: `${g.folder}:${id}`, group: g.folder, groupName: g.name, title, icon, load };
}

/** Imports a game's audio module on first press, runs its setup (unlock/init) inside the click, and returns the trigger. */
function lazy<M>(imp: () => Promise<M>, setup: (m: M) => () => void): Load {
  return () =>
    imp().then((m) => {
      const fire = setup(m);
      return () => {
        try {
          fire();
        } catch {
          // Audio must never break the page.
        }
      };
    });
}

// ---- faster-than-lawn: playSfx(name: SfxName) ----
type FtlAudio = typeof import('../../../faster-than-lawn/src/audio');
type FtlSfx = Parameters<FtlAudio['playSfx']>[0];
const ftl = (id: string, sound: FtlSfx, title: string, icon: string): SoundboardSound =>
  tile(FTL, id, title, icon, lazy(() => import('../../../faster-than-lawn/src/audio'), (m) => () => m.playSfx(sound)));

// ---- sample-dodge: playSfx(name: SfxName) ----
type SampleAudio = typeof import('../../../sample-dodge/src/audio');
type SampleSfx = Parameters<SampleAudio['playSfx']>[0];
const sample = (id: string, sound: SampleSfx, title: string, icon: string): SoundboardSound =>
  tile(SAMPLE, id, title, icon, lazy(() => import('../../../sample-dodge/src/audio'), (m) => () => m.playSfx(sound)));

// ---- gnome-sweet-gnome: playSfx(name, pitch?) and playMatch(cascade) ----
type GsgAudio = typeof import('../../../gnome-sweet-gnome/src/audio');
type GsgSfx = Parameters<GsgAudio['playSfx']>[0];
const gsg = (id: string, sound: GsgSfx, title: string, icon: string): SoundboardSound =>
  tile(GSG, id, title, icon, lazy(() => import('../../../gnome-sweet-gnome/src/audio'), (m) => () => m.playSfx(sound)));

// ---- cooking-gnoma: unlockAudio(), sfx(kind) ----
type CookAudio = typeof import('../../../cooking-gnoma/src/sfx');
type CookSound = Parameters<CookAudio['sfx']>[0];
const cook = (id: string, sound: CookSound, title: string, icon: string): SoundboardSound =>
  tile(
    COOK,
    id,
    title,
    icon,
    lazy(
      () => import('../../../cooking-gnoma/src/sfx'),
      (m) => {
        m.unlockAudio();
        return () => m.sfx(sound);
      },
    ),
  );

// ---- giant-pup: unlockAudio(), play(sfx: Sfx) ----
type PupAudio = typeof import('../../../giant-pup/src/audio');
type PupSfx = Parameters<PupAudio['play']>[0];
const pup = (id: string, sound: PupSfx, title: string, icon: string): SoundboardSound =>
  tile(
    PUP,
    id,
    title,
    icon,
    lazy(
      () => import('../../../giant-pup/src/audio'),
      (m) => {
        m.unlockAudio();
        return () => m.play(sound);
      },
    ),
  );

// ---- snigms: createSfx() (created once, cached), then unlock() and play(id) ----
type SnigmsAudio = typeof import('../../../snigms/src/audio');
type SnigmsInstance = ReturnType<SnigmsAudio['createSfx']>;
type SnigmsSound = Parameters<SnigmsInstance['play']>[0];
let snigmsSfx: SnigmsInstance | null = null;
const snigms = (id: string, sound: SnigmsSound, title: string, icon: string): SoundboardSound =>
  tile(
    SNIGMS,
    id,
    title,
    icon,
    lazy(
      () => import('../../../snigms/src/audio'),
      (m) => {
        const s = (snigmsSfx ??= m.createSfx());
        s.unlock();
        return () => s.play(sound);
      },
    ),
  );

// ---- nothing-left-to-collect: createSfx() (cached), unlock(), play(name) for the plain effects (no speech) ----
type NothingAudio = typeof import('../../../nothing-left-to-collect/src/sfx');
type NothingInstance = ReturnType<NothingAudio['createSfx']>;
type NothingSound = Parameters<NothingInstance['play']>[0];
let nothingSfx: NothingInstance | null = null;
const nothing = (id: string, sound: NothingSound, title: string, icon: string): SoundboardSound =>
  tile(
    NOTHING,
    id,
    title,
    icon,
    lazy(
      () => import('../../../nothing-left-to-collect/src/sfx'),
      (m) => {
        const s = (nothingSfx ??= m.createSfx());
        s.unlock();
        return () => s.play(sound);
      },
    ),
  );

// ---- gnome-billiards: the `sfx` object ----
type BilliardsAudio = typeof import('../../../gnome-billiards/src/sfx');
const billiards = (id: string, title: string, icon: string, fire: (s: BilliardsAudio['sfx']) => void): SoundboardSound =>
  tile(BILLIARDS, id, title, icon, lazy(() => import('../../../gnome-billiards/src/sfx'), (m) => () => fire(m.sfx)));

// ---- gnome-blackjack: the `slotSfx` object ----
type BlackjackAudio = typeof import('../../../gnome-blackjack/src/slots/audio');
const slot = (id: string, title: string, icon: string, fire: (s: BlackjackAudio['slotSfx']) => void): SoundboardSound =>
  tile(
    BLACKJACK,
    id,
    title,
    icon,
    lazy(() => import('../../../gnome-blackjack/src/slots/audio'), (m) => () => fire(m.slotSfx)),
  );

export const GAME_SOUNDS_A: readonly SoundboardSound[] = [
  // faster-than-lawn
  ftl('click', 'click', 'Click', '🖱️'),
  ftl('fire', 'fire', 'Fire', '🔫'),
  ftl('hit', 'hit', 'Hit', '💥'),
  ftl('shield-block', 'shieldBlock', 'Shield block', '🛡️'),
  ftl('miss', 'miss', 'Miss', '💨'),
  ftl('jump', 'jump', 'Jump', '🦘'),
  ftl('win', 'win', 'Win', '🏆'),
  ftl('lose', 'lose', 'Lose', '💀'),
  ftl('buy', 'buy', 'Buy', '🛒'),

  // sample-dodge
  sample('start', 'start', 'Start', '▶️'),
  sample('coin', 'coin', 'Coin', '🪙'),
  sample('hit', 'hit', 'Hit', '💥'),

  // gnome-sweet-gnome
  gsg('swap', 'swap', 'Swap', '🔁'),
  gsg('bad', 'bad', 'Bad swap', '❌'),
  gsg('match', 'match', 'Match', '✨'),
  tile(GSG, 'match-cascade', 'Cascade match', '🌟', lazy(() => import('../../../gnome-sweet-gnome/src/audio'), (m) => () => m.playMatch(3))),
  gsg('special', 'special', 'Special piece', '🎁'),
  gsg('mower', 'mower', 'Mower', '🚜'),
  gsg('bomb', 'bomb', 'Bomb', '💣'),
  gsg('prism', 'prism', 'Prism', '🌈'),
  gsg('bee', 'bee', 'Bee', '🐝'),
  gsg('stone', 'stone', 'Stone', '🪨'),
  gsg('weeds', 'weeds', 'Weeds', '🌿'),
  gsg('gnome', 'gnome', 'Gnome saved', '🧙'),
  gsg('win', 'win', 'Win', '🏆'),
  gsg('lose', 'lose', 'Lose', '😢'),
  gsg('star', 'star', 'Star', '⭐'),
  gsg('coin', 'coin', 'Coin', '🪙'),
  gsg('build', 'build', 'Build', '🔨'),
  gsg('click', 'click', 'Click', '🖱️'),

  // cooking-gnoma
  cook('tap', 'tap', 'Tap', '👆'),
  cook('pop', 'pop', 'Pop', '🫧'),
  cook('swish', 'swish', 'Swish', '🌀'),
  cook('plop', 'plop', 'Plop', '💧'),
  cook('splat', 'splat', 'Splat', '🍅'),
  cook('ding', 'ding', 'Ding', '🔔'),
  cook('cheer', 'cheer', 'Cheer', '🎉'),

  // giant-pup
  pup('bark', 'bark', 'Bark', '🐶'),
  pup('woof', 'woof', 'Woof', '🐕'),
  pup('whine', 'whine', 'Whine', '🥺'),
  pup('pant', 'pant', 'Pant', '💨'),
  pup('squeak', 'squeak', 'Squeak', '🧸'),
  pup('slurp', 'slurp', 'Slurp', '👅'),
  pup('crunch', 'crunch', 'Crunch', '🦴'),
  pup('splash', 'splash', 'Splash', '💦'),
  pup('scrub', 'scrub', 'Scrub', '🧽'),
  pup('pop', 'pop', 'Pop', '🫧'),
  pup('throw', 'throw', 'Throw', '🥏'),
  pup('happy', 'happy', 'Happy', '😄'),
  pup('snore', 'snore', 'Snore', '😴'),
  pup('click', 'click', 'Click', '🖱️'),
  pup('fail', 'fail', 'Fail', '❌'),

  // snigms
  snigms('click', 'click', 'Click', '🖱️'),
  snigms('place', 'place', 'Place', '🪑'),
  snigms('sell', 'sell', 'Sell', '💰'),
  snigms('deny', 'deny', 'Deny', '🚫'),
  snigms('wall', 'wall', 'Wall', '🧱'),
  snigms('coin', 'coin', 'Coin', '🪙'),
  snigms('flush', 'flush', 'Flush', '🚽'),
  snigms('splash', 'splash', 'Splash', '💦'),
  snigms('yawn', 'yawn', 'Yawn', '🥱'),
  snigms('ding', 'ding', 'Ding', '🔔'),
  snigms('door', 'door', 'Door', '🚪'),

  // nothing-left-to-collect (plain effects; the speech is left out)
  nothing('ui', 'ui', 'UI', '🔘'),
  nothing('ding', 'ding', 'Ding', '🔔'),
  nothing('door', 'door', 'Door', '🚪'),
  nothing('toast', 'toast', 'Toast', '🍞'),
  nothing('whoosh', 'whoosh', 'Whoosh', '💨'),
  nothing('thud', 'thud', 'Thud', '🪵'),
  nothing('denied', 'denied', 'Denied', '🚫'),
  nothing('fanfare', 'fanfare', 'Fanfare', '🎺'),
  nothing('stamp', 'stamp', 'Stamp', '📮'),

  // gnome-billiards
  billiards('clack', 'Ball clack', '🎱', (s) => s.clack(1)),
  billiards('pocket', 'Pocket', '🕳️', (s) => s.pocket()),
  billiards('foul', 'Foul', '🚫', (s) => s.foul()),
  billiards('win', 'Win', '🏆', (s) => s.win()),
  billiards('lose', 'Lose', '😢', (s) => s.lose()),

  // gnome-blackjack (slot sounds)
  slot('lever-pull', 'Lever pull', '🎰', (s) => s.leverPull()),
  slot('coin-in', 'Coin in', '🪙', (s) => s.coinIn()),
  slot('reel-tick', 'Reel tick', '⚙️', (s) => s.reelTick()),
  slot('reel-stop', 'Reel stop', '🔔', (s) => s.reelStop(0, false)),
  slot('anticipation', 'Anticipation', '⏳', (s) => s.anticipation()),
  slot('win', 'Win', '🏆', (s) => s.win(5)),
  slot('jackpot', 'Jackpot', '💰', (s) => s.jackpot()),
  slot('lose', 'Lose', '😿', (s) => s.lose()),
];
