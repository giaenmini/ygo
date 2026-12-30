import {
  AGGRO_DECK_IDS,
  AGGRO_EXTRA_DECK_IDS,
  CONTROL_DECK_IDS,
  CONTROL_EXTRA_DECK_IDS,
  DEFAULT_DECK_IDS,
  DEFAULT_EXTRA_DECK_IDS,
  STARTER_CARDS,
} from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';

export interface HomeDeckInfo {
  id: DeckPreset;
  name: string;
  tag: string;
  aceId: string;
  summary: string;
  accentNote: string;
  mainIds: string[];
  extraIds: string[];
}

export interface GroupedCard {
  definition: CardDefinition;
  count: number;
}

export const HOME_DECKS: readonly HomeDeckInfo[] = [
  {
    id: 'DEFAULT',
    name: 'Cân bằng',
    tag: 'BALANCED',
    aceId: 'blue_eyes',
    summary: 'Lối đánh đa dụng, đủ Fusion, Xyz và Synchro cùng Yami và Mirror Force.',
    accentNote: 'Yami · Mirror Force · Blue-Eyes',
    mainIds: DEFAULT_DECK_IDS,
    extraIds: DEFAULT_EXTRA_DECK_IDS,
  },
  {
    id: 'AGGRO',
    name: 'Tấn công',
    tag: 'AGGRO',
    aceId: 'red_eyes',
    summary: 'Quái cấp 4 công cao đè áp sân sớm, kết liễu bằng Molten Destruction và Rồng.',
    accentNote: 'Molten Destruction · Red-Eyes · B. Skull',
    mainIds: AGGRO_DECK_IDS,
    extraIds: AGGRO_EXTRA_DECK_IDS,
  },
  {
    id: 'CONTROL',
    name: 'Kiểm soát',
    tag: 'CONTROL',
    aceId: 'magician_of_black_chaos',
    summary: 'Phòng thủ chắc, bẫy dọn bàn dày và phản công bằng Monarch cùng phép hủy quái.',
    accentNote: 'Bottomless · Drowning · Monarch',
    mainIds: CONTROL_DECK_IDS,
    extraIds: CONTROL_EXTRA_DECK_IDS,
  },
];

export function getDeckInfo(deckId: DeckPreset): HomeDeckInfo {
  return HOME_DECKS.find((d) => d.id === deckId) ?? HOME_DECKS[0];
}

export function getCardArtSrc(cardId: string): string {
  return `/cards/${cardId}.webp`;
}

export function groupCardIds(ids: string[]): GroupedCard[] {
  const counts = new Map<string, number>();
  for (const id of ids) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const list: GroupedCard[] = [];
  for (const [id, count] of counts.entries()) {
    const definition = STARTER_CARDS[id];
    if (definition) list.push({ definition, count });
  }
  return list.sort((a, b) => {
    const rank = (d: CardDefinition) => {
      if (d.kind === 'MONSTER') return 0;
      if (d.kind === 'SPELL') return 1;
      return 2;
    };
    const diff = rank(a.definition) - rank(b.definition);
    if (diff !== 0) return diff;
    return a.definition.name.localeCompare(b.definition.name);
  });
}

