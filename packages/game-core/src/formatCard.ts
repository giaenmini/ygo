import type {
  CardAttribute,
  CardEffectDef,
  CardFilter,
  ContinuousKeyword,
  ContinuousMod,
  CountExpr,
  EffectAction,
  EffectCondition,
  EffectCost,
  EffectTrigger,
  LimitStatus,
  MonsterType,
  TargetSelector,
  TargetSpec,
  TargetZone,
} from './effectTypes';
import type { CardDefinition, MonsterFrame } from './types';

const ATTR_LABEL: Record<CardAttribute, string> = {
  DARK: 'DARK',
  LIGHT: 'LIGHT',
  EARTH: 'EARTH',
  WATER: 'WATER',
  FIRE: 'FIRE',
  WIND: 'WIND',
  DIVINE: 'DIVINE',
};

const TYPE_LABEL: Record<MonsterType, string> = {
  WARRIOR: 'Chiến Binh (WARRIOR)',
  SPELLCASTER: 'Pháp Sư (SPELLCASTER)',
  DRAGON: 'Rồng (DRAGON)',
  FIEND: 'Ác Quỷ (FIEND)',
  ZOMBIE: 'Xác Sống (ZOMBIE)',
  MACHINE: 'Cơ Khí (MACHINE)',
  AQUA: 'Thủy (AQUA)',
  PYRO: 'Hỏa (PYRO)',
  ROCK: 'Đá (ROCK)',
  WINGED_BEAST: 'Điểu Thú (WINGED_BEAST)',
  PLANT: 'Thực Vật (PLANT)',
  INSECT: 'Côn Trùng (INSECT)',
  THUNDER: 'Sấm Sét (THUNDER)',
  BEAST: 'Thú (BEAST)',
  BEAST_WARRIOR: 'Thú-Chiến Binh (BEAST_WARRIOR)',
  DINOSAUR: 'Khủng Long (DINOSAUR)',
  FISH: 'Cá (FISH)',
  SEA_SERPENT: 'Hải Xà (SEA_SERPENT)',
  REPTILE: 'Bò Sát (REPTILE)',
  FAIRY: 'Tiên (FAIRY)',
  CYBERSE: 'Cyberse (CYBERSE)',
};

const FRAME_LABEL: Record<MonsterFrame, string> = {
  NORMAL: 'Thường',
  EFFECT: 'Hiệu ứng',
  FUSION: 'Fusion',
  SYNCHRO: 'Synchro',
  XYZ: 'Xyz',
  LINK: 'Link',
};

const KEYWORD_LABEL: Record<ContinuousKeyword, string> = {
  PIERCING: 'gây sát thương xuyên thủ (Piercing)',
  CANNOT_BE_DESTROYED_BATTLE: 'không thể bị phá hủy bởi chiến đấu',
  CANNOT_BE_DESTROYED_EFFECT: 'không thể bị phá hủy bởi hiệu ứng',
  CANNOT_BE_TARGETED: 'không thể bị chọn làm mục tiêu',
  DIRECT_ATTACK: 'có thể tấn công trực tiếp',
  DOUBLE_ATTACK: 'có thể tấn công 2 lần mỗi lượt',
};

const TRIGGER_LABEL: Record<EffectTrigger, string> = {
  ON_ACTIVATE: 'Khi kích hoạt',
  IGNITION: 'Hiệu ứng chủ động',
  ON_NORMAL_SUMMON: 'Khi Triệu hồi Thường',
  ON_SPECIAL_SUMMON: 'Khi Triệu hồi Đặc biệt',
  ON_ANY_SUMMON: 'Khi Triệu hồi',
  ON_FLIP: 'Khi lật ngửa',
  ON_TO_GRAVEYARD: 'Khi bị đưa vào Mộ',
  ON_DESTROYED: 'Khi bị phá hủy',
  ON_BATTLE_DESTROY: 'Khi tiêu diệt quái bằng chiến đấu',
  ON_ATTACK_DECLARED: 'Khi đối thủ tuyên bố tấn công',
  ON_OPP_SUMMON: 'Khi đối thủ triệu hồi quái',
  ON_OPP_SPELL: 'Khi đối thủ kích hoạt Phép',
  ON_TURN_END: 'Khi kết thúc lượt',
};

