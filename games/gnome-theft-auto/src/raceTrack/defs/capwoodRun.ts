// The Capwood Run (E14, site `rally-route`): the point-to-point rally from the Frostbite Fells paddock (90, -760) up
// the Fells mountain to the summit (300, -900), down its north flank into Capwood (the toadstool forest, site
// `toadstool-forest`, x 100..400, z -1280..-1080) and on to the finish (150, -1300), with fords of Cap-water that slow a
// car but never flood it. The road is carved into the land ('ribbon' relief). Data only; createTrack (../trackDef.ts)
// does the geometry. Lore: docs/lore/entries/apocrypha/capwood-run.md.
import type { TrackDef } from '../trackDef';

export const CAPWOOD_RUN: TrackDef = {
  id: 'capwood-run',
  name: 'the Capwood Run',
  closed: false,
  width: 9,
  shoulder: 2,
  fade: 16,
  barrierOffset: 8,
  surface: 'dirt',
  relief: 'ribbon',
  maxGrade: 0.22,
  smooth: 30,
  gates: 14,
  startOffset: 36,
  finishPad: 25,
  control: [
    { x: 90, z: -746 }, { x: 91, z: -782 }, { x: 91, z: -808, bank: 1 }, { x: 96, z: -820, bank: 1 },
    { x: 108, z: -825, bank: 1 }, { x: 120, z: -820, bank: 1 }, { x: 125, z: -808, bank: 1 }, { x: 133, z: -784 },
    { x: 139, z: -744 }, { x: 145, z: -696 }, { x: 165, z: -640 }, { x: 192, z: -590 },
    { x: 205.3, z: -568.5 }, { x: 212.7, z: -543.9 }, { x: 219.3, z: -520.8 }, { x: 235, z: -502.2 },
    { x: 252.9, z: -483.1 }, { x: 268.6, z: -460.4 }, { x: 281.7, z: -438.3 }, { x: 289.3, z: -418 },
    { x: 295.6, z: -398 }, { x: 303.3, z: -376.6 }, { x: 328.8, z: -375.9 }, { x: 350.8, z: -398.8 },
    { x: 360.3, z: -422.5 }, { x: 361.8, z: -447.2 }, { x: 363.2, z: -469.3 }, { x: 371.8, z: -495.2 },
    { x: 390.3, z: -517.8 }, { x: 408.1, z: -532 }, { x: 428, z: -543.8 }, { x: 452.4, z: -552.8 },
    { x: 479.3, z: -559.4 }, { x: 506.2, z: -567.1 }, { x: 529.4, z: -583.7 }, { x: 544.3, z: -607.2 },
    { x: 547.9, z: -637.6 }, { x: 536.5, z: -664.4 }, { x: 518.3, z: -681.6 }, { x: 499.2, z: -690.7 },
    { x: 481.1, z: -700.7 }, { x: 462.1, z: -713.7 }, { x: 440.6, z: -729.4 }, { x: 417.1, z: -744.3 },
    { x: 391.4, z: -753.8 }, { x: 364.1, z: -754.5 }, { x: 339.1, z: -745.7 }, { x: 316.4, z: -728.8 },
    { x: 276, z: -722 }, { x: 250, z: -722, bank: 1 }, { x: 237.6, z: -723.6, bank: 1 }, { x: 226, z: -728.4, bank: 1 },
    { x: 216.1, z: -736.1, bank: 1 }, { x: 208.4, z: -746, bank: 1 }, { x: 203.6, z: -757.6, bank: 1 }, { x: 202, z: -770, bank: 1 },
    { x: 201, z: -802 }, { x: 198, z: -832, bank: 1 }, { x: 200, z: -844.4, bank: 1 }, { x: 205.6, z: -855.5, bank: 1 },
    { x: 214.5, z: -864.4, bank: 1 }, { x: 225.6, z: -870, bank: 1 }, { x: 238, z: -872, bank: 1 },
    { x: 268, z: -872 }, { x: 302, z: -870 }, { x: 336, z: -874, bank: 1 }, { x: 356, z: -896 },
    { x: 358, z: -940 }, { x: 350, z: -965, bank: 1 }, { x: 322, z: -985 }, { x: 316, z: -1010 },
    { x: 342, z: -1028 }, { x: 350, z: -1052 }, { x: 335, z: -1085 }, { x: 300, z: -1108 },
    { x: 262, z: -1112, bank: 1 }, { x: 245, z: -1130, bank: 1 }, { x: 262, z: -1150 }, { x: 320, z: -1150 },
    { x: 345, z: -1160, bank: 1 }, { x: 342, z: -1185, bank: 1 }, { x: 310, z: -1197 }, { x: 250, z: -1197 },
    { x: 205, z: -1200, bank: 1 }, { x: 195, z: -1225, bank: 1 }, { x: 215, z: -1238 }, { x: 262, z: -1240 },
    { x: 275, z: -1247, bank: 1 }, { x: 258, z: -1268, bank: 1 }, { x: 220, z: -1280 }, { x: 140, z: -1288 },
  ],
  jumps: [
    { id: 'puffball-pop', name: 'the Puffball Pop', s: 1720, rise: 1.4, up: 14, down: 20 },
  ],
  fords: [
    { id: 'gill-ford', name: 'the Gill Ford', s: 2064, len: 30, depth: 0.35, dip: 0.8 },
    { id: 'spore-splash', name: 'Spore Splash', s: 2231, len: 28, depth: 0.4, dip: 0.7 },
  ],
};
