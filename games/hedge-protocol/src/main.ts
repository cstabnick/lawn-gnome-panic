// Entry: load the player's custom gnome first, then boot Metal Gnome.
import { loadMyGnome } from '@lawn/gnome';
import { blockPageZoom } from './noZoom';

blockPageZoom();

await loadMyGnome();
const { bootHedgeProtocol } = await import('./app');
bootHedgeProtocol();
