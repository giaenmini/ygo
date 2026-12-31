import type {
  CardFilter,
  ContinuousKeyword,
  CountExpr,
  EffectMonsterRef,
  TargetZone,
} from './effectTypes';
import type { CardDefinition, CardInstance, GameState, PlayerId } from './types';

export interface ZoneEntry {
  card: CardInstance;
  ownerId: PlayerId;
  side: 'SELF' | 'OPP';
  zone: TargetZone;
  ref?: EffectMonsterRef;
  stIndex?: number;
}

export function getOpponentId(state: GameState, playerId: PlayerId): PlayerId {
  return state.order[0] === playerId ? state.order[1] : state.order[0];
}

function includesOneOrMany<T extends string>(expected: T | T[], actual: T | undefined): boolean {
  if (!actual) return false;
  return Array.isArray(expected) ? expected.includes(actual) : expected === actual;
}

export function matchesFilter(
  card: CardInstance,
  def: CardDefinition | undefined,
  filter?: CardFilter,
  selfInstanceId?: string
): boolean {
  if (!filter) return true;
  if (filter.excludeSelf && selfInstanceId && card.instanceId === selfInstanceId) return false;
  if (filter.definitionIds && !filter.definitionIds.includes(card.definitionId)) return false;
  if (filter.face === 'FACE_UP' && card.isFaceDown) return false;
  if (filter.face === 'FACE_DOWN' && !card.isFaceDown) return false;
  if (filter.position && card.position !== filter.position) return false;
  if (!def) return false;
  if (filter.kind && def.kind !== filter.kind) return false;
  if (filter.monsterFrame && !includesOneOrMany(filter.monsterFrame, def.monsterFrame)) return false;
  if (filter.attribute && !includesOneOrMany(filter.attribute, def.attribute)) return false;
  if (filter.monsterType && !includesOneOrMany(filter.monsterType, def.monsterType)) return false;
  if (
    filter.archetypesAny &&
    !filter.archetypesAny.some((tag) => def.archetypes?.includes(tag))
  ) {
    return false;
  }
  if (
    filter.nameIncludes &&
    !def.name.toLowerCase().includes(filter.nameIncludes.toLowerCase())
  ) {
    return false;
  }
  if (filter.isTuner !== undefined && Boolean(def.isTuner) !== filter.isTuner) return false;
  if (filter.levelMin !== undefined && (def.level === undefined || def.level < filter.levelMin)) {
    return false;
  }
  if (filter.levelMax !== undefined && (def.level === undefined || def.level > filter.levelMax)) {
    return false;
  }
  if (filter.rankMin !== undefined && (def.rank === undefined || def.rank < filter.rankMin)) {
    return false;
  }
  if (filter.rankMax !== undefined && (def.rank === undefined || def.rank > filter.rankMax)) {
    return false;
  }

  const onField = card.zone === 'BOARD' || card.zone === 'EMZ';
  const atk = onField ? card.currentAttack : (def.attack ?? 0);
  const dfn = onField ? card.currentDefense : (def.defense ?? 0);
  if (filter.atkMin !== undefined && atk < filter.atkMin) return false;
  if (filter.atkMax !== undefined && atk > filter.atkMax) return false;
  if (filter.defMin !== undefined && dfn < filter.defMin) return false;
  if (filter.defMax !== undefined && dfn > filter.defMax) return false;

  return true;
}

