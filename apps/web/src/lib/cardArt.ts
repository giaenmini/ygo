import { KNOWN_CARD_ART } from './knownCardArt';

const envBase = import.meta.env.VITE_ASSET_BASE_URL as string | undefined;
const ASSET_BASE = (envBase ?? '/cards').replace(/\/+$/, '');
export const PLACEHOLDER_CARD_ART = '/cards/_placeholder.svg';

export function hasCardArt(cardId: string): boolean {
  return KNOWN_CARD_ART.has(cardId);
}

export function getCardArtUrl(cardId: string): string {
  if (!envBase && !KNOWN_CARD_ART.has(cardId)) {
    return PLACEHOLDER_CARD_ART;
  }
  return `${ASSET_BASE}/${cardId}.webp`;
}