import { STARTER_CARDS } from './cards';
import { MAX_DECK_SIZE, MAX_EXTRA_DECK_SIZE, MIN_DECK_SIZE } from './reducer';
import type { CardDefinition } from './types';

export const MAX_CARD_COPIES = 3;

const EXTRA_FRAMES = new Set<string>(['FUSION', 'XYZ', 'SYNCHRO', 'LINK']);

export function isExtraDeckDefinition(def: CardDefinition): boolean {
  return def.kind === 'MONSTER' && EXTRA_FRAMES.has(def.monsterFrame ?? '');
}

export function getMaxCopiesForCard(def: CardDefinition): number {
  switch (def.limit) {
    case 'FORBIDDEN':
      return 0;
    case 'LIMITED':
      return 1;
    case 'SEMI':
      return 2;
    default:
      return MAX_CARD_COPIES;
  }
}

export interface DeckValidationInput {
  name?: string;
  mainIds: readonly string[];
  extraIds: readonly string[];
}

export interface DeckValidationResult {
  ok: boolean;
  errors: string[];
}

export function validateDeckLists(input: DeckValidationInput): DeckValidationResult {
  const errors: string[] = [];

  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (trimmed.length < 1 || trimmed.length > 32) {
      errors.push('Tên bộ bài phải từ 1 đến 32 ký tự.');
    }
  }

  if (input.mainIds.length < MIN_DECK_SIZE || input.mainIds.length > MAX_DECK_SIZE) {
    errors.push(
      `Main Deck phải từ ${MIN_DECK_SIZE} đến ${MAX_DECK_SIZE} lá (hiện có ${input.mainIds.length}).`
    );
  }

  if (input.extraIds.length > MAX_EXTRA_DECK_SIZE) {
    errors.push(
      `Extra Deck tối đa ${MAX_EXTRA_DECK_SIZE} lá (hiện có ${input.extraIds.length}).`
    );
  }

  const copyCounts = new Map<string, number>();

  for (const id of input.mainIds) {
    const def = STARTER_CARDS[id];
    if (!def) {
      errors.push(`Không tìm thấy lá trong kho: ${id}.`);
      continue;
    }
    if (isExtraDeckDefinition(def)) {
      errors.push(`Lá Extra không được nằm trong Main Deck: ${def.name}.`);
    }
    copyCounts.set(id, (copyCounts.get(id) ?? 0) + 1);
  }

  for (const id of input.extraIds) {
    const def = STARTER_CARDS[id];
    if (!def) {
      errors.push(`Không tìm thấy lá trong kho: ${id}.`);
      continue;
    }
    if (!isExtraDeckDefinition(def)) {
      errors.push(`Chỉ quái Extra mới được vào Extra Deck: ${def.name}.`);
    }
    copyCounts.set(id, (copyCounts.get(id) ?? 0) + 1);
  }

  for (const [id, count] of copyCounts.entries()) {
    const def = STARTER_CARDS[id];
    const name = def?.name ?? id;
    const limit = def ? getMaxCopiesForCard(def) : MAX_CARD_COPIES;
    if (limit === 0) {
      errors.push(`${name} đang bị cấm (Forbidden).`);
    } else if (count > limit) {
      if (limit === MAX_CARD_COPIES) {
        errors.push(`${name} vượt quá ${MAX_CARD_COPIES} bản sao (${count}).`);
      } else {
        errors.push(`${name} chỉ được phép tối đa ${limit} bản sao (${count}).`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
