// Shared random numbers for the kernel (xorshift32). Moved out of sim.ts so the hook modules
// (folk.ts, citronella.ts, ...) draw from the same stream. sim.ts imports these and seeds the state.
// Every draw advances the one global state, so the order of draws is part of the determinism contract.

export let rngState: u32 = 0x12345678;

export function setRngSeed(s: u32): void { rngState = s; }

@inline
export function randU32(): u32 {
  let x = rngState;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  rngState = x;
  return x;
}

@inline
export function randF(): f32 {
  return <f32>(randU32() & 0x00FFFFFF) / 16777216.0;
}

@inline
export function randInt(n: i32): i32 {
  if (n <= 1) return 0;
  return <i32>(randU32() % <u32>n);
}
