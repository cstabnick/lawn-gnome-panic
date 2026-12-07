// Quest data. A quest is plain data (see defs.ts): who gives it, the objectives, and optionally its own cutscene. The
// systems that run it (quests.ts, cutscene.ts) know nothing about any one quest, so a new quest is a new entry in defs.ts.
import type * as THREE from 'three';
import type { GnomeLook } from '@lawn/gnome';
import type { Loadout } from '@lawn/glaze';
import type { Economy } from '../save/economy';
import type { Blip, DisguiseWear, Fx, Hud, Npc, Npcs, Player, Sfx, Traffic, Vehicle, VehicleKind, Watch, World } from '../types';
import type { ScenePlayOptions } from '../cutscene/director';
import type { SceneScript } from '../cutscene/script';
import type { LiveWorld } from '../cutscene/liveArea';
import type { TrackId } from '../raceTrack/tracks';

export type CutsceneRoom =
  | 'mulch-club'
  | 'side-valve'
  | 'cloverfield-barn'
  | 'unmowed-hollow'
  | 'fells-shrine'
  | 'dust-overlook'
  | 'street';

/** A place that hands out quests: a building or landmark the player walks up to and interacts with. */
export interface GiverDef {
  id: string;
  /** Place name, e.g. "The Mulch Club" (map label and hints). */
  name: string;
  /** Prompt label, e.g. "Enter The Mulch Club". */
  label: string;
  /** Where the player stands to use it (and the minimap marker). */
  x: number;
  z: number;
  /** Where the player is put (and which way they face) when they come back out. */
  exit: { x: number; z: number; yaw: number };
  /** The cutscene set this giver plays its quests in. */
  room: CutsceneRoom;
  /** Optional single-character icon on the 3D ground marker ('D', 'P', 'T', 'G', 'B', '!'). */
  letter?: string;
  /** When set, x, z and exit is local to this interior (E05 src/interiors/registry.ts), metres from its room centre; the map marker shows at the interior's door while the player is outside. */
  interior?: string;
}

/** A gnome to be cracked. `near` is snapped to the closest place gnomes walk. Missing look colours are random. */
export interface TargetDef {
  id: string;
  name: string;
  near: [number, number];
  look?: Partial<GnomeLook>;
  /** One short clue shown in the tracker, e.g. "Mossy Wood". */
  hint: string;
}

/** One line of speaking dialogue in a story cutscene. */
export interface DialogueLine {
  speaker: string;
  text: string;
  look?: Partial<GnomeLook>;
  hz?: number;
  icon?: string;
  bodegaCameo?: boolean;
}

/** Cutscene specification on a QuestDef. */
export type CutsceneSpec =
  | { kind: 'contract' }
  | { kind: 'dialogue'; room?: CutsceneRoom; lines: DialogueLine[]; titleCard?: string }
  /** A scripted scene: a SCENES id (cutscene/scenes/index.ts) or an inline script. */
  | { kind: 'script'; script: string | SceneScript };

/** Request passed to `Cutscene.play()`. */
export type CutsceneRequest =
  | { kind?: 'contract'; room: CutsceneRoom; targets: { name: string; look: GnomeLook }[] }
  | { kind: 'dialogue'; room: CutsceneRoom; lines: DialogueLine[]; titleCard?: string }
  | { kind: 'script'; script: SceneScript; room?: undefined };

export interface CutsceneHandle {
  active: boolean;
  readonly mode?: 'contract' | 'dialogue' | 'script';
  /** Scene time of the playing script, seconds, or -1. */
  readonly clock?: number;
  /** A live-world scene is playing (cutscene/liveArea.ts): keep the ambient world running and these zones clear. */
  readonly live?: LiveWorld | null;
  play(req: CutsceneRequest, onDone: () => void, opts?: ScenePlayOptions): void;
  update(dt: number, camera: THREE.PerspectiveCamera): void;
  skip(): void;
}

/**
 * What the player has to do. Add a new `kind` here and a handler in quests.ts (the `OBJECTIVE_KINDS` table); a quest
 * lists as many objectives as it likes and they run one after another. Every kind takes the common `wear` (ObjectiveCommon).
 */
export type ObjectiveDef = ObjectiveKindDef & ObjectiveCommon;

