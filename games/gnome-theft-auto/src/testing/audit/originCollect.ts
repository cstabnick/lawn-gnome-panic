// W4-1: collects every placed object that sits within 1 m of the world origin (0, 0) after the game's load-time builds.
// A mesh left at its default position is the classic bug ("a bunch of things spawn at 0,0"): a model made by a module
// that only positions it in update(), which skips while the player is far away. Shared by origin.probe.test.ts (prints
// the list) and origin.test.ts (asserts it is empty). Callers must mock '@lawn/prefabs' and '../../engine/cull' with
// testing/auditWorld wrappers first (see origin.test.ts).
import * as THREE from 'three';

export interface OriginHit { source: string; id: string; x: number; z: number; inTurfton: boolean }

/** Radius of the square around (0, 0), metres. */
export const ORIGIN_R = 1;
const near = (x: number, z: number): boolean => Math.abs(x) <= ORIGIN_R && Math.abs(z) <= ORIGIN_R;

/** What the scan skipped as not placed: hidden objects and zero-scale pool entries (fx pools park unused slots there). */
export const poolSkips = { hidden: 0, zeroScale: 0 };

/** Visible, non-degenerate meshes (instances too) whose world position is within 1 m of (0, 0) and which are small. */
export function scanScene(scene: THREE.Object3D, source: string, add: (source: string, id: string, x: number, z: number) => void): void {
  scene.updateMatrixWorld(true);
  const m = new THREE.Matrix4(), c = new THREE.Vector3(), e = new THREE.Vector3(), box = new THREE.Box3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) { poolSkips.hidden++; return; }
    const names: string[] = [];
    let top: THREE.Object3D = o;
    while (top.parent && top.parent !== scene) top = top.parent;
    for (let q: THREE.Object3D | null = o; q && q !== scene && names.length < 3; q = q.parent) names.push(q.name || q.type);
    const label = `${top.name || top.type} > ${names.join(' < ')}`;
    const geom = mesh.geometry;
    geom.computeBoundingBox();
    if (!geom.boundingBox) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      const im = mesh as THREE.InstancedMesh;
      let n = 0;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m).premultiply(im.matrixWorld);
        m.decompose(c, new THREE.Quaternion(), e);
        if (e.x < 1e-3) { poolSkips.zeroScale++; continue; }
        if (near(c.x, c.z)) n++;
      }
      if (n > 0) add(source, `${label} (${n} of ${im.count} instances)`, 0, 0);
      return;
    }
    box.copy(geom.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.getCenter(c);
    const sx = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld).x;
    if (sx < 1e-3) { poolSkips.zeroScale++; return; }
    const size = box.getSize(new THREE.Vector3());
    if (near(c.x, c.z) && size.x < 10 && size.z < 10) add(source, `${label} ${geom.type} ${size.x.toFixed(2)}x${size.z.toFixed(2)}`, c.x, c.z);
  });
}

/** The world as app.ts builds it, plus the runtime modules whose models used to wait at (0, 0) for their first update. */
export async function collectOrigin(): Promise<OriginHit[]> {
  const { buildAuditWorld } = await import('../auditWorld');
  const { installFakeDom } = await import('../fakeDom');
  installFakeDom();
  const { scene, world, batches } = await buildAuditWorld();
  const hits: OriginHit[] = [];
  const add = (source: string, id: string, x: number, z: number): number => hits.push({ source, id, x, z, inTurfton: false });

  // 1. Static prefab placements, colliders, parked vehicles, walk points (the data).
  for (const b of batches) for (const p of b.items as { id: string; x: number; z: number }[]) if (near(p.x, p.z)) add(`batch:${b.name}`, p.id, p.x, p.z);
  for (const b of world.boxes) { const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2; if (near(x, z) && b.maxX - b.minX < 8) add('world.boxes', `box ${b.minX},${b.minZ}`, x, z); }
  world.parked.forEach((p, i) => { if (near(p.x, p.z)) add('world.parked', `parked[${i}]`, p.x, p.z); });
  world.walkPoints.forEach((p, i) => { if (near(p.x, p.z)) add('world.walkPoints', `walkPoint[${i}]`, p.x, p.z); });
  scanScene(scene, 'scene:buildWorld', add);

  // 2. Runtime spawns with the player far from the origin and from the module's own site (no update has run yet, then
  //    ~10 s at three player spots): anything at (0, 0) was left there by mistake.
  const { createFx } = await import('../../engine/fx');
  const { createNpcs } = await import('../../npc/npcs');
  const { createTraffic } = await import('../../traffic/traffic');
  const { createAmbientGnomes } = await import('../../npc/ambientGnomes');
  const fx = createFx(scene);
  const npcs = createNpcs(scene, world, fx);
  const traffic = createTraffic(scene, world);
  const ambient = createAmbientGnomes(scene);
  const vehicles: import('../../types').Vehicle[] = [];
  const seen = new Set<unknown>();
  const sweep = (tag: string): void => {
    for (const v of vehicles) if (!seen.has(v) && near(v.x, v.z)) { seen.add(v); add(`runtime:vehicle@${tag}`, `${v.kind} driver=${v.driver}`, v.x, v.z); }
    for (const n of npcs.list) if (!seen.has(n) && near(n.x, n.z)) { seen.add(n); add(`runtime:npc@${tag}`, `npc ${n.state ?? ''}`, n.x, n.z); }
  };
  sweep('create');
  for (const [px, pz] of [[300, 300], [-250, 180], [140, -90]]) {
    for (let i = 0; i < 300; i++) {
      traffic.update(1 / 30, vehicles, world, px, pz, { x: px, z: pz + 20, dirX: 0, dirZ: -1 });
      npcs.update(1 / 30, world, px, pz, vehicles);
      ambient.update(1 / 30, px, pz);
      if (i % 30 === 0) sweep(`${px},${pz}`);
    }
  }

  // 3. Modules app.ts installs that build gnomes, mowers, balls and planes at load and place them from update(): built
  //    here on their own scene with the player far away, no update run.
  const part = new THREE.Scene();
  const far = { x: 300, z: 300 };
  const jobDeps = { scene: part, player: far, timeLabel: () => 'Noon' } as never;
  const { installCampusLife } = await import('../../campus/life');
  const { installFieldLife } = await import('../../campus/field');
  const { installWindFarm } = await import('../../campus/windFarm');
  const { buildCourtLife } = await import('../../court/life');
  const { createJobVisuals } = await import('../../jobs/visuals');
  installCampusLife(jobDeps);
  installFieldLife(jobDeps);
  installWindFarm(jobDeps);
  buildCourtLife(part);
  createJobVisuals(part).buildDepots(world);
  scanScene(part, 'scene:installers', add);

  const { SITES } = await import('../../worldBuild/sites');
  for (const h of hits) h.inTurfton = SITES.some((s) => s.region === 'turfton' && Math.abs(h.x - s.x) <= s.hw && Math.abs(h.z - s.z) <= s.hd);
  return hits;
}
