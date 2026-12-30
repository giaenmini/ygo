import { describe, expect, it } from 'vitest';
import { createMatchState, dispatchCommand } from './reducer';
import type { CardInstance, GameState } from './types';

function setup(extra: string): { state: GameState; synchroId: string } {
  const { state } = createMatchState({
    matchId: 'synchro',
    seed: 1,
    p1Id: 'p1',
    p1DeckIds: Array(20).fill('celtic_guardian'),
    p1ExtraDeckIds: [extra],
    p2Id: 'p2',
    p2DeckIds: Array(20).fill('mirror_force'),
  });
  return { state, synchroId: state.players.p1.extraDeck[0].instanceId };
}

function place(state: GameState, slot: number, definitionId: string): CardInstance {
  const card = state.players.p1.hand.pop()!;
  Object.assign(card, { definitionId, zone: 'BOARD', slotIndex: slot, position: 'ATK' });
  state.players.p1.board[slot] = card;
  return card;
}

function summon(state: GameState, synchroId: string, ids: string[]) {
  return dispatchCommand(state, {
    type: 'SYNCHRO_SUMMON', playerId: 'p1', instanceId: synchroId, materialIds: ids, emzIndex: 0, position: 'ATK',
  });
}

function prepare(extra: string, materials: string[]) {
  const { state, synchroId } = setup(extra);
  const ids = materials.map((m, i) => place(state, i, m).instanceId);
  return { state, synchroId, ids };
}

describe('Synchro Summon', () => {
  it('level 5: materials go to graveyard, draws 1, keeps normal summon', () => {
    const { state, synchroId, ids } = prepare('stone_knight', ['white_stone', 'celtic_guardian']);
    const handBefore = state.players.p1.hand.length;
    const next = summon(state, synchroId, ids).state;
    expect(next.emz[0]?.definitionId).toBe('stone_knight');
    expect(next.players.p1.graveyard).toHaveLength(2);
    expect(next.players.p1.hand).toHaveLength(handBefore + 1);
    expect(next.players.p1.normalSummonUsed).toBe(false);
  });

  it('level 7: deals 500 damage', () => {
    const { state, synchroId, ids } = prepare('azure_stone_dragon', ['white_stone', 'summoned_skull']);
    expect(summon(state, synchroId, ids).state.players.p2.hp).toBe(7500);
  });

  it('rejects a wrong level total', () => {
    const { state, synchroId, ids } = prepare('azure_stone_dragon', ['white_stone', 'celtic_guardian']);
    expect(() => summon(state, synchroId, ids)).toThrow('levels do not match');
  });

  it('rejects materials without a Tuner', () => {
    const { state, synchroId, ids } = prepare('stone_knight', ['kuriboh_guard', 'celtic_guardian']);
    expect(() => summon(state, synchroId, ids)).toThrow('1 Tuner');
  });

  it('rejects a face-down material', () => {
    const { state, synchroId, ids } = prepare('stone_knight', ['white_stone', 'celtic_guardian']);
    state.players.p1.board[1]!.isFaceDown = true;
    expect(() => summon(state, synchroId, ids)).toThrow('Invalid Synchro material');
  });

  it('allows only one own monster in the Extra Monster Zones', () => {
    const { state, synchroId, ids } = prepare('stone_knight', ['white_stone', 'celtic_guardian']);
    const other = state.players.p1.hand.pop()!;
    Object.assign(other, { zone: 'EMZ', slotIndex: 1, position: 'ATK' });
    state.emz[1] = other;
    expect(() => summon(state, synchroId, ids)).toThrow('already control');
  });

  it('Trap Hole destroys it before the effect resolves', () => {
    const { state, synchroId, ids } = prepare('azure_stone_dragon', ['white_stone', 'summoned_skull']);
    const trap = state.players.p2.hand.pop()!;
    Object.assign(trap, { definitionId: 'trap_hole', zone: 'SPELL_TRAP', slotIndex: 0, isFaceDown: true, setTurn: 0 });
    state.players.p2.spellTraps[0] = trap;
    const next = summon(state, synchroId, ids).state;
    expect(next.emz[0]).toBeNull();
    expect(next.players.p2.hp).toBe(8000);
  });
});