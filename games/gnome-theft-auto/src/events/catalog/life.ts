// Scripted townsgnome street life: sweepers, scenes, snatches, pranks. Most in the city, a few elsewhere.
import type { EventDef } from '../types';
import { LIFE_CITY_A } from './life-a';
import { LIFE_CITY_B } from './life-b';
import { LIFE_OUTSIDE } from './life-c';
import { LIFE_GLEN } from './life-glen';

export const LIFE_EVENTS: readonly EventDef[] = [...LIFE_CITY_A, ...LIFE_CITY_B, ...LIFE_OUTSIDE, ...LIFE_GLEN];
