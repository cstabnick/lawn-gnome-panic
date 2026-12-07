// First person in a closed cabin (G7 N5): the Taxi's body is one yellow box around the eyes, so its floor (the bonnet top, one
// face for the whole footprint) fills the lower third of the frame whatever the eye height. A spec with `fpHideBody` has its
// own body hidden while the player sits in it in first person (the gnome's own model is hidden the same way). Only the local
// view: other players still see the vehicle.
import type { Vehicle } from '../types';

/** Hides `next`'s body (when it is not null) and shows `prev`'s again if it is a different vehicle. Returns the vehicle now hidden. */
export function syncFpBody(prev: Vehicle | null, next: Vehicle | null): Vehicle | null {
  if (prev && prev !== next) prev.object.visible = true;
  if (next) next.object.visible = false;
  return next;
}

/** The vehicle whose body first person hides this frame: the one the player drives with `fpHideBody`, else null. */
export const fpHiddenBody = (fp: boolean, v: Vehicle | null): Vehicle | null => (fp && v && v.spec.fpHideBody ? v : null);
