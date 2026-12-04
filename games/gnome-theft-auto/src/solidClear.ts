// Spots kept clear of automatic prop colliders (CX1, solidProps.ts endPropSolids): a stage mark, a cutscene walk, a
// quest spot that a solid-looking prop would otherwise block. A collider from endPropSolids that would overlap one is
// not added, so the prop there stays walk-through; the coverage test allows it with the reason given here.
// Prefer moving the prop (in its own builder) over an entry here; quest and cutscene files are not changed for this.

/** A circle (world metres) no automatic collider may overlap, and what needs it. */
export interface KeepClear { x: number; z: number; r: number; why: string }

export const KEEP_CLEAR: readonly KeepClear[] = [
  { x: 55, z: 222, r: 3, why: 'canal-raft stage, sq-castaway-drydock dropAt, acorn-farm-4: raft, pull-up van, gnome stand here' },
  { x: 1110, z: -276, r: 2.5, why: 'm45-rootwell-admissions visit, long-shelf-steps mark betony, m45 outro: the player and betony stand here' },
  { x: 1265, z: -224, r: 1.5, why: 'sq-anthill-rent visit [0]: the player stands here' },
  { x: 1247.5, z: 158, r: 1.5, why: 'sq-anthill-rent visit [2]: the player stands here' },
  { x: -298, z: -132.5, r: 1.5, why: 'sq-levelright-night-shift visit [0]: the player stands here' },
  { x: 220, z: 325, r: 1.5, why: 'sq-levelright-night-shift visit [1]: the player stands here' },
  { x: 198, z: 337.5, r: 1.5, why: 'sq-levelright-night-shift visit [2]: the player stands here' },
  { x: 1231.2, z: 510.6, r: 1.8, why: 'rootwell-field-tower mark wally; m46 field and outro: wally stands here' },
  { x: -294, z: -30, r: 0.6, why: 'chapel-van stage: the candle set piece stands here' },
  { x: 564.5, z: -30, r: 2.5, why: 'm56-underspan-night, under-the-span-mid, m33-the-bench-lock-mid, mortar-for-a-mower: dewdrop runs through the underpass west end' },
  { x: 584.3, z: -30, r: 2.5, why: 'underspan dewdrop-run path, east end of the underpass' },
  { x: -18.1, z: -28.5, r: 1.5, why: 'first-contract-outro: camera' },
  { x: -318.4, z: -120.8, r: 2, why: 'even-estates-mid chard-ride path; m69-the-combine-wakes-mid w2 walks here' },
  { x: -316.2, z: -123, r: 2, why: 'm69-the-combine-wakes-mid: shot target' },
  { x: 1248.7, z: 156.2, r: 2, why: 'm46-starfall-at-the-anthill-p3-intro: shot target' },
  { x: -1548.2, z: -1145.5, r: 2, why: 'countess-relents-outro: camera' },
  { x: -1544.2, z: -1133, r: 2, why: 'countess-relents-mid: shot target' },
  { x: -12.5, z: -7.5, r: 0.5, why: 'sq-grid-truthers-outro, m39-couch-surfing-outro: a stage walk passes this street lamp' },
  { x: 7.5, z: -12.5, r: 0.5, why: 'shelldon-alley, sq-grid-truthers-outro: a stage walk passes this street lamp' },
  { x: -87.5, z: 67.5, r: 0.5, why: 'sq-snail-rigging-swap/outro: a stage walk passes this street lamp' },
  { x: 7.5, z: 187.5, r: 0.5, why: 'dew-run-intro: a stage walk passes this street lamp' },
  { x: 12.5, z: -67.5, r: 0.5, why: 'm28-sibling-rivalry-intro: a stage walk passes this street lamp' },
  { x: -87.5, z: 7.5, r: 0.5, why: 'founders-boot-intro: a stage walk passes this street lamp' },
  { x: 7.5, z: -87.5, r: 0.5, why: 'founders-boot-intro: a stage walk passes this street lamp' },
  { x: -37.5, z: -127.5, r: 0.5, why: 'm67-emergency-assessment: a stage walk passes this street lamp' },
  { x: -67.5, z: -112.5, r: 0.5, why: 'm67-emergency-assessment: a stage walk passes this street lamp' },
];
