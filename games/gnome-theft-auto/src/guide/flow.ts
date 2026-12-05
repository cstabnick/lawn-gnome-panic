// Guide walk-through flow. Pure: no DOM, no storage. Every function returns a new object.
//
// Storage codes (the guide's own save key holds one of these):
//   '1' => the intro was seen, the guide has not been finished
//   '2' => the intro was seen and the guide is done
// Anything else (null, garbage) => neither is true.

export type GuideStatus = 'idle' | 'running' | 'confirm-skip' | 'done';

export interface GuideFlow {
  status: GuideStatus;
  step: number;
  total: number;
}

export function seenCode(raw: string | null): { introSeen: boolean; guideDone: boolean } {
  if (raw === '1') return { introSeen: true, guideDone: false };
  if (raw === '2') return { introSeen: true, guideDone: true };
  return { introSeen: false, guideDone: false };
}

export function withGuideDone(_raw: string | null): string {
  return '2';
}

/** The guide starts by itself only the first time: the intro was seen, the guide was not. */
export function shouldAutoStart(raw: string | null): boolean {
  return raw === '1';
}

export function startFlow(total: number): GuideFlow {
  return { status: total < 1 ? 'done' : 'running', step: 0, total };
}

export function advance(f: GuideFlow): GuideFlow {
  if (f.status !== 'running') return { ...f };
  const next = f.step + 1;
  return { ...f, step: next, status: next >= f.total ? 'done' : 'running' };
}

export function askSkip(f: GuideFlow): GuideFlow {
  if (f.status !== 'running') return { ...f };
  return { ...f, status: 'confirm-skip' };
}

export function cancelSkip(f: GuideFlow): GuideFlow {
  if (f.status !== 'confirm-skip') return { ...f };
  return { ...f, status: 'running' };
}

export function confirmSkip(f: GuideFlow): GuideFlow {
  if (f.status !== 'confirm-skip') return { ...f };
  return { ...f, status: 'done' };
}

export function isDone(f: GuideFlow): boolean {
  return f.status === 'done';
}
