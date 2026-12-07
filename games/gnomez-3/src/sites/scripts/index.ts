// The seven site scripts keyed by SitePack.script (one file per site in this folder).
import type { SiteScript } from '../scriptTypes';
import { glasshouse } from './glasshouse';
import { shed } from './shed';
import { waterButt } from './water-butt';
import { kiln } from './kiln';
import { mast } from './mast';
import { fenceGate } from './fence-gate';
import { greyGarden } from './grey-garden';

export const SITE_SCRIPTS: Record<string, SiteScript> = {
  glasshouse,
  shed,
  'water-butt': waterButt,
  kiln,
  mast,
  'fence-gate': fenceGate,
  'grey-garden': greyGarden,
};
