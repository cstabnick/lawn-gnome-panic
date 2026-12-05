// Sound effects imported read-only from other games' own audio modules (one-shots only), loaded lazily on first press.
//
// Included: gnomelock, gnome-souls, hedge-protocol, gnome-set-radio, gnomylpics, gba-gjam.
// Skipped:
//  - aether-board: its sounds are driven by physics events inside update(); createAudio().unlock() starts the music.
//  - gnome-front: initAudio(game) needs a live Game; no standalone one-shot helper is exported.
//  - gnomes-of-gnomomia: initAudio() wires its sounds to the game event bus; nothing standalone is exported.
//  - dayg: createAudio() needs a Bus, and createMusic() starts the score as soon as it is created.
//  - paragnormal: state-driven only (updateAudio(state)); no standalone one-shot is exported.
//  - tribute-schedule: state-driven only (updateAudio(sim)); initAudio() starts a continuous cone hum.
import { createVolumeStore } from '@arcade/volume';
import type { SoundboardSound, SoundTrigger } from './types';

/** Memoises an async factory: the first call starts it, later calls reuse the same promise. */
function lazy<T>(make: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    if (!cached) cached = make();
    return cached;
  };
}

/**
 * A loader for one sound: waits for the game module (or instance), then returns a trigger that plays it once.
 * A failing sound must never break the panel, so the trigger swallows its own errors.
 */
function sound<T>(get: () => Promise<T>, fire: (x: T) => void): () => Promise<SoundTrigger> {
  return () =>
    get().then((x) => (): void => {
      try {
        fire(x);
      } catch {
        // A sound must never throw.
      }
    });
}

// Module-level instances, created once inside a user gesture (the first tile press).
const hedge = lazy(async () => {
  const m = await import('../../../hedge-protocol/src/audio');
  const audio = m.createAudio();
  audio.unlock(); // no music is requested, so this starts only the context
  return audio;
});

const gsr = lazy(async () => {
  const m = await import('../../../gnome-set-radio/src/audio/sfx');
  return m.createGsrSfx(createVolumeStore());
});

const jam = lazy(async () => {
  const m = await import('../../../gnomylpics/src/hero/audio');
  return m.createJam({ bpm: 120, leadS: 0, songS: 60 }); // the drum grid is never ticked: only note() and clunk() are used
});

const gbaJam = lazy(async () => {
  const m = await import('../../../gba-gjam/src/audio');
  return new m.JamAudio();
});

const GNOMELOCK = 'gnomelock';
const GNOME_SOULS = 'gnome-souls';
const HEDGE = 'hedge-protocol';
const GSR = 'gnome-set-radio';
const GNOMYLPICS = 'gnomylpics';
const GBA = 'gba-gjam';

