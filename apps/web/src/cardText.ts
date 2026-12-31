import { STARTER_CARDS, formatCardEffectText } from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';

export function formatCardEffect(def: CardDefinition): string {
  return formatCardEffectText(def, STARTER_CARDS);
}

export function formatWinReason(reason: string | null): string {
  if (reason === 'HP_ZERO') return 'Hết điểm gốc (LP = 0)';
  if (reason === 'DECK_OUT') return 'Hết bài để rút';
  if (reason === 'DISCONNECT') return 'Đối thủ mất kết nối quá giờ';
  if (reason === 'TURN_LIMIT') return 'Hết giới hạn lượt';
  if (reason === 'DOUBLE_KO') return 'Hạ gục kép';
  return reason ?? 'Kết thúc trận';
}