export function collectZoneEntries(
  state: GameState,
  viewerId: PlayerId,
  side: 'SELF' | 'OPP' | 'ANY' | 'BOTH',
  zone: TargetZone
): ZoneEntry[] {
  const oppId = getOpponentId(state, viewerId);
  const pids: PlayerId[] =
    side === 'SELF' ? [viewerId] : side === 'OPP' ? [oppId] : [viewerId, oppId];
  const entries: ZoneEntry[] = [];

  for (const pid of pids) {
    const relSide: 'SELF' | 'OPP' = pid === viewerId ? 'SELF' : 'OPP';
    const player = state.players[pid];

    if (zone === 'BOARD' || zone === 'MONSTERS') {
      player.board.forEach((card, index) => {
        if (!card) return;
        entries.push({
          card,
          ownerId: card.ownerId,
          side: relSide,
          zone: 'BOARD',
          ref: { zone: 'BOARD', ownerId: pid, index },
        });
      });
    }

    if (zone === 'MONSTERS') {
      state.emz.forEach((card, index) => {
        if (!card || card.controllerId !== pid) return;
        entries.push({
          card,
          ownerId: card.ownerId,
          side: relSide,
          zone: 'MONSTERS',
          ref: { zone: 'EMZ', ownerId: card.controllerId, index },
        });
      });
    }

    if (zone === 'SPELL_TRAP' || zone === 'BACKROW') {
      player.spellTraps.forEach((card, stIndex) => {
        if (!card) return;
        entries.push({
          card,
          ownerId: card.ownerId,
          side: relSide,
          zone: 'SPELL_TRAP',
          stIndex,
        });
      });
    }

    if ((zone === 'FIELD' || zone === 'BACKROW') && player.fieldSpell) {
      entries.push({
        card: player.fieldSpell,
        ownerId: player.fieldSpell.ownerId,
        side: relSide,
        zone: 'FIELD',
      });
    }

    if (zone === 'GRAVEYARD') {
      for (const card of player.graveyard) {
        entries.push({ card, ownerId: card.ownerId, side: relSide, zone: 'GRAVEYARD' });
      }
    }

    if (zone === 'HAND') {
      for (const card of player.hand) {
        entries.push({ card, ownerId: card.ownerId, side: relSide, zone: 'HAND' });
      }
    }

    if (zone === 'DECK') {
      for (const card of player.deck) {
        entries.push({ card, ownerId: card.ownerId, side: relSide, zone: 'DECK' });
      }
    }

    if (zone === 'BANISHED') {
      for (const card of player.banished ?? []) {
        entries.push({ card, ownerId: card.ownerId, side: relSide, zone: 'BANISHED' });
      }
    }
  }

  return entries;
}

export function countCards(
  state: GameState,
  viewerId: PlayerId,
  expr: CountExpr,
  catalog: Record<string, CardDefinition>,
  selfInstanceId?: string
): number {
  const entries = collectZoneEntries(state, viewerId, expr.side, expr.zone);
  let total = 0;
  for (const entry of entries) {
    if (matchesFilter(entry.card, catalog[entry.card.definitionId], expr.filter, selfInstanceId)) {
      total += 1;
    }
  }
  return expr.cap !== undefined ? Math.min(total, expr.cap) : total;
}

function sideMatches(
  sourceControllerId: PlayerId,
  targetControllerId: PlayerId,
  side: 'SELF' | 'OPP' | 'BOTH'
): boolean {
  if (side === 'BOTH') return true;
  if (side === 'SELF') return sourceControllerId === targetControllerId;
  return sourceControllerId !== targetControllerId;
}

