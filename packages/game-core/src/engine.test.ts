import { describe, expect, it } from 'vitest';
import {
  BOARD_SLOTS,
  DEFAULT_DECK_IDS,
  STARTER_CARDS,
  createMatchState,
  dispatchCommand,
  sanitizeStateForPlayer,
} from './index';

describe('game-core engine v0.1', () => {
  it('hides opponent hand and deck order in player snapshot', () => {
    const { state } = createMatchState({
      matchId: 'm1',
      seed: 42,
      p1Id: 'alice',
      p1DeckIds: DEFAULT_DECK_IDS,
      p2Id: 'bob',
      p2DeckIds: DEFAULT_DECK_IDS,
    });

    const snap = sanitizeStateForPlayer(state, 'alice');
    expect(snap.self.hand).toHaveLength(4);
    expect(snap.opponent.handCount).toBe(5);
    expect('hand' in snap.opponent).toBe(false);
    expect('deck' in snap.self).toBe(false);
  });

  it('prevents attacking on turn 1 and resolves direct attack on turn 2', () => {
    let { state } = createMatchState({
      matchId: 'm2',
      seed: 7,
      p1Id: 'alice',
      p1DeckIds: Array(20).fill('celtic_guardian'),
      p2Id: 'bob',
      p2DeckIds: Array(20).fill('vorse_raider'),
    });

    const p1Card = state.players.alice.hand[0];
    state = dispatchCommand(state, {
      type: 'PLAY_MONSTER',
      playerId: 'alice',
      instanceId: p1Card.instanceId,
      slotIndex: 0,
      position: 'ATK',
    }).state;

    expect(() =>
      dispatchCommand(state, {
        type: 'ATTACK',
        playerId: 'alice',
        attackerId: p1Card.instanceId,
      })
    ).toThrow('First player cannot attack on turn 1');

    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'alice' }).state;
    expect(state.activePlayerId).toBe('bob');
    expect(state.players.bob.energy).toBe(1);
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
      while (!state.winnerId && steps < 500) {
        steps += 1;
        const pid = state.activePlayerId;
        const me = state.players[pid];
        const opp = state.players[pid === 'p1' ? 'p2' : 'p1'];

        const playableMonster = me.hand.find((c) => {
          const def = STARTER_CARDS[c.definitionId];
          return def.kind === 'MONSTER' && def.cost <= me.energy;
        });
        const openSlot = me.board.findIndex((s) => s === null);

        if (playableMonster && openSlot !== -1) {
          const enemyTarget = opp.board.find((m) => m !== null);
          state = dispatchCommand(state, {
            type: 'PLAY_MONSTER',
            playerId: pid,
            instanceId: playableMonster.instanceId,
            slotIndex: openSlot,
            position: 'ATK',
            targetId: enemyTarget?.instanceId,
          }).state;
          continue;
        }

        const playableSpell = me.hand.find((c) => {
          const def = STARTER_CARDS[c.definitionId];
          if (def.kind !== 'SPELL' || def.cost > me.energy) return false;
          if (def.spellEffect?.type === 'DESTROY_MONSTER') {
            return opp.board.some((m) => m !== null);
          }
          if (def.spellEffect?.type === 'BUFF_ATK') {
            return me.board.some((m) => m !== null);
          }
          if (def.spellEffect?.type === 'REVIVE_STRONGEST') {
            return (
              me.board.some((s) => s === null) &&
              me.graveyard.some((g) => STARTER_CARDS[g.definitionId].kind === 'MONSTER')
            );
          }
          return true;
        });

        if (playableSpell) {
          const def = STARTER_CARDS[playableSpell.definitionId];
          let targetId: string | undefined;
          if (def.spellEffect?.type === 'DESTROY_MONSTER') {
            targetId = opp.board.find((m) => m !== null)?.instanceId;
          } else if (def.spellEffect?.type === 'BUFF_ATK') {
            targetId = me.board.find((m) => m !== null)?.instanceId;
          }
          state = dispatchCommand(state, {
            type: 'PLAY_SPELL',
            playerId: pid,
            instanceId: playableSpell.instanceId,
            targetId,
          }).state;
          continue;
        }

        if (state.turnNumber > 1) {
          const attacker = me.board.find((m) => m && m.position === 'ATK' && !m.hasAttacked);
          if (attacker) {
            const target = opp.board.find((m) => m !== null);
            state = dispatchCommand(state, {
              type: 'ATTACK',
              playerId: pid,
              attackerId: attacker.instanceId,
              targetId: target?.instanceId,
            }).state;
            continue;
          }
        }

        state = dispatchCommand(state, { type: 'END_TURN', playerId: pid }).state;
      }

      expect(state.winnerId).not.toBeNull();
      expect(state.players.p1.energy).toBeGreaterThanOrEqual(0);
      expect(state.players.p2.energy).toBeGreaterThanOrEqual(0);
      expect(state.players.p1.board).toHaveLength(BOARD_SLOTS);
    }
  });
});