/** The fields every objective kind shares (see ObjectiveDef). */
export interface ObjectiveCommon {
  /**
   * A disguise worn by the player's own gnome while this objective is the active one (the quests' `wear` dep, app.ts):
   * prefab ids per slot. Cleared when the objective stops being active (the next one, a retry, abandon or the quest's end).
   */
  wear?: DisguiseWear;
}

type ObjectiveKindDef =
  | { kind: 'crack'; text: string; targets: TargetDef[] }
  /**
   * Reach a place. `scene`: a SCENES id played the moment the player arrives (the story happening where it happens);
   * the step completes when it ends, then heatOnEnter / toastOnEnter apply.
   */
  | { kind: 'visit'; text: string; at: [number, number]; radius: number; hint: string; heatOnEnter?: number; toastOnEnter?: string; prop?: 'hose'; scene?: string; interior?: string }
  | {
      kind: 'steal-deliver';
      text: string;
      vehicleKind: VehicleKind;
      spawnAt: [number, number, number];
      dropAt: [number, number];
      radius: number;
      hint: string;
      heatOnEnter?: number;
      maxDamage?: number;
      squeakPulse?: boolean;
      banter?: string[];
      /** Pay 'n' Glaze look for the vehicle: the same one a cutscene dressed it in, so the car does not lose its mods. */
      loadout?: Partial<Loadout>;
      /** m42: the car starts wrapped in the Impound's beige tape and sheds it once the player drives it out of the pits. */
      taped?: boolean;
    }
  | {
      kind: 'chase-follow';
      text: string;
      leaderName: string;
      leaderKind: VehicleKind;
      leaderLook?: Partial<GnomeLook>;
      waypoints: [number, number][];
      speed: number;
      maxDist: number;
      hint: string;
    }
  /**
   * S1: shoot from the passenger seat. An NPC (`driverName`, look from the CAST key `driverWho`) drives `rideKind` along
   * `route` (looping until the chase ends) with the player seated in seat 1; `chasers` hostile `chaserKind` cars
   * chase it. The player aims and fires the ordinary gun; a chaser that is wrecked or whose driver is cracked while
   * within `range` metres of the player's car counts as a kill. `kills` kills end the chase: the survivors give up
   * and, with `endAt`, the driver takes the player there and stops (done when stopped); without it the step is done
   * at once. The player cannot steer; getting out fails the step.
   */
  | {
      kind: 'passenger-shoot';
      text: string;
      driverName: string;
      driverWho: string;
      rideKind: VehicleKind;
      /** x, z, yaw where the ride starts, the player already in seat 1. */
      start: [number, number, number];
      route: [number, number][];
      /** The driver's speed along the route (m/s). */
      speed: number;
      chaserKind: VehicleKind;
      chasers: number;
      kills: number;
      range: number;
      endAt?: [number, number];
      hint: string;
      /** Toasts while the chase runs, spaced like the passenger banter. */
      banter?: string[];
      onStart?: string;
      onEnd?: string;
    }
  | {
      kind: 'convoy-ambush';
      text: string;
      route: [number, number][];
      escorts: number;
      dropAt: [number, number];
      hint: string;
    }
  | {
      kind: 'air-drop';
      text: string;
      planeAt?: [number, number];
      dropZone: [number, number, number];
      radius: number;
      targetVehicle?: VehicleKind;
      hint: string;
      heatOnLand?: number;
      heatOnBoard?: number;
    }
  | {
      kind: 'survive-derby';
      text: string;
      arena: [number, number];
      radius: number;
      seconds: number;
      attackers: number;
      hint: string;
    }
  | {
      kind: 'boss-combine';
      text: string;
      startZ: number;
      endZ: number;
      hint: string;
      /**
       * E22 (the finale in parts): 'guards' ends when the Porcelain Guard is cracked (no jam); 'jam' spawns no guards and
       * ends when the player reaches the intake ring. Absent = both, in that order (the pre-E22 single objective).
       */
      phase?: 'guards' | 'jam';
    }
  | {
      kind: 'choice';
      text: string;
      optionA: ChoiceOption;
      optionB: ChoiceOption;
    }
  // ---- The Tessie side quest (Epic 7): runners in objectivesTessie.ts and objectivesTessieEscort.ts ----
  /** Reach each sighting point in a boat; a hump surfaces there. The sky is held at golden hour while it runs. */
  | { kind: 'tessie-sightings'; text: string; points: [number, number][]; radius: number; hint: string }
  /** Drop a sonar buoy at each point from a boat, unseen by an HOA patrol boat circling the loch. */
  | { kind: 'tessie-buoys'; text: string; points: [number, number][]; radius: number; spotRadius: number; hint: string }
  /** Escort the egg clutch along `route` to the island nest while an HOA dredger tries to suck it up. */
  | { kind: 'tessie-escort'; text: string; route: [number, number][]; nest: [number, number]; dredgerAt: [number, number]; hint: string }
  /** Climb aboard Tessie (spawned at spawnAt = x, z, yaw) and ride her to `to`. */
  | { kind: 'tessie-ride'; text: string; spawnAt: [number, number, number]; to: [number, number]; radius: number; hint: string }
  // ---- The Lost & Found Speedway races (quests/races.ts): runner in objectivesRace.ts ----
  /**
   * A race at the Speedway: go to the grid, get into the race vehicle waiting in the last slot, wait for the lights, and
   * finish `laps` laps in position `mustPlace` or better. Losing puts everyone back on the grid for another go.
   * `trackId` picks the track (absent = 'lost-and-found', the Speedway); on a track whose `closed` is false (a
   * point-to-point run) `laps` must be 1. `timeAchievement`: unlocked when the player finishes within `mustPlace`
   * in under `seconds` of race time.
   */
  | {
      kind: 'race'; text: string; raceId: string; vehicle: VehicleKind; laps: number; rivals: RaceRival[]; mustPlace: number; hint: string; tint?: number;
      trackId?: TrackId; timeAchievement?: { seconds: number; id: string };
      /** E26: hold the sky at night from the grid to the result (the old sky mode comes back at cleanup). */
      night?: boolean;
      /** E26: a closed-road event: traffic is kept off the route while the race runs, cones mark the route's gates. */
      closedRoad?: boolean;
    }
  // ---- The Turfton city contracts (quests/cityQuests.ts): runner in objectivesCity.ts ----
  /**
   * A run through checkpoints in order: a courier round, the Skyway job, a fly-by of Thorne Tower. The clock (`seconds`)
   * starts when checkpoint 0 is passed; running out puts the run back to checkpoint 0 (never a fail). `vehicle` spawns
   * the job's ride when the objective starts; `requireVehicle` makes checkpoints count only while driving that kind;
   * `maxDamage` (0..1 of the ride's hp lost) restarts the run when the spawned ride is too damaged.
   */
  | {
      kind: 'checkpoints';
      text: string;
      points: CheckpointDef[];
      seconds?: number;
      vehicle?: { kind: VehicleKind; at: [number, number, number] };
      requireVehicle?: VehicleKind;
      maxDamage?: number;
      heatOnStart?: number;
      hint: string;
    }
  /**
   * Do something an activity counts (the Turfton Newcomers' tutorials, quests/newcomerQuests.ts): done when probe
   * `probe` (city/probes.ts) has risen by `count` (default 1) since the step started, or with `absolute` when it reads
   * at least `count`. `at` puts a map blip (and the route) on the place to do it.
   */
  | { kind: 'probe'; text: string; probe: string; count?: number; absolute?: boolean; at?: [number, number]; hint: string }
  // ---- E20 story kinds (runners in objectivesPassenger.ts and objectivesInspect.ts) ----
  /**
   * L58 pick-up and drop-off: a named character waits at `pickup` (a home door, a workplace, homes/data.ts homeDoor /
   * workOf); the player pulls up in any ground vehicle and stops, the character climbs in (seated, or out of sight on a
   * one-seat mower), rides along (`banter` lines toast on the way), and gets out at `dropAt`, walking to the door. With
   * `vehicle` a ride is parked beside the pickup when the step starts. `maxDamage` (0..1 of hp lost since pickup):
   * past it the passenger refuses to ride on (the step fails and the engine retries from its checkpoint).
   * `who` is a CAST key (cutscene/cast.ts) for the look; `look` overrides it.
   */
  | {
      kind: 'passenger';
      text: string;
      who: string;
      name: string;
      look?: Partial<GnomeLook>;
      pickup: [number, number];
      dropAt: [number, number];
      radius: number;
      hint: string;
      vehicle?: { kind: VehicleKind; at: [number, number, number] };
      maxDamage?: number;
      banter?: string[];
      /** Toast when the passenger gets in / gets out. */
      onBoard?: string;
      onDrop?: string;
    }
  /**
   * Look closely at things on foot: walk to each point and press (or hold, `holdSeconds`) the action button there: E /
   * Space / gamepad A, or the on-screen 44 px button that appears in range. Photograph a permit, read a barometer, look
   * through a knot-hole, stand on one leg through a sermon, test a lock. Points are done in any order unless `ordered`.
   * `prop` (a @lawn/prefabs id) is built at each point while it is pending. `scene` (a SCENES id) plays once the last
   * point is done, before the step completes.
   */
  | {
      kind: 'inspect';
      text: string;
      points: InspectPoint[];
      /** Button label, e.g. 'Photograph', 'Look', 'Hold'. */
      verb: string;
      holdSeconds?: number;
      ordered?: boolean;
      hint: string;
      scene?: string;
    };

