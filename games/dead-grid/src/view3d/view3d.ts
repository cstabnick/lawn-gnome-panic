// Low-detail 3D view of the world. It only reads the kernel views the 2D view reads; it never
// steps or writes the simulation. Terrain is one heightfield whose vertex colours carry the
// tile type and the claim tint (no overlay planes), and each base is a box.
import * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import { baseBoxes, buildHeightfield } from './terrain3d';

/** Tiles per heightfield vertex. A 2048 window gives 128x128 vertices. */
export const VIEW3D_CELL = 16;
/** Geometry rebuild interval while the view is shown. */
export const REBUILD_MS = 2000;

/** Base colour by base kind (1 Solo Stash, 2 Solo Hideout, 3 Group Base). */
const BASE_COLOR: Record<number, number> = { 1: 0xc9a25a, 2: 0x6b6f7a, 3: 0xb5473a };
const BASE_FALLBACK = 0xd0d0d0;

/** Bases as the sim reports them (`readBases()` in bridge.ts). */
export interface View3dBase {
  x: number;
  y: number;
  kind: number;
}

export class View3D {
  private readonly host: HTMLElement;
  private readonly container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 2, 40000);
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly baseGroup = new THREE.Group();
  private terrain: THREE.Mesh | null = null;
  private views: KernelViews | null = null;
  private gridW = 0;
  private gridH = 0;
  private bases: View3dBase[] = [];
  private shown = false;
  private frame = 0;
  private rebuildTimer: ReturnType<typeof setInterval> | null = null;
  private yaw = Math.PI / 4;
  private pitch = 0.9;
  private distance = 1000;
  private drag: { x: number; y: number } | null = null;
  private readonly onPointerDown = (e: PointerEvent) => {
    this.drag = { x: e.clientX, y: e.clientY };
    this.renderer?.domElement.setPointerCapture(e.pointerId);
  };
  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.drag) return;
    this.yaw -= (e.clientX - this.drag.x) * 0.008;
    this.pitch = Math.min(1.45, Math.max(0.2, this.pitch + (e.clientY - this.drag.y) * 0.006));
    this.drag = { x: e.clientX, y: e.clientY };
  };
  private readonly onPointerUp = () => {
    this.drag = null;
  };
  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const span = this.span();
    const max = span * 3;
    const min = Math.max(2, span * 0.05);
    this.distance = Math.min(max, Math.max(min, this.distance * (e.deltaY > 0 ? 1.1 : 1 / 1.1)));
  };
  private readonly onResize = () => this.resize();

  constructor(host: HTMLElement) {
    this.host = host;
    this.container = document.createElement('div');
    this.container.className = 'dg-view3d';
    this.container.style.cssText = [
      'position: fixed',
      'inset: 0',
      'z-index: 4',
      'display: none',
      'background: #0b1118',
      'touch-action: none',
    ].join(';');
    this.host.appendChild(this.container);
    this.scene.background = new THREE.Color(0x0b1118);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(-0.6, 1, 0.4);
    this.scene.add(sun);
    this.scene.add(this.baseGroup);
  }

  /** Shows the view for a window of `gridW` x `gridH` tiles, builds it and starts the 2 s rebuild. */
  show(views: KernelViews, gridW: number, gridH: number, bases: View3dBase[] = []): void {
    this.views = views;
    this.gridW = gridW;
    this.gridH = gridH;
    this.bases = bases;
    if (!this.renderer) this.init();
    this.container.style.display = 'block';
    if (!this.shown) {
      this.shown = true;
      this.resetCamera();
      this.resize();
      this.frame = requestAnimationFrame(this.tick);
      this.rebuildTimer = setInterval(() => this.rebuild(), REBUILD_MS);
    }
    this.rebuild();
  }

  /** Hides the view and stops rendering and rebuilding. Geometry is kept for the next show. */
  hide(): void {
    if (!this.shown) {
      this.container.style.display = 'none';
      return;
    }
    this.shown = false;
    cancelAnimationFrame(this.frame);
    if (this.rebuildTimer !== null) clearInterval(this.rebuildTimer);
    this.rebuildTimer = null;
    this.container.style.display = 'none';
  }

  dispose(): void {
    this.hide();
    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.removeEventListener('wheel', this.onWheel);
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    this.clearTerrain();
    this.material.dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this.container.remove();
  }

  get isShown(): boolean {
    return this.shown;
  }

  private init(): void {
    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer = renderer;
    this.container.appendChild(renderer.domElement);
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  /** Grid size in heightfield units (one unit per VIEW3D_CELL tiles). */
  private span(): number {
    return Math.max(this.gridW, this.gridH, VIEW3D_CELL) / VIEW3D_CELL;
  }

  private resetCamera(): void {
    const span = this.span();
    this.distance = span * 0.9;
    this.yaw = Math.PI / 4;
    this.pitch = 0.9;
    this.camera.far = span * 12;
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private readonly tick = () => {
    if (!this.shown) return;
    this.frame = requestAnimationFrame(this.tick);
    this.updateCamera();
    this.renderer?.render(this.scene, this.camera);
  };

  private updateCamera(): void {
    const cx = this.gridW / VIEW3D_CELL / 2;
    const cz = this.gridH / VIEW3D_CELL / 2;
    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      cx + this.distance * cp * Math.sin(this.yaw),
      this.distance * Math.sin(this.pitch),
      cz + this.distance * cp * Math.cos(this.yaw),
    );
    this.camera.lookAt(cx, 0, cz);
  }

  /** Re-reads the views and rebuilds the terrain and base boxes. Not called every frame. */
  private rebuild(): void {
    const v = this.views;
    if (!v || !this.renderer || this.gridW <= 0 || this.gridH <= 0) return;
    // A detached buffer (memory grew under us) reads as length 0: keep the last geometry.
    if (v.tile.length === 0) return;
    const hf = buildHeightfield(v.tile, v.elevation, v.claim, this.gridW, this.gridH, VIEW3D_CELL);

    this.clearTerrain();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(hf.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(hf.colors, 3));
    geo.setIndex(new THREE.BufferAttribute(hf.indices, 1));
    geo.computeVertexNormals();
    this.terrain = new THREE.Mesh(geo, this.material);
    this.scene.add(this.terrain);

    this.clearBases();
    const n = this.bases.length;
    const kind = new Uint8Array(n);
    const bx = new Uint16Array(n);
    const by = new Uint16Array(n);
    this.bases.forEach((b, i) => {
      kind[i] = b.kind;
      bx[i] = b.x;
      by[i] = b.y;
    });
    // baseBoxes keeps the order of the live (non-zero) bases, so box i belongs to live[i].
    const live = this.bases.filter((b) => b.kind !== 0);
    baseBoxes(kind, bx, by, n).forEach((box, i) => {
      const tx = Math.min(this.gridW - 1, box.x);
      const ty = Math.min(this.gridH - 1, box.y);
      const ground = ((v.elevation[ty * this.gridW + tx] ?? 0) / 255) * 8;
      const color = BASE_COLOR[live[i].kind] ?? BASE_FALLBACK;
      const h = box.h * 0.2; // box heights in heightfield units
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), new THREE.MeshLambertMaterial({ color }));
      // Lifted above the ground: the box bottom never shares a plane with the terrain.
      mesh.position.set(box.x / VIEW3D_CELL, ground + h / 2 + 0.05, box.y / VIEW3D_CELL);
      this.baseGroup.add(mesh);
    });
  }

  private clearTerrain(): void {
    if (!this.terrain) return;
    this.scene.remove(this.terrain);
    this.terrain.geometry.dispose();
    this.terrain = null;
  }

  private clearBases(): void {
    for (const child of [...this.baseGroup.children]) {
      this.baseGroup.remove(child);
      const m = child as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
