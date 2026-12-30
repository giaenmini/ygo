import { STARTER_CARDS, getRequiredTributes } from './index';
import type { GameState } from './index';
import type { dispatchCommand } from './reducer';

type Command = Parameters<typeof dispatchCommand>[1];

type Foe = { aim: { targetId?: string; targetSlot?: number }; power: number | null };

export function chooseBotCommand(state: GameState, playerId: string): Command {
  const me = state.players[playerId];
  const oppId = Object.keys(state.players).find((id) => id !== playerId)!;

  // Chỉ giữ thông tin công khai: bài úp chỉ còn vị trí ô
  const foes = state.players[oppId].board.flatMap((m): Foe[] => {
    if (!m) return [];
    if (m.isFaceDown) return [{ aim: { targetSlot: m.slotIndex }, power: null }];
    const power =
      m.position === 'ATK' ? m.currentAttack : STARTER_CARDS[m.definitionId].defense ?? 0;
    return [{ aim: { targetId: m.instanceId }, power }];
  });

  const flip = me.board.find(
    (m) => m && m.isFaceDown && m.summonedTurn !== state.turnNumber && !m.hasChangedPosition
  );
  if (flip) return { type: 'CHANGE_POSITION', playerId, instanceId: flip.instanceId };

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
      const faceDown = (def.defense ?? 0) > (def.attack ?? 0) && req === 0;
      return {
        type: 'NORMAL_SUMMON',
        playerId,
        instanceId: card.instanceId,
        slotIndex,
        position: faceDown ? 'DEF' : 'ATK',
        faceDown,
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
    const isField = def.spellKind === 'FIELD';
    const ally = me.board.find((m) => m && !m.isFaceDown);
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

  if (state.turnNumber > 1) {
    for (const m of me.board) {
      if (!m || m.isFaceDown || m.position !== 'ATK' || m.hasAttacked) continue;
      // Không lao vào quái ngửa mạnh hơn
      const target = foes.find((f) => f.power === null || m.currentAttack >= f.power);
      if (foes.length > 0 && !target) continue;
      return { type: 'ATTACK', playerId, attackerId: m.instanceId, ...target?.aim };
    }
  }

  return { type: 'END_TURN', playerId };
}