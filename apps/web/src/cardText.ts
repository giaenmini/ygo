import type { CardDefinition } from '@card-game/game-core';

export function formatCardEffect(def: CardDefinition): string {
  if (def.monsterEffect) {
    const eff = def.monsterEffect;
    if (eff.type === 'DRAW') return `Triệu hồi: rút ${eff.amount} lá`;
    if (eff.type === 'DAMAGE_OPP') return `Triệu hồi: gây ${eff.amount} sát thương`;
    if (eff.type === 'BUFF_SELF_ATK') return `Triệu hồi: tự +${eff.amount} ATK`;
    if (eff.type === 'DESTROY_OPP_MONSTER') return 'Triệu hồi: phá 1 quái địch';
  }
  if (def.spellEffect) {
    const eff = def.spellEffect;
    if (eff.type === 'DRAW') return `Rút ${eff.amount} lá`;
    if (eff.type === 'DAMAGE_OPP') return `Gây ${eff.amount} sát thương`;
    if (eff.type === 'HEAL_SELF') return `Hồi ${eff.amount} HP`;
    if (eff.type === 'DESTROY_MONSTER') return 'Phá 1 quái địch';
    if (eff.type === 'DESTROY_ALL_MONSTERS') return 'Phá toàn bộ quái trên sân';
    if (eff.type === 'BUFF_ATK') return `+${eff.amount} ATK cho 1 quái của bạn`;
    if (eff.type === 'REVIVE_STRONGEST') return 'Hồi sinh quái mạnh nhất từ mộ';
  }
  return 'Quái thường';
}

export function formatWinReason(reason: string | null): string {
  if (reason === 'HP_ZERO') return 'Hết điểm gốc (HP = 0)';
  if (reason === 'DECK_OUT') return 'Hết bài để rút';
  if (reason === 'DISCONNECT') return 'Đối thủ mất kết nối quá giờ';
  if (reason === 'TURN_LIMIT') return 'Hết giới hạn lượt';
  if (reason === 'DOUBLE_KO') return 'Hạ gục kép';
  return reason ?? 'Kết thúc trận';
}