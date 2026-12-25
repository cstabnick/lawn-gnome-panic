// The GPU name for uploaded device info. The game reads it from its own WebGL context (WEBGL_debug_renderer_info) and
// calls setGpuName; the profiler never opens a second WebGL context for it, which on phones can evict the game's own.
let name = '';

export function setGpuName(n: string): void {
  name = n.slice(0, 120);
}

export function gpuName(): string {
  return name;
}
