import { STARTER_CARDS, getRequiredTributes } from './index';
import type { CardDefinition, CardInstance, GameState } from './types';
import type { CardFilter, EffectAction, EffectCondition, EffectCost } from './effectTypes';
import type { dispatchCommand } from './reducer';

type Command = Parameters<typeof dispatchCommand>[1];
type Foe = { aim: { targetId?: string; targetSlot?: number }; power: number | null; card: CardInstance };

function matchArray<T>(val: T | undefined, want: T | T[] | undefined): boolean {
  if (want === undefined) return true;
  if (val === undefined) return false;
  return Array.isArray(want) ? want.includes(val) : val === want;
}

function matchesDefFilter(def: CardDefinition | undefined, filter?: CardFilter): boolean {
  if (!def) return false;
  if (!filter) return true;
  if (filter.kind && def.kind !== filter.kind) return false;
  if (!matchArray(def.monsterFrame, filter.monsterFrame)) return false;
  if (!matchArray(def.attribute, filter.attribute)) return false;
  if (!matchArray(def.monsterType, filter.monsterType)) return false;
  if (filter.archetypesAny && !filter.archetypesAny.some((a) => def.archetypes?.some((t) => t.toLowerCase() === a.toLowerCase()))) return false;
  if (filter.nameIncludes && !def.name.toLowerCase().includes(filter.nameIncludes.toLowerCase())) return false;
  if (filter.isTuner !== undefined && Boolean(def.isTuner) !== filter.isTuner) return false;
  if (filter.levelMin !== undefined && (def.level ?? -1) < filter.levelMin) return false;
  if (filter.levelMax !== undefined && (def.level ?? 99) > filter.levelMax) return false;
  if (filter.rankMin !== undefined && (def.rank ?? -1) < filter.rankMin) return false;
  if (filter.rankMax !== undefined && (def.rank ?? 99) > filter.rankMax) return false;
  if (filter.atkMin !== undefined && (def.attack ?? -1) < filter.atkMin) return false;
  if (filter.atkMax !== undefined && (def.attack ?? 999999) > filter.atkMax) return false;
  if (filter.defMin !== undefined && (def.defense ?? -1) < filter.defMin) return false;
  if (filter.defMax !== undefined && (def.defense ?? 999999) > filter.defMax) return false;
  if (filter.definitionIds && !filter.definitionIds.includes(def.id)) return false;
  return true;
}

function hasDefOnlyFilter(filter?: CardFilter): boolean {
  if (!filter) return false;
  return Boolean(
    filter.kind ||
      filter.monsterFrame ||
      filter.attribute ||
      filter.monsterType ||
      filter.archetypesAny ||
      filter.nameIncludes ||
      filter.isTuner !== undefined ||
      filter.levelMin !== undefined ||
      filter.levelMax !== undefined ||
      filter.rankMin !== undefined ||
      filter.rankMax !== undefined ||
      filter.atkMin !== undefined ||
      filter.atkMax !== undefined ||
      filter.defMin !== undefined ||
      filter.defMax !== undefined ||
      filter.definitionIds
  );
}

function matchesPublicCard(card: CardInstance, filter: CardFilter | undefined, isOpponent: boolean): boolean {
  if (!filter) return true;
  if (filter.face === 'FACE_UP' && card.isFaceDown) return false;
  if (filter.face === 'FACE_DOWN' && !card.isFaceDown) return false;
  if (filter.position && card.position !== filter.position) return false;
  if (isOpponent && card.isFaceDown) {
    return !hasDefOnlyFilter(filter);
  }
  return matchesDefFilter(STARTER_CARDS[card.definitionId], filter);
}

