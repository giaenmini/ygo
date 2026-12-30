import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import { DEFAULT_DECK_IDS, DEFAULT_EXTRA_DECK_IDS } from './cards';
import { createMatchState, dispatchCommand } from './reducer';

function newMatch(seed: number) {
  return createMatchState({
    matchId: `m${seed}`,
    seed,
    p1Id: 'p1',
    p1DeckIds: DEFAULT_DECK_IDS,
    p1ExtraDeckIds: DEFAULT_EXTRA_DECK_IDS,
    p2Id: 'p2',
    p2DeckIds: DEFAULT_DECK_IDS,
    p2ExtraDeckIds: DEFAULT_EXTRA_DECK_IDS,
  }).state;
}

describe('bot with Fusion', () => {
  it('targets an enemy monster that sits in the Extra Monster Zone', () => {
    const state = newMatch(1);
    state.turnNumber = 3;
    const { p1, p2 } = state.players;
    const attacker = [...p1.deck, ...p1.hand].find((c) => c.definitionId === 'blue_eyes')!;
    Object.assign(attacker, { zone: 'BOARD', position: 'ATK', slotIndex: 0 });
    p1.board[0] = attacker;
    p1.hand = [];
    const target = p2.extraDeck.find((c) => c.definitionId === 'forest_guardian')!;
    Object.assign(target, { zone: 'EMZ', position: 'ATK', slotIndex: 1 });
    state.emz[1] = target;

    const command = chooseBotCommand(state, 'p1');
    expect(command).toMatchObject({ type: 'ATTACK', targetId: target.instanceId });
    expect(dispatchCommand(state, command).state.emz[1]).toBeNull();
  });

  it('plays 500 matches without illegal commands and performs Fusion Summons', () => {
    let fusions = 0;
    for (let seed = 1; seed <= 500; seed += 1) {
      let state = newMatch(seed);
      for (let step = 0; step < 2000 && !state.winnerId; step += 1) {
        const command = chooseBotCommand(state, state.activePlayerId);
        if (command.type === 'FUSION_SUMMON') fusions += 1;
        state = dispatchCommand(state, command).state;
      }
      expect(state.winnerId).not.toBeNull();
    }
    expect(fusions).toBeGreaterThan(0);
  });
});
