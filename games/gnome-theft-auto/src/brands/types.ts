// W4-17 brand iconography: the brand table's types. Pure data (no three.js, no DOM) so tests and tools can import it.
// Not to be confused with src/worldBuild/brands.ts (the Turfton mower/billboard brands): this folder is the shop/fuel/food brands
// with a sign-builder logo each. Import files in this folder by name (./brands/table), never './brands'.

export type BrandKind = 'food' | 'drink' | 'fuel' | 'pharmacy' | 'bank' | 'bikes' | 'hardware' | 'guns' | 'bakery' | 'cafe';

/** Where a brand suits: 'town' (inner districts), 'outer' (roadside, outer regions), 'any'. */
export type BrandPlace = 'town' | 'outer' | 'any';

export interface BrandPalette {
  /** CSS hex strings, e.g. '#c8102e'. */
  readonly primary: string;
  readonly secondary: string;
  readonly ink: string;
}

export interface Brand {
  /** kebab-case, unique. */
  readonly id: string;
  /** Display name, from the lore (docs/lore). */
  readonly name: string;
  readonly kind: BrandKind;
  readonly place: BrandPlace;
  /** Short strapline for the logo's lower line, optional. */
  readonly tagline?: string;
  readonly palette: BrandPalette;
  /** Fixed seed for the logo: the same logo every time. */
  readonly seed: number;
  /** The `@lawn/signs` theme fields to fix (shape, palette name, border, font); the rest comes from the seed. */
  readonly theme?: { shape?: string; palette?: string; border?: string; font?: string };
}

/** A placed sign: a brand's logo at a world position. */
export interface BrandSignPlacement {
  readonly brand: string;
  /** District or region name the sign counts against (rule: a brand at most 3 times per district). */
  readonly district: string;
  readonly x: number;
  readonly z: number;
  /** Height of the top of the sign above ground, metres. */
  readonly height: number;
  /** 'wall' (shop front), 'pole' (roadside pylon) or 'roof'. */
  readonly mount: 'wall' | 'pole' | 'roof';
  /** For pole/roof signs: the road it faces and the distance to its centre line in metres. */
  readonly road?: { readonly id: string; readonly dist: number };
}
