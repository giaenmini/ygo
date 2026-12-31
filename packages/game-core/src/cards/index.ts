import type { CardDefinition } from '../types';
import { CLASSIC_CARDS } from './classic';

export const STARTER_CARDS: Record<string, CardDefinition> = {
  ...CLASSIC_CARDS,
};

export const ALL_CARDS = STARTER_CARDS;
export { CLASSIC_CARDS };
export * from './decks';