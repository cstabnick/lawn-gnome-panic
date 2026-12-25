import { flag } from '../core/flags';
// Profiling hooks for Gnome Theft Auto (@lawn/profiler). Off by default; nothing here costs more than a boolean check
// per call unless one of these is in the URL:
//   ?profile[=ms][,upload][,keep]   hitch reports and 5 s frame-health samples (with draw calls, triangles, GPU ms),
//                                   uploaded to the platform ProfileService with `upload`, viewed at /admin/profiler/
//   ?perf                           the on-screen overlay (perfOverlay.ts): FPS, frame / CPU ms, draw calls,
//                                   triangles, the scene census and the slowest systems, with the quality tier and region
// The frame is split into named sections in app.ts (`section('traffic')` ...), the render is `render`. Inside it:
//   render/shadow     three's shadow-map pass (renderer.shadowMap.render), which runs once per frame before the main pass
//   render/matrices   scene.updateMatrixWorld, the transform update before culling
//   render/self       the main pass on the CPU: culling, sorting, state changes and draw submission (what is left of
//                     `render` once its children are taken out; the profiler adds this entry automatically)
// The census (sceneCensus.ts) counts what the scene will draw: visible meshes, instanced meshes and their instances,
// shadow casters, transparent draws, lights, skinned meshes and points. It is recomputed at most every 2 s while
// collecting, and rides along as the `census` key on samples and hitch reports and as overlay lines.
// copyPerfReport() puts every kept report and sample on the clipboard (the overlay's copy button), for phones.
import type * as THREE from 'three';
import {
  createGpuTimer, disableProfiler, enableProfiler, flushUpload, initProfiler, liveStats, profiler,
  reportJson, setGpuName, setLive, setRenderStats, uploadStatus, wrapTimed, type Ctx, type GpuTimer, type UploadStatus,
} from '@lawn/profiler';
import { mountPerfOverlay, type PerfOverlay } from './perfOverlay';
import { censusText, emptyCensus, takeCensus, type Census } from './sceneCensus';

export { beginFrame, endFrame, measure, section } from '@lawn/profiler';

export interface PerfHooks {
  /** Renders the scene, with the GPU timer around it when it is on. */
  render(scene: THREE.Scene, camera: THREE.Camera): void;
}

const CENSUS_EVERY_MS = 2000;

let wiredRenderer: THREE.WebGLRenderer | null = null;
let wiredUi: HTMLElement | null = null;
let wiredExtra: (() => Record<string, string | number>) | undefined;
let gpu: GpuTimer | null = null;
let renderStatsWired = false;
let overlayHandle: PerfOverlay | null = null;
let shadowWrapped = false;
const matricesWrapped = new WeakSet<object>();
const census: Census = emptyCensus();
let censusAt = -Infinity;

function ensureRenderHooks(): void {
  if (!wiredRenderer || !profiler.collecting) return;
  if (!gpu) gpu = createGpuTimer(wiredRenderer.getContext());
  if (!renderStatsWired) {
    renderStatsWired = true;
    const info = wiredRenderer.info;
    const r = wiredRenderer;
    setRenderStats(() => ({
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      gpuMs: gpu?.lastMs ?? 0,
      gpuAvailable: gpu?.available ?? false,
      pixelRatio: r.getPixelRatio(),
    }));
  }
}

/** Recomputes the census for `scene` at most every CENSUS_EVERY_MS. Only called while collecting. */
function refreshCensus(scene: THREE.Object3D): void {
  const now = performance.now();
  if (now - censusAt < CENSUS_EVERY_MS) return;
  censusAt = now;
  takeCensus(scene, census);
}

/** Overlay lines: the caller's extra lines plus the scene census. */
function overlayExtra(): Record<string, string | number> {
  return {
    ...wiredExtra?.(),
    meshes: `${census.meshes} (${census.instanced} inst, ${census.casters} cast)`,
    lights: census.lights,
    transp: census.transparent,
  };
}

export function isProfiling(): boolean {
  return profiler.on;
}

export function isOverlayOpen(): boolean {
  return overlayHandle !== null;
}

export function setPerfOverlay(on: boolean): void {
  if (on === (overlayHandle !== null)) return;
  if (on) {
    setLive(true);
    ensureRenderHooks();
    if (wiredUi) overlayHandle = mountPerfOverlay(wiredUi, liveStats, overlayExtra, perfStatusLine, copyPerfReport);
  } else {
    overlayHandle?.destroy();
    overlayHandle = null;
    setLive(false);
  }
}

export function setProfileUpload(on: boolean): void {
  if (on) {
    enableProfiler({ upload: true, keep: true });
    ensureRenderHooks();
  } else {
    disableProfiler();
  }
}

export function flushPerfUpload(): void {
  flushUpload();
}

export function perfUploadStatus(): UploadStatus | null {
  return uploadStatus();
}

/**
 * Copies every kept report and sample as JSON to the clipboard (a phone has no console). Resolves false when it cannot.
 * Falls back to a hidden textarea and execCommand('copy') where the async clipboard API is missing or refused
 * (e.g. an insecure LAN dev server).
 */
export async function copyPerfReport(): Promise<boolean> {
  try {
    const text = reportJson();
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* no clipboard API, or permission refused: fall back below */
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      return document.execCommand('copy');
    } finally {
      ta.remove();
    }
  } catch {
    return false;
  }
}

export function perfCounts(): { reports: number; samples: number; thresholdMs: number } {
  return { reports: profiler.reports.length, samples: profiler.samples.length, thresholdMs: profiler.thresholdMs };
}

function perfStatusLine(): string | null {
  if (!profiler.on) return null;
  const u = uploadStatus();
  const base = `profile ${profiler.reports.length}h/${profiler.samples.length}s`;
  if (!u) return base;
  if (u.state === 'error' || u.state === 'unavailable') {
    // Reports stay in profiler.reports / samples when the upload fails, so nothing is lost.
    return `${base} · upload failed (${u.lastError}), kept in memory`;
  }
  return `${base} · sent ${u.sent}` + (u.queued ? ` (${u.queued} q)` : '');
}

/** Wires the profiler to this renderer. `context` labels each report (region, vehicle, quest, quality); `extra` adds overlay lines. */
export function initPerf(renderer: THREE.WebGLRenderer, ui: HTMLElement, context: () => Ctx, extra?: () => Record<string, string | number>): PerfHooks {
  wiredRenderer = renderer;
  wiredUi = ui;
  wiredExtra = extra;
  if (!shadowWrapped) {
    shadowWrapped = true;
    // Times three's shadow pass under render/shadow (a no-op if shadowMap.render is not a function).
    wrapTimed(renderer.shadowMap, 'render', 'render/shadow');
  }
  try {
    // Reads the GPU name from the context the renderer already has; no new context is created.
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) setGpuName(String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)));
  } catch {
    /* no debug info: the report just has no GPU name */
  }
  initProfiler('gnome-theft-auto', {
    context: () => ({ ...context(), census: censusText(census) }),
  });
  const overlay = flag('perf', { doc: 'show the performance overlay (frame times, draw calls)', kind: 'dev' }) !== null;
  if (overlay) setPerfOverlay(true);
  ensureRenderHooks();
  return {
    render(scene, camera) {
      if (!matricesWrapped.has(scene)) {
        matricesWrapped.add(scene);
        wrapTimed(scene, 'updateMatrixWorld', 'render/matrices');
      }
      if (profiler.collecting) refreshCensus(scene);
      if (!gpu || !profiler.collecting) {
        renderer.render(scene, camera);
        return;
      }
      gpu.begin();
      renderer.render(scene, camera);
      gpu.end();
    },
  };
}
