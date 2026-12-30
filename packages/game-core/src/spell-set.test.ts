import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DECK_IDS,
  DEFAULT_EXTRA_DECK_IDS,
  STARTER_CARDS,
  createMatchState,
  dispatchCommand,
} from './index';

function makeStateWithOnly(cardId: string) {
  const { state } = createMatchState({
    matchId: `spell_set_${cardId}`,
    seed: 1,
    p1Id: 'p1',
    p1DeckIds: Array.from({ length: 20 }, () => cardId),
    p1ExtraDeckIds: [],
    p2Id: 'p2',
    p2DeckIds: DEFAULT_DECK_IDS,
    p2ExtraDeckIds: DEFAULT_EXTRA_DECK_IDS,
  });
  state.activePlayerId = 'p1';
  return state;
}

describe('SET_SPELL_TRAP trap-only rule', () => {
  it('rejects setting a normal spell face-down', () => {
    const normalSpell = Object.values(STARTER_CARDS).find(
      (c) => c.kind === 'SPELL' && c.spellKind !== 'FIELD'
    );
    expect(normalSpell).toBeDefined();
    const state = makeStateWithOnly(normalSpell!.id);
    const card = state.players.p1.hand[0];

    expect(() =>
      dispatchCommand(state, {
        type: 'SET_SPELL_TRAP',
        playerId: 'p1',
        instanceId: card.instanceId,
        slotIndex: 0,
      })
    ).toThrow(/trap/i);
  });

  it('rejects setting a field spell face-down', () => {
    const fieldSpell = Object.values(STARTER_CARDS).find(
      (c) => c.kind === 'SPELL' && c.spellKind === 'FIELD'
    );
    expect(fieldSpell).toBeDefined();
    const state = makeStateWithOnly(fieldSpell!.id);
    const card = state.players.p1.hand[0];

    expect(() =>
      dispatchCommand(state, {
        type: 'SET_SPELL_TRAP',
        playerId: 'p1',
        instanceId: card.instanceId,
      })
    ).toThrow(/trap/i);
  });

  it('still allows setting a trap face-down', () => {
    const trap = Object.values(STARTER_CARDS).find((c) => c.kind === 'TRAP');
    expect(trap).toBeDefined();
    const state = makeStateWithOnly(trap!.id);
    const card = state.players.p1.hand[0];

    const res = dispatchCommand(state, {
      type: 'SET_SPELL_TRAP',
      playerId: 'p1',
      instanceId: card.instanceId,
      slotIndex: 0,
    });
    expect(res.state.players.p1.spellTraps[0]?.instanceId).toBe(card.instanceId);
    expect(res.state.players.p1.spellTraps[0]?.isFaceDown).toBe(true);
  });
});
