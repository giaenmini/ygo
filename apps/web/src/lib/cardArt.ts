const rawBase = (import.meta.env.VITE_ASSET_BASE_URL as string | undefined) ?? '/cards';
const ASSET_BASE = rawBase.replace(/\/+$/, '');

export function getCardArtUrl(cardId: string): string {
  return `${ASSET_BASE}/${cardId}.webp`;
}