function canAffordCost(
  state: GameState,
  playerId: string,
  cost: EffectCost | undefined,
  source: CardInstance
): boolean {
  if (!cost) return true;
  const me = state.players[playerId];
  const myMonsters = [...me.board, ...state.emz.filter((m) => m?.controllerId === playerId)].filter(
    (m): m is CardInstance => m !== null
  );
  switch (cost.type) {
    case 'DETACH_XYZ':
      return source.overlays.length >= cost.amount;
    case 'PAY_LP':
      return me.hp > cost.amount;
    case 'DISCARD': {
      const pool = me.hand.filter(
        (c) => c.instanceId !== source.instanceId && matchesDefFilter(STARTER_CARDS[c.definitionId], cost.filter)
      );
      return pool.length >= cost.amount;
    }
    case 'TRIBUTE_SELF':
      return myMonsters.some((m) => m.instanceId === source.instanceId);
    case 'TRIBUTE': {
      const pool = myMonsters.filter((m) => !m.isFaceDown && matchesDefFilter(STARTER_CARDS[m.definitionId], cost.filter));
      return pool.length >= cost.amount;
    }
    case 'BANISH_FROM_GY': {
      const pool = me.graveyard.filter((g) => matchesDefFilter(STARTER_CARDS[g.definitionId], cost.filter));
      return pool.length >= cost.amount;
    }
    case 'DESTROY_SELF':
      return myMonsters.some((m) => m.instanceId === source.instanceId);
  }
}

function checkConditions(
  state: GameState,
  playerId: string,
  oppId: string,
  conditions: EffectCondition[] | undefined,
  source: CardInstance
): boolean {
  if (!conditions || conditions.length === 0) return true;
  const me = state.players[playerId];
  const opp = state.players[oppId];
  const myMonsters = [...me.board, ...state.emz.filter((m) => m?.controllerId === playerId)].filter(
    (m): m is CardInstance => m !== null
  );
  const oppMonsters = [...opp.board, ...state.emz.filter((m) => m?.controllerId === oppId)].filter(
    (m): m is CardInstance => m !== null
  );

  for (const cond of conditions) {
    switch (cond.type) {
      case 'MIN_OPP_MONSTERS':
        if (oppMonsters.filter((m) => matchesPublicCard(m, cond.filter, true)).length < cond.count) return false;
        break;
      case 'MIN_SELF_MONSTERS':
        if (myMonsters.filter((m) => matchesPublicCard(m, cond.filter, false)).length < cond.count) return false;
        break;
      case 'SELF_HAS_OVERLAY':
        if (source.overlays.length < cond.min) return false;
        break;
      case 'SELF_LP_LTE':
        if (me.hp > cond.value) return false;
        break;
      case 'SELF_LP_GTE':
        if (me.hp < cond.value) return false;
        break;
      case 'GY_COUNT_GTE': {
        const gy = cond.side === 'SELF' ? me.graveyard : opp.graveyard;
        if (gy.filter((g) => matchesDefFilter(STARTER_CARDS[g.definitionId], cond.filter)).length < cond.count) {
          return false;
        }
        break;
      }
      case 'HAND_COUNT_LTE': {
        const handLen = cond.side === 'SELF' ? me.hand.length : opp.hand.length;
        if (handLen > cond.count) return false;
        break;
      }
      default:
        return false;
    }
  }
  return true;
}

