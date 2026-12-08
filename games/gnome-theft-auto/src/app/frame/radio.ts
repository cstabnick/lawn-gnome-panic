// The radio's frame (moved verbatim out of app.ts frameBody, epic 4 wave D; GameCtx in app/ctx.ts): on foot, the nearest
// speaker (the car left playing, another player's car, Pardonlin's town speakers, Loamdeep's Subsoil Radio) is what the
// player hears; the "Largo" achievement counts Radio Adagio time. appWiring.test.ts reads this file's radio step in place
// of the frame's `// wiring:` line.
import { currentInterior } from '../../interiors';
import { nearestTownSpeaker } from '../../pardonlin/speakers';
import { SPEAKER_MAX_DIST } from '../../radio/spatial';
import type { STATIONS } from '../../radio/content';
import { heightAt } from '../../terrain/terrain';
import type { GameCtx } from '../ctx';

export type RadioFrame = ReturnType<typeof createRadioFrame>;

export function createRadioFrame(ctx: GameCtx) {
  const { st, player, vehicles, remotes, radio, chase, achievements } = ctx;
  let adagioHeard = 0;
  let adagioDone = false;
  let staticHeard = 0;
  let staticDone = false;

  function step(dt: number): void {
    if (!player.vehicle) {
      if (st.speakerVehicle && (st.speakerVehicle.exploded || (!vehicles.includes(st.speakerVehicle) && !remotes.isRemoteDriven(st.speakerVehicle)))) {
        st.speakerVehicle = null;
      }
      let bestSpeaker: { x: number; y: number; z: number; station: (typeof STATIONS)[number]['id'] } | null = null;
      let bestDist = SPEAKER_MAX_DIST;
      if (st.speakerVehicle && radio.station) {
        const d = Math.hypot(st.speakerVehicle.x - player.x, st.speakerVehicle.y - player.y, st.speakerVehicle.z - player.z);
        if (d < bestDist) {
          bestDist = d;
          bestSpeaker = { x: st.speakerVehicle.x, y: st.speakerVehicle.y, z: st.speakerVehicle.z, station: radio.station };
        }
      }
      const remoteSpeaker = remotes.nearestRadioVehicle(player.x, player.y, player.z, bestDist);
      if (remoteSpeaker) {
        bestSpeaker = { x: remoteSpeaker.x, y: remoteSpeaker.y, z: remoteSpeaker.z, station: remoteSpeaker.station };
      }
      // E30: no car radio near, so Pardonlin's own loudspeakers and gramophones play Radio Adagio (pardonlin/speakers.ts).
      if (!bestSpeaker && !currentInterior()) {
        const ts = nearestTownSpeaker(player.x, player.z, SPEAKER_MAX_DIST);
        if (ts) bestSpeaker = { x: ts.x, y: ts.y + heightAt(ts.x, ts.z), z: ts.z, station: 'adagio' };
      }
      // E17: Loamdeep's dug-in speakers play Subsoil Radio while DJ Moleman is at the Under-Chorus decks.
      if (!bestSpeaker) bestSpeaker = ctx.societies?.speaker(player.x, player.z) ?? null;
      radio.setListener({ x: player.x, y: player.y, z: player.z, yaw: chase.yaw }, bestSpeaker);
      if (bestSpeaker?.station === 'adagio') adagioHeard += dt;
    } else if (radio.station === 'adagio') adagioHeard += dt;
    // E30: "Largo": three minutes of Radio Adagio (a car tuned to it, or a town speaker on foot), counted per session.
    if (!adagioDone && adagioHeard >= 180) { adagioDone = true; void achievements.unlock('gta-pl-adagio'); }
    // The radio detunes at low health (option "Radio detunes when hurt", radio/tuner.ts). "Bad Reception": listen through
    // 30 s of it badly out of tune (detune above 0.5), counted per session.
    radio.setHealth(player.health);
    if (!staticDone && radio.detune > 0.5) {
      staticHeard += dt;
      if (staticHeard >= 30) { staticDone = true; void achievements.unlock('gta-radio-static'); }
    }
    radio.update(dt);
  }

  return { step };
}