/** One point of an 'inspect' objective. */
export interface InspectPoint {
  at: [number, number];
  /** Tracker / toast label, e.g. "Permit 2 of 3: the show-home gate". */
  label: string;
  /** Toast once done (the line that gives the player the context). */
  note?: string;
  prop?: string;
  /** Metres within which the button shows (default 3). */
  radius?: number;
  /** When set, `at` is local to this interior (E05). */
  interior?: string;
}

/** One gate of a 'checkpoints' objective. */
export interface CheckpointDef {
  /** World x, z of the gate's centre. */
  at: [number, number];
  /** Horizontal radius, m. */
  radius: number;
  /**
   * Metres above the ground at `at` where the gate hangs (a Skyway deck, a rooftop). Absent = on the ground. When set,
   * the player (or their vehicle) must also be within `radius` of that height.
   */
  height?: number;
  /** Shown in the tracker and the toast, e.g. "Skyway deck over Ring Road North-East". */
  label: string;
  /** When set, `at` is local to this interior (E05 src/interiors/registry.ts), metres from its room centre; the map marker shows at the interior's door while the player is outside. */
  interior?: string;
}

/** A rival driver in a 'race' objective. */
export interface RaceRival {
  name: string;
  look: Partial<GnomeLook>;
  /** Vehicle model; default the race's `vehicle`. */
  kind?: VehicleKind;
  /** Body tint, 0xRRGGBB. */
  tint?: number;
  /** Fraction of the model's top speed it holds on the straights (0.7 slow .. 1.05 quick). */
  pace: number;
  /** Cornering nerve: it takes a corner of radius R at sqrt(grip * 9.81 * R). 0.5 careful .. 1.4 brave. */
  grip: number;
  /** Preferred offset from the centre line, m (+ = left of travel). Spreads the pack across the road. */
  line: number;
  /** 0..1: how often it runs wide or leans on the player. */
  aggression: number;
  /** One-liners it shouts (a toast) when it overtakes the player or is overtaken. */
  taunts: string[];
}

