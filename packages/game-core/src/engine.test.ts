import { describe, expect, it } from 'vitest';
import {
  BOARD_SLOTS,
  DEFAULT_DECK_IDS,
  SPELL_TRAP_SLOTS,
  chooseBotCommand,
  createMatchState,
  dispatchCommand,
  isHiddenCard,
  sanitizeEventForPlayer,
  sanitizeStateForPlayer,
} from './index';

describe('game-core engine v0.2', () => {
  it('hides opponent hand, deck order, face-down cards and private events', () => {
    let { state, events } = createMatchState({
      matchId: 'm1',
      seed: 42,
      p1Id: 'alice',
      p1DeckIds: Array(20).fill('celtic_guardian'),
      p2Id: 'bob',
      p2DeckIds: Array(20).fill('trap_hole'),
    });

    const initialSnap = sanitizeStateForPlayer(state, 'alice');
    expect(initialSnap.self.hand).toHaveLength(4);
    expect(initialSnap.opponent.handCount).toBe(5);
    expect('hand' in initialSnap.opponent).toBe(false);
    expect('deck' in initialSnap.self).toBe(false);
    expect(initialSnap.self.hand[0].instanceId.startsWith('alice_')).toBe(false);

    const bobDraw = events.find((e) => e.type === 'CARD_DRAWN' && e.playerId === 'bob');
    expect(bobDraw).toBeDefined();
    if (bobDraw) {
      const masked = sanitizeEventForPlayer(bobDraw, 'alice');
      expect(masked.type === 'CARD_DRAWN' && masked.instanceId === 'HIDDEN').toBe(true);
    }

    const aliceMon = state.players.alice.hand[0];
    expect(() =>
      dispatchCommand(state, {
        type: 'NORMAL_SUMMON',
        playerId: 'alice',
        instanceId: aliceMon.instanceId,
        slotIndex: 1,
        position: 'DEF',
        faceDown: true,
      })
    ).toThrow('Monsters cannot be set face-down');

    let res = dispatchCommand(state, {
      type: 'NORMAL_SUMMON',
      playerId: 'alice',
      instanceId: aliceMon.instanceId,
      slotIndex: 1,
      position: 'ATK',
      faceDown: false,
    });
    state = res.state;

    const bobView = sanitizeStateForPlayer(state, 'bob');
    expect(isHiddenCard(bobView.opponent.board[1])).toBe(false);

    const maskedSummon = sanitizeEventForPlayer(
      {
        type: 'MONSTER_SUMMONED',
        playerId: 'alice',
        instanceId: aliceMon.instanceId,
        slotIndex: 1,
        position: 'DEF',
        faceDown: true,
      },
      'bob'
    );
    expect(maskedSummon.type === 'MONSTER_SUMMONED' && maskedSummon.instanceId === 'HIDDEN').toBe(true);

    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'alice' }).state;
    const bobTrap = state.players.bob.hand[0];
    res = dispatchCommand(state, {
      type: 'SET_SPELL_TRAP',
      playerId: 'bob',
      instanceId: bobTrap.instanceId,
      slotIndex: 2,
    });
    state = res.state;

    const aliceView = sanitizeStateForPlayer(state, 'alice');
    expect(isHiddenCard(aliceView.opponent.spellTraps[2])).toBe(true);
    expect(aliceView.opponent.spellTraps[2] && 'definitionId' in aliceView.opponent.spellTraps[2]).toBe(false);

    const maskedSet = sanitizeEventForPlayer(
      res.events.find((e) => e.type === 'CARD_SET')!,
      'alice'
    );
    expect(maskedSet.type === 'CARD_SET' && maskedSet.instanceId === 'HIDDEN').toBe(true);
  });

  it('enforces turn-1 attack block, normal summon limit and tribute summon', () => {
    const p1Deck = [...Array(10).fill('celtic_guardian'), ...Array(10).fill('summoned_skull')];
    const p2Deck = Array(20).fill('vorse_raider');
    let { state } = createMatchState({
      matchId: 'm2',
      seed: 1,
      p1Id: 'alice',
      p1DeckIds: p1Deck,
      p2Id: 'bob',
      p2DeckIds: p2Deck,
    });

    const celtic = state.players.alice.hand.find((c) => c.definitionId === 'celtic_guardian');
    if (!celtic) {
      state.players.alice.hand[0].definitionId = 'celtic_guardian';
    }
    const firstMon = state.players.alice.hand.find((c) => c.definitionId === 'celtic_guardian')!;
    const secondMon = state.players.alice.hand.find((c) => c.instanceId !== firstMon.instanceId)!;

    state = dispatchCommand(state, {
      type: 'NORMAL_SUMMON',
      playerId: 'alice',
      instanceId: firstMon.instanceId,
      slotIndex: 0,
      position: 'ATK',
    }).state;

    expect(() =>
      dispatchCommand(state, {
        type: 'NORMAL_SUMMON',
        playerId: 'alice',
        instanceId: secondMon.instanceId,
        slotIndex: 1,
        position: 'ATK',
      })
    ).toThrow('Normal Summon already used this turn');

    expect(() =>
      dispatchCommand(state, {
        type: 'ATTACK',
        playerId: 'alice',
        attackerId: firstMon.instanceId,
      })
    ).toThrow('First player cannot attack on turn 1');

    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'alice' }).state;
    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'bob' }).state;

    const skull = state.players.alice.hand.find((c) => c.definitionId === 'summoned_skull');
    if (skull) {
      state = dispatchCommand(state, {
        type: 'NORMAL_SUMMON',
        playerId: 'alice',
        instanceId: skull.instanceId,
        slotIndex: 0,
        position: 'ATK',
        tributeIds: [firstMon.instanceId],
      }).state;
      expect(state.players.alice.board[0]?.definitionId).toBe('summoned_skull');
      expect(state.players.alice.graveyard.some((g) => g.instanceId === firstMon.instanceId)).toBe(true);
    }
  });

  it('triggers trap hole on summon and resolves attack against DEF targetSlot', () => {
    let { state } = createMatchState({
      matchId: 'm3',
      seed: 9,
      p1Id: 'alice',
      p1DeckIds: Array(20).fill('trap_hole'),
      p2Id: 'bob',
      p2DeckIds: Array(20).fill('vorse_raider'),
    });

    const trap = state.players.alice.hand[0];
    state = dispatchCommand(state, {
      type: 'SET_SPELL_TRAP',
      playerId: 'alice',
      instanceId: trap.instanceId,
      slotIndex: 0,
    }).state;
    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'alice' }).state;

    const raider = state.players.bob.hand[0];
    const summonRes = dispatchCommand(state, {
      type: 'NORMAL_SUMMON',
      playerId: 'bob',
      instanceId: raider.instanceId,
      slotIndex: 0,
      position: 'ATK',
    });
    state = summonRes.state;
    expect(summonRes.events.some((e) => e.type === 'TRAP_TRIGGERED')).toBe(true);
    expect(state.players.bob.board[0]).toBeNull();
    expect(state.players.alice.spellTraps[0]).toBeNull();

    let match2 = createMatchState({
      matchId: 'm4',
      seed: 12,
      p1Id: 'alice',
      p1DeckIds: Array(20).fill('kuriboh_guard'),
      p2Id: 'bob',
      p2DeckIds: Array(20).fill('celtic_guardian'),
    }).state;

    const wall = match2.players.alice.hand[0];
    match2 = dispatchCommand(match2, {
      type: 'NORMAL_SUMMON',
      playerId: 'alice',
      instanceId: wall.instanceId,
      slotIndex: 2,
      position: 'DEF',
      faceDown: false,
    }).state;
    match2 = dispatchCommand(match2, { type: 'END_TURN', playerId: 'alice' }).state;

    const attacker = match2.players.bob.hand[0];
    match2 = dispatchCommand(match2, {
      type: 'NORMAL_SUMMON',
      playerId: 'bob',
      instanceId: attacker.instanceId,
      slotIndex: 0,
      position: 'ATK',
    }).state;
    const bobHpBefore = match2.players.bob.hp;
    match2 = dispatchCommand(match2, {
      type: 'ATTACK',
      playerId: 'bob',
      attackerId: attacker.instanceId,
      targetSlot: 2,
    }).state;

    expect(match2.players.alice.board[2]?.isFaceDown).toBe(false);
    expect(match2.players.bob.hp).toBe(bobHpBefore - 400);
  });

  it('completes 1,000 automated bot-vs-bot matches cleanly without deadlocks', () => {
    for (let seed = 1; seed <= 1000; seed += 1) {
      let { state } = createMatchState({
        matchId: `fuzz_${seed}`,
        seed,
        p1Id: 'p1',
        p1DeckIds: DEFAULT_DECK_IDS,
        p2Id: 'p2',
        p2DeckIds: DEFAULT_DECK_IDS,
      });

      let steps = 0;
      while (!state.winnerId && steps < 2000) {
        steps += 1;
        state = dispatchCommand(state, chooseBotCommand(state, state.activePlayerId)).state;
      }

      expect(state.winnerId).not.toBeNull();
      expect(state.players.p1.board).toHaveLength(BOARD_SLOTS);
      expect(state.players.p1.spellTraps).toHaveLength(SPELL_TRAP_SLOTS);
      expect(state.players.p2.board).toHaveLength(BOARD_SLOTS);
      expect(state.players.p2.spellTraps).toHaveLength(SPELL_TRAP_SLOTS);
    }
  });
});