export function getAllCardsSorted(): CardDefinition[] {
  return Object.values(STARTER_CARDS).sort((a, b) => {
    const order = (d: CardDefinition) => {
      if (d.kind === 'MONSTER') {
        if (d.monsterFrame === 'FUSION') return 2;
        if (d.monsterFrame === 'XYZ') return 3;
        if (d.monsterFrame === 'SYNCHRO') return 4;
        if (d.monsterFrame === 'EFFECT') return 1;
        return 0;
      }
      if (d.kind === 'SPELL') return 5;
      return 6;
    };
    const diff = order(a) - order(b);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function getCardFrameKey(def: CardDefinition): string {
  if (def.kind === 'MONSTER') return (def.monsterFrame ?? 'NORMAL').toLowerCase();
  if (def.kind === 'SPELL') return def.spellKind === 'FIELD' ? 'field' : 'spell';
  return 'trap';
}

export function getCardFrameLabel(def: CardDefinition): string {
  if (def.kind === 'MONSTER') {
    const isTuner = 'isTuner' in def && Boolean(def.isTuner);
    switch (def.monsterFrame) {
      case 'NORMAL':
        return isTuner ? 'Quái thường · Tuner' : 'Quái thường';
      case 'EFFECT':
        return isTuner ? 'Quái hiệu ứng · Tuner' : 'Quái hiệu ứng';
      case 'FUSION':
        return 'Quái Dung Hợp (Fusion)';
      case 'XYZ':
        return 'Quái Xyz';
      case 'SYNCHRO':
        return 'Quái Đồng Bộ (Synchro)';
    }
  }
  if (def.kind === 'SPELL') {
    return def.spellKind === 'FIELD' ? 'Phép Sân (Field)' : 'Phép Thường';
  }
  return def.trapTrigger === 'ON_ATTACK' ? 'Bẫy Tấn Công' : 'Bẫy Triệu Hồi';
}

export function getCardLevelLabel(def: CardDefinition): string {
  if (def.kind !== 'MONSTER') return def.kind === 'SPELL' ? 'SPELL' : 'TRAP';
  if ('rank' in def && typeof def.rank === 'number') return `RANK ${def.rank}`;
  if ('level' in def && typeof def.level === 'number') return `LV ${def.level}`;
  return 'MONSTER';
}

export function getCardStarCount(def: CardDefinition): number {
  if (def.kind !== 'MONSTER') return 0;
  if ('rank' in def && typeof def.rank === 'number') return def.rank;
  if ('level' in def && typeof def.level === 'number') return def.level;
  return 0;
}

export function formatHomeCardEffect(def: CardDefinition): string {
  if (def.kind === 'MONSTER') {
    if ('xyzEffect' in def && def.xyzEffect) {
      if (def.xyzEffect.type === 'DESTROY_SET_CARD') {
        return 'Tách 1 nguyên liệu: Phá hủy 1 lá úp của đối thủ.';
      }
      const amt = 'amount' in def.xyzEffect ? def.xyzEffect.amount ?? 0 : 0;
      return `Tách 1 nguyên liệu: Hồi ${amt} LP cho bạn.`;
    }
    if ('fusionMaterials' in def && Array.isArray(def.fusionMaterials)) {
      const names = def.fusionMaterials
        .map((id) => STARTER_CARDS[id]?.name ?? id)
        .join(' + ');
      return `Nguyên liệu Dung Hợp: ${names}.`;
    }
    if ('monsterEffect' in def && def.monsterEffect) {
      const eff = def.monsterEffect;
      switch (eff.type) {
        case 'DRAW': {
          const amt = 'amount' in eff ? eff.amount ?? 1 : 1;
          return `Khi triệu hồi: Rút ${amt} lá.`;
        }
        case 'DAMAGE_OPP': {
          const amt = 'amount' in eff ? eff.amount ?? 0 : 0;
          return `Khi triệu hồi: Gây ${amt} sát thương lên LP đối thủ.`;
        }
        case 'BUFF_SELF_ATK': {
          const amt = 'amount' in eff ? eff.amount ?? 0 : 0;
          return `Khi triệu hồi: Tăng ${amt} ATK cho chính lá này.`;
        }
        case 'DESTROY_OPP_MONSTER':
          return 'Khi triệu hồi: Chọn và phá hủy 1 quái đối thủ.';
      }
    }
    if ('isTuner' in def && def.isTuner) {
      return 'Quái Điều Chỉnh (Tuner) dùng cho Triệu hồi Đồng Bộ.';
    }
    return 'Quái thường không có hiệu ứng.';
  }

  if (def.kind === 'SPELL') {
    const eff = def.spellEffect;
    if (!eff) return 'Lá Phép.';
    switch (eff.type) {
      case 'DRAW': {
        const amt = 'amount' in eff ? eff.amount ?? 1 : 1;
        return `Rút ${amt} lá từ bộ bài.`;
      }
      case 'BUFF_ATK': {
        const amt = 'amount' in eff ? eff.amount ?? 0 : 0;
        return `Chọn 1 quái của bạn: Tăng ${amt} ATK.`;
      }
      case 'DESTROY_MONSTER':
        return 'Chọn và phá hủy 1 quái trên sân đối thủ.';
      case 'REVIVE_STRONGEST':
        return 'Triệu hồi quái mạnh nhất từ Mộ bài.';
      case 'DESTROY_ALL_MONSTERS':
        return 'Phá hủy toàn bộ quái trên cả hai bên sân.';
      case 'FIELD_BUFF': {
        const atk = 'atk' in eff ? eff.atk ?? 0 : 0;
        const d = 'def' in eff ? eff.def ?? 0 : 0;
        return `Phép Sân: Tăng +${atk} ATK / +${d} DEF cho quái của bạn.`;
      }
      case 'FUSION':
        return 'Dung hợp nguyên liệu để triệu hồi quái Fusion lên EMZ.';
      case 'DAMAGE_OPP': {
        const amt = 'amount' in eff ? eff.amount ?? 0 : 0;
        return `Gây ${amt} sát thương trực tiếp lên LP đối thủ.`;
      }
      case 'HEAL_SELF': {
        const amt = 'amount' in eff ? eff.amount ?? 0 : 0;
        return `Hồi ${amt} LP cho bạn.`;
      }
    }
  }

  const trapEff = def.trapEffect;
  if (!trapEff) return 'Lá Bẫy.';
  if (trapEff.type === 'DESTROY_ALL_ATTACKERS') {
    return 'Kích hoạt khi đối thủ tấn công: Phá hủy các quái đang công.';
  }
  const minAtk = 'minAtk' in trapEff ? trapEff.minAtk ?? 0 : 0;
  return `Kích hoạt khi đối thủ triệu hồi quái từ ${minAtk} ATK trở lên: Phá hủy quái đó.`;
}

export function getPoolStats() {
  const all = Object.values(STARTER_CARDS);
  let monsters = 0;
  let spells = 0;
  let traps = 0;
  let fusion = 0;
  let xyz = 0;
  let synchro = 0;
  for (const c of all) {
    if (c.kind === 'MONSTER') {
      monsters += 1;
      if (c.monsterFrame === 'FUSION') fusion += 1;
      if (c.monsterFrame === 'XYZ') xyz += 1;
      if (c.monsterFrame === 'SYNCHRO') synchro += 1;
    } else if (c.kind === 'SPELL') {
      spells += 1;
    } else {
      traps += 1;
    }
  }
  return {
    total: all.length,
    monsters,
    spells,
    traps,
    extra: fusion + xyz + synchro,
    fusion,
    xyz,
    synchro,
  };
}
