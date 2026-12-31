import { PACK_03_DRAGON } from './pack03_dragon';
import { PACK_02_STAPLES } from './pack02_staples';
import type { CardDefinition } from '../types';
import { CLASSIC_CARDS } from './classic';

export const STARTER_CARDS: Record<string, CardDefinition> = {
  ...CLASSIC_CARDS,
  ...PACK_02_STAPLES,
  ...PACK_03_DRAGON,
};

export const ALL_CARDS = STARTER_CARDS;
export { CLASSIC_CARDS };
export * from './decks';