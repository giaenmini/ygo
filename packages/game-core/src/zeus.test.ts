import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import { STARTER_CARDS } from './cards';
import { createMatchState, dispatchCommand } from './reducer';
import { sanitizeStateForPlayer } from './sanitize';
import type { CardInstance, GameState } from './types';

function setupZeusMatch() {
  const { state } = createMatchState({
    matchId: 'zeus-test',
    seed: 7,
    p1Id: 'p1',
    p1DeckIds: Array(20).fill('celtic_guardian'),
    p1ExtraDeckIds: ['rune_breaker', 'divine_arsenal_aa_zeus'],
    p2Id: 'p2',
    p2DeckIds: Array(20).fill('celtic_guardian'),
  });
  const runeId = state.players.p1.extraDeck[0].instanceId;
  const zeusId = state.players.p1.extraDeck[1].instanceId;
  return { state, runeId, zeusId };
}

function placeMonster(
  state: GameState,
  playerId: 'p1' | 'p2',
  slot: number,
  definitionId: string,
  position: 'ATK' | 'DEF' = 'ATK',
  isFaceDown = false
): CardInstance {
  const card = state.players[playerId].hand.pop()!;
  Object.assign(card, { definitionId, zone: 'BOARD', slotIndex: slot, position, isFaceDown });
  state.players[playerId].board[slot] = card;
  return card;
}

function summonRuneBreaker(state: GameState, runeId: string): GameState {
  const m1 = placeMonster(state, 'p1', 0, 'celtic_guardian');
  const m2 = placeMonster(state, 'p1', 1, 'celtic_guardian');
  return dispatchCommand(state, {
    type: 'XYZ_SUMMON',
    playerId: 'p1',
    instanceId: runeId,
    materialIds: [m1.instanceId, m2.instanceId],
    emzIndex: 0,
    position: 'ATK',
  }).state;
}

function advanceToTurn3(state: GameState): GameState {
  const s1 = dispatchCommand(state, { type: 'END_TURN', playerId: 'p1' }).state;
  return dispatchCommand(s1, { type: 'END_TURN', playerId: 'p2' }).state;
}

