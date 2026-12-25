// Map blips (moved verbatim out of app.ts frameBody, epic 4 wave B; GameCtx in app/ctx.ts): the E21/E22 story grants and
// story-mark blips (rebuilt once a second), every subsystem's blips in today's order, the player's own vehicles out in the
// world, parked vehicles, the first quest hint, and other online players' dots. Party blips are added by the frame after
// party.update.
import type { Blip } from '../types';
import { PAY_N_GLAZE } from '../config';
import { landmarkBlips, placeBlips } from '../map/mapPois';
import { getMapPlayers } from '../map/mapPrefs';
import { PLACE_STYLE } from '../map/mapIcons';
import { storyGrants, storyMarkers, type StoryGrant } from '../quests/storyMarks';
import { STORY_ROWS } from '../quests/storyRows';
import type { GameCtx } from './ctx';

export type MapBlips = ReturnType<typeof createMapBlips>;

export function createMapBlips(ctx: GameCtx) {
  const {
    hud, lockup, quests, achievements, whirligig, raceTrack, dirtCountry, streetRacing, mountainRoutes, gunStore, outskirts,
    dealers, homeVisits, living, player, vehicles, vibeNpcs, easterEggs, worldEvents, streetEvents, perkEffects, tessieWorld,
    stunts, encounters, taxi, jobs, tubing, coast, winter, golf, rootwell, countryside, court, skate, remotes, party,
  } = ctx;
  let storyBlips: Blip[] = [];
  let storyBlipsAt = -Infinity;
  /** E22 story grants (storyMarks.ts) already applied or checked this session. */
  const storyGrantsSeen = new Set<string>();
  /** E22 "The Whole Story": every main quest of the 70 rows (parts included) finished; checked once a second, unlocked once. */
  let wholeStoryDone = false;
  let questHinted = false;
  /** Give one story grant (a deed, or a vehicle when the player has none of that name), toasting only when it gave something. */
  function applyStoryGrant(g: StoryGrant): void {
    let gave = false;
    if (g.deed && !lockup.owns(g.deed)) gave = lockup.buy(g.deed, true) === null;
    if (g.vehicle) {
      const name = g.vehicle.name;
      const has = lockup.list().some((r) => r.name === name) || lockup.outVehicles().some((o) => o.v.spec.name === name);
      if (!has) gave = !!lockup.addSnapshot({ kind: g.vehicle.kind, variant: null, name, tint: g.vehicle.tint, look: null, hp: 1, enginePitch: null }) || gave;
    }
    if (gave) hud.toast(g.note, 6000);
  }

  /** This frame's blips (before the party's): `now` is the frame's rAF time. */
  function build(now: number): Blip[] {
    // E21: story-mark blips (storyMarks.ts) change only when a quest finishes: rebuilt once a second, not every frame.
    if (now - storyBlipsAt > 1000) {
      storyBlipsAt = now;
      const saves = quests.getJournal().saves;
      for (const g of storyGrants((id) => saves[id]?.state === 'done')) {
        if (storyGrantsSeen.has(g.id)) continue;
        storyGrantsSeen.add(g.id);
        applyStoryGrant(g);
      }
      if (!wholeStoryDone && Object.keys(STORY_ROWS).every((id) => saves[id]?.state === 'done')) {
        wholeStoryDone = true;
        void achievements.unlock('gta-the-whole-story');
      }
      storyBlips = storyMarkers((id) => saves[id]?.state === 'done').map((m) => ({ x: m.x, z: m.z, color: PLACE_STYLE.story.color, kind: 'story' as const, label: m.label }));
    }
    const blips: Blip[] = [
      { x: whirligig.x, z: whirligig.z, color: '#ff4fd8', kind: 'whirligig', label: 'The Whirligig' },
      ...placeBlips(),
      ...storyBlips,
      ...landmarkBlips(),
      { x: PAY_N_GLAZE.bay.x, z: PAY_N_GLAZE.bay.z, color: '#ff3b9a', kind: 'glaze', label: "Pay 'n' Glaze" },
      ...raceTrack.blips(),
      ...dirtCountry.blips(),
      ...streetRacing.blips(),
      ...mountainRoutes.blips(),
      gunStore.blip,
      ...outskirts.blips(),
      ...dealers.blips(),
      ...homeVisits.blips(),
      ...living.blips(),
    ];
    // E08: the player's own vehicles out in the world (taken out or delivered), so they can find them again.
    for (const o of lockup.outVehicles()) {
      if (o.v === player.vehicle) continue;
      blips.push({ x: o.v.x, z: o.v.z, color: '#ffb347', label: `Your ${o.v.spec.name}` });
    }
    for (const veh of vehicles) {
      if (veh.driver !== 'none' || veh === whirligig) continue;
      blips.push({ x: veh.x, z: veh.z, color: veh.kind === 'plane' ? '#ffffff' : '#ffd23f' });
    }
    blips.push(...quests.blips(), ...vibeNpcs.blips(), ...easterEggs.blips(), ...worldEvents.blips(), ...streetEvents.blips(), ...perkEffects.blips(), ...tessieWorld.blips(), ...stunts.blips(), ...encounters.blips(), ...taxi.blips(), ...jobs.blips(), ...(ctx.workplaces?.blips() ?? []), ...tubing.blips(), ...coast.blips(), ...winter.blips(), ...golf.blips(), ...rootwell.blips(), ...countryside.blips(), ...court.blips(), ...skate.blips(), ...(ctx.societies?.blips() ?? []));
    if (!questHinted && performance.now() > 4000) {
      questHinted = true;
      const hint = quests.hint();
      if (hint) hud.toast(hint, 8000);
    }
    // Other online players: dots on the minimap (pinned to its rim when far off) and names on the big map. Off in Options.
    if (getMapPlayers()) for (const r of remotes.blips()) if (!party.isMember(r.id)) blips.push({ x: r.x, z: r.z, color: '#7cf0ff', player: true, label: r.name });
    return blips;
  }

  return { build };
}