export function computeBoardStats(state: GameState, catalog: Record<string, CardDefinition>): void {
  interface MonsterAcc {
    card: CardInstance;
    def: CardDefinition | undefined;
    atk: number;
    dfn: number;
    keywords: Set<ContinuousKeyword>;
  }

  const monsters: MonsterAcc[] = [];

  const registerMonster = (card: CardInstance | null): void => {
    if (!card) return;
    const def = catalog[card.definitionId];
    const baseAtk = def?.attack ?? 0;
    const baseDef = def?.defense ?? 0;
    if (card.isFaceDown) {
      card.currentAttack = baseAtk;
      card.currentDefense = baseDef;
      if (card.keywords !== undefined) delete card.keywords;
      return;
    }
    card.currentAttack = Math.max(0, baseAtk + card.atkModifier + (card.tempAtkModifier ?? 0));
    card.currentDefense = Math.max(0, baseDef + card.defModifier + (card.tempDefModifier ?? 0));
    monsters.push({ card, def, atk: 0, dfn: 0, keywords: new Set<ContinuousKeyword>() });
  };

  for (const pid of state.order) {
    for (const card of state.players[pid].board) registerMonster(card);
  }
  for (const card of state.emz) registerMonster(card);

  const sources: { card: CardInstance; controllerId: PlayerId; def: CardDefinition }[] = [];
  for (const pid of state.order) {
    const p = state.players[pid];
    if (p.fieldSpell && !p.fieldSpell.isFaceDown) {
      const def = catalog[p.fieldSpell.definitionId];
      if (def) sources.push({ card: p.fieldSpell, controllerId: pid, def });
    }
    for (const st of p.spellTraps) {
      if (!st || st.isFaceDown) continue;
      const def = catalog[st.definitionId];
      if (def) sources.push({ card: st, controllerId: pid, def });
    }
    for (const m of p.board) {
      if (!m || m.isFaceDown) continue;
      const def = catalog[m.definitionId];
      if (def) sources.push({ card: m, controllerId: pid, def });
    }
  }
  for (const m of state.emz) {
    if (!m || m.isFaceDown) continue;
    const def = catalog[m.definitionId];
    if (def) sources.push({ card: m, controllerId: m.controllerId, def });
  }

  for (const src of sources) {
    const mods = src.def.continuousMods;
    if (mods && mods.length > 0) {
      for (const mod of mods) {
        if (mod.kind === 'STAT_AURA') {
          for (const target of monsters) {
            if (!sideMatches(src.controllerId, target.card.controllerId, mod.side)) continue;
            if (!matchesFilter(target.card, target.def, mod.filter, src.card.instanceId)) continue;
            target.atk += mod.atk;
            target.dfn += mod.def;
          }
        } else if (mod.kind === 'STAT_PER_CARD') {
          const cnt = countCards(state, src.controllerId, mod.count, catalog, src.card.instanceId);
          if (cnt === 0) continue;
          for (const target of monsters) {
            if (!sideMatches(src.controllerId, target.card.controllerId, mod.side)) continue;
            if (!matchesFilter(target.card, target.def, mod.targetFilter, src.card.instanceId)) {
              continue;
            }
            target.atk += cnt * mod.atkPer;
            target.dfn += cnt * mod.defPer;
          }
        } else if (mod.kind === 'KEYWORD') {
          for (const target of monsters) {
            if (!sideMatches(src.controllerId, target.card.controllerId, mod.side)) continue;
            if (!matchesFilter(target.card, target.def, mod.filter, src.card.instanceId)) continue;
            target.keywords.add(mod.keyword);
          }
        }
      }
      continue;
    }

    if (src.card.zone === 'FIELD' && src.def.spellEffect?.type === 'FIELD_BUFF') {
      for (const target of monsters) {
        target.atk += src.def.spellEffect.atk;
        target.dfn += src.def.spellEffect.def;
      }
    }
  }

  for (const m of monsters) {
    const baseAtk = m.def?.attack ?? 0;
    const baseDef = m.def?.defense ?? 0;
    m.card.currentAttack = Math.max(
      0,
      baseAtk + m.card.atkModifier + (m.card.tempAtkModifier ?? 0) + m.atk
    );
    m.card.currentDefense = Math.max(
      0,
      baseDef + m.card.defModifier + (m.card.tempDefModifier ?? 0) + m.dfn
    );
    if (m.keywords.size > 0) {
      m.card.keywords = Array.from(m.keywords);
    } else if (m.card.keywords !== undefined) {
      delete m.card.keywords;
    }
  }
}

export function resetTempModifiers(state: GameState): void {
  const clear = (card: CardInstance | null): void => {
    if (!card) return;
    if (card.tempAtkModifier !== undefined) delete card.tempAtkModifier;
    if (card.tempDefModifier !== undefined) delete card.tempDefModifier;
  };
  for (const pid of state.order) {
    for (const card of state.players[pid].board) clear(card);
  }
  for (const card of state.emz) clear(card);
}