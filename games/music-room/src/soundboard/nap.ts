// Some games' audio modules start a looping ambience bed the first time their audio starts (gnaft's ocean,
// gnome-golf's breeze, peak-climb's wind). The soundboard must not leave a loop running, so it captures the
// AudioContext such a module creates and suspends it a moment after the last press; the next press resumes it.

const IDLE_MS = 2500;

/**
 * Runs init (which creates the module's AudioContext) and returns wake(): call it before each sound plays.
 * Contexts created during init are suspended IDLE_MS after the latest wake().
 */
export function napAfterIdle(init: () => void): () => void {
  const w = window as unknown as { AudioContext: typeof AudioContext };
  const Real = w.AudioContext;
  const made: AudioContext[] = [];
  class Captured extends Real {
    constructor(opts?: AudioContextOptions) {
      super(opts);
      made.push(this);
    }
  }
  w.AudioContext = Captured;
  try {
    init();
  } finally {
    w.AudioContext = Real;
  }
  let timer: number | undefined;
  return () => {
    for (const c of made) if (c.state === 'suspended') c.resume().catch(() => {});
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      for (const c of made) if (c.state === 'running') c.suspend().catch(() => {});
    }, IDLE_MS);
  };
}
