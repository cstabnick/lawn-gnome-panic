// The 3D cores of the key sites at Tall scale, built from prefabs (E9.7).
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import type { PlacedSite, SiteId } from '../game/types';
import { SITE_PACKS } from '../sites/packs';
import { pieceSize, siteLayout, type LayoutPiece } from '../sites/layout';
import type { Box } from './buildings';

export interface SitesView {
  /** Builds the sites near the camera, drops far ones. `center` is scene-local metres, origin = window origin in world tiles. */
  update(center: { x: number; y: number; z: number }, originX: number, originY: number): void;
  /** Colliders (scene-local) of the built cores, to be merged into the building colliders. */
  colliders(): Box[];
  /** Lit feature glow (boiler, hearth, still, lamp) of one site. */
  setLit(site: SiteId, on: boolean): void;
  dispose(): void;
}

const UNIT_M = 1.7; // prefab unit (gnome height) in metres
const TILE_M = 2;
const BUILD_RANGE = 700;
const DROP_RANGE = 900;
const SINK = 0.2;
const SHRINK = 0.1;
/** Core pieces a gnome can walk through or past (no collider). */
const WALKABLE = /-core-(frame|beds|toolwall|gutter|tap|dish|stays|chain|lamp|ring|bed|stakes|shelves)$/;

interface Built { group: THREE.Group; boxes: Box[]; lit: THREE.Object3D[]; x: number; z: number }

export function createSites(scene: THREE.Scene, sites: readonly PlacedSite[], heightAt: (x: number, z: number) => number): SitesView {
  const built = new Map<SiteId, Built>();
  const lit = new Map<SiteId, boolean>();
  const ownGeo: THREE.BufferGeometry[] = [];
  const fallbackMat = new THREE.MeshLambertMaterial({ color: 0x8a8a86 });
  let lastOriginX = Number.NaN; let lastOriginY = Number.NaN;

  const corners = (cx: number, cz: number, wM: number, dM: number, rotDeg: number): [number, number][] => {
    const a = rotDeg * Math.PI / 180;
    const c = Math.cos(a); const s = Math.sin(a);
    return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sz]) => {
      const lx = sx * wM / 2; const lz = sz * dM / 2;
      return [cx + lx * c + lz * s, cz - lx * s + lz * c];
    });
  };

  function build(site: PlacedSite, ox: number, oy: number): Built | null {
    const pack = SITE_PACKS.find((p) => p.id === site.id);
    if (!pack) return null;
    const lay = siteLayout(site, pack);
    const sx = (site.tileX - ox) * TILE_M; const sz = (site.tileY - oy) * TILE_M;
    const group = new THREE.Group();
    group.name = `site-${site.id}`;
    const boxes: Box[] = [];
    const litParts: THREE.Object3D[] = [];
    const add = (p: LayoutPiece, solid: boolean): void => {
      const size = pieceSize(p.prefab);
      const cx = sx + p.dx * TILE_M; const cz = sz + p.dy * TILE_M;
      const wM = size ? size.w * UNIT_M : 2; const dM = size ? size.d * UNIT_M : 2; const hM = size ? size.h * UNIT_M : 2;
      const cs = corners(cx, cz, wM, dM, p.rotY);
      const ground = Math.min(...cs.map(([x, z]) => heightAt(x, z))) - SINK;
      let obj: THREE.Object3D;
      try {
        obj = buildPrefab(p.prefab, { lights: false });
        obj.scale.setScalar(UNIT_M);
      } catch {
        const geo = new THREE.BoxGeometry(wM, hM, dM);
        geo.translate(0, hM / 2, 0);
        ownGeo.push(geo);
        obj = new THREE.Mesh(geo, fallbackMat);
      }
      obj.position.set(cx, ground, cz);
      obj.rotation.y = p.rotY * Math.PI / 180;
      obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; if (o.name === 'lit') { o.visible = lit.get(site.id) ?? false; litParts.push(o); } });
      group.add(obj);
      if (solid && size) {
        const xs = cs.map((c) => c[0]); const zs = cs.map((c) => c[1]);
        const minX = Math.min(...xs); const maxX = Math.max(...xs); const minZ = Math.min(...zs); const maxZ = Math.max(...zs);
        const shx = (maxX - minX) * SHRINK / 2; const shz = (maxZ - minZ) * SHRINK / 2;
        boxes.push({ minX: minX + shx, maxX: maxX - shx, minZ: minZ + shz, maxZ: maxZ - shz, minY: ground, maxY: ground + hM });
      }
    };
    for (const p of lay.core) add(p, !WALKABLE.test(p.prefab));
    for (const p of lay.parts) add(p, true);
    for (const p of lay.vignettes) add({ prefab: p.prefab, dx: p.dx, dy: p.dy, rotY: p.rotY }, false);
    scene.add(group);
    return { group, boxes, lit: litParts, x: sx, z: sz };
  }

  const drop = (id: SiteId): void => {
    const b = built.get(id);
    if (!b) return;
    scene.remove(b.group); // prefab geometry and materials are shared and cached: nothing to dispose here
    built.delete(id);
  };

  return {
    update(center, originX, originY) {
      if (originX !== lastOriginX || originY !== lastOriginY) {
        // The window moved: scene positions of built sites are stale.
        for (const id of [...built.keys()]) drop(id);
        lastOriginX = originX; lastOriginY = originY;
      }
      let did = false;
      for (const site of sites) {
        const x = (site.tileX - originX) * TILE_M; const z = (site.tileY - originY) * TILE_M;
        const d = Math.hypot(x - center.x, z - center.z);
        if (built.has(site.id)) { if (d > DROP_RANGE) drop(site.id); continue; }
        if (d > BUILD_RANGE || did) continue;
        const b = build(site, originX, originY);
        if (b) { built.set(site.id, b); did = true; }
      }
    },
    colliders() {
      const out: Box[] = [];
      for (const b of built.values()) out.push(...b.boxes);
      return out;
    },
    setLit(site, on) {
      lit.set(site, on);
      const b = built.get(site);
      if (b) for (const o of b.lit) o.visible = on;
    },
    dispose() {
      for (const id of [...built.keys()]) drop(id);
      for (const g of ownGeo) g.dispose();
      ownGeo.length = 0;
      fallbackMat.dispose();
    },
  };
}
