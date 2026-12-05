// W4-17 brand table: the shop, fuel and food brands that get a sign-builder logo. Pure data (no three.js, no DOM).
// Names come from docs/lore (existing entries, plus six new ones listed in docs/roadmaps/gta-world-fill/wave4/w4-17/audit.md).
// Theme values are real @lawn/signs names (shapes, PALETTES, borders, fonts); the rest of the logo comes from the seed.
import type { Brand } from './types';

export const BRANDS: readonly Brand[] = [
  // ---- Food ----
  {
    id: 'route-south-acorn-diner', name: 'The Route South Acorn Diner', kind: 'food', place: 'outer',
    tagline: 'Open Till The Acorns Run Out',
    palette: { primary: '#8a4b1f', secondary: '#f3e2b3', ink: '#fff6e3' }, seed: 1701,
    theme: { shape: 'enamel', palette: 'tomato', border: 'rivets', font: 'slab' },
  },
  {
    id: 'the-dry-spoon', name: 'The Dry Spoon', kind: 'food', place: 'outer',
    tagline: 'Soup, Eventually',
    palette: { primary: '#d8a62a', secondary: '#7a4a12', ink: '#2b2110' }, seed: 1702,
    theme: { shape: 'board', palette: 'mustard', border: 'thick', font: 'serif' },
  },
  {
    id: 'hat-trick-burgers', name: 'Hat-Trick Burgers', kind: 'food', place: 'town',
    tagline: 'Brim-Full Since Breakfast',
    palette: { primary: '#e8641b', secondary: '#fff1d6', ink: '#2a1408' }, seed: 1703,
    theme: { shape: 'awning', border: 'scallop', font: 'display' },
  },
  // ---- Bakery, cafes ----
  {
    id: 'chirp-and-crumb', name: 'Chirp & Crumb', kind: 'bakery', place: 'any',
    tagline: 'Baked Since 4 AM. Hard Enough To Patch A Wall.',
    palette: { primary: '#f48fb1', secondary: '#fff3e0', ink: '#4a1a2c' }, seed: 1704,
    theme: { shape: 'hanging', border: 'scallop', font: 'script' },
  },
  {
    id: 'cafe-pardon', name: 'Café Pardon', kind: 'cafe', place: 'town',
    tagline: 'Ready On Tuesday',
    palette: { primary: '#f3ead2', secondary: '#b3322c', ink: '#2a2420' }, seed: 1705,
    theme: { shape: 'plaque', palette: 'parchment', border: 'double', font: 'serif' },
  },
  {
    id: 'grounds-keeper-coffee', name: 'Grounds Keeper Coffee', kind: 'cafe', place: 'town',
    tagline: 'Keep Your Grounds',
    palette: { primary: '#4b2e1e', secondary: '#f1e3c8', ink: '#fff2dc' }, seed: 1706,
    theme: { shape: 'neon', palette: 'chalk', border: 'thin', font: 'sans' },
  },
  // ---- Drinks ----
  {
    id: 'acorn-cola', name: 'Acorn-Cola', kind: 'drink', place: 'any',
    tagline: 'Crack A Smile (Not Your Hat)',
    palette: { primary: '#c62828', secondary: '#fafafa', ink: '#ffffff' }, seed: 1707,
    theme: { shape: 'enamel', palette: 'tomato', border: 'thick', font: 'display' },
  },
  {
    id: 'dandelion-fizz', name: 'Dandelion Fizz', kind: 'drink', place: 'any',
    tagline: '110% Daily Value Of Pollen',
    palette: { primary: '#f7e61c', secondary: '#245c1b', ink: '#1c3d12' }, seed: 1708,
    theme: { shape: 'banner', border: 'dashed', font: 'condensed' },
  },
  // ---- Fuel (gnomes say dew, never petrol) ----
  {
    id: 'black-dew', name: 'Black Dew™', kind: 'fuel', place: 'town',
    tagline: '87 Octane. 100% Unlicensed.',
    palette: { primary: '#d98218', secondary: '#dce2e8', ink: '#15110b' }, seed: 1709,
    theme: { shape: 'poletop', palette: 'slate', border: 'rivets', font: 'condensed' },
  },
  {
    id: 'sprig-and-dew', name: 'Sprig & Dew', kind: 'fuel', place: 'town',
    tagline: 'Fill Up. Smell Better.',
    palette: { primary: '#1f6b3a', secondary: '#f4f7ef', ink: '#ffffff' }, seed: 1710,
    theme: { shape: 'poletop', palette: 'forest', border: 'thick', font: 'sans' },
  },
  {
    id: 'dustpan-dew-stop', name: 'Dustpan Dew Stop', kind: 'fuel', place: 'outer',
    tagline: 'Last Dew Before The Dust',
    palette: { primary: '#b5342a', secondary: '#e9d6a6', ink: '#fff4dc' }, seed: 1711,
    theme: { shape: 'poletop', palette: 'tomato', border: 'rivets', font: 'slab' },
  },
  {
    id: 'ratchets-mower-and-dew', name: "Ratchet's Mower and Dew", kind: 'fuel', place: 'outer',
    tagline: 'Mowers Mended. Dew Poured.',
    palette: { primary: '#37474f', secondary: '#ffb300', ink: '#fff8e1' }, seed: 1712,
    theme: { shape: 'board', palette: 'slate', border: 'thick', font: 'slab' },
  },
  // ---- Shops ----
  {
    id: 'poultice-and-pestle', name: 'Poultice & Pestle', kind: 'pharmacy', place: 'town',
    tagline: 'Mended While You Wait',
    palette: { primary: '#2f7d5b', secondary: '#f4f4ef', ink: '#ffffff' }, seed: 1713,
    theme: { shape: 'hanging', palette: 'enamel-white', border: 'double', font: 'serif' },
  },
  {
    id: 'first-kiln-bank', name: 'First Kiln Bank', kind: 'bank', place: 'town',
    tagline: 'Your Debt Is Safe With Us',
    palette: { primary: '#7a1f2b', secondary: '#d9b44a', ink: '#f6e7b0' }, seed: 1714,
    theme: { shape: 'plaque', palette: 'claret', border: 'double', font: 'serif' },
  },
  {
    id: 'spoke-and-spade', name: 'Spoke & Spade Cycles', kind: 'bikes', place: 'town',
    tagline: 'Ride It. Dig It.',
    palette: { primary: '#00796b', secondary: '#ffe082', ink: '#ffffff' }, seed: 1715,
    theme: { shape: 'banner', palette: 'mint', border: 'thin', font: 'condensed' },
  },
  {
    id: 'twines-general', name: "Twine's General", kind: 'hardware', place: 'outer',
    tagline: 'String, Nails, Sundries',
    palette: { primary: '#b3956b', secondary: '#3a2c18', ink: '#2a1e0e' }, seed: 1716,
    theme: { shape: 'board', palette: 'brass', border: 'thick', font: 'slab' },
  },
  {
    id: 'pay-n-glaze', name: "Pay 'n' Glaze", kind: 'hardware', place: 'town',
    tagline: 'New Coat. Who Dis?',
    palette: { primary: '#ff3b9a', secondary: '#e0e6ed', ink: '#1a0a14' }, seed: 1717,
    theme: { shape: 'neon', palette: 'plum', border: 'thin', font: 'display' },
  },
  {
    id: 'ammu-gnation', name: 'Ammu-Gnation', kind: 'guns', place: 'town',
    tagline: 'The Gun Is Free. The Shiny Bits Are Not.',
    palette: { primary: '#4b5d2a', secondary: '#ff7a1a', ink: '#fff3e0' }, seed: 1718,
    theme: { shape: 'enamel', palette: 'forest', border: 'rivets', font: 'condensed' },
  },
];

const BY_ID = new Map<string, Brand>(BRANDS.map((b) => [b.id, b]));

/** The brand with this id, or undefined. */
export function brandById(id: string): Brand | undefined {
  return BY_ID.get(id);
}
