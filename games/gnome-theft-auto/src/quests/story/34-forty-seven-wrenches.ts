// Story row 34: Forty-Seven Wrenches. Pip throws a party at Side-Valve for the Tattler's front page (the Even-Estates permits, #28) and sends the
// player for the guests: an HOA van crew to crack and Granny to escort in, Juniper by passenger, John by Mabel's cab. The party is the act's
// warm high point: Tansy counts the wrenches aloud, tells the story of the empty hook and stops short of the forty-eighth.
// The outro is Cam's tin-can call to Vesper, the act's closing threat. W07 (party bunting) turns on when this is done.
import type { GnomeLook } from '@lawn/gnome';
import { CAST } from '../../cutscene/cast';
import { SIDE_VALVE } from '../../config';
import { homeDoor } from '../../homes/data';
import type { QuestDef } from '../types';
import { brief, call, type StoryFile } from './kit';

const ID = 'm34-forty-seven-wrenches';
/** The HOA van crew: the black hat and beige coat of every other HOA man. */
const VAN_LOOK: Partial<GnomeLook> = { hat: 0x18181e, shirt: 0xc9b99b, beard: 0x6b6b6b };
/** Where the guests step out: the apron's edge off the z = 60 road, a short walk from the bay door. */
const DROP: [number, number] = [-148, 63];

const QUEST: QuestDef = {
  id: ID,
  title: 'Forty-Seven Wrenches',
  giver: 'side-valve',
  prereq: 'm33-the-bench-lock',
  chapter: 2,
  rewardAcorns: 400,
  radioBulletin: ID,
  hoa: 'off',
  cutscene: { kind: 'script', script: 'm34-forty-seven-wrenches-intro' },
  outro: { kind: 'script', script: 'm34-forty-seven-wrenches-outro' },
  objectives: [
    {
      kind: 'crack',
      text: "Crack the HOA van crew parked across Granny's lane",
      targets: [
        { id: 'party-van-1', name: 'HOA Van Warden Plimsole', near: [-70, 312], hint: "The HOA van at Granny's lane", look: VAN_LOOK },
        { id: 'party-van-2', name: 'HOA Van Warden Thrupp', near: [-66, 314], hint: "The HOA van at Granny's lane", look: VAN_LOOK },
      ],
    },
    {
      kind: 'chase-follow',
      text: "Escort Granny's mower to Side-Valve Salvage, close behind",
      leaderName: 'Granny Gnertrude',
      leaderKind: 'ride-on',
      leaderLook: CAST.granny.look,
      waypoints: [[-40, 320], [-90, 230], [-120, 120], [-120, 60], [-150, 60], [SIDE_VALVE.bay.x, SIDE_VALVE.bay.z]],
      speed: 8,
      maxDist: 70,
      hint: "Granny's mower",
    },
    {
      kind: 'passenger',
      text: 'Fetch Councilwoman Vance from her terrace on Kerb Row',
      who: 'juniper',
      name: 'Councilwoman Vance',
      pickup: homeDoor('juniper'),
      dropAt: DROP,
      radius: 8,
      hint: "Juniper's terrace on Kerb Row, then Side-Valve Salvage",
      banter: [
        'Juniper: "I have not been to a party since the vote. It was a short party."',
        'Juniper: "Reginald was invited too. He sent a form."',
        'Juniper: "The Tattler printed the permits. Legally, we are all very small landlords."',
      ],
      onBoard: 'Juniper: "I am told there will be pie. I am here for the minutes."',
      onDrop: 'Juniper: "Bunting. Unlicensed. I shall allow it."',
    },
    {
      kind: 'visit',
      text: 'Join the party at the bay',
      at: [SIDE_VALVE.bay.x, SIDE_VALVE.bay.z],
      radius: 7,
      hint: 'Side-Valve Salvage bay',
      scene: 'm34-forty-seven-wrenches-mid',
    },
  ],
  doneText: 'The permits are printed, the pie is eaten, and the bay is hung with bunting. The cigar box stayed shut. Someone is still sweeping.',
};

export const STORY: StoryFile = {
  quests: [QUEST],
  comms: {
    [ID]: {
      0: brief(
        ['pip', 'Party! The Tattler printed our Even-Estates permits, front page. Tansy gets a party!'],
        ['pip', "An HOA van blocks Granny's lane. Crack it, then see her in. Pie is mandatory."],
      ),
      1: call(
        ['granny', 'I drive myself, sugar. Stay close. Vans make me peckish.'],
      ),
      2: call(
        ['pip', "Last guest! Juniper, from Kerb Row. John took Mabel's cab. He is counting the meter."],
      ),
      3: call(
        ['tansy', 'Forty-seven. Come and count them. It is not a party. It is inventory.'],
      ),
    },
  },
  bulletins: {
    [ID]: [
      "Turfton FM reports a party at Side-Valve Salvage, in honour of the Tattler's front page. The guest list included one councillor, one shopkeeper and one pie.",
      'The pie has been described as "load-bearing". The salvage yard confirms it still has forty-seven wrenches. It declined to say how many it had before.',
    ],
  },
  plans: { [ID]: { suite: 'story', expect: 'pass' } },
};
