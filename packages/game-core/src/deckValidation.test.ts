import { describe, expect, it } from 'vitest';
import {
  AGGRO_DECK_IDS,
  AGGRO_EXTRA_DECK_IDS,
  CONTROL_DECK_IDS,
  CONTROL_EXTRA_DECK_IDS,
  DEFAULT_DECK_IDS,
  DEFAULT_EXTRA_DECK_IDS,
} from './cards';
import { MAX_CARD_COPIES, validateDeckLists } from './deckValidation';
import { MAX_DECK_SIZE, MAX_EXTRA_DECK_SIZE, MIN_DECK_SIZE } from './reducer';

const EXTRA_POOL = [
  'twin_magicians',
  'skull_raider',
  'forest_guardian',
  'black_skull_dragon',
  'twin_headed_dragon',
  'rune_breaker',
  'spring_sprite',
  'sword_breaker',
  'stone_knight',
  'azure_stone_dragon',
  'red_dragon_archfiend',
];

const MAIN_POOL = [
  'celtic_guardian',
  'kuriboh_guard',
  'white_stone',
  'vorse_raider',
  'dark_magician_girl',
  'summoned_skull',
  'dark_magician',
  'blue_eyes',
  'alexandrite_dragon',
  'gemini_elf',
  'luster_dragon',
  'blade_knight',
  'solar_flare_dragon',
  'tune_warrior',
  'frostosaurus',
  'red_eyes',
  'buster_blader',
  'mystical_elf',
  'flamvell_guard',
  'dekoichi',
];

function validMain(size = MIN_DECK_SIZE): string[] {
  return Array.from({ length: size }, (_, i) => MAIN_POOL[i % MAIN_POOL.length]);
}

describe('validateDeckLists', () => {
  it('accepts all three preset decks', () => {
    expect(validateDeckLists({ mainIds: DEFAULT_DECK_IDS, extraIds: DEFAULT_EXTRA_DECK_IDS }).ok).toBe(true);
    expect(validateDeckLists({ mainIds: AGGRO_DECK_IDS, extraIds: AGGRO_EXTRA_DECK_IDS }).ok).toBe(true);
    expect(validateDeckLists({ mainIds: CONTROL_DECK_IDS, extraIds: CONTROL_EXTRA_DECK_IDS }).ok).toBe(true);
  });

  it('enforces main and extra deck size bounds', () => {
    expect(validateDeckLists({ mainIds: validMain(MIN_DECK_SIZE - 1), extraIds: [] }).ok).toBe(false);
    expect(validateDeckLists({ mainIds: validMain(MAX_DECK_SIZE + 1), extraIds: [] }).ok).toBe(false);
    const tooManyExtra = Array.from(
      { length: MAX_EXTRA_DECK_SIZE + 1 },
      (_, i) => EXTRA_POOL[i % EXTRA_POOL.length]
    );
    expect(validateDeckLists({ mainIds: validMain(), extraIds: tooManyExtra }).ok).toBe(false);
  });

  it('rejects unknown ids, misplaced cards, copy overflow and invalid name', () => {
    const unknown = [...validMain(MIN_DECK_SIZE - 1), 'fake_card'];
    expect(validateDeckLists({ mainIds: unknown, extraIds: [] }).ok).toBe(false);

    const extraInMain = [...validMain(MIN_DECK_SIZE - 1), 'twin_magicians'];
    expect(validateDeckLists({ mainIds: extraInMain, extraIds: [] }).ok).toBe(false);

    expect(validateDeckLists({ mainIds: validMain(), extraIds: ['blue_eyes'] }).ok).toBe(false);

    const overflow = [
      ...Array<string>(MAX_CARD_COPIES + 1).fill('celtic_guardian'),
      ...validMain(MIN_DECK_SIZE - MAX_CARD_COPIES - 1),
    ];
    expect(validateDeckLists({ mainIds: overflow, extraIds: [] }).ok).toBe(false);

    expect(validateDeckLists({ name: '   ', mainIds: validMain(), extraIds: [] }).ok).toBe(false);
    expect(validateDeckLists({ name: 'a'.repeat(33), mainIds: validMain(), extraIds: [] }).ok).toBe(false);
  });
});
