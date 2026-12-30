import { describe, expect, it } from 'vitest';
import { createMatchState, dispatchCommand } from './reducer';
import { sanitizeStateForPlayer } from './sanitize';
import type { GameCommand, GameState } from './types';

function setup() {
  const deck = [
    'polymerization',
    'dark_magician',
    'dark_magician_girl',
    ...Array<string>(17).fill('celtic_guardian'),
  ];
  const { state } = createMatchState({
    matchId: 'm1',
    seed: 1,
    p1Id: 'p1',
    p1DeckIds: deck,
    p1ExtraDeckIds: ['twin_magicians'],
    p2Id: 'p2',
    p2DeckIds: deck,
  });
  const p1 = state.players.p1;
  const all = [...p1.hand, ...p1.deck];
  const take = (id: string) => all.find((c) => c.definitionId === id)!;
  p1.hand = [take('polymerization'), take('dark_magician'), take('dark_magician_girl')];
  p1.hand.forEach((c) => (c.zone = 'HAND'));
  p1.deck = all.filter((c) => !p1.hand.includes(c));
  const command: Extract<GameCommand, { type: 'FUSION_SUMMON' }> = {
    type: 'FUSION_SUMMON',
    playerId: 'p1',
    instanceId: p1.hand[0].instanceId,
    fusionId: p1.extraDeck[0].instanceId,
    materialIds: [p1.hand[1].instanceId, p1.hand[2].instanceId],
    emzIndex: 0,
    position: 'ATK',
  };
  return { state, command };
}

describe('Fusion Summon', () => {
  it('summons from hand materials without using the normal summon', () => {
    const { state, command } = setup();
    const next: GameState = dispatchCommand(state, command).state;
    expect(next.emz[0]?.definitionId).toBe('twin_magicians');
    expect(next.players.p1.hand).toHaveLength(0);
    expect(next.players.p1.extraDeck).toHaveLength(0);
    expect(next.players.p1.graveyard).toHaveLength(3);
    expect(next.players.p1.normalSummonUsed).toBe(false);
  });

  it('accepts a material from the board', () => {
    const { state, command } = setup();
    const card = state.players.p1.hand.pop()!;
    card.zone = 'BOARD';
    card.position = 'ATK';
    state.players.p1.board[2] = card;
    const next = dispatchCommand(state, command).state;
    expect(next.players.p1.board[2]).toBeNull();
    expect(next.emz[0]?.definitionId).toBe('twin_magicians');
  });

  it('rejects wrong or duplicate materials', () => {
    const { state, command } = setup();
    const [a] = command.materialIds;
    expect(() => dispatchCommand(state, { ...command, materialIds: [a] })).toThrow();
    expect(() => dispatchCommand(state, { ...command, materialIds: [a, a] })).toThrow();
  });

  it('rejects activation through PLAY_SPELL', () => {
    const { state, command } = setup();
    expect(() =>
      dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: command.instanceId })
    ).toThrow();
  });

  it('hides the Extra Deck from the opponent', () => {
    const { state, command } = setup();
    const view = sanitizeStateForPlayer(state, 'p2');
    expect(view.opponent.extraDeckCount).toBe(1);
    expect(JSON.stringify(view)).not.toContain('twin_magicians');
    expect(JSON.stringify(view)).not.toContain(command.fusionId);
  });
});