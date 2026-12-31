import { STARTER_CARDS, getRequiredTributes } from './index';
import type { GameState } from './index';
import type { dispatchCommand } from './reducer';

type Command = Parameters<typeof dispatchCommand>[1];

type Foe = { aim: { targetId?: string; targetSlot?: number }; power: number | null };

export function chooseBotCommand(state: GameState, playerId: string): Command {
  const me = state.players[playerId];
  const oppId = Object.keys(state.players).find((id) => id !== playerId)!;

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
    ...state.players[oppId].board,
    ...state.emz.filter((m) => m?.controllerId === oppId),
  ];
  const foes = foeMonsters.flatMap((m): Foe[] => {
    if (!m) return [];
    if (m.isFaceDown) return [{ aim: { targetSlot: m.slotIndex }, power: null }];
    const power = m.position === 'ATK' ? m.currentAttack : m.currentDefense;
    return [{ aim: { targetId: m.instanceId }, power }];
  });

  const findAttack = (): Command | null => {
    if (state.turnNumber === 1 || state.phase === 'MAIN2') return null;
    for (const m of [...me.board, ...state.emz.filter((c) => c?.controllerId === playerId)]) {
      if (!m || m.isFaceDown || m.position !== 'ATK' || m.hasAttacked) continue;
      // Không lao vào quái ngửa mạnh hơn
      const target = foes.find((f) => f.power === null || m.currentAttack >= f.power);
      if (foes.length > 0 && !target) continue;
      return { type: 'ATTACK', playerId, attackerId: m.instanceId, ...target?.aim };
    }
    return null;
  };
  if (state.phase === 'BATTLE') return findAttack() ?? { type: 'NEXT_PHASE', playerId };


  const myEmz = state.emz.filter((m) => m?.controllerId === playerId);
  const myMonsters = [...me.board, ...myEmz];

  // Dùng hiệu ứng Xyz / Ignition; chỉ nhìn vị trí ô úp của đối thủ
  for (const m of myEmz) {
    if (!m || m.isFaceDown || m.effectUsedTurn === state.turnNumber) continue;
    const def = STARTER_CARDS[m.definitionId];
    const dslIgn = def?.effects?.find((e) => e.trigger === 'IGNITION');
    if (dslIgn) {
      if (dslIgn.cost?.type === 'DETACH_XYZ' && m.overlays.length < dslIgn.cost.amount) continue;
      if (!dslIgn.target) {
        return { type: 'ACTIVATE_EFFECT', playerId, instanceId: m.instanceId, effectId: dslIgn.id };
      }
      if (
        dslIgn.target.side === 'OPP' &&
        dslIgn.target.zone === 'SPELL_TRAP' &&
        dslIgn.target.filter?.face === 'FACE_DOWN'
      ) {
        const targetSlot = state.players[oppId].spellTraps.findIndex((s) => s?.isFaceDown);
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
      continue;
    }
    if (m.overlays.length === 0) continue;
    const effect = def?.xyzEffect;
    if (!effect) continue;
    if (effect.type === 'HEAL_SELF') {
      return { type: 'ACTIVATE_EFFECT', playerId, instanceId: m.instanceId };
    }
    const targetSlot = state.players[oppId].spellTraps.findIndex((s) => s?.isFaceDown);
    if (targetSlot !== -1) {
      return { type: 'ACTIVATE_EFFECT', playerId, instanceId: m.instanceId, targetSlot };
    }
  }

  // Fusion trước Normal Summon để không dùng mất nguyên liệu
  const poly = [...me.hand, ...me.spellTraps].find((c) => {
    if (!c) return false;
    const def = STARTER_CARDS[c.definitionId];
    return (
      def?.spellEffect?.type === 'FUSION' ||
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

  // Synchro: 1 Tuner + 1 non-Tuner on own side, never for a weaker monster
  const field = myMonsters.flatMap((c) => (c && !c.isFaceDown ? [c] : []));
  const synchros = me.extraDeck
    .filter((c) => STARTER_CARDS[c.definitionId]?.monsterFrame === 'SYNCHRO')
    .sort((a, b) => b.currentAttack - a.currentAttack);
  for (const synchro of synchros) {
    const level = STARTER_CARDS[synchro.definitionId]?.level;
    for (const tuner of field) {
      const tunerDef = STARTER_CARDS[tuner.definitionId];
      if (!tunerDef?.isTuner) continue;
      const other = field.find((c) => {
        const def = STARTER_CARDS[c.definitionId];
        if (!def || def.isTuner || def.level === undefined) return false;
        return (tunerDef.level ?? 0) + def.level === level && c.currentAttack < synchro.currentAttack;
      });
      if (!other) continue;
      const materialIds = [tuner.instanceId, other.instanceId];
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
    if (def.kind !== 'SPELL' || !def.spellEffect) continue;
    const effect = def.spellEffect.type;
    if (effect === 'FUSION') continue;
    const isField = def.spellKind === 'FIELD';
    const ally = myMonsters.find((m) => m && !m.isFaceDown);
    if (isField) {
      if (me.fieldSpell && !me.fieldSpell.isFaceDown) continue;
    } else {
      if (stSlot === -1) continue;
      if (effect === 'DESTROY_MONSTER' && foes.length === 0) continue;
      if (effect === 'BUFF_ATK' && !ally) continue;
      if (
        effect === 'REVIVE_STRONGEST' &&
        !(
          me.board.some((s) => s === null) &&
          me.graveyard.some((g) => STARTER_CARDS[g.definitionId]?.kind === 'MONSTER')
        )
      )
        continue;
    }
    return {
      type: 'PLAY_SPELL',
      playerId,
      instanceId: card.instanceId,
      slotIndex: isField ? undefined : stSlot,
      ...(effect === 'DESTROY_MONSTER' ? foes[0]?.aim : {}),
      ...(effect === 'BUFF_ATK' && ally ? { targetId: ally.instanceId } : {}),
    };
  }

  const trap = me.hand.find((c) => STARTER_CARDS[c.definitionId]?.kind === 'TRAP');
  if (trap && stSlot !== -1) {
    return { type: 'SET_SPELL_TRAP', playerId, instanceId: trap.instanceId, slotIndex: stSlot };
  }

  return findAttack() ?? { type: 'END_TURN', playerId };
}
