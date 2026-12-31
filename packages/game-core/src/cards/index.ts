import { PACK_10_EXTRA_DECK } from './pack10_extra_deck';
import { PACK_09_EARTH_WATER_WIND } from './pack09_earth_water_wind';
import { PACK_08_LIGHT_FAIRY } from './pack08_light_fairy';
import { PACK_07_MACHINE_FIRE } from './pack07_machine_fire';
import { PACK_06_FIEND_DARK } from './pack06_fiend_dark';
import { PACK_05_WARRIOR } from './pack05_warrior';
import { PACK_04_SPELLCASTER } from './pack04_spellcaster';
import { PACK_03_DRAGON } from './pack03_dragon';
import { PACK_02_STAPLES } from './pack02_staples';
import type { CardDefinition } from '../types';
import { CLASSIC_CARDS } from './classic';

export const STARTER_CARDS: Record<string, CardDefinition> = {
  ...CLASSIC_CARDS,
  ...PACK_02_STAPLES,
  ...PACK_03_DRAGON,
  ...PACK_04_SPELLCASTER,
  ...PACK_05_WARRIOR,
  ...PACK_06_FIEND_DARK,
  ...PACK_07_MACHINE_FIRE,
  ...PACK_08_LIGHT_FAIRY,
  ...PACK_09_EARTH_WATER_WIND,
  ...PACK_10_EXTRA_DECK,
};

export const ALL_CARDS = STARTER_CARDS;
export { CLASSIC_CARDS };
export * from './decks';