/** One ending of a 'choice' objective. */
export interface ChoiceOption {
  label: string;
  at: [number, number];
  endingText: string;
  bonusAcorns?: number;
  /** Achievement unlocked when this ending is chosen. */
  achievement?: string;
  /** A SCENES id played when the quest ends this way (instead of the quest's `outro`). */
  outro?: string;
  /**
   * D48 (FX24): a choice-gated outro. When quest `quest`'s own choice picked `is`, play `outro` instead of this option's
   * `outro` (e.g. the finale's ending played with Cam left in his cell, row 62's option B).
   */
  outroWhen?: { quest: string; is: 'A' | 'B'; outro: string };
  /** D48 (FX24): the completion toast when the quest ends this way (instead of the quest's `doneText`). */
  doneText?: string;
}

export interface QuestDef {
  id: string;
  title: string;
  giver: string;
  /** Prerequisite quest id that must be 'done' before this quest is offered. */
  prereq?: string;
  /**
   * G12#1 (FX24): a part that follows its `prereq` part starts itself where that part ended: a few seconds after the
   * prereq's outro (and completion banner), its intro plays in place and it activates. The giver stays as the fallback
   * (a reload between the two parts offers it there); a continued part never starts twice (it is 'active' once begun).
   */
  continues?: true;
  /** Story chapter number (1..5), used for Kiln-Debt paydown and pacing. */
  chapter?: number;
  /** Acorn reward on completion (defaults to 250). */
  rewardAcorns?: number;
  /**
   * GR4 (FX21): the story so far, one line in the narrator's voice (the spine's journal line), shown on the journal's
   * Active card; never spoken. Story rows get theirs from quests/story/previously.ts (PREVIOUSLY) when this is absent.
   */
  previously?: string;
  /** Turfton FM bulletin id triggered on completion (defaults to quest id). */
  radioBulletin?: string;
  /** Plays when the quest is taken. */
  cutscene?: CutsceneSpec;
  /**
   * Plays when the last objective is done, before the CONTRACT COMPLETE banner and the reward toast (the save is already
   * 'done'). A payoff or a chapter's closing set piece. A world scene's player actor that ends on foot leaves the player
   * there; one that ends seated in `from: 'player'` leaves them driving it.
   */
  outro?: CutsceneSpec;
  objectives: ObjectiveDef[];
  /**
   * Mid-quest scenes: objective index (1..) -> a SCENES id played as that objective starts, i.e. right after the one
   * before it is done. Played only once per quest run; a scene the player skips still fires its 'call' steps.
   */
  beats?: Readonly<Record<number, string>>;
  /** Achievement unlocked on completion (an id from @lawn/achievements). */
  achievement?: string;
  /** Shown as a DEMO quest: a note in the tracker and on completion that more is coming. */
  demo?: boolean;
  /** Toast on completion. */
  doneText: string;
  /**
   * E23 L103: the Hat Watch while this quest runs (every step). 'off' = no Hat Watch at all (heat held at 0, quest heat
   * ignored); { cap: n } = heat cannot pass n; 'free' = no limit. Absent = the default for the step's kind
   * (quests/hoaPolicy.ts).
   */
  hoa?: HoaPolicy;
  /** E23 L103: per-step override of `hoa`, objective index -> policy (like `beats`). */
  hoaSteps?: Readonly<Record<number, HoaPolicy>>;
}