const gl = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${GNOMELOCK}:${name}`, group: GNOMELOCK, groupName: 'Gnomelock', title, icon, load,
});
const gs = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${GNOME_SOULS}:${name}`, group: GNOME_SOULS, groupName: 'Gnome Souls', title, icon, load,
});
const hp = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${HEDGE}:${name}`, group: HEDGE, groupName: 'Metal Gnome', title, icon, load,
});
const sr = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${GSR}:${name}`, group: GSR, groupName: 'Gnom Set Radio', title, icon, load,
});
const gy = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${GNOMYLPICS}:${name}`, group: GNOMYLPICS, groupName: 'Gnomylpics', title, icon, load,
});
const ba = (name: string, title: string, icon: string, load: () => Promise<SoundTrigger>): SoundboardSound => ({
  id: `${GBA}:${name}`, group: GBA, groupName: 'GBA GJAM', title, icon, load,
});

const glSfx = (fire: (m: typeof import('../../../gnomelock/src/audio')) => void) =>
  sound(() => import('../../../gnomelock/src/audio'), fire);
const gsSfx = (fire: (m: typeof import('../../../gnome-souls/src/audio')) => void) =>
  sound(() => import('../../../gnome-souls/src/audio'), fire);

const GAME_SOUNDS_GAMES: SoundboardSound[] = [
  // Gnomelock (games/gnomelock/src/audio.ts: sfx object)
  gl('shoot-bramble', 'Pinecone blunderbuss', '💥', glSfx((m) => m.sfx.shoot('bramble'))),
  gl('shoot-tansy', 'Seed sprayer', '💦', glSfx((m) => m.sfx.shoot('tansy'))),
  gl('shoot-tansy-overdrive', 'Seed sprayer (overdrive)', '💦', glSfx((m) => m.sfx.shoot('tansy', true))),
  gl('shoot-fernwick', 'Acorn rifle', '🌰', glSfx((m) => m.sfx.shoot('fernwick'))),
  gl('shoot-thistle', 'Pea sniper', '🎯', glSfx((m) => m.sfx.shoot('thistle'))),
  gl('reload', 'Reload', '🔄', glSfx((m) => m.sfx.reload())),
  gl('hit-body', 'Hit on body', '👊', glSfx((m) => m.sfx.hitBody())),
  gl('last-hit', 'Last hit', '☠️', glSfx((m) => m.sfx.lastHit())),
  gl('orb-confirm', 'Orb confirm', '🔮', glSfx((m) => m.sfx.orbConfirm())),
  gl('orb-deny', 'Orb denied', '🚫', glSfx((m) => m.sfx.orbDeny())),
  gl('jump', 'Jump', '⬆️', glSfx((m) => m.sfx.jump())),
  gl('double-jump', 'Double jump', '⏫', glSfx((m) => m.sfx.doubleJump())),
  gl('wall-jump', 'Wall jump', '🧱', glSfx((m) => m.sfx.wallJump())),
  gl('dash', 'Dash', '💨', glSfx((m) => m.sfx.dash())),
  gl('dash-jump', 'Dash jump', '🚀', glSfx((m) => m.sfx.dashJump())),
  gl('slide', 'Slide', '🛷', glSfx((m) => m.sfx.slide())),
  gl('flow-tier-3', 'Flow tier 3', '🌊', glSfx((m) => m.sfx.flowTier3())),
  gl('ability-loam-x', 'Black Hole', '🕳️', glSfx((m) => m.sfx.ability('loam', 'X'))),
  gl('ability-hookwort-q', 'Hook latch', '🪝', glSfx((m) => m.sfx.ability('hookwort', 'Q'))),
  gl('ability-buckshot', 'Gun rack rev', '🔫', glSfx((m) => m.sfx.ability('buckshot', 'Q'))),
  gl('ability-thistle-x', 'Nature chime', '🔔', glSfx((m) => m.sfx.ability('thistle', 'X'))),
  gl('ability-generic', 'Ability cast', '✨', glSfx((m) => m.sfx.ability('bramble', 'Q'))),
  gl('tower-down', 'Tower down', '🏚️', glSfx((m) => m.sfx.towerDown())),
  gl('relic-spawn', 'Relic spawns', '🏺', glSfx((m) => m.sfx.relicSpawn())),
  gl('buy', 'Buy', '🛒', glSfx((m) => m.sfx.buy())),
  gl('kill', 'Kill', '💀', glSfx((m) => m.sfx.kill())),
  gl('win-victory', 'Victory', '🏆', glSfx((m) => m.sfx.win(true))),
  gl('win-defeat', 'Defeat', '😵', glSfx((m) => m.sfx.win(false))),

  // Gnome Souls (games/gnome-souls/src/audio.ts: sfx one-shot methods; the drone and boss drum are not used)
  gs('swing', 'Swing', '🗡️', gsSfx((m) => m.sfx.swing())),
  gs('hit', 'Hit', '⚔️', gsSfx((m) => m.sfx.hit())),
  gs('roll', 'Roll', '🌀', gsSfx((m) => m.sfx.roll())),
  gs('guard', 'Guard', '🛡️', gsSfx((m) => m.sfx.guard())),
  gs('poise-break', 'Poise break', '💢', gsSfx((m) => m.sfx.poiseBreak())),
  gs('flask', 'Flask', '🧪', gsSfx((m) => m.sfx.flask())),
  gs('shrine', 'Shrine', '⛩️', gsSfx((m) => m.sfx.shrine())),
  gs('boss-whip', 'Boss whip', '🪢', gsSfx((m) => m.sfx.bossWhip())),
  gs('boss-slam', 'Boss slam', '🪨', gsSfx((m) => m.sfx.bossSlam())),
  gs('boss-jet', 'Boss jet', '🔥', gsSfx((m) => m.sfx.bossJet())),
  gs('banner', 'Banner', '🚩', gsSfx((m) => m.sfx.banner())),

  // Metal Gnome (games/hedge-protocol/src/audio.ts: Audio.sfx; music is never requested)
  ...(
    [
      ['suspicious', 'Suspicious', '👀'], ['alert', 'Alert', '🚨'], ['bonk', 'Bonk', '🔨'], ['pickup', 'Pickup', '✨'],
      ['door', 'Door', '🚪'], ['locked', 'Locked', '🔒'], ['throw', 'Throw', '🎯'], ['land', 'Land', '🛬'],
      ['hurt', 'Hurt', '🩸'], ['radio', 'Radio', '📻'], ['radioEnd', 'Radio off', '📴'], ['stomp', 'Stomp', '🦶'],
      ['sweep', 'Sweep', '🔦'], ['charge', 'Charge', '⚡'], ['vent', 'Vent', '💨'], ['bossHit', 'Boss hit', '💥'],
      ['unmask', 'Unmask', '🎭'], ['splash', 'Splash', '💧'], ['step', 'Footstep', '👣'], ['rev', 'Engine rev', '🏍️'],
      ['fail', 'Fail', '❌'], ['clear', 'Clear', '✅'], ['select', 'Select', '👆'],
    ] as const
  ).map(([name, title, icon]) =>
    hp(name, title, icon, sound(hedge, (a) => a.sfx(name))),
  ),

  // Gnom Set Radio (games/gnome-set-radio/src/audio/sfx.ts: createGsrSfx one-shots; update() and the ambient beds are not used)
  sr('jump', 'Jump', '⬆️', sound(gsr, (f) => f.jump())),
  sr('air-jump', 'Air jump', '🪽', sound(gsr, (f) => f.airJump())),
  sr('air-dash', 'Air dash', '💨', sound(gsr, (f) => f.airDash())),
  sr('land-soft', 'Soft landing', '🛹', sound(gsr, (f) => f.land(3))),
  sr('land-hard', 'Hard landing', '💥', sound(gsr, (f) => f.land(12))),
  sr('grind-start', 'Grind start', '🛤️', sound(gsr, (f) => f.grindStart())),
  sr('wall-ride-start', 'Wall ride start', '🧱', sound(gsr, (f) => f.wallRideStart())),
  sr('trick', 'Trick', '🌟', sound(gsr, (f) => f.trick(1))),
  sr('spray-target', 'Spray hits target', '🎨', sound(gsr, (f) => f.spray(true))),
  sr('spray-miss', 'Spray misses', '🫧', sound(gsr, (f) => f.spray(false))),
  sr('tag-switch', 'Tag switch', '🔁', sound(gsr, (f) => f.tagSwitch())),
  sr('boost-start', 'Boost start', '🚀', sound(gsr, (f) => f.boostStart())),
  sr('bounce-bongo-pad', 'Bongo pad bounce', '🥁', sound(gsr, (f) => f.bounce('bongo-pad'))),
  sr('bounce-updraft-vent', 'Updraft vent bounce', '🌬️', sound(gsr, (f) => f.bounce('updraft-vent'))),
  sr('bounce-hydrant', 'Hydrant bounce', '🚒', sound(gsr, (f) => f.bounce('hydrant'))),
  sr('pickup-spray', 'Spray pickup', '🖌️', sound(gsr, (f) => f.pickup('spray-pickup'))),
  sr('pickup-tempo-acorn', 'Tempo acorn', '🌰', sound(gsr, (f) => f.pickup('tempo-acorn'))),
  sr('pickup-aerial-ring', 'Aerial ring', '⭕', sound(gsr, (f) => f.pickup('aerial-ring'))),
  sr('bank-score', 'Score banked', '💰', sound(gsr, (f) => f.bankScore(500))),
  sr('bump', 'Bump', '🤜', sound(gsr, (f) => f.bump())),
  sr('event-complete', 'Event complete', '🏁', sound(gsr, (f) => f.eventComplete())),
  sr('boss-unlock', 'Boss unlocked', '👑', sound(gsr, (f) => f.bossUnlock())),
  sr('boss-hit', 'Boss hit', '🎤', sound(gsr, (f) => f.bossHit())),
  sr('wall-kick', 'Wall kick', '🦵', sound(gsr, (f) => f.wallKick())),
  sr('on-beat', 'On the beat', '🎵', sound(gsr, (f) => f.onBeat())),
  sr('rank-fanfare', 'Rank fanfare', '🎺', sound(gsr, (f) => f.rankFanfare())),
  sr('dance-pop', 'Dance pop', '🕺', sound(gsr, (f) => f.dancePop())),
  sr('level-clear', 'Level clear', '🎉', sound(gsr, (f) => f.levelClear())),

  // Gnomylpics (games/gnomylpics/src/hero/audio.ts: the jam's note() per seat and clunk(); the drum grid is not used)
  gy('note-seat-0', 'Plucked note (saw)', '🎸', sound(jam, (j) => j.note(1, 0, true))),
  gy('note-seat-1', 'Plucked note (triangle)', '🪕', sound(jam, (j) => j.note(1, 1, true))),
  gy('note-seat-2', 'Plucked note (square)', '🎹', sound(jam, (j) => j.note(1, 2, true))),
  gy('note-seat-3', 'Plucked note (sine)', '🔔', sound(jam, (j) => j.note(1, 3, true))),
  gy('clunk', 'Wrong press', '🧱', sound(jam, (j) => j.clunk())),

  // GBA GJAM (games/gba-gjam/src/audio.ts: JamAudio one-shot play methods; the beat engine and announcer are not used)
  ba('bounce', 'Ball bounce', '🏀', sound(gbaJam, (j) => j.playBounce())),
  ba('swish', 'Swish', '🥅', sound(gbaJam, (j) => j.playSwish(false))),
  ba('swish-three', 'Three-pointer swish', '3️⃣', sound(gbaJam, (j) => j.playSwish(true))),
  ba('rim-clang', 'Rim clang', '🔩', sound(gbaJam, (j) => j.playRimClang())),
  ba('dunk', 'Dunk', '⛹️', sound(gbaJam, (j) => j.playDunk(false))),
  ba('dunk-on-fire', 'Dunk on fire', '🔥', sound(gbaJam, (j) => j.playDunk(true))),
  ba('crowd-cheer', 'Crowd cheer', '📣', sound(gbaJam, (j) => j.playCrowdCheer(0.7))),
  ba('pass', 'Pass', '🤾', sound(gbaJam, (j) => j.playPass())),
  ba('shove', 'Shove', '💪', sound(gbaJam, (j) => j.playShove())),
  ba('block', 'Block', '✋', sound(gbaJam, (j) => j.playBlock())),
  ba('fire', 'Fire', '🔥', sound(gbaJam, (j) => j.playFire())),
  ba('whistle', 'Whistle', '📯', sound(gbaJam, (j) => j.playWhistle())),
  ba('buzzer', 'Buzzer', '🚨', sound(gbaJam, (j) => j.playBuzzer())),
  ba('click', 'Click', '🖱️', sound(gbaJam, (j) => j.playClick())),
];

export const GAME_SOUNDS_C: readonly SoundboardSound[] = GAME_SOUNDS_GAMES;
