// Site scripts: beats with triggers (enter area, hold, item used, faction owns). E1 stub; E9.1 fills it.
import type { Session } from '../play/session';

export function createSiteScripts(): { step(session: Session, dt: number): void } {
  return { step() {} };
}
