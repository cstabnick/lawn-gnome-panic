// Story row 33 (docs/design/gnome-theft-auto/story-outline.md): The Bench Lock. Tansy wants a proper lock for the bench where
// the Golden Acorn sleeps. The player takes Cam along to carry the heavy parts and drives him to Hogweed at the Underspan, tests
// the new lock by hand (a Dewdrop rolls past again), and tows the lock home on Hogweed's trailer with Cam riding the back. At dusk Tansy sets the code at the bench with Cam at
// her elbow, broom in hand: the player sees nothing wrong with him. The Golden Acorn is never named on screen.
// Scenes: cutscene/scenes/story/m33-the-bench-lock.ts. Stages: quests/stages/story/s33-the-bench-lock.ts.
import { workOf } from '../../homes/data';
import type { QuestDef } from '../types';
import { brief, call, type StoryFile } from './kit';

const ID = 'm33-the-bench-lock';

/** Side-Valve's bay (Cam's work spot is the bay's centre) and the yard under the Unfinished Span (Hogweed at 580, -18). */
const SIDE_VALVE: [number, number] = workOf('turncoat-cam')!.at as [number, number];
const UNDERSPAN_DROP: [number, number] = [574, -17];
/** The tow home: out of Hogweed's yard, west along the road the Span's lorries use, to Side-Valve's bay. */
const TOW_GATES: { at: [number, number]; label: string }[] = [
  { at: [562, -14], label: "Hogweed's yard gate" },
  { at: [420, 30], label: 'The Span road, east end' },
  { at: [250, 110], label: 'The long straight' },
  { at: [60, 120], label: 'The Turfton turn' },
  { at: [-120, 60], label: 'Side-Valve lane' },
  { at: SIDE_VALVE, label: "Side-Valve's bay" },
];

const QUEST: QuestDef = {
  id: ID,
  title: 'The Bench Lock',
  giver: 'side-valve',
  prereq: 'm32-driftwoods-chart',
  chapter: 2,
  rewardAcorns: 250,
  radioBulletin: ID,
  // One ride, one tow and a lock: nothing here is worth the Hat Watch's time.
  hoa: 'off',
  cutscene: { kind: 'script', script: 'm33-the-bench-lock-intro' },
  outro: { kind: 'script', script: 'm33-the-bench-lock-outro' },
  objectives: [
    {
      kind: 'passenger',
      text: "Take Cam from Side-Valve to Hogweed's yard under the Span",
      who: 'turncoat cam',
      name: 'Cam',
      pickup: SIDE_VALVE,
      dropAt: UNDERSPAN_DROP,
      radius: 8,
      hint: 'Side-Valve Salvage, then the Underspan',
      banter: [
        'Cam: "Is this one yours? Properly yours?"',
        'Cam: "Hogweed talks a lot. Does he stop for the lock?"',
        'Cam: "I will carry the heavy parts. I carry everything. It is fine."',
      ],
      onBoard: 'Cam: "Mind the broom. It has seen things."',
      onDrop: 'Cam: "Underspan. Bigger than I remembered. Everything is."',
    },
    {
      kind: 'inspect',
      text: "Test Hogweed's new lock on his bench",
      verb: 'Test',
      hint: "Hogweed's bench, outside the workshop door",
      scene: 'm33-the-bench-lock-mid',
      points: [
        {
          at: [582, -12.4],
          label: "Hogweed's bench lock",
          note: 'You turn the four wheels to any number you like. Two clicks and it forgets them. It is yours, and nobody else knows what it knows.',
          prop: 'bench-lock',
          radius: 3,
        },
      ],
    },
    {
      kind: 'checkpoints',
      text: "Tow the lock home on Hogweed's trailer to Side-Valve, without a dent",
      points: TOW_GATES.map((g) => ({ at: g.at, radius: 6, label: g.label })),
      vehicle: { kind: 'barrow-buggy', at: [572, -12, Math.PI] },
      requireVehicle: 'barrow-buggy',
      maxDamage: 0.3,
      hint: "Hogweed's yard, then Side-Valve Salvage",
    },
  ],
  doneText: 'The lock is on the bench and the code is Tansy\'s alone. Cam swept the apron twice afterwards, which is not unusual.',
};

export const STORY: StoryFile = {
  quests: [QUEST],
  comms: {
    [ID]: {
      0: brief(
        ['tansy', "Hogweed built Pip's mystery box. This time he builds something I can see."],
        ['tansy', 'A proper lock for the bench. Take the old one, and take Cam.'],
        ['tansy', 'Cam carries the heavy parts. Underspan.'],
      ),
      1: call(['hogweed', 'Test it by hand! Two clicks and it is yours. Trailer is hitched.']),
      2: call(['tansy', 'Tow it home gently, Cam on the back. The code is mine. Nobody else gets it.']),
    },
  },
  bulletins: {
    [ID]: [
      'Turfton FM: Underspan inventor Hogweed Sprocket reports a successful lock test, a successful ball test and, separately, a successful test of how long a ball can roll before somebody notices.',
      'Side-Valve Salvage has bought a proper lock for its bench. A spokesgnome said the bench had no comment, and the lock had none either.',
    ],
  },
  plans: {
    [ID]: { suite: 'story', expect: 'pass' },
  },
};