/** E23 L103: how much Hat Watch a quest step allows. See QuestDef.hoa and quests/hoaPolicy.ts. */
export type HoaPolicy = 'off' | 'free' | { cap: number };

/** E23 L101: where a step restarts after a failure (the player's spot when the step began). */
export interface QuestCheckpoint {
  step: number;
  x: number;
  z: number;
  yaw: number;
}

/** Saved progress. */
export interface QuestSave {
  state: 'active' | 'done';
  /** Index of the objective being worked on. */
  step: number;
  /** Target ids already cracked in this quest. */
  cracked: string[];
  /** The TESSIE.unlockKey entry only: the rolled trigger beat, "<questId>#<step>" (see tessieUnlock.ts). */
  beat?: string;
  /** E23 L101: the active step's checkpoint (set when the step starts; the auto retry puts the player back here). */
  checkpoint?: QuestCheckpoint;
  /**
   * E18 side-quest pacing (pacing.ts): how many main quests were done when this quest finished. Set by the engine on
   * completion; absent in older saves. A follow-up in a chain (its `prereq` is this quest) is offered for OFFER_WINDOW
   * main quests counted from here.
   */
  doneAt?: number;
  /** E18 world changes (W17): the ending a 'choice' objective picked, 'A' (optionA) or 'B' (optionB). Absent = A. */
  ending?: 'A' | 'B';
}

