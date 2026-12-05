// Arm clearance: keeps the carry arms out of the torso and the hod. Stub until A3 (docs/roadmaps/homeward-gnome/E1-areas.md).
export function armPenetration(left: boolean, rx: number, ry: number, rz: number): number {
  return -1;
}

export function clampArmZ(left: boolean, rx: number, ry: number, rz: number): number {
  return rz;
}
