// Story row 42 stages (Rutbottom Dirt Bowl: rutbottom/spots.ts).
// - bowl-gate-fence: the fence just inside the road gate, west of the pits, where Lulu waits (giver lulu-dirt-bowl).
// - bowl-impound: the Impound at the south end of the pits (x 1010..1032, z -616..-600), six Carburettor rides taped up by the HOA in two rows.
// - the existing rutbottom-tower stage carries the outro (Clary's green flag on the start line).
import { cam, mark, type Stage } from '../kit';

const ID = 'm42-rutbottom-impound';

export const STAGES: readonly Stage[] = [
  {
    id: 'bowl-gate-fence',
    name: 'Rutbottom Dirt Bowl, the gate fence',
    region: 'east-campus',
    center: [1008, -642],
    radius: 10,
    facing: Math.PI / 2,
    time: 'golden',
    built: 'existing',
    givers: ['lulu-dirt-bowl'],
    usedBy: [ID],
    look: 'The corrugated fence just inside the road gate, dust hanging gold in the late sun, the pits and their taped-up rows of lowriders beyond it.',
    sounds: 'Two-strokes warming up over the berm, gravel on tin, a cap-gun rattle from the pits, Lulu drumming her fingers on a fence post.',
    marks: [
      mark('lulu', [1008, -641.5], [1022, -609], 'lean', 'leaning on the fence post, arms crossed, looking down the pits at the Impound'),
      mark('player', [1004.4, -645], [1008, -641.5], 'stand', 'steps in through the gate'),
    ],
    cameras: [
      cam('fence-face', [1003, 1.5, -648], [1008, 1.5, -641.5], 'from the gate onto Lulu at the fence', 46),
      cam('fence-yard', [1005.5, 1.2, -650], [1022, 0.9, -609], 'along the fence across the dusty pits onto the taped-up rides at the Impound', 50),
    ],
    walks: [],
    vehicles: [],
    paths: [],
    set: [],
  },
  {
    id: 'bowl-impound',
    name: 'Rutbottom Dirt Bowl, the impound yard',
    region: 'east-campus',
    center: [1022, -609],
    radius: 16,
    facing: Math.PI / 2,
    time: 'golden',
    // FX14 built it: rutbottom/impound.ts stands six taped Carburettor lowriders in two rows of three (x 1018 and 1027, z -614.5, -609,
    // -603.5, facing west) inside x 1010..1032, z -616..-600 until this quest is done. The scene adds only bunting, clipboards and the HOA's bikes.
    built: 'existing',
    usedBy: [ID],
    look: 'The Impound at the south end of the pits: six Carburettor lowriders in two rows of three, each wrapped in beige HOA tape and stamped IMPOUNDED, a beige bunting of warnings strung over the top, spare tyres stacked at its west side and Two-Ton Teasel\'s cones south of it.',
    sounds: 'Tape fluttering in the dust wind, a clipboard slapping a bonnet, a lowrider hydraulic sighing once.',
    marks: [
      mark('lulu', [1012.6, -609.4], [1018, -609], 'stand', 'at the first row, one hand flat on the nearest taped bonnet'),
      mark('player', [1008.6, -606.2], [1012.6, -609.4], 'stand', 'alongside her, west of the rows'),
    ],
    cameras: [
      cam('impound-low', [1009.5, 0.8, -622], [1022, 0.9, -608.5], 'low across the tyre piles at the six taped rides', 50),
    ],
    walks: [],
    // The six rides are the world's own (rutbottom/impound.ts), not stage cars: a mark here would sit inside their colliders.
    vehicles: [],
    paths: [],
    set: [],
  },
];

/** Existing stage id -> this row's quest ids. */
export const USES: Record<string, string[]> = { 'rutbottom-tower': [ID] };
