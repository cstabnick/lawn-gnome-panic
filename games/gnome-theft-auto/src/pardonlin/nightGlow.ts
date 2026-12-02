// Pardonlin at night (FX10, G2#19): window glow, lamp pools and terrace glow, all emissive or additive decals, no
// real lights. town.ts builds the meshes; life.ts steps the night factor every frame. STUB: filled by FX10 issue E.

/** Called every frame (while the player is in or near town) with the sky's night factor, 0 day .. 1 night. */
export function stepPardonlinNight(_night: number, _dt: number): void {}
