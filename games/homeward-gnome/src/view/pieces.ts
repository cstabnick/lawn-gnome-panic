// Keeps one Object3D per piece in sim.world.pieces; rebuilds a piece when its wear stage changes.
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from './types';
import type { PieceKind } from '../types';
import { buildFixedPiece, setFixedWear } from './pieceMeshes';
import { buildLinePiece, updateLinePiece } from './pieceLines';
import { wearStage } from '../rules/pieces';

const LINE: ReadonlySet<PieceKind> = new Set(['rope', 'ropeBridge', 'zip']);

export function createPiecesView(v: ViewCtx): ViewSystem {
  const group = new THREE.Group();
  group.name = 'pieces';
  v.scene.add(group);
  const live = new Map<string, { obj: THREE.Object3D; stage: number }>();
  return {
    update(dt) {
      const seen = new Set<string>();
      const roll = v.sim.env.wind[0] * 0.05;
      for (const p of v.sim.world.pieces) {
        seen.add(p.id);
        const stage = wearStage(p);
        let e = live.get(p.id);
        if (e && e.stage !== stage) {
          if (LINE.has(p.kind)) { group.remove(e.obj); e = undefined; } else { setFixedWear(e.obj, p); e.stage = stage; }
        }
        if (!e) {
          const obj = LINE.has(p.kind) ? buildLinePiece(p, v.terrain, roll) : buildFixedPiece(p, v.terrain);
          obj.userData.pieceId = p.id;
          group.add(obj);
          e = { obj, stage };
          live.set(p.id, e);
        }
        if (LINE.has(p.kind)) updateLinePiece(e.obj, p, roll, dt);
      }
      for (const [id, e] of live) if (!seen.has(id)) { group.remove(e.obj); live.delete(id); }
    },
  };
}
