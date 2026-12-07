// Vignette texts and the beats that read them (E9.4).
import type { PlacedSite, SitePack } from '../game/types';
import type { Beat } from './scriptTypes';
import { siteLayout } from './layout';

/** Found notes by vignette pool id; entry i is the note for prefab `${pool}-${i + 1}`. */
export const VIGNETTE_TEXT: Record<string, { title: string; body: string }[]> = {
  'gz3-glasshouse-vignettes': [
    { title: 'Tally on a tomato crate', body: 'Eleven tomatoes counted, nine left. I did not eat two. The barrow tipped by itself, I saw it. If you find the other two, they are the ones with bites in them. The Hatless do not bite fruit. Think about that.' },
    { title: 'Boot, one, left', body: 'Found the boot here by the glass. No gnome in it. No gnome near it either. Whoever walked out left the laces tied. I have decided he went somewhere warm and did not need it. Do not check inside.' },
    { title: 'Pane count', body: 'Three hundred and twelve panes by my count, one cracked, and I cracked it. Sorry. It was a stone meant for a goblin. Whoever holds this place, please tell the Fencelands it was an accident. Bad luck is bad enough.' },
    { title: 'Night watch, bedroll', body: 'Slept by the lantern. At dusk they come and press their faces to the glass, gently, like children at a bakery. By midnight there were forty. They do not knock. Keep the lantern lit and keep your hat on.' },
  ],
  'gz3-shed-vignettes': [
    { title: 'Nails, by the sack', body: 'Eight sacks of nails, all counted, and I took none. Tall nails are the length of my arm. If the gap under the door is too tight, the nails will not fit through either. I am a patient gnome. I will wait for the next winter.' },
    { title: 'Spade, planted', body: 'I stuck the spade here to mark the way out. The back of the shed is a long walk past the wire. If you see my spade, you are going the right way. If you do not see it, you are going the wrong way, and so was I.' },
    { title: 'Stool and lantern', body: 'Sat on the stool and ate my supper. Nothing came by, which is rare. Whoever holds the Shed gets good tools by spring, they say. I left the lantern for the next gnome. It has oil for one night, perhaps two.' },
    { title: 'Toolbox, scattered', body: 'The box fell open before I touched it. Spanners, a hammer, a small saw with all its teeth. A goblin was here first and took the good file. He left the rest, the way goblins do when they are in a hurry and ashamed.' },
  ],
  'gz3-kiln-vignettes': [
    { title: 'Pot, with a note', body: 'This pot is warm though nobody feeds the fire. My grandmother said one is fired for one life more than the others. I have counted my own lives, and I cannot tell. Keep the pot. It is a good pot. It will keep soup hot.' },
    { title: 'Ring of little ones', body: 'Twelve small clay figures stand in a ring, all facing in. I did not move them. The goblins will not come near, they say these are the cracked ones. I think they are only waiting to be asked. I did not ask.' },
    { title: 'Saggar, cracked', body: 'The saggar split in the firing. A fine hair crack, from top to base. Gnomes with a crack in them go grey sooner, so the old potters said, and they put the cracked ones at the back. I am putting this one where it can see the door.' },
    { title: 'Small shrine of pots', body: 'Whoever holds the Kiln gets more births, and a place to wake after a fall. Someone stacks pots here every spring and says nothing. I left a thimble of oil. It seemed polite. The kiln was warm at the door.' },
  ],
  'gz3-grey-garden-vignettes': [
    { title: 'Burnt bundle, ring', body: 'We burned sourgrass here in a ring and sat inside it all night. They stood around us, a good twenty, and turned aside at dawn. Smell like a lemon in a shed. Worst night of my life, and the one I remember best.' },
    { title: 'Camp, torch still lit', body: 'The torch was still burning when I came, with the bedroll cold. Whoever it was, they planted sourgrass round their camp, a good thick ring, and were still taken. So it is not the Hatless you need to fear here. It is other gnomes.' },
    { title: 'Drying rack', body: 'Seven bundles on the rack, and the boiling pot is empty. Sourdraught stops the moss in you for a night, maybe two, and leaves you weak as a wet sock. It does not cure anything. Whoever sells it as a cure is lying.' },
    { title: 'Boot on a stake', body: 'A boot on a stake, to say a gnome was here and walked off. The moss ring never grows in the bed, and the Hatless will not go in. So the only thing that comes here to hurt you wears a hat. Mind your own.' },
  ],
};

/** Note beats (a `use` trigger at each vignette slot of siteLayout, effect `note`), once: false. */
export function vignetteBeats(site: PlacedSite, pack: SitePack): Beat[] {
  const beats: Beat[] = [];
  for (const slot of siteLayout(site, pack).vignettes) {
    const t = VIGNETTE_TEXT[slot.pool]?.[slot.index - 1];
    if (!t) continue;
    beats.push({
      id: `note-${slot.pool}-${slot.index}`,
      once: false,
      cooldownS: 1,
      when: [{ kind: 'use', area: { dx: slot.dx, dy: slot.dy, r: 2.5 }, label: 'Read the note' }],
      then: [{ do: 'note', title: t.title, body: t.body }, { do: 'rumour', quality: 0.15 }],
    });
  }
  return beats;
}