function hasActionTargets(
  state: GameState,
  playerId: string,
  oppId: string,
  actions: EffectAction[]
): boolean {
  const me = state.players[playerId];
  const opp = state.players[oppId];
  const myMonsters = [...me.board, ...state.emz.filter((m) => m?.controllerId === playerId)].filter(
    (m): m is CardInstance => m !== null
  );
  const oppMonsters = [...opp.board, ...state.emz.filter((m) => m?.controllerId === oppId)].filter(
    (m): m is CardInstance => m !== null
  );
  const oppST = opp.spellTraps.filter((s): s is CardInstance => s !== null);
  const myST = me.spellTraps.filter((s): s is CardInstance => s !== null);

  for (const act of actions) {
    if (act.op === 'SEARCH_TO_HAND') {
      if (!me.deck.some((c) => matchesDefFilter(STARTER_CARDS[c.definitionId], act.filter))) return false;
    }
    if (act.op === 'SPECIAL_SUMMON') {
      if (!me.board.some((s) => s === null)) return false;
      const pool =
        act.from === 'DECK'
          ? me.deck
          : act.from === 'HAND'
            ? me.hand
            : act.from === 'GRAVEYARD'
              ? me.graveyard
              : act.from === 'BANISHED'
                ? me.banished ?? []
                : [];
      if (!pool.some((c) => matchesDefFilter(STARTER_CARDS[c.definitionId], act.filter))) return false;
    }
    if (
      (act.op === 'DESTROY' ||
        act.op === 'BANISH' ||
        act.op === 'BOUNCE_TO_HAND' ||
        act.op === 'SHUFFLE_TO_DECK' ||
        act.op === 'CHANGE_POS') &&
      act.selector.ref === 'AUTO'
    ) {
      const sel = act.selector;
      if (sel.zone === 'MONSTERS') {
        const list =
          sel.side === 'OPP'
            ? oppMonsters.filter((m) => matchesPublicCard(m, sel.filter, true))
            : sel.side === 'SELF'
              ? myMonsters.filter((m) => matchesPublicCard(m, sel.filter, false))
              : [
                  ...oppMonsters.filter((m) => matchesPublicCard(m, sel.filter, true)),
                  ...myMonsters.filter((m) => matchesPublicCard(m, sel.filter, false)),
                ];
        if (list.length === 0) return false;
      } else if (sel.zone === 'SPELL_TRAP') {
        const list =
          sel.side === 'OPP'
            ? oppST.filter((s) => matchesPublicCard(s, sel.filter, true))
            : myST.filter((s) => matchesPublicCard(s, sel.filter, false));
        if (list.length === 0) return false;
      } else if (sel.zone === 'GRAVEYARD') {
        const gy = sel.side === 'OPP' ? opp.graveyard : sel.side === 'SELF' ? me.graveyard : [...opp.graveyard, ...me.graveyard];
        if (!gy.some((g) => matchesDefFilter(STARTER_CARDS[g.definitionId], sel.filter))) return false;
      }
    }
    if (act.op === 'BOUNCE_TO_HAND' && act.selector.ref === 'ALL' && act.selector.side === 'OPP' && act.selector.zone === 'SPELL_TRAP') {
      if (!oppST.some((s) => matchesPublicCard(s, act.selector.ref === 'ALL' ? act.selector.filter : undefined, true))) {
        return false;
      }
    }
  }
  return true;
}

