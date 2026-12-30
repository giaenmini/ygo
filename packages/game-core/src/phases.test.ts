import { describe, expect, it } from 'vitest';
import { createMatchState, dispatchCommand } from './reducer';
import type { GameState } from './types';

function setup(turnNumber = 3): GameState {
  const { state } = createMatchState({
    matchId: 'phases',
    seed: 1,
    p1Id: 'p1',
    p1DeckIds: Array(20).fill('celtic_guardian'),
    p2Id: 'p2',
    p2DeckIds: Array(20).fill('celtic_guardian'),
  });
  state.turnNumber = turnNumber;
  const card = state.players.p1.hand.pop()!;
  Object.assign(card, { zone: 'BOARD', slotIndex: 0, position: 'ATK' });
  state.players.p1.board[0] = card;
  return state;
}

const next = (s: GameState) => dispatchCommand(s, { type: 'NEXT_PHASE', playerId: 'p1' }).state;
const attack = (s: GameState) =>
  dispatchCommand(s, { type: 'ATTACK', playerId: 'p1', attackerId: s.players.p1.board[0]!.instanceId }).state;
const summon = (s: GameState) =>
  dispatchCommand(s, {
    type: 'NORMAL_SUMMON', playerId: 'p1', instanceId: s.players.p1.hand[0].instanceId,
    slotIndex: 1, position: 'ATK', faceDown: false,
  }).state;

describe('phases', () => {
  it('goes MAIN1, BATTLE, MAIN2 and no further', () => {
    const battle = next(setup());
    expect(battle.phase).toBe('BATTLE');
    const main2 = next(battle);
    expect(main2.phase).toBe('MAIN2');
    expect(() => next(main2)).toThrow('No further phase');
  });

  it('has no Battle Phase on turn 1', () => {
    expect(() => next(setup(1))).toThrow('turn 1');
  });

  it('enters BATTLE automatically on attack', () => {
    expect(attack(setup()).phase).toBe('BATTLE');
  });

  it('blocks summoning in BATTLE and allows it in MAIN2', () => {
    const battle = next(setup());
    expect(() => summon(battle)).toThrow('Only attacks');
    expect(summon(next(battle)).players.p1.board[1]).toBeTruthy();
  });

  it('blocks attacks in MAIN2', () => {
    expect(() => attack(next(next(setup())))).toThrow('Main Phase 2');
  });

  it('resets to MAIN1 when the turn ends', () => {
    const s = dispatchCommand(next(setup()), { type: 'END_TURN', playerId: 'p1' }).state;
    expect(s.phase).toBe('MAIN1');
  });
});