export function formatCardLimitLabel(limit?: LimitStatus): string | null {
  switch (limit) {
    case 'FORBIDDEN':
      return '[Bị cấm]';
    case 'LIMITED':
      return '[Giới hạn: 1 bản]';
    case 'SEMI':
      return '[Bán giới hạn: 2 bản]';
    default:
      return null;
  }
}

function capitalize(text: string): string {
  if (!text) return text;
  const first = text[0];
  if (first === '[' || first === '(') return text;
  return first.toUpperCase() + text.slice(1);
}

function toArray<T>(val: T | T[]): T[] {
  return Array.isArray(val) ? val : [val];
}

function formatRange(label: string, min?: number, max?: number): string | null {
  if (min !== undefined && max !== undefined) {
    return min === max ? `${label} ${min}` : `${label} từ ${min} đến ${max}`;
  }
  if (min !== undefined) return `${label} ${min} trở lên`;
  if (max !== undefined) return `${label} ${max} trở xuống`;
  return null;
}

function formatStatRange(label: string, min?: number, max?: number): string | null {
  if (min !== undefined && max !== undefined) {
    return min === max ? `${label} = ${min}` : `${label} từ ${min} đến ${max}`;
  }
  if (min !== undefined) return `${label} ≥ ${min}`;
  if (max !== undefined) return `${label} ≤ ${max}`;
  return null;
}

function formatStatDelta(atk: number, def: number): string {
  const parts: string[] = [];
  if (atk !== 0) parts.push(`${atk > 0 ? `+${atk}` : atk} ATK`);
  if (def !== 0) parts.push(`${def > 0 ? `+${def}` : def} DEF`);
  return parts.length > 0 ? parts.join(' / ') : '0 ATK';
}

function formatFilterNoun(
  filter: CardFilter | undefined,
  catalog: Record<string, CardDefinition>,
  fallbackNoun: string
): string {
  if (!filter) return fallbackNoun;

  let base = fallbackNoun;
  if (filter.kind === 'MONSTER') base = 'quái';
  else if (filter.kind === 'SPELL') base = 'lá Phép';
  else if (filter.kind === 'TRAP') base = 'lá Bẫy';

  const details: string[] = [];
  if (filter.face === 'FACE_UP') details.push('đang ngửa');
  else if (filter.face === 'FACE_DOWN') details.push('đang úp');

  if (filter.position === 'ATK') details.push('ở thế ATK');
  else if (filter.position === 'DEF') details.push('ở thế DEF');

  if (filter.monsterFrame) {
    const frames = toArray(filter.monsterFrame).map((f) => FRAME_LABEL[f]);
    details.push(`loại ${frames.join('/')}`);
  }
  if (filter.isTuner === true) details.push('Tuner');
  else if (filter.isTuner === false) details.push('không phải Tuner');

  if (filter.attribute) {
    const attrs = toArray(filter.attribute).map((a) => ATTR_LABEL[a]);
    details.push(`hệ ${attrs.join('/')}`);
  }
  if (filter.monsterType) {
    const types = toArray(filter.monsterType).map((t) => TYPE_LABEL[t]);
    details.push(`tộc ${types.join('/')}`);
  }
  if (filter.archetypesAny && filter.archetypesAny.length > 0) {
    details.push(`nhóm "${filter.archetypesAny.join(' / ')}"`);
  }
  if (filter.nameIncludes) {
    details.push(`tên chứa "${filter.nameIncludes}"`);
  }
  if (filter.definitionIds && filter.definitionIds.length > 0) {
    const names = filter.definitionIds.map((id) => catalog[id]?.name ?? id);
    details.push(`(${names.join(' / ')})`);
  }

  const levelText = formatRange('cấp', filter.levelMin, filter.levelMax);
  if (levelText) details.push(levelText);

  const rankText = formatRange('hạng', filter.rankMin, filter.rankMax);
  if (rankText) details.push(rankText);

  const atkText = formatStatRange('ATK', filter.atkMin, filter.atkMax);
  if (atkText) details.push(atkText);

  const defText = formatStatRange('DEF', filter.defMin, filter.defMax);
  if (defText) details.push(defText);

  if (filter.excludeSelf) details.push('(trừ chính lá này)');

  return details.length > 0 ? `${base} ${details.join(' ')}` : base;
}

