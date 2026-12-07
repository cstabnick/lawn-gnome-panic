// Control byte (GnomeZ 3 E1 stub; E2 fills). AG_CTRL: 0 kernel, 1 near tier (host steers), 2 player.
// A non-zero agent runs needs, infection and death in the kernel, but no decisions or movement.
// Offsets are copied from sim.ts; src/sim/kernelLayout.test.ts checks they agree.
const AG_CTRL: usize = 0x5460000; // 262144 * u8

export function ctrlOf(i: i32): u8 {
  return load<u8>(AG_CTRL + <usize>i);
}

export function setCtrl(i: i32, v: u8): void {
  store<u8>(AG_CTRL + <usize>i, v);
}