export function chooseBotCommand(state: GameState, playerId: string): Command {
  const me = state.players[playerId];
  const oppId = Object.keys(state.players).find((id) => id !== playerId)!;
  const opp = state.players[oppId];

  if (state.pendingPrompt && state.pendingPrompt.chooserId === playerId) {
    return {
      type: 'SELECT_CARDS',
      playerId,
      promptId: state.pendingPrompt.promptId,
      selectedIds: state.pendingPrompt.candidates.slice(0, state.pendingPrompt.min).map((c) => c.id),
    };
  }

  // Chỉ giữ thông tin công khai: bài úp chỉ còn vị trí ô
  const foeMonsters = [
    ...opp.board,
    ...state.emz.filter((m) => m?.controllerId === oppId),
  ];
  const foes = foeMonsters.flatMap((m): Foe[] => {
    if (!m) return [];
    if (m.isFaceDown) return [{ aim: { targetSlot: m.slotIndex }, power: null, card: m }];
    const power = m.position === 'ATK' ? m.currentAttack : m.currentDefense;
    return [{ aim: { targetId: m.instanceId }, power, card: m }];
  });

  const findAttack = (): Command | null => {
    if (state.turnNumber === 1 || state.phase === 'MAIN2') return null;
    for (const m of [...me.board, ...state.emz.filter((c) => c?.controllerId === playerId)]) {
      if (!m || m.isFaceDown || m.position !== 'ATK' || m.hasAttacked) continue;
      const target = foes.find((f) => f.power === null || m.currentAttack >= f.power);
      if (foes.length > 0 && !target) continue;
      return { type: 'ATTACK', playerId, attackerId: m.instanceId, ...target?.aim };
    }
    return null;
  };
  if (state.phase === 'BATTLE') return findAttack() ?? { type: 'NEXT_PHASE', playerId };

  const myEmz = state.emz.filter((m) => m?.controllerId === playerId);
  const myMonsters = [...me.board, ...myEmz];

  // Quét IGNITION trên cả board lẫn EMZ; chỉ nhìn thông tin công khai đối thủ
  for (const m of myMonsters) {
    if (!m || m.isFaceDown || m.effectUsedTurn === state.turnNumber) continue;
    const def = STARTER_CARDS[m.definitionId];
    const dslIgn = def?.effects?.find((e) => e.trigger === 'IGNITION');
    if (!dslIgn) continue;
    if (!canAffordCost(state, playerId, dslIgn.cost, m)) continue;
    if (!checkConditions(state, playerId, oppId, dslIgn.conditions, m)) continue;
    if (!hasActionTargets(state, playerId, oppId, dslIgn.actions)) continue;
    if (!dslIgn.target) {
      return { type: 'ACTIVATE_EFFECT', playerId, instanceId: m.instanceId, effectId: dslIgn.id };
    }
    if (
      dslIgn.target.side === 'OPP' &&
      dslIgn.target.zone === 'SPELL_TRAP' &&
      dslIgn.target.filter?.face === 'FACE_DOWN'
    ) {
      const targetSlot = opp.spellTraps.findIndex((s) => s?.isFaceDown);
      if (targetSlot !== -1) {
        return {
          type: 'ACTIVATE_EFFECT',
          playerId,
          instanceId: m.instanceId,
          effectId: dslIgn.id,
          targetZone: 'SPELL_TRAP',
          targetSlot,
        };
      }
    }
  }

  // Fusion trước Normal Summon để không dùng mất nguyên liệu
  const poly = [...me.hand, ...me.spellTraps].find((c) => {
    if (!c) return false;
    const def = STARTER_CARDS[c.definitionId];
    return Boolean(
      def?.effects?.some(
        (e) => e.trigger === 'ON_ACTIVATE' && e.actions.some((a) => a.op === 'FUSION_SUMMON')
      )
    );
  });
  if (poly && (poly.zone !== 'HAND' || me.spellTraps.includes(null))) {
    const fusions = [...me.extraDeck].sort((a, b) => b.currentAttack - a.currentAttack);
    for (const fusion of fusions) {
      const required = STARTER_CARDS[fusion.definitionId]?.fusionMaterials;
      if (!required) continue;
      const pool = [...me.hand, ...myMonsters].flatMap((c) => (c ? [c] : []));
      const materialIds: string[] = [];
      for (const id of required) {
        const found = pool.findIndex((c) => c.definitionId === id);
        if (found !== -1) materialIds.push(pool.splice(found, 1)[0].instanceId);
      }
      if (materialIds.length !== required.length) continue;
      const freed = (i: number) => materialIds.includes(state.emz[i]?.instanceId ?? '');
      if (state.emz.some((c, i) => c?.controllerId === playerId && !freed(i))) continue;
      const emzIndex = [0, 1].find((i) => !state.emz[i] || freed(i));
      if (emzIndex === undefined) continue;
      return {
        type: 'FUSION_SUMMON',
        playerId,
        instanceId: poly.instanceId,
        fusionId: fusion.instanceId,
        materialIds,
        emzIndex,
        position: 'ATK',
      };
    }
  }

  const field = myMonsters.flatMap((c) => (c && !c.isFaceDown ? [c] : []));
  const synchros = me.extraDeck
    .filter((c) => STARTER_CARDS[c.definitionId]?.monsterFrame === 'SYNCHRO')
    .sort((a, b) => b.currentAttack - a.currentAttack);
  for (const synchro of synchros) {
    const targetLevel = STARTER_CARDS[synchro.definitionId]?.level;
    if (targetLevel === undefined) continue;
    for (const tuner of field) {
      const tunerDef = STARTER_CARDS[tuner.definitionId];
      if (!tunerDef?.isTuner || tunerDef.rank !== undefined || tunerDef.level === undefined) continue;
      if (tuner.currentAttack >= synchro.currentAttack) continue;
      const remaining = targetLevel - tunerDef.level;
      if (remaining <= 0) continue;
      const nonTuners = field.filter((c) => {
        if (c.instanceId === tuner.instanceId) return false;
        const def = STARTER_CARDS[c.definitionId];
        return Boolean(
          def &&
            !def.isTuner &&
            def.rank === undefined &&
            def.level !== undefined &&
            c.currentAttack < synchro.currentAttack
        );
      });
      const findNonTunerCombo = (targetCount: number): typeof nonTuners | null => {
        const picked: typeof nonTuners = [];
        const dfs = (start: number, sum: number): boolean => {
          if (picked.length === targetCount) return sum === remaining;
          if (sum >= remaining) return false;
          for (let i = start; i < nonTuners.length; i += 1) {
            const candidate = nonTuners[i];
            const lvl = STARTER_CARDS[candidate.definitionId]?.level ?? 0;
            picked.push(candidate);
            if (dfs(i + 1, sum + lvl)) return true;
            picked.pop();
          }
          return false;
        };
        return dfs(0, 0) ? picked : null;
      };
      for (let count = 1; count <= Math.min(4, nonTuners.length); count += 1) {
        const combo = findNonTunerCombo(count);
        if (!combo) continue;
        const materialIds = [tuner.instanceId, ...combo.map((c) => c.instanceId)];
        const freed = (i: number) => materialIds.includes(state.emz[i]?.instanceId ?? '');
        if (state.emz.some((c, i) => c?.controllerId === playerId && !freed(i))) continue;
        const slot = [0, 1].find((i) => !state.emz[i] || freed(i));
        if (slot === undefined) continue;
        return {
          type: 'SYNCHRO_SUMMON',
          playerId,
          instanceId: synchro.instanceId,
          materialIds,
          emzIndex: slot,
          position: 'ATK',
        };
      }
    }
  }

  if (state.xyzBattledTurn === state.turnNumber) {
    const altXyzs = me.extraDeck
      .filter((x) => {
        const def = STARTER_CARDS[x.definitionId];
        if (def?.monsterFrame !== 'XYZ' || def.altXyzOverlay !== 'ANY_XYZ_AFTER_BATTLE') return false;
        return me.optUsed?.[`alt_xyz:${def.id}`] !== state.turnNumber;
      })
      .sort((a, b) => b.currentAttack - a.currentAttack);
    for (const xyz of altXyzs) {
      const def = STARTER_CARDS[xyz.definitionId]!;
      const host = myMonsters
        .filter((m): m is NonNullable<typeof m> => {
          if (!m || m.isFaceDown) return false;
          if (STARTER_CARDS[m.definitionId]?.monsterFrame !== 'XYZ') return false;
          if (m.definitionId === def.id) return false;
          if (state.phase === 'MAIN1' && !m.hasAttacked) return false;
          const freed = (i: number) => state.emz[i]?.instanceId === m.instanceId;
          if (state.emz.some((c, i) => c?.controllerId === playerId && !freed(i))) return false;
          return [0, 1].some((i) => !state.emz[i] || freed(i));
        })
        .sort((a, b) => b.overlays.length - a.overlays.length)[0];
      if (!host) continue;
      if (host.overlays.length + 1 < 2 && (def.attack ?? 0) <= host.currentAttack) continue;
      const freed = (i: number) => state.emz[i]?.instanceId === host.instanceId;
      const slot = [0, 1].find((i) => !state.emz[i] || freed(i));
      if (slot === undefined) continue;
      return {
        type: 'XYZ_SUMMON',
        playerId,
        instanceId: xyz.instanceId,
        materialIds: [host.instanceId],
        emzIndex: slot,
        position: (def.defense ?? 0) > (def.attack ?? 0) ? 'DEF' : 'ATK',
      };
    }
  }

  const emzIndex = [0, 1].find((i) => !state.emz[i]);
  if (myEmz.length === 0 && emzIndex !== undefined) {
    const xyzs = [...me.extraDeck].sort((a, b) => b.currentAttack - a.currentAttack);
    for (const xyz of xyzs) {
      const def = STARTER_CARDS[xyz.definitionId];
      if (def?.monsterFrame !== 'XYZ') continue;
      const materialIds = me.board
        .flatMap((m) =>
          m && !m.isFaceDown && STARTER_CARDS[m.definitionId]?.level === def.rank ? [m.instanceId] : []
        )
        .slice(0, 2);
      if (materialIds.length !== 2) continue;
      return {
        type: 'XYZ_SUMMON',
        playerId,
        instanceId: xyz.instanceId,
        materialIds,
        emzIndex,
        position: (def.defense ?? 0) > (def.attack ?? 0) ? 'DEF' : 'ATK',
      };
    }
  }

  if (!me.normalSummonUsed) {
    const mine = me.board
      .filter((m): m is NonNullable<typeof m> => m !== null)
      .sort((a, b) => a.currentAttack - b.currentAttack);
    for (const card of me.hand) {
      const def = STARTER_CARDS[card.definitionId];
      if (def.kind !== 'MONSTER') continue;
      const req = getRequiredTributes(def.level);
      if (req > mine.length) continue;
      const open = me.board.findIndex((s) => s === null);
      const slotIndex = open !== -1 ? open : req > 0 ? mine[0].slotIndex ?? -1 : -1;
      if (slotIndex === -1) continue;
      return {
        type: 'NORMAL_SUMMON',
        playerId,
        instanceId: card.instanceId,
        slotIndex,
        position: 'ATK',
        faceDown: false,
        tributeIds: mine.slice(0, req).map((m) => m.instanceId),
        ...foes[0]?.aim,
      };
    }
  }

  const stSlot = me.spellTraps.findIndex((s) => s === null);
  for (const card of me.hand) {
    const def = STARTER_CARDS[card.definitionId];
    if (!def || def.kind !== 'SPELL') continue;
    const dslEff = def.effects?.find((e) => e.trigger === 'ON_ACTIVATE');
    if (dslEff?.actions.some((a) => a.op === 'FUSION_SUMMON')) continue;
    if (dslEff && !canAffordCost(state, playerId, dslEff.cost, card)) continue;
    if (dslEff && !checkConditions(state, playerId, oppId, dslEff.conditions, card)) continue;
    if (dslEff && !hasActionTargets(state, playerId, oppId, dslEff.actions)) continue;

    const isField = def.spellKind === 'FIELD';
    let targetAim: { targetId?: string; targetSlot?: number } = {};

    if (isField) {
      if (me.fieldSpell && !me.fieldSpell.isFaceDown) continue;
    } else {
      if (stSlot === -1) continue;
      const tgt = dslEff?.target;
      if (tgt) {
        if (tgt.side === 'OPP' && (tgt.zone === 'MONSTERS' || tgt.zone === 'BOARD')) {
          const foe = foes.find((f) => matchesPublicCard(f.card, tgt.filter, true));
          if (!foe) continue;
          targetAim = foe.aim;
        } else if (tgt.side === 'SELF' && (tgt.zone === 'MONSTERS' || tgt.zone === 'BOARD')) {
          const ally = myMonsters.find((m) => m && matchesPublicCard(m, tgt.filter, false));
          if (!ally) continue;
          targetAim = { targetId: ally.instanceId };
        } else if (tgt.side === 'OPP' && (tgt.zone === 'SPELL_TRAP' || tgt.zone === 'BACKROW')) {
          const idx = opp.spellTraps.findIndex((s) => s && matchesPublicCard(s, tgt.filter, true));
          if (idx === -1) continue;
          const stCard = opp.spellTraps[idx]!;
          targetAim = stCard.isFaceDown ? { targetSlot: idx } : { targetId: stCard.instanceId };
        } else if (tgt.zone === 'GRAVEYARD') {
          const gy = tgt.side === 'OPP' ? opp.graveyard : me.graveyard;
          const hit = gy.find((g) => matchesDefFilter(STARTER_CARDS[g.definitionId], tgt.filter));
          if (!hit) continue;
          targetAim = { targetId: hit.instanceId };
        }
      }
    }
    return {
      type: 'PLAY_SPELL',
      playerId,
      instanceId: card.instanceId,
      slotIndex: isField ? undefined : stSlot,
      ...targetAim,
    };
  }

  const trap = me.hand.find((c) => STARTER_CARDS[c.definitionId]?.kind === 'TRAP');
  if (trap && stSlot !== -1) {
    return { type: 'SET_SPELL_TRAP', playerId, instanceId: trap.instanceId, slotIndex: stSlot };
  }

  return findAttack() ?? { type: 'END_TURN', playerId };
}