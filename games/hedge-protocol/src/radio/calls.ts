// Every radio call, by id.
import type { CastId } from '../cast';

export interface RadioLine { who: CastId; text: string }
export interface RadioCall { id: string; lines: RadioLine[] }

export const RADIO: Record<string, RadioCall> = {
  'drain-start': {
    id: 'drain-start',
    lines: [
      { who: 'gaffer', text: 'Garden Snake, you are through the drain. Stay on the dry ledge and keep your hat dry.' },
      { who: 'tansy', text: 'The grate above leads to the patio. Follow the drip, the drip knows the way.' },
      { who: 'gaffer', text: 'The drip knows nothing. Use your eyes.' },
      { who: 'tansy', text: 'My eyes are on a map, Gaffer. Yours are on the drip.' },
    ],
  },
  'drain-pebbles': {
    id: 'drain-pebbles',
    lines: [
      { who: 'tansy', text: 'Little grey pebbles in the drain. Pick them up, they are very handy.' },
      { who: 'gaffer', text: 'Throw one and the guards turn their heads. A pebble is a polite interruption.' },
      { who: 'tansy', text: 'Throw it well away from you. A bonk gets the gnome, a splash gets the pebble.' },
    ],
  },
  'drain-guards': {
    id: 'drain-guards',
    lines: [
      { who: 'gaffer', text: 'Two troopers walking set loops along the bank. Learn the loops before you move.' },
      { who: 'tansy', text: 'Each one stops at the corners to stare somewhere. Watch which way they face when they stop.' },
      { who: 'gaffer', text: 'Move while they stare the other way, Garden Snake. A trooper cannot look two directions at once.' },
    ],
  },
  'drain-grass': {
    id: 'drain-grass',
    lines: [
      { who: 'tansy', text: 'Tall grass along the bank. Crawl into it and a trooper can walk right past you.' },
      { who: 'gaffer', text: 'Standing up in it only half hides you. Stay low or stay out of sight.' },
      { who: 'tansy', text: 'Crawl in, wait for the boots to pass, then crawl out the far side. Patience is the trick.' },
    ],
  },
  'drain-hide': {
    id: 'drain-hide',
    lines: [
      { who: 'gaffer', text: 'Upturned flower pots on the ledge. Stand beside one and press act to duck under it.' },
      { who: 'tansy', text: 'A trooper who did not see you go under will not look. One who did will lift the pot.' },
      { who: 'gaffer', text: 'Come out by moving or pressing act again. Do not sit there counting your blessings.' },
    ],
  },
  'patio-start': {
    id: 'patio-start',
    lines: [
      { who: 'tansy', text: 'Patio ahead. Lamps on the paving, shadows under the benches. Use the shadows.' },
      { who: 'gaffer', text: 'And no dancing in the lamplight. Last time you danced, I counted four alarms.' },
      { who: 'tansy', text: 'Four alarms is one too many, Gaffer. Keep your eyes on the path.' },
    ],
  },
  'patio-camera': {
    id: 'patio-camera',
    lines: [
      { who: 'tansy', text: 'Camera on the pergola, and it sweeps. Wait for it to turn its back.' },
      { who: 'gaffer', text: 'Then go when it looks away. Simple. You are a gnome, not a moth.' },
      { who: 'tansy', text: 'Cameras never blink, Gaffer. That is the whole problem with them.' },
    ],
  },
  'shed-start': {
    id: 'shed-start',
    lines: [
      { who: 'gaffer', text: 'Shed next. Quiet as a cabbage, Garden Snake.' },
      { who: 'tansy', text: 'The shed door has a panel that blinks red at everyone. Very rude of it.' },
      { who: 'gaffer', text: 'Find the keycard and the door will be polite again.' },
    ],
  },
  'shed-key': {
    id: 'shed-key',
    lines: [
      { who: 'tansy', text: 'Keycard is in the side room, the one with spare polish and the damp smell.' },
      { who: 'gaffer', text: 'A trooper left it there. Typical Neatline: tidy everything except their own mistakes.' },
      { who: 'tansy', text: 'Grab it quickly, and do not touch the polish. It is sticky and it bites.' },
    ],
  },
  'shed-door': {
    id: 'shed-door',
    lines: [
      { who: 'tansy', text: 'Door is open. Nothing says welcome like a door that does what you ask.' },
      { who: 'gaffer', text: 'Good work. Now the greenhouse, where the glass is clean and the troopers are not.' },
      { who: 'tansy', text: 'Glass gives you away. Stay behind the potting benches.' },
    ],
  },
  'greenhouse-start': {
    id: 'greenhouse-start',
    lines: [
      { who: 'gaffer', text: 'Greenhouse. Sodwell is holding a meeting in there. If you can hear it, you are in range.' },
      { who: 'tansy', text: 'The walls are glass, so everything can see everything. Keep below the seed trays.' },
      { who: 'gaffer', text: 'Do not sneeze, Garden Snake. Sneezing has ended better gnomes than you.' },
    ],
  },
  'greenhouse-ration': {
    id: 'greenhouse-ration',
    lines: [
      { who: 'tansy', text: 'Glaze ration on the bench. A little bottle of gold for a sore gnome.' },
      { who: 'gaffer', text: 'Grab it. Glaze fixes chips, and you have a fresh one from the drain.' },
      { who: 'tansy', text: 'Do not drink it. Glaze is for patching, not for tea.' },
    ],
  },
  'pit-start': {
    id: 'pit-start',
    lines: [
      { who: 'gaffer', text: 'The Metal Gnome. Learn its rhythm and dance around it, the way you would a wasp.' },
      { who: 'tansy', text: 'Dodge the stomp ring, the blade sweep and the charge. Its exhaust vent pops open after each one.' },
      { who: 'gaffer', text: 'When the vent is open, throw pebbles at it. Then get out of the way.' },
      { who: 'tansy', text: 'Do not stand in the ring, Garden Snake. Rings are for garden parties, not for gnomes.' },
    ],
  },
  'hint-drain': {
    id: 'hint-drain',
    lines: [
      { who: 'gaffer', text: 'Keep to the dry ledge and the troopers keep to their boots. Simple.' },
      { who: 'tansy', text: 'Remember the pebble trick. A noise pulls them off, then you slip past.' },
      { who: 'gaffer', text: 'Grass hides a crawling gnome, and the pots hide anyone. Each trooper stops at the corners too.' },
    ],
  },
  'hint-patio': {
    id: 'hint-patio',
    lines: [
      { who: 'tansy', text: 'Stay in the dark under the benches. The lamps only shine on the paving.' },
      { who: 'gaffer', text: 'Watch the camera. Move when its back is to you, and not one moment before.' },
      { who: 'tansy', text: 'Tall grass by the hedge is a good place to crawl while the camera sweeps.' },
    ],
  },
  'hint-shed': {
    id: 'hint-shed',
    lines: [
      { who: 'tansy', text: 'Keycard is in the side room. Pick it up, then take it to the door.' },
      { who: 'gaffer', text: 'Mind the polish. It is sticky, and sticky gnomes get caught.' },
      { who: 'tansy', text: 'Overturned pots by the shelves. Press act beside one if a trooper comes in.' },
    ],
  },
  'hint-greenhouse': {
    id: 'hint-greenhouse',
    lines: [
      { who: 'gaffer', text: 'Stay behind the seed trays. The troopers only look at what moves.' },
      { who: 'tansy', text: 'Troopers always salute before they look. Use the salute to slip past.' },
      { who: 'gaffer', text: 'The pots along the glass will hide you too. Duck under one and let them walk by.' },
    ],
  },
  'hint-pit': {
    id: 'hint-pit',
    lines: [
      { who: 'gaffer', text: 'Dodge the ring, the sweep and the charge. Then throw at the open vent.' },
      { who: 'tansy', text: 'The vent stays open only a moment. Pebbles at the vent, then run.' },
    ],
  },
};

/** The call to play when the player presses Radio with nothing pending, per stage id. */
export const RADIO_HINTS: Record<string, string> = {
  drain: 'hint-drain',
  patio: 'hint-patio',
  shed: 'hint-shed',
  greenhouse: 'hint-greenhouse',
  pit: 'hint-pit',
};
