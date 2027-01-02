import {
  MAX_CARD_COPIES,
  MAX_DECK_SIZE,
  MAX_EXTRA_DECK_SIZE,
  MIN_DECK_SIZE,
  STARTER_CARDS,
  isExtraDeckDefinition,
  validateDeckLists,
} from '@card-game/game-core';
import type { CustomDeckPayload } from '@card-game/protocol';

export interface CustomDeck {
  id: string;
  name: string;
  aceId: string;
  mainIds: string[];
  extraIds: string[];
  updatedAt: number;
}

export const CUSTOM_DECKS_STORAGE_KEY = 'yugi_h5_custom_decks_v1';
const ACTIVE_CUSTOM_STORAGE_KEY = 'yugi_h5_active_custom_deck_v1';
export const MAX_CUSTOM_DECKS = 12;
export const HARD_MAX_CUSTOM_DECKS = MAX_CUSTOM_DECKS + 6;

export function pickAceCardId(mainIds: readonly string[], extraIds: readonly string[] = []): string {
  let bestId = '';
  let bestAtk = -1;
  for (const id of [...mainIds, ...extraIds]) {
    const def = STARTER_CARDS[id];
    if (!def || def.kind !== 'MONSTER') continue;
    const atk = def.attack ?? 0;
    if (atk > bestAtk) {
      bestAtk = atk;
      bestId = id;
    }
  }
  if (bestId) return bestId;
  for (const id of [...mainIds, ...extraIds]) {
    if (STARTER_CARDS[id]) return id;
  }
  return 'blue_eyes';
}

export function resolveCustomAceId(deck: CustomDeck): string {
  if (
    deck.aceId &&
    STARTER_CARDS[deck.aceId] &&
    (deck.mainIds.includes(deck.aceId) || deck.extraIds.includes(deck.aceId))
  ) {
    return deck.aceId;
  }
  return pickAceCardId(deck.mainIds, deck.extraIds);
}

export function toCustomDeckPayload(deck: CustomDeck): CustomDeckPayload {
  return {
    name: deck.name.trim().slice(0, 32),
    mainIds: [...deck.mainIds],
    extraIds: [...deck.extraIds],
  };
}

export function isPlayableCustomDeck(deck: CustomDeck): boolean {
  return validateDeckLists({
    name: deck.name,
    mainIds: deck.mainIds,
    extraIds: deck.extraIds,
  }).ok;
}

function makeDeckId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12);
  }
  return `dk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createCustomDeck(
  name: string,
  mainIds: readonly string[],
  extraIds: readonly string[],
  aceId?: string,
  existingId?: string
): CustomDeck {
  const cleanMain = [...mainIds];
  const cleanExtra = [...extraIds];
  const resolvedAce =
    aceId && STARTER_CARDS[aceId] && (cleanMain.includes(aceId) || cleanExtra.includes(aceId))
      ? aceId
      : pickAceCardId(cleanMain, cleanExtra);
  return {
    id: existingId && existingId.trim().length > 0 ? existingId : makeDeckId(),
    name: name.trim().slice(0, 32),
    aceId: resolvedAce,
    mainIds: cleanMain,
    extraIds: cleanExtra,
    updatedAt: Date.now(),
  };
}

export function readCustomDecks(): CustomDeck[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CustomDeck[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<CustomDeck>;
      if (
        typeof obj.id !== 'string' ||
        !obj.id.trim() ||
        typeof obj.name !== 'string' ||
        !Array.isArray(obj.mainIds) ||
        !Array.isArray(obj.extraIds)
      ) {
        continue;
      }
      const mainIds = obj.mainIds.filter((id): id is string => typeof id === 'string');
      const extraIds = obj.extraIds.filter((id): id is string => typeof id === 'string');
      const aceId =
        typeof obj.aceId === 'string' && STARTER_CARDS[obj.aceId]
          ? obj.aceId
          : pickAceCardId(mainIds, extraIds);
      out.push({
        id: obj.id,
        name: obj.name.trim().slice(0, 32) || 'Custom Deck',
        aceId,
        mainIds,
        extraIds,
        updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
      });
    }
    return out.slice(0, HARD_MAX_CUSTOM_DECKS);
  } catch {
    return [];
  }
}

export function saveCustomDecks(decks: CustomDeck[]): void {
  try {
    localStorage.setItem(CUSTOM_DECKS_STORAGE_KEY, JSON.stringify(decks.slice(0, HARD_MAX_CUSTOM_DECKS)));
  } catch {
    return;
  }
}

export function readActiveCustomDeckId(): string | null {
  try {
    const saved = sessionStorage.getItem(ACTIVE_CUSTOM_STORAGE_KEY);
    return saved && saved.trim().length > 0 ? saved : null;
  } catch {
    return null;
  }
}

export function saveActiveCustomDeckId(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(ACTIVE_CUSTOM_STORAGE_KEY, id);
    else sessionStorage.removeItem(ACTIVE_CUSTOM_STORAGE_KEY);
  } catch {
    return;
  }
}

export function countDeckCopies(
  mainIds: readonly string[],
  extraIds: readonly string[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of mainIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const id of extraIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

export function canAddCardToDeck(
  cardId: string,
  mainIds: readonly string[],
  extraIds: readonly string[]
): { ok: boolean; reason?: string } {
  const def = STARTER_CARDS[cardId];
  if (!def) return { ok: false, reason: 'Không tìm thấy lá bài' };
  const counts = countDeckCopies(mainIds, extraIds);
  if ((counts.get(cardId) ?? 0) >= MAX_CARD_COPIES) {
    return { ok: false, reason: `Tối đa ${MAX_CARD_COPIES} bản` };
  }
  if (isExtraDeckDefinition(def)) {
    if (extraIds.length >= MAX_EXTRA_DECK_SIZE) {
      return { ok: false, reason: `Extra đầy (${MAX_EXTRA_DECK_SIZE})` };
    }
    return { ok: true };
  }
  if (mainIds.length >= MAX_DECK_SIZE) {
    return { ok: false, reason: `Main đầy (${MAX_DECK_SIZE})` };
  }
  return { ok: true };
}

export { MAX_CARD_COPIES, MAX_DECK_SIZE, MAX_EXTRA_DECK_SIZE, MIN_DECK_SIZE, isExtraDeckDefinition };
