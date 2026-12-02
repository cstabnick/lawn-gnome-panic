// Story row 45 (docs/design/gnome-theft-auto/story-outline.md): Rootwell Admissions, act III, chapter 3. Bilge's flag is up and
// the next part of the Combine is guidance: Professor Betony Sextant's stolen star survey. A pigeon brings her letter to the
// rail of Long Spoon Pier (the giver `betony-letter`, the Saltwater behind). Betony keeps her rooms and her gown; it is the
// observatory she is barred from (the Dean signs its keys). The player drives east to Rootwell, enrols as a mature student at
// the registrar's desk in Wicket Lodge (the gate lodge), slips along the drive and round the quad's west side out of the
// Dean's sight (FX23, D50: an on-foot checkpoints route, so the row is not four visits in a row), creeps behind Dean Lovage
// Inkwell's lecture to his rows of empty chairs (the mid scene, a beat as step 2 starts), finds Betony in the Long Shelf
// (E05 interior-visit) and meets her on its steps at dusk, where she points at the Anthill. Lovage is pompous and only
// mildly menacing; nothing here is a fight. The mortarboard is a scene prop and a doneText joke, not an item. The comms
// open with Pip's call from the player's couch (FX23, D47: his share of the split is scouting Hedgeworth).
// The registrar beat (`-enrol`) is the funny one.
// Scenes: cutscene/scenes/story/m45-rootwell-admissions.ts. Stages: quests/stages/story/s45-rootwell-admissions.ts.
import { CAMPUS_BUILDINGS, ROOTWELL_ROOMS } from '../../campus/types';
import type { QuestDef } from '../types';
import { brief, call, type StoryFile } from './kit';

const ID = 'm45-rootwell-admissions';

const LONG_SHELF = CAMPUS_BUILDINGS.find((b) => b.id === 'long-shelf')!;
const WICKET = CAMPUS_BUILDINGS.find((b) => b.id === 'wicket-lodge')!;
/** The registrar's forecourt: the drive's north edge in front of the gate lodge's door. */
const REGISTRAR: [number, number] = [WICKET.door.x - 0.4, WICKET.door.z + 3.6];
/** Where the player stands to cross behind the Dean's lecture (west of his lectern, his back to them). */
const QUAD_CROSSING: [number, number] = [1093, -229];

const QUEST: QuestDef = {
  id: ID,
  title: 'Rootwell Admissions',
  giver: 'betony-letter',
  prereq: 'm44-the-bathtub-queen',
  chapter: 3,
  rewardAcorns: 250,
  radioBulletin: ID,
  // A form, a lecture and a library: nobody from the Hat Watch has a reason to be at Rootwell.
  hoa: 'off',
  cutscene: { kind: 'script', script: 'm45-rootwell-admissions-intro' },
  // The Dean's lecture, as the player reaches the back of it.
  beats: { 2: 'm45-rootwell-admissions-mid' },
  outro: { kind: 'script', script: 'm45-rootwell-admissions-outro' },
  objectives: [
    {
      kind: 'visit',
      text: "Drive east along Route East to Rootwell University and enrol at the registrar's desk in the gate lodge",
      at: REGISTRAR,
      radius: 5,
      hint: 'Wicket Lodge, by the main gate of Rootwell University',
      scene: 'm45-rootwell-admissions-enrol',
    },
    {
      // On foot, out of the Dean's line of sight: along the drive, under his own lodge's windows, behind the big shade tree,
      // and up behind his lectern (the mid scene plays as the next step starts).
      kind: 'checkpoints',
      text: "Slip round to the quad on foot, out of the Dean's sight",
      hint: "The drive, past the Dean's lodge, to the west side of the quad",
      points: [
        { at: [1036, -199], radius: 5, label: 'Along the drive, cap down' },
        { at: [1070, -222], radius: 5, label: "Under the Dean's lodge windows (he is out; his portrait is not)" },
        { at: [1095, -213], radius: 5, label: 'Behind the big shade tree' },
        { at: QUAD_CROSSING, radius: 5, label: "Behind the Dean's lecture" },
      ],
    },
    {
      kind: 'visit',
      text: 'Find Professor Sextant in the Long Shelf library',
      at: [ROOTWELL_ROOMS['uni-library'].librarian[0], ROOTWELL_ROOMS['uni-library'].librarian[1]],
      radius: 3,
      interior: 'uni-library',
      hint: 'The Long Shelf, the library on the north side of the quad',
      toastOnEnter: 'A dusty shelf marked Astronomy. A navy hat with a gold star is bobbing behind it.',
    },
    {
      kind: 'visit',
      text: "Follow Betony out onto the Long Shelf's steps",
      at: [LONG_SHELF.door.x, LONG_SHELF.door.z + 1],
      radius: 3.5,
      hint: 'The steps of the Long Shelf, facing the quad',
    },
  ],
  doneText: "Enrolled, on a bursary, with a mortarboard you're not sure where to put. Betony has pointed you at the Anthill, and the lens is waiting.",
};

export const STORY: StoryFile = {
  quests: [QUEST],
  comms: {
    [ID]: {
      0: brief(
        // D47: Pip's share of the split, called from the player's couch.
        ['pip', "Pirate's sorted! I'm scouting Hedgeworth from your couch! With your binoculars!"],
        ['pip', "You can't see Hedgeworth from your couch. You can see a lot of couch."],
        ['betony', 'I hear a pirate flies your colours. Good: I need someone who does odd things.'],
        ['betony', "The Combine's guidance runs on my star survey. Rootwell's far east, along Route East."],
        ['betony', 'Enrol at the gate lodge as a mature student. Bring the pencil.'],
      ),
      1: call(['betony', "The Dean's touring. Keep your cap down, and walk like someone owed a lecture."]),
      2: call(['betony', "I'm in the library, in Astronomy. It's the shelf nobody dusts."]),
      3: call(['betony', 'Come out onto the steps. Walls have ears, and the Dean has walls.']),
    },
  },
  plans: {
    [ID]: { suite: 'story', expect: 'pass' },
  },
  bulletins: {
    [ID]: [
      "Turfton FM: Rootwell University announces its largest mature-student intake in a generation. It is one. The Dean calls the figure 'a trend'.",
      "Rootwell's quad reports a well-attended open-air lecture, if chairs count. The Dean says chairs count, and has asked that the pigeon in the front row stop taking notes.",
    ],
  },
  givers: {
    'betony-letter': {
      id: 'betony-letter',
      name: 'Long Spoon Pier, the rail',
      label: "Read Betony's letter",
      x: 300,
      z: 1175,
      exit: { x: 300, z: 1178, yaw: 0 },
      room: 'street',
      letter: '!',
    },
  },
};
