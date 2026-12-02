// Loading-screen "concept art" pages (L87): small hand-written SVG sketches, drawn in code, no external files.
// Each svg is a 320x200 pencil-on-paper drawing. Later epics may append pages.
export interface LoadingPage {
  title: string;
  caption: string;
  svg: string;
}

const HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="Concept art sketch">';
const PAPER = '<rect width="320" height="200" fill="#f4ead2"/><rect x="6" y="6" width="308" height="188" fill="none" stroke="#b9a77d" stroke-width="1" stroke-dasharray="4 3"/>';
const INK = 'fill="none" stroke="#4a3b2a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const TXT = 'font-family="\'Bradley Hand\',\'Segoe Print\',\'Comic Sans MS\',cursive" font-size="10" fill="#6b4f2d"';

export const LOADING_PAGES: readonly LoadingPage[] = [
  {
    title: 'Turfton at golden hour',
    caption: 'Pot towers, a perfect grid, and one very long shadow.',
    svg: HEAD + PAPER +
      '<rect x="6" y="120" width="308" height="74" fill="#e6d3a0"/>' +
      '<circle cx="256" cy="52" r="22" fill="#f6c453" opacity=".85"/>' +
      '<path d="M20 120 H300" ' + INK + '/>' +
      '<path d="M40 120 V84 H62 V120 M46 84 L51 72 L56 84 M80 120 V60 H108 V120 M84 60 L94 44 L104 60 M130 120 V92 H150 V120 M178 120 V70 H206 V120 M182 70 L192 54 L202 70" ' + INK + '/>' +
      '<path d="M96 124 L50 192 M150 124 L150 192 M205 124 L250 192 M20 150 H300 M20 172 H300" ' + INK + ' opacity=".5"/>' +
      '<text x="14" y="22" ' + TXT + '>TURFTON, 60 paces a block</text>' +
      '<text x="196" y="108" ' + TXT + '>Thorne Tower?</text></svg>',
  },
  {
    title: 'The Fescue Kiln',
    caption: 'Where every gnome gets fired. Newcomers are billed.',
    svg: HEAD + PAPER +
      '<path d="M100 170 V100 Q100 56 160 56 Q220 56 220 100 V170 Z" fill="#d9b48a" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M138 170 V124 Q138 104 160 104 Q182 104 182 124 V170" fill="#6b3a1d" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M150 150 Q160 126 170 150 Q160 160 150 150" fill="#f08a2c"/>' +
      '<rect x="146" y="22" width="28" height="36" ' + INK + '/>' +
      '<path d="M152 14 q-6 -8 2 -12 M164 16 q8 -8 0 -14" ' + INK + ' opacity=".6"/>' +
      '<path d="M90 170 H230 M110 78 H210 M104 92 H216" ' + INK + '/>' +
      '<text x="16" y="30" ' + TXT + '>Kilnworks (invoice follows)</text>' +
      '<text x="232" y="126" ' + TXT + '>Kiln-Debt</text></svg>',
  },
  {
    title: 'A ride-on mower, exploded view',
    caption: 'Clay and iron, bolted and glued. Runs on Black Dew.',
    svg: HEAD + PAPER +
      '<rect x="92" y="98" width="130" height="30" rx="8" fill="#c8402f" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<rect x="120" y="58" width="44" height="26" rx="5" fill="#8a5a2b" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M178 70 L196 52 M190 48 H204" ' + INK + '/>' +
      '<circle cx="110" cy="154" r="20" fill="#3a3a3a" stroke="#4a3b2a" stroke-width="1.6"/><circle cx="110" cy="154" r="7" fill="#c9c9c9"/>' +
      '<circle cx="214" cy="158" r="14" fill="#3a3a3a" stroke="#4a3b2a" stroke-width="1.6"/><circle cx="214" cy="158" r="5" fill="#c9c9c9"/>' +
      '<path d="M146 134 V146 M168 134 V146 M110 134 L110 128" ' + INK + ' stroke-dasharray="3 3"/>' +
      '<rect x="240" y="146" width="48" height="14" rx="3" fill="#9aa3ad" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M222 112 H238 M238 112 L238 146" ' + INK + ' stroke-dasharray="3 3"/>' +
      '<text x="14" y="26" ' + TXT + '>seat (cushion springs)</text>' +
      '<text x="14" y="188" ' + TXT + '>wheels, bolted</text>' +
      '<text x="230" y="178" ' + TXT + '>blade (mind it)</text>' +
      '<text x="206" y="94" ' + TXT + '>Black Dew tank</text></svg>',
  },
  {
    title: 'Know your gnome: hat, beard, coat',
    caption: 'Fired clay. Chips, cracks, never bleeds. The hat is who you are.',
    svg: HEAD + PAPER +
      '<path d="M118 78 L160 14 L202 78 Z" fill="#c8402f" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<ellipse cx="160" cy="82" rx="46" ry="8" fill="#a8321f" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<circle cx="160" cy="100" r="20" fill="#f0c9a0" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<circle cx="152" cy="96" r="2" fill="#4a3b2a"/><circle cx="168" cy="96" r="2" fill="#4a3b2a"/>' +
      '<path d="M140 104 Q160 176 180 104 Q160 118 140 104 Z" fill="#fbfbf6" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M126 150 Q160 126 194 150 V188 H126 Z" fill="#3a6fb0" stroke="#4a3b2a" stroke-width="1.6" opacity=".9"/>' +
      '<path d="M190 120 l8 6 l-6 4 l8 6" ' + INK + '/>' +
      '<text x="16" y="34" ' + TXT + '>HAT = who you are</text>' +
      '<text x="212" y="128" ' + TXT + '>a crack (glue it)</text>' +
      '<text x="14" y="124" ' + TXT + '>beard</text>' +
      '<text x="14" y="172" ' + TXT + '>coat</text></svg>',
  },
  {
    title: 'Loch Moss, with company',
    caption: 'Tessie is nine metres long and has asked to be left alone.',
    svg: HEAD + PAPER +
      '<path d="M20 120 Q60 100 110 118 T210 116 T300 120 V186 H20 Z" fill="#a9d1c6" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M70 150 q10 -5 20 0 M200 160 q10 -5 20 0 M130 176 q10 -5 20 0" ' + INK + ' opacity=".6"/>' +
      '<path d="M120 124 Q160 78 214 124 Z" fill="#5f8a4f" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M146 112 L164 100 L182 112 M156 124 L170 108" ' + INK + ' opacity=".7"/>' +
      '<ellipse cx="226" cy="116" rx="12" ry="9" fill="#7da56a" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<circle cx="231" cy="113" r="1.8" fill="#4a3b2a"/>' +
      '<path d="M24 120 V80 M34 120 V70 M44 120 V84" ' + INK + '/>' +
      '<text x="14" y="26" ' + TXT + '>Loch Moss (do not drain)</text>' +
      '<text x="150" y="70" ' + TXT + '>shell: 5 gnome-lengths</text></svg>',
  },
  {
    title: 'The Anthill Observatory',
    caption: 'A dome on a mound. The ants are the landlords; the rent is sugar.',
    svg: HEAD + PAPER +
      '<path d="M20 186 Q70 150 110 120 L210 120 Q250 150 300 186 Z" fill="#c9a06a" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M128 120 Q128 80 160 80 Q192 80 192 120 Z" fill="#e9e4d4" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M160 80 V120" ' + INK + '/>' +
      '<path d="M166 96 L186 70" ' + INK + ' stroke-width="3"/>' +
      '<path d="M60 168 L100 138 M262 170 L222 138" ' + INK + ' stroke-dasharray="3 3"/>' +
      '<circle cx="64" cy="40" r="2" fill="#6b4f2d"/><circle cx="240" cy="30" r="2" fill="#6b4f2d"/><circle cx="276" cy="60" r="2" fill="#6b4f2d"/>' +
      '<ellipse cx="86" cy="170" rx="6" ry="3.5" fill="#4a3b2a"/><circle cx="94" cy="168" r="2.5" fill="#4a3b2a"/>' +
      '<text x="14" y="22" ' + TXT + '>Anthill Observatory (level, they say)</text>' +
      '<text x="226" y="150" ' + TXT + '>Dean\'s Leap</text>' +
      '<text x="110" y="196" ' + TXT + '>landlord, paid in sugar</text></svg>',
  },
  {
    title: 'Pardonlin, from the rooftops',
    caption: 'Pots on every sill, a queue on every street. Pardon.',
    svg: HEAD + PAPER +
      '<path d="M14 150 H306" ' + INK + '/>' +
      '<path d="M20 150 V116 L44 98 L68 116 V150 M80 150 V104 L104 86 L128 104 V150 M200 150 V112 L222 94 L244 112 V150 M254 150 V122 L274 106 L294 122 V150" fill="#d9b48a" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M146 150 L160 30 L174 150 M152 110 H168 M156 70 H164" ' + INK + '/>' +
      '<path d="M150 60 q-10 10 0 20 M170 80 q10 10 0 20" fill="none" stroke="#5f8a4f" stroke-width="2"/>' +
      '<rect x="30" y="108" width="8" height="8" fill="#c8402f" stroke="#4a3b2a"/><rect x="96" y="96" width="8" height="8" fill="#c8402f" stroke="#4a3b2a"/><rect x="226" y="104" width="8" height="8" fill="#c8402f" stroke="#4a3b2a"/>' +
      '<path d="M14 170 H306" ' + INK + ' opacity=".6"/>' +
      '<circle cx="60" cy="166" r="3" ' + INK + '/><circle cx="76" cy="166" r="3" ' + INK + '/><circle cx="92" cy="166" r="3" ' + INK + '/>' +
      '<text x="14" y="22" ' + TXT + '>PARDONLIN (pardon)</text>' +
      '<text x="176" y="36" ' + TXT + '>Bean Tower: 1 in, 2 out</text>' +
      '<text x="110" y="188" ' + TXT + '>the queue to cross</text></svg>',
  },
  {
    title: 'The Unmown, from a hide',
    caption: 'Read the board before the birds. Please do not count the grass.',
    svg: HEAD + PAPER +
      '<path d="M20 160 V100 M30 160 V84 M42 160 V110 M56 160 V90 M70 160 V104 M240 160 V96 M254 160 V82 M268 160 V108 M284 160 V92 M298 160 V106" ' + INK + ' stroke-width="2.4"/>' +
      '<path d="M10 150 Q80 130 160 142 T310 140" fill="#a9c27a" stroke="#4a3b2a" stroke-width="1.6" opacity=".8"/>' +
      '<ellipse cx="170" cy="124" rx="16" ry="9" fill="#9a7b55" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<circle cx="184" cy="116" r="6" fill="#9a7b55" stroke="#4a3b2a" stroke-width="1.6"/>' +
      '<path d="M190 116 L198 118 M164 132 V142 M174 132 V142" ' + INK + '/>' +
      '<circle cx="186" cy="115" r="1.4" fill="#4a3b2a"/>' +
      '<path d="M120 70 q8 -8 16 0 q8 -8 16 0" ' + INK + '/>' +
      '<rect x="6" y="6" width="308" height="30" fill="#4a3b2a" opacity=".85"/>' +
      '<rect x="6" y="164" width="308" height="30" fill="#4a3b2a" opacity=".85"/>' +
      '<text x="14" y="26" ' + TXT + ' fill="#f4ead2">the slot (feeder out of shot)</text>' +
      '<text x="14" y="184" ' + TXT + ' fill="#f4ead2">The fox was here first. Knock before entering.</text></svg>',
  },
];