/** Dependencies provided to the quest engine and objective runners. */
export interface QuestDeps {
  scene: THREE.Scene;
  world: World;
  npcs: Npcs;
  hud: Hud;
  cutscene: CutsceneHandle;
  /** W4-10: the returning-player setup before a giver's quest intro (setup/prelude.ts). Absent: no setup. */
  setupGate?: import('../setup/prelude').SetupGate;
  /** A quest was just finished (its payout ran). */
  onQuestFinished?(q: QuestDef): void;
  /** Put the player (on foot) back in the world at the giver's exit. */
  placePlayer(x: number, z: number, yaw: number): void;
  unlock(achievementId: string): void;
  play(sfx: Sfx): void;
  player?: Player;
  vehicles?: Vehicle[];
  watch?: Watch;
  traffic?: Traffic;
  fx?: Fx;
  economy?: Economy;
  onRadioBulletin?: (id: string) => void;
  /** The sky (atmosphere.ts): the Tessie sightings hold it at 'golden' and put the old mode back afterwards. */
  atmosphere?: { getMode(): 'auto' | 'noon' | 'golden' | 'night'; setMode(mode: 'auto' | 'noon' | 'golden' | 'night'): void };
  /** The Tessie quest just unlocked (its trigger beat was reached, or `?tessie=now`). Called once per save. */
  onTessieUnlock?: () => void;
  /** `?tessie=now`: unlock the Tessie quest at once. */
  tessieNow?: boolean;
  /**
   * A side quest just unlocked (its SIDE_UNLOCKS story beat in unlocks.ts was reached). Called a few seconds after the
   * quest that unlocked it completes, once per quest per session (never at load). Not called for the Tessie quest,
   * which has onTessieUnlock.
   */
  onSideUnlock?: (q: QuestDef, giver: GiverDef | undefined) => void;
  /**
   * An objective just started in play: step 0 right after the quest is taken (its intro scene is over), later steps as
   * each one begins (after any mid-quest beat scene). Not called when a save is resumed. The mission comms panel hangs
   * off this (quests/comms.ts).
   */
  onObjectiveStart?: (q: QuestDef, step: number) => void;
  /**
   * The disguise of the active objective: called with its `wear` when an objective becomes the active one, and with null
   * when it stops being active (the next objective, a retry after a fail, abandon, or the quest's completion). app.ts
   * wires it to the player's gnome (player.setDisguise).
   */
  wear?: (wear: DisguiseWear | null) => void;
  /**
   * E03 L09: a quest just started in play (its intro scene is over) and the player may need a ride. app.ts wires this
   * to `ensureRideNear` (quests/ensureRide.ts), which calls the Lock-Up Sling-Lift for the player's own vehicle when none
   * is close. E08 may re-point it.
   */
  ensureRideNear?: (x: number, z: number, q: QuestDef) => void;
}

/** One running objective. */
export interface Run {
  lines(): string[];
  done(): boolean;
  update(dt: number, px: number, pz: number): void;
  onCracked(npc: Npc): void;
  blips(): Blip[];
  /** Target ids cracked so far (saved). */
  cracked(): string[];
  cleanup(): void;
  /** A SCENES id to play when this (last) objective ends the quest, e.g. the chosen ending of a 'choice'. */
  outro?(): string | undefined;
  /** Debug: chase-follow stall stats, read by the quest sim. */
  followStats?(): { maxStall: number; waited: number };
  /**
   * E23 L101: a reason when this step can no longer be finished as it stands (a required NPC is gone for good, the
   * vehicle it needs is wrecked and it has no recovery of its own); the engine then retries the step from its checkpoint.
   * null / absent = fine. Read every frame.
   */
  failed?(): string | null;
}

// ---- Plans (plans.ts): moved to quests/types.ts so story content does not import questSim ----

/** Why something failed: the bot cannot do it yet, the game is wrong, the quest data is wrong, or it depends on unbuilt work. */
export type FailClass = 'bot' | 'bug' | 'content' | 'blocked';

/** What the sim expects of a quest. The CI suite fails when a result differs from it. */
export type Expectation = 'pass' | { status: 'fail' | 'blocked'; class: FailClass; reason: string };

export type SimSuite = 'story' | 'side' | 'city' | 'newcomers' | 'races';

export interface QuestPlan {
  /** Which sim suite file runs it (<suite>.sim.test.ts, opt-in). */
  suite: SimSuite;
  /** Run once per ending ('A', 'B') for a quest with a 'choice' objective; absent = one run. */
  variants?: ('A' | 'B')[];
  /** Sim-second budget per objective (default 600). */
  budget?: number;
  expect: Expectation;
  note?: string;
}
