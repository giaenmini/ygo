import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import { DEFAULT_DECK_IDS, DEFAULT_EXTRA_DECK_IDS } from './cards';
import { createMatchState, dispatchCommand } from './reducer';

describe('bot with Synchro', () => {
  it('plays 500 matches without illegal commands and performs Synchro Summons', () => {
    let summons = 0;
    for (let seed = 1; seed <= 500; seed += 1) {
      let { state } = createMatchState({
        matchId: `synchro-${seed}`,
        seed,
        p1Id: 'p1',
        p1DeckIds: DEFAULT_DECK_IDS,
        p1ExtraDeckIds: DEFAULT_EXTRA_DECK_IDS,
        p2Id: 'p2',
        p2DeckIds: DEFAULT_DECK_IDS,
        p2ExtraDeckIds: DEFAULT_EXTRA_DECK_IDS,
      });
      for (let step = 0; step < 2000 && !state.winnerId; step += 1) {
        const command = chooseBotCommand(state, state.activePlayerId);
        if (command.type === 'SYNCHRO_SUMMON') summons += 1;
        state = dispatchCommand(state, command).state;
      }
      expect(state.winnerId).not.toBeNull();
    }
    expect(summons).toBeGreaterThan(0);
  });
});