describe('Divine Arsenal AA-ZEUS - Sky Thunder', () => {
  it('từ chối gọi đè 1 quái Xyz nếu chưa có quái Xyz giao chiến trong lượt', () => {
    const { state, runeId, zeusId } = setupZeusMatch();
    const s = summonRuneBreaker(state, runeId);
    expect(() =>
      dispatchCommand(s, {
        type: 'XYZ_SUMMON',
        playerId: 'p1',
        instanceId: zeusId,
        materialIds: [runeId],
        emzIndex: 0,
        position: 'ATK',
      })
    ).toThrow('An Xyz monster must have battled this turn');
  });

  it('không đánh dấu giao chiến nếu đòn đánh bị bẫy chặn', () => {
    const { state, runeId } = setupZeusMatch();
    let s = summonRuneBreaker(state, runeId);
    const s1 = dispatchCommand(s, { type: 'END_TURN', playerId: 'p1' }).state;
    const trap = s1.players.p2.hand.pop()!;
    Object.assign(trap, { definitionId: 'mirror_force', zone: 'SPELL_TRAP', slotIndex: 0, isFaceDown: true, setTurn: s1.turnNumber });
    s1.players.p2.spellTraps[0] = trap;
    s = dispatchCommand(s1, { type: 'END_TURN', playerId: 'p2' }).state;
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    const afterTrap = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId }).state;
    expect(afterTrap.xyzBattledTurn).toBeUndefined();
  });

  it('cho phép gọi đè lên Xyz ở EMZ trong MP2, chuyển toàn bộ overlay cũ và giữ kín snapshot', () => {
    const { state, runeId, zeusId } = setupZeusMatch();
    let s = summonRuneBreaker(state, runeId);
    s = advanceToTurn3(s);
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId }).state;
    expect(s.xyzBattledTurn).toBe(s.turnNumber);
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    expect(s.phase).toBe('MAIN2');
    s = dispatchCommand(s, {
      type: 'XYZ_SUMMON',
      playerId: 'p1',
      instanceId: zeusId,
      materialIds: [runeId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(s.emz[0]?.definitionId).toBe('divine_arsenal_aa_zeus');
    expect(s.emz[0]?.overlays).toHaveLength(3);
    expect(s.players.p1.graveyard).toHaveLength(0);
    const p1Snap = sanitizeStateForPlayer(s, 'p1');
    const p2Snap = sanitizeStateForPlayer(s, 'p2');
    expect(p1Snap.xyzBattledTurn).toBe(s.turnNumber);
    expect(p1Snap.self.usedAltXyzIds).toEqual(['divine_arsenal_aa_zeus']);
    expect(p2Snap.self.usedAltXyzIds).toBeUndefined();
    expect(p2Snap.xyzBattledTurn).toBe(s.turnNumber);
  });

  it('quét sạch quái và phép/bẫy đối thủ, đưa toàn bộ overlay vào mộ khi Zeus rời sân', () => {
    const { state, runeId, zeusId } = setupZeusMatch();
    let s = summonRuneBreaker(state, runeId);
    s = advanceToTurn3(s);
    const foeMon = placeMonster(s, 'p2', 0, 'celtic_guardian');
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId, targetId: foeMon.instanceId }).state;
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    placeMonster(s, 'p2', 1, 'celtic_guardian');
    const foeTrap = s.players.p2.hand.pop()!;
    Object.assign(foeTrap, { definitionId: 'mirror_force', zone: 'SPELL_TRAP', slotIndex: 1, isFaceDown: true, setTurn: 2 });
    s.players.p2.spellTraps[1] = foeTrap;
    s = dispatchCommand(s, {
      type: 'XYZ_SUMMON',
      playerId: 'p1',
      instanceId: zeusId,
      materialIds: [runeId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    s = dispatchCommand(s, { type: 'ACTIVATE_EFFECT', playerId: 'p1', instanceId: zeusId }).state;
    expect(s.emz[0]?.overlays).toHaveLength(1);
    expect(s.players.p2.board.every((c) => c === null)).toBe(true);
    expect(s.players.p2.spellTraps.every((c) => c === null)).toBe(true);
    expect(s.players.p1.graveyard).toHaveLength(2);
    const hole = s.players.p1.hand[0];
    hole.definitionId = 'dark_hole';
    s = dispatchCommand(s, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: hole.instanceId }).state;
    expect(s.emz[0]).toBeNull();
    expect(s.players.p1.graveyard).toHaveLength(5);
  });

  it('cho phép kích hoạt Zeus wipe khi đối thủ chỉ có quái (không có S/T)', () => {
    const { state, runeId, zeusId } = setupZeusMatch();
    let s = summonRuneBreaker(state, runeId);
    s = advanceToTurn3(s);
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId }).state;
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, {
      type: 'XYZ_SUMMON',
      playerId: 'p1',
      instanceId: zeusId,
      materialIds: [runeId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    placeMonster(s, 'p2', 0, 'celtic_guardian');
    s = dispatchCommand(s, { type: 'ACTIVATE_EFFECT', playerId: 'p1', instanceId: zeusId }).state;
    expect(s.players.p2.board.every((c) => c === null)).toBe(true);
    expect(s.emz[0]?.overlays).toHaveLength(1);
  });

  it('từ chối gọi đè Zeus 2 lần trong cùng 1 lượt', () => {
    const { state } = createMatchState({
      matchId: 'zeus-opt',
      seed: 9,
      p1Id: 'p1',
      p1DeckIds: Array(20).fill('celtic_guardian'),
      p1ExtraDeckIds: ['rune_breaker', 'divine_arsenal_aa_zeus', 'divine_arsenal_aa_zeus'],
      p2Id: 'p2',
      p2DeckIds: Array(20).fill('celtic_guardian'),
    });
    const runeId = state.players.p1.extraDeck[0].instanceId;
    const z1 = state.players.p1.extraDeck[1].instanceId;
    const z2 = state.players.p1.extraDeck[2].instanceId;
    let s = summonRuneBreaker(state, runeId);
    s = advanceToTurn3(s);
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId }).state;
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, {
      type: 'XYZ_SUMMON',
      playerId: 'p1',
      instanceId: z1,
      materialIds: [runeId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(() =>
      dispatchCommand(s, {
        type: 'XYZ_SUMMON',
        playerId: 'p1',
        instanceId: z2,
        materialIds: [z1],
        emzIndex: 0,
        position: 'ATK',
      })
    ).toThrow('Alternate Xyz Summon already used this turn');
  });

  it('bot tự gọi đè Zeus ở MP2 sau khi Xyz đánh và kích hoạt wipe khi đối thủ có bài', () => {
    const { state, runeId } = setupZeusMatch();
    let s = summonRuneBreaker(state, runeId);
    s = advanceToTurn3(s);
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    s = dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: runeId }).state;
    s = dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
    placeMonster(s, 'p2', 0, 'celtic_guardian');
    const c1 = chooseBotCommand(s, 'p1');
    expect(c1.type).toBe('XYZ_SUMMON');
    expect(c1.type === 'XYZ_SUMMON' && c1.materialIds).toEqual([runeId]);
    s = dispatchCommand(s, c1).state;
    expect(s.emz[0]?.definitionId).toBe('divine_arsenal_aa_zeus');
    const c2 = chooseBotCommand(s, 'p1');
    expect(c2.type).toBe('ACTIVATE_EFFECT');
    s = dispatchCommand(s, c2).state;
    expect(s.players.p2.board.every((c) => c === null)).toBe(true);
  });

  it('bot gọi được Synchro 3 nguyên liệu (1 Tuner + 2 non-Tuner)', () => {
    const defs = Object.values(STARTER_CARDS);
    const synchro = defs.find(
      (d) =>
        d.monsterFrame === 'SYNCHRO' &&
        d.level !== undefined &&
        d.level >= 5 &&
        d.level <= 10 &&
        d.attack !== undefined
    )!;
    const tuner = defs.find(
      (d) =>
        d.kind === 'MONSTER' &&
        d.isTuner &&
        d.rank === undefined &&
        d.level !== undefined &&
        d.level < synchro.level! - 1 &&
        (d.attack ?? 0) < (synchro.attack ?? 0)
    )!;
    const rem = synchro.level! - tuner.level!;
    const nonTuners = defs.filter(
      (d) =>
        d.kind === 'MONSTER' &&
        !d.isTuner &&
        d.rank === undefined &&
        d.level !== undefined &&
        (d.attack ?? 0) < (synchro.attack ?? 0) &&
        !d.effects?.some((e) => e.trigger === 'IGNITION')
    );
    const n1 = nonTuners.find((a) => nonTuners.some((b) => a.level! + b.level! === rem))!;
    const n2 = nonTuners.find((b) => n1.level! + b.level! === rem)!;
    const { state } = createMatchState({
      matchId: 'synchro-3',
      seed: 12,
      p1Id: 'p1',
      p1DeckIds: Array(20).fill('celtic_guardian'),
      p1ExtraDeckIds: [synchro.id],
      p2Id: 'p2',
      p2DeckIds: Array(20).fill('celtic_guardian'),
    });
    state.players.p1.hand = [];
    const ct = {
      instanceId: 't_1',
      definitionId: tuner.id,
      ownerId: 'p1',
      controllerId: 'p1',
      zone: 'BOARD' as const,
      slotIndex: 0,
      position: 'ATK' as const,
      isFaceDown: false,
      hasAttacked: false,
      hasChangedPosition: false,
      atkModifier: 0,
      defModifier: 0,
      currentAttack: tuner.attack ?? 0,
      currentDefense: tuner.defense ?? 0,
      overlays: [],
    };
    const c1 = { ...ct, instanceId: 'nt_1', definitionId: n1.id, slotIndex: 1, currentAttack: n1.attack ?? 0, currentDefense: n1.defense ?? 0 };
    const c2 = { ...ct, instanceId: 'nt_2', definitionId: n2.id, slotIndex: 2, currentAttack: n2.attack ?? 0, currentDefense: n2.defense ?? 0 };
    state.players.p1.board[0] = ct;
    state.players.p1.board[1] = c1;
    state.players.p1.board[2] = c2;
    const cmd = chooseBotCommand(state, 'p1');
    expect(cmd.type).toBe('SYNCHRO_SUMMON');
    if (cmd.type === 'SYNCHRO_SUMMON') {
      expect(cmd.materialIds).toHaveLength(3);
      expect(cmd.instanceId).toBe(state.players.p1.extraDeck[0].instanceId);
    }
    const next = dispatchCommand(state, cmd).state;
    expect(next.emz[0]?.definitionId).toBe(synchro.id);
  });
});