function defaultNounForZone(zone: TargetZone): string {
  switch (zone) {
    case 'MONSTERS':
      return 'quái';
    case 'SPELL_TRAP':
    case 'BACKROW':
      return 'lá Phép/Bẫy';
    case 'FIELD':
      return 'Phép Sân';
    default:
      return 'lá';
  }
}

function formatZonePlace(zone: TargetZone, side: 'SELF' | 'OPP' | 'ANY' | 'BOTH'): string {
  const owner =
    side === 'SELF'
      ? 'của bạn'
      : side === 'OPP'
        ? 'của đối thủ'
        : side === 'BOTH'
          ? 'trên cả hai bên sân'
          : 'trên sân';

  switch (zone) {
    case 'MONSTERS':
    case 'BOARD':
      return side === 'BOTH' ? 'trên cả hai bên sân' : `trên sân ${owner}`;
    case 'SPELL_TRAP':
    case 'BACKROW':
      return side === 'BOTH' ? 'ở ô Phép/Bẫy cả hai bên' : owner;
    case 'FIELD':
      return side === 'BOTH' ? 'ở ô Phép Sân cả hai bên' : `ở ô Phép Sân ${owner}`;
    case 'GRAVEYARD':
      return side === 'BOTH' ? 'trong Mộ cả hai bên' : `trong Mộ ${owner}`;
    case 'HAND':
      return side === 'BOTH' ? 'trên tay cả hai bên' : `trên tay ${owner}`;
    case 'DECK':
      return side === 'BOTH' ? 'trong Bộ bài cả hai bên' : `trong Bộ bài ${owner}`;
    case 'BANISHED':
      return side === 'BOTH' ? 'trong vùng Trục xuất cả hai bên' : `trong vùng Trục xuất ${owner}`;
  }
}

function formatCountExpr(expr: CountExpr, catalog: Record<string, CardDefinition>): string {
  const noun = formatFilterNoun(expr.filter, catalog, defaultNounForZone(expr.zone));
  const place = formatZonePlace(expr.zone, expr.side);
  const cap = expr.cap !== undefined ? ` (tối đa ${expr.cap})` : '';
  return `${noun} ${place}${cap}`;
}

function formatTargetCount(min?: number, max?: number): string {
  const lo = min ?? 1;
  const hi = max ?? lo;
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
}

function formatSelector(
  selector: TargetSelector,
  effectTarget: TargetSpec | undefined,
  catalog: Record<string, CardDefinition>
): { prefix: string; noun: string } {
  switch (selector.ref) {
    case 'SELF':
      return { prefix: '', noun: 'chính lá này' };
    case 'TRIGGER_CARD':
      return { prefix: '', noun: 'lá bài đó' };
    case 'ALL_ATTACKERS':
      return { prefix: '[Tự động]', noun: 'toàn bộ quái đang tấn công của đối thủ' };
    case 'CHOSEN': {
      const spec =
        effectTarget && (!selector.targetKey || selector.targetKey === effectTarget.id)
          ? effectTarget
          : undefined;
      if (!spec) {
        return { prefix: '[Chọn]', noun: 'mục tiêu đã chọn' };
      }
      const count = formatTargetCount(spec.min, spec.max);
      const item = formatFilterNoun(spec.filter, catalog, defaultNounForZone(spec.zone));
      const place = formatZonePlace(spec.zone, spec.side);
      return { prefix: '[Chọn]', noun: `${count} ${item} ${place}` };
    }
    case 'ALL': {
      const item = formatFilterNoun(selector.filter, catalog, defaultNounForZone(selector.zone));
      const place = formatZonePlace(selector.zone, selector.side);
      return { prefix: '[Tự động]', noun: `toàn bộ ${item} ${place}` };
    }
    case 'AUTO': {
      const count = selector.count ?? 1;
      const countLabel = count > 1 ? `tối đa ${count}` : '1';
      const item = formatFilterNoun(selector.filter, catalog, defaultNounForZone(selector.zone));
      const place = formatZonePlace(selector.zone, selector.side);
      if (selector.pick === 'RANDOM') {
        return { prefix: '[Ngẫu nhiên]', noun: `${countLabel} ${item} ${place}` };
      }
      const pickText =
        selector.pick === 'HIGHEST_ATK'
          ? 'có ATK cao nhất'
          : selector.pick === 'LOWEST_ATK'
            ? 'có ATK thấp nhất'
            : 'có DEF thấp nhất';
      return { prefix: '[Tự động]', noun: `${countLabel} ${item} ${pickText} ${place}` };
    }
  }
}

function formatCost(cost: EffectCost, catalog: Record<string, CardDefinition>): string {
  switch (cost.type) {
    case 'DETACH_XYZ':
      return `tách ${cost.amount} nguyên liệu Xyz`;
    case 'PAY_LP':
      return `trả ${cost.amount} LP`;
    case 'DISCARD': {
      const noun = formatFilterNoun(cost.filter, catalog, 'lá');
      return `bỏ ${cost.amount} ${noun} trên tay`;
    }
    case 'TRIBUTE_SELF':
      return 'hiến tế chính lá này';
    case 'TRIBUTE': {
      const noun = formatFilterNoun(cost.filter, catalog, 'quái');
      return `hiến tế ${cost.amount} ${noun} trên sân`;
    }
    case 'BANISH_FROM_GY': {
      const noun = formatFilterNoun(cost.filter, catalog, 'lá');
      return `trục xuất ${cost.amount} ${noun} từ Mộ của bạn`;
    }
    case 'DESTROY_SELF':
      return 'phá hủy chính lá này';
  }
}

function formatCondition(cond: EffectCondition, catalog: Record<string, CardDefinition>): string {
  switch (cond.type) {
    case 'MIN_OPP_MONSTERS':
      return `đối thủ có ít nhất ${cond.count} ${formatFilterNoun(cond.filter, catalog, 'quái')}`;
    case 'MIN_SELF_MONSTERS':
      return `bạn có ít nhất ${cond.count} ${formatFilterNoun(cond.filter, catalog, 'quái')}`;
    case 'SUMMONED_ATK_GTE':
      return `ATK ≥ ${cond.value}`;
    case 'SUMMONED_ATK_LTE':
      return `ATK ≤ ${cond.value}`;
    case 'SELF_HAS_OVERLAY':
      return `lá này có ít nhất ${cond.min} nguyên liệu Xyz`;
    case 'SELF_LP_LTE':
      return `LP của bạn ≤ ${cond.value}`;
    case 'SELF_LP_GTE':
      return `LP của bạn ≥ ${cond.value}`;
    case 'GY_COUNT_GTE': {
      const who = cond.side === 'SELF' ? 'của bạn' : 'đối thủ';
      return `Mộ ${who} có ít nhất ${cond.count} ${formatFilterNoun(cond.filter, catalog, 'lá')}`;
    }
    case 'DIRECT_ATTACK_ONLY':
      return 'đó là đòn tấn công trực tiếp';
    case 'HAND_COUNT_LTE': {
      const who = cond.side === 'SELF' ? 'bạn' : 'đối thủ';
      return `tay ${who} có ≤ ${cond.count} lá`;
    }
    case 'CUSTOM':
      return cond.checkId;
  }
}

function formatAction(
  action: EffectAction,
  effectTarget: TargetSpec | undefined,
  catalog: Record<string, CardDefinition>
): string {
  switch (action.op) {
    case 'DRAW':
      return action.player === 'SELF'
        ? `rút ${action.amount} lá`
        : `đối thủ rút ${action.amount} lá`;
    case 'DISCARD': {
      const who = action.player === 'SELF' ? 'bạn' : 'đối thủ';
      const randTag = action.random ? '[Ngẫu nhiên] ' : '';
      const noun = formatFilterNoun(action.filter, catalog, 'lá');
      return `${randTag}${who} bỏ ${action.amount} ${noun} trên tay`;
    }
    case 'MILL': {
      const whose = action.player === 'SELF' ? 'của bạn' : 'của đối thủ';
      return `đẩy ${action.amount} lá đầu Bộ bài ${whose} vào Mộ`;
    }
    case 'DAMAGE': {
      const who = action.player === 'SELF' ? 'của bạn' : 'đối thủ';
      const per = action.per ? ` cho mỗi ${formatCountExpr(action.per, catalog)}` : '';
      return `gây ${action.amount} sát thương lên LP ${who}${per}`;
    }
    case 'HEAL': {
      const who = action.player === 'SELF' ? 'bạn' : 'đối thủ';
      const per = action.per ? ` cho mỗi ${formatCountExpr(action.per, catalog)}` : '';
      return `hồi ${action.amount} LP cho ${who}${per}`;
    }
    case 'DESTROY': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const head = sel.prefix ? `${sel.prefix} phá hủy ${sel.noun}` : `phá hủy ${sel.noun}`;
      const burn =
        action.damagePer !== undefined
          ? `, rồi gây ${action.damagePer} sát thương lên LP đối thủ cho mỗi lá bị phá`
          : '';
      return head + burn;
    }
    case 'SEND_TO_GY': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      return sel.prefix ? `${sel.prefix} đưa ${sel.noun} vào Mộ` : `đưa ${sel.noun} vào Mộ`;
    }
    case 'BANISH': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      return sel.prefix ? `${sel.prefix} trục xuất ${sel.noun}` : `trục xuất ${sel.noun}`;
    }
    case 'BOUNCE_TO_HAND': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const verb = `đưa ${sel.noun} về tay chủ sở hữu`;
      return sel.prefix ? `${sel.prefix} ${verb}` : verb;
    }
    case 'SHUFFLE_TO_DECK': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const verb = `xào ${sel.noun} về lại Bộ bài`;
      return sel.prefix ? `${sel.prefix} ${verb}` : verb;
    }
    case 'MOD_STATS': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const delta = formatStatDelta(action.atk, action.def);
      const dur = action.duration === 'END_OF_TURN' ? ' đến hết lượt' : '';
      const per = action.per ? ` cho mỗi ${formatCountExpr(action.per, catalog)}` : '';
      const body = `chỉnh ${sel.noun} ${delta}${per}${dur}`;
      return sel.prefix ? `${sel.prefix} ${body}` : body;
    }
    case 'CHANGE_POS': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const posText = action.position
        ? `sang thế ${action.position}${action.faceDown ? ' úp' : ''}`
        : action.faceDown
          ? 'về trạng thái úp'
          : 'đổi thế chiến đấu';
      const body = `chuyển ${sel.noun} ${posText}`;
      return sel.prefix ? `${sel.prefix} ${body}` : body;
    }
    case 'SEARCH_TO_HAND': {
      const noun = formatFilterNoun(action.filter, catalog, 'lá');
      const shuf = action.shuffle ? ', rồi xào lại Bộ bài' : '';
      return `[Chọn] tìm ${action.amount} ${noun} từ Bộ bài lên tay${shuf}`;
    }
    case 'SPECIAL_SUMMON': {
      const pickTag =
        action.pick === 'CHOSEN'
          ? '[Chọn]'
          : action.pick === 'STRONGEST'
            ? '[Tự động]'
            : '[Ngẫu nhiên]';
      const fromText =
        action.from === 'HAND'
          ? 'từ tay'
          : action.from === 'DECK'
            ? 'từ Bộ bài'
            : action.from === 'GRAVEYARD'
              ? 'từ Mộ'
              : action.from === 'EXTRA_DECK'
                ? 'từ Extra Deck'
                : 'từ vùng Trục xuất';
      const ownerText =
        action.owner === 'OPP'
          ? ' của đối thủ'
          : action.owner === 'ANY'
            ? ' của cả hai bên'
            : action.from === 'HAND' || action.from === 'DECK'
              ? ''
              : ' của bạn';
      const count = action.count ?? 1;
      const baseNoun = formatFilterNoun(action.filter, catalog, 'quái');
      const strongest = action.pick === 'STRONGEST' ? ' có ATK cao nhất' : '';
      const pos = action.position ? ` ở thế ${action.position}` : '';
      return `${pickTag} Triệu hồi Đặc biệt ${count} ${baseNoun}${strongest} ${fromText}${ownerText}${pos}`;
    }
    case 'NEGATE_ATTACK':
      return 'vô hiệu hóa đòn tấn công';
    case 'NEGATE_AND_DESTROY':
      return 'vô hiệu hóa và phá hủy lá đó';
    case 'FUSION_SUMMON':
      return '[Chọn] Triệu hồi Dung Hợp 1 quái Fusion từ Extra Deck lên EMZ bằng nguyên liệu trên tay hoặc trên sân';
    case 'EQUIP_SELF': {
      const sel = formatSelector(action.selector, effectTarget, catalog);
      const body = `trang bị lá này lên ${sel.noun}`;
      return sel.prefix ? `${sel.prefix} ${body}` : body;
    }
    case 'CUSTOM':
      return action.handlerId;
  }
}

function formatEffect(effect: CardEffectDef, catalog: Record<string, CardDefinition>): string {
  const tags: string[] = [];
  if (effect.oncePerTurn === 'SOFT') tags.push('[1 lần/lượt]');
  else if (effect.oncePerTurn === 'HARD') tags.push('[1 lần/lượt theo tên lá]');
  if (effect.optional) tags.push('(Tùy chọn)');

  let head = TRIGGER_LABEL[effect.trigger];
  const restConds: string[] = [];

  if (effect.conditions && effect.conditions.length > 0) {
    for (const cond of effect.conditions) {
      if (
        effect.trigger === 'ON_OPP_SUMMON' &&
        (cond.type === 'SUMMONED_ATK_GTE' || cond.type === 'SUMMONED_ATK_LTE')
      ) {
        head += ` có ${formatCondition(cond, catalog)}`;
      } else {
        restConds.push(formatCondition(cond, catalog));
      }
    }
  }

  const preamble: string[] = [head];
  if (restConds.length > 0) {
    preamble.push(`nếu ${restConds.join(' và ')}`);
  }
  if (effect.cost) {
    preamble.push(formatCost(effect.cost, catalog));
  }

  const actionText = effect.actions
    .map((act) => formatAction(act, effect.target, catalog))
    .join(', sau đó ');

  const prefix = tags.length > 0 ? `${tags.join(' ')} ` : '';
  return `${prefix}${preamble.join(', ')}: ${capitalize(actionText)}.`;
}

function formatContinuousMod(mod: ContinuousMod, catalog: Record<string, CardDefinition>): string {
  const place =
    mod.side === 'SELF'
      ? 'trên sân của bạn'
      : mod.side === 'OPP'
        ? 'trên sân đối thủ'
        : 'trên cả hai bên sân';

  switch (mod.kind) {
    case 'STAT_AURA': {
      const noun = formatFilterNoun(mod.filter, catalog, 'quái');
      return `Hiệu ứng duy trì: Toàn bộ ${noun} ${place} nhận ${formatStatDelta(mod.atk, mod.def)}.`;
    }
    case 'STAT_PER_CARD': {
      const noun = formatFilterNoun(mod.targetFilter, catalog, 'quái');
      const delta = formatStatDelta(mod.atkPer, mod.defPer);
      const count = formatCountExpr(mod.count, catalog);
      return `Hiệu ứng duy trì: Toàn bộ ${noun} ${place} nhận ${delta} cho mỗi ${count}.`;
    }
    case 'KEYWORD': {
      const noun = formatFilterNoun(mod.filter, catalog, 'quái');
      return `Hiệu ứng duy trì: Toàn bộ ${noun} ${place} ${KEYWORD_LABEL[mod.keyword]}.`;
    }
  }
}

function hasCustomDsl(def: CardDefinition): boolean {
  return Boolean(
    def.effects?.some(
      (e) =>
        e.conditions?.some((c) => c.type === 'CUSTOM') ||
        e.actions.some((a) => a.op === 'CUSTOM')
    )
  );
}

export function formatCardEffectText(
  def: CardDefinition,
  catalog: Record<string, CardDefinition>
): string {
  const parts: string[] = [];

  const limitTag = formatCardLimitLabel(def.limit);
  if (limitTag) parts.push(limitTag);

  if (def.kind === 'MONSTER') {
    if (def.fusionMaterials && def.fusionMaterials.length > 0) {
      const names = def.fusionMaterials.map((id) => catalog[id]?.name ?? id);
      parts.push(`Nguyên liệu Dung Hợp: ${names.join(' + ')}.`);
    } else if (def.monsterFrame === 'SYNCHRO' && def.level !== undefined) {
      parts.push(`Synchro cấp ${def.level}: 1 quái Tuner + quái không phải Tuner.`);
    } else if (def.monsterFrame === 'XYZ' && def.rank !== undefined) {
      parts.push(`Xyz hạng ${def.rank}: 2 quái ngửa cấp ${def.rank}.`);
      if (def.altXyzOverlay === 'ANY_XYZ_AFTER_BATTLE') {
        parts.push('Mỗi lượt 1 lần, nếu quái Xyz đã giao chiến trong lượt này, có thể Triệu hồi Xyz đè lên 1 quái Xyz ngửa bạn điều khiển (chuyển toàn bộ nguyên liệu Xyz sang lá này).');
      }
    } else if (def.isTuner) {
      parts.push('Quái Điều Chỉnh (Tuner).');
    }
  }

  const hasDsl =
    (def.continuousMods && def.continuousMods.length > 0) ||
    (def.effects && def.effects.length > 0);

  if (hasCustomDsl(def) && def.desc) {
    parts.push(def.desc);
    return parts.join('\n');
  }

  if (hasDsl) {
    for (const mod of def.continuousMods ?? []) {
      parts.push(formatContinuousMod(mod, catalog));
    }
    for (const eff of def.effects ?? []) {
      parts.push(formatEffect(eff, catalog));
    }
    return parts.join('\n');
  }

  if (def.desc) {
    const redundantFusion =
      def.fusionMaterials &&
      def.fusionMaterials.length > 0 &&
      /^(fusion:|nguyên liệu dung hợp:)/i.test(def.desc.trim());
    if (!redundantFusion) {
      parts.push(def.desc);
    }
  } else if (parts.length === 0) {
    parts.push(
      def.kind === 'MONSTER' ? 'Quái thường không có hiệu ứng.' : def.kind === 'SPELL' ? 'Lá Phép.' : 'Lá Bẫy.'
    );
  }

  return parts.join('\n');
}