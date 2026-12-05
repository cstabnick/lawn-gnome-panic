// The soundboard contract: one entry per sound effect, from any game or from the room's own campy set.

/** Plays the sound once, at once. Must not throw; must not start music or a loop that never stops. */
export type SoundTrigger = () => void;

export interface SoundboardSound {
  /** Unique across the catalog: '<group>:<sound>', e.g. 'campy:sad-trombone', 'gnome-golf:cup'. At most 80 chars. */
  id: string;
  /** Group key: the game's workspace folder name (e.g. 'gnome-golf'), or 'campy' for the room's own set. */
  group: string;
  /** Group heading as the panel shows it, e.g. 'Gnome Golf', 'Campy Classics'. */
  groupName: string;
  /** The sound's name on its tile, e.g. 'Sad Trombone', 'Ball in cup'. */
  title: string;
  /** Optional single emoji shown on the tile. */
  icon?: string;
  /**
   * Loads the sound's code (dynamic import for game sounds, so a game's code is fetched only when first pressed)
   * and returns a trigger. Called from a user gesture; the panel caches the result per id.
   */
  load(): Promise<SoundTrigger>;
}

/** Group key of the campy set; the panel shows it first and open. */
export const CAMPY_GROUP = 'campy';
/** localStorage key: '1' = my presses are relayed to the room (default on), '0' = only I hear them. */
export const SHARE_KEY = 'music-room-soundboard-share';
/** localStorage key: JSON array of sound ids this player has ever pressed (for the "different sounds" achievement). */
export const HEARD_KEY = 'music-room-soundboard-heard';
