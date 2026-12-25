// Homeward Gnome scenery A: the Pothouse Post, the long post box and the Cobble Top lookout pinwheel. Placed at scale
// by the game (each is at most 3 units here).
import type { PrefabDef } from '../types';

export const HOMEWARD_SCENERY_A: PrefabDef[] = [
  {
    id: 'pothouse-post', name: 'Pothouse Post', category: 'prop', uses: ['place'],
    tags: ['pothouse', 'post', 'house', 'pot', 'terracotta', 'clay', 'horn', 'shelter', 'home'],
    emoji: ['🪴'], about: 'An upturned terracotta pot about 2.3 tall: a door, a round window, a brass post horn and a chimney pipe.',
    examine: [
      'A huge bowl of fired clay turned upside down, with a hole in its top and a round window let into its side.',
      'Charter saying: a house with its roof underneath is hard to blow away, and harder still to carry off.',
      'The brass horn by the door is blown once every morning, so that the post is known to be open.',
      'The rim is chipped in three places. Leaning on the rim is not allowed, and everybody does it anyway.',
      'The door is cut so low that a gnome must stoop to leave, which is why the post is always late.',
    ],
    parts: [
      { s: 'cyl', d: [0.55, 0.75, 2.3], at: [0, 1.15, 0], c: 'terracotta', seg: 12 },
      { s: 'ring', d: [0.74, 0.06], at: [0, 0.08, 0], rot: [90, 0, 0], c: 'clay-dark', seg: 12 },
      { s: 'box', d: [0.3, 0.55, 0.05], at: [0, 0.43, 0.71], c: 'wood-dark' },
      { s: 'cyl', d: [0.16, 0.16, 0.04], at: [0, 1.5, 0.62], rot: [90, 0, 0], c: 'glass', seg: 10 },
      { s: 'ring', d: [0.17, 0.03], at: [0, 1.5, 0.65], c: 'brass', seg: 10 },
      { s: 'box', d: [0.04, 0.3, 0.4], at: [0.66, 2.0, 0], c: 'wood-dark' },
      { s: 'cone', d: [0.06, 0.3], at: [0.8, 2.0, 0], rot: [0, 0, 90], c: 'brass', seg: 8 },
      { s: 'cyl', d: [0.07, 0.07, 0.4], at: [0.15, 2.5, 0], c: 'iron-dark', seg: 8 },
    ],
  },
  {
    id: 'long-post-box', name: 'Long Post Box', category: 'prop', uses: ['place'],
    tags: ['post', 'box', 'letter', 'stake', 'horn', 'mail', 'green'],
    emoji: ['📮'], about: 'A small green letter box on a wooden stake, with a brass post horn on its front. Green takes no tint.',
    examine: [
      'A small green box with a slot in its lid, bolted to the top of a stake that is taller than the gnome posting to it.',
      'Saying of the Planting: a letter kept dry is a letter kept. Put it in the box and trust the stake.',
      'Blow the brass horn once when a letter goes in. The postgnome comes at the sound, unless it is raining.',
      'The lid sticks in wet weather. Prise it up with a twig, not a finger; the lid has a few teeth of its own.',
      'Somebody has scratched a face into the side of the box. It is not a gnome face, and nobody will admit to it.',
    ],
    parts: [
      { s: 'cyl', d: [0.03, 0.03, 1.2], at: [0, 0.6, 0], c: 'wood', seg: 6 },
      { s: 'box', d: [0.4, 0.3, 0.3], at: [0, 1.15, 0], c: 'green' },
      { s: 'box', d: [0.12, 0.03, 0.02], at: [0, 1.31, 0.14], c: 'iron-dark' },
      { s: 'cone', d: [0.05, 0.22], at: [0, 1.2, 0.2], rot: [-90, 0, 0], c: 'brass', seg: 8 },
    ],
  },
  {
    id: 'lookout-pinwheel', name: 'Lookout Pinwheel', category: 'prop', uses: ['place'],
    tags: ['pinwheel', 'windmill', 'wind', 'pole', 'lookout', 'vane', 'spin'],
    emoji: ['🎐'], about: 'A pole about 2 tall with a four-vane pinwheel on a brass hub. The vanes are the named group `rotor`, pivot `rotor`, for the game to spin.',
    examine: [
      'Four painted wooden vanes on a brass hub, turning at the top of a pole two gnomes tall. Its spin is the wind\'s news.',
      'Charter saying: the wind speaks in spins, and the sky speaks in clouds. A gnome who listens to both is seldom wet.',
      'Watch the vanes: when they turn slowly the wind is light; when they whirr, hold on to your hat.',
      'The hub is greased with honey. Something in the grass keeps trying to eat the hub.',
      'Gnome law: the pinwheel belongs to whoever climbs the pole to fix it. Nobody has climbed it in years.',
    ],
    pivots: { rotor: [0, 2.05, 0.08] },
    parts: [
      { s: 'cyl', d: [0.035, 0.035, 2.0], at: [0, 1.0, 0], c: 'wood', seg: 6 },
      { s: 'ball', d: [0.05], at: [0, 2.05, 0.08], c: 'brass', seg: 6, group: 'rotor' },
      { s: 'box', d: [0.06, 0.26, 0.012], at: [-0.092, 2.142, 0.08], rot: [0, 0, 45], c: 'red', group: 'rotor' },
      { s: 'box', d: [0.06, 0.26, 0.012], at: [-0.092, 1.958, 0.10], rot: [0, 0, 135], c: 'yellow', group: 'rotor' },
      { s: 'box', d: [0.06, 0.26, 0.012], at: [0.092, 1.958, 0.12], rot: [0, 0, 225], c: 'red', group: 'rotor' },
      { s: 'box', d: [0.06, 0.26, 0.012], at: [0.092, 2.142, 0.14], rot: [0, 0, 315], c: 'yellow', group: 'rotor' },
    ],
  },
];
