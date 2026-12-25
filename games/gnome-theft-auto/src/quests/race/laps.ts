// Lap and checkpoint tracking: the traffic keep-out along the track, the checkpoint count and the next-gate marker.
// moved verbatim from objectivesRace.ts (epic 8).
import type * as THREE from 'three';
import { heightAt } from '../../terrain/terrain';
import type { Track } from '../../raceTrack/trackDef';
import type { RaceRunState } from './state';

/** Traffic keep-out circles along a track's centre line (closed: the whole lap; open: from just before the start to just past the finish). */
export function keepOutZones(track: Track, every = 25, r = 16): { x: number; z: number; r: number }[] {
  const S = track.samples();
  const lo = track.closed ? 0 : track.startS() - 30;
  const hi = track.closed ? Infinity : track.finishS() + 20;
  const out: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < S.length; i += every) {
    if (S[i].s < lo || S[i].s > hi) continue;
    out.push({ x: S[i].x, z: S[i].z, r });
  }
  return out;
}

export function checkpoints(s: RaceRunState): number {
  return Math.min(s.cpTotal, Math.max(0, s.tracker.passed));
}

export function updateGateMark(s: RaceRunState): void {
  const gateMark = s.gateMark;
  if (!gateMark) return;
  if (s.phase !== 'racing') {
    gateMark.visible = false;
    return;
  }
  const G = s.track.gates();
  const g = G[s.tracker.next < 0 ? 0 : s.tracker.next % G.length];
  let y = heightAt(g.x, g.z);
  if (Math.hypot(s.mine.x - g.x, s.mine.z - g.z) < 25 && s.mine.y - y > 2) y = s.mine.y;
  gateMark.visible = true;
  gateMark.position.set(g.x, y + (gateMark.geometry as THREE.TorusGeometry).parameters.radius, g.z);
  gateMark.rotation.y = g.yaw;
  (gateMark.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.25 * Math.sin(s.t * 5);
}
