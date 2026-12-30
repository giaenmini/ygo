import { describe, expect, it } from 'vitest';
import { createMatchState, dispatchCommand } from './reducer';
import type { CardInstance, GameState } from './types';

function setup(extra: string): { state: GameState; xyzId: string } {
  const { state } = createMatchState({
    matchId: 'xyz',
    seed: 1,
    p1Id: 'p1',
    p1DeckIds: Array(20).fill('celtic_guardian'),
    p1ExtraDeckIds: [extra],
    p2Id: 'p2',
    p2DeckIds: Array(20).fill('mirror_force'),
  });
  return { state, xyzId: state.players.p1.extraDeck[0].instanceId };
}

function place(state: GameState, slot: number, definitionId: string): CardInstance {
  const card = state.players.p1.hand.pop()!;
  Object.assign(card, { definitionId, zone: 'BOARD', slotIndex: slot, position: 'ATK' });
  state.players.p1.board[slot] = card;
  return card;
}

function summon(extra: string, material: string) {
  const { state, xyzId } = setup(extra);
  const ids = [place(state, 0, material).instanceId, place(state, 1, material).instanceId];
  const next = dispatchCommand(state, {
    type: 'XYZ_SUMMON', playerId: 'p1', instanceId: xyzId, materialIds: ids, emzIndex: 0, position: 'ATK',
  }).state;
  return { state: next, xyzId };
}

describe('Xyz Summon', () => {
  it('xếp 2 nguyên liệu làm overlay, không tốn triệu hồi thường', () => {
    const { state } = summon('rune_breaker', 'celtic_guardian');
    expect(state.emz[0]?.overlays).toHaveLength(2);
    expect(state.players.p1.board.every((c) => c === null)).toBe(true);
    expect(state.players.p1.graveyard).toHaveLength(0);
    expect(state.players.p1.normalSummonUsed).toBe(false);
  });

  it('từ chối nguyên liệu sai cấp sao', () => {
    expect(() => summon('rune_breaker', 'kuriboh_guard')).toThrow('Invalid Xyz material');
  });

  it('Rank 1 hồi 800 LP, chỉ 1 lần mỗi lượt', () => {
    const { state, xyzId } = summon('spring_sprite', 'kuriboh_guard');
    const cmd = { type: 'ACTIVATE_EFFECT', playerId: 'p1', instanceId: xyzId } as const;
    const next = dispatchCommand(state, cmd).state;
    expect(next.players.p1.hp).toBe(6800);
    expect(next.emz[0]?.overlays).toHaveLength(1);
    expect(next.players.p1.graveyard).toHaveLength(1);
    expect(() => dispatchCommand(next, cmd)).toThrow('Effect already used this turn');
  });

  it('Rank 4 phá bài úp theo targetSlot, không chọn được ô trống', () => {
    const { state, xyzId } = summon('rune_breaker', 'celtic_guardian');
    const trap = state.players.p2.hand.pop()!;
    Object.assign(trap, { zone: 'SPELL_TRAP', slotIndex: 2, isFaceDown: true });
    state.players.p2.spellTraps[2] = trap;
    const cmd = { type: 'ACTIVATE_EFFECT', playerId: 'p1', instanceId: xyzId } as const;
    expect(() => dispatchCommand(state, { ...cmd, targetSlot: 0 })).toThrow('target required');
    const next = dispatchCommand(state, { ...cmd, targetSlot: 2 }).state;
    expect(next.players.p2.spellTraps[2]).toBeNull();
    expect(next.players.p2.graveyard).toHaveLength(1);
  });

  it('overlay còn lại vào mộ khi quái Xyz rời sân', () => {
    const { state } = summon('rune_breaker', 'celtic_guardian');
    const hole = state.players.p1.hand[0];
    hole.definitionId = 'dark_hole';
    const next = dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: hole.instanceId }).state;
    expect(next.emz[0]).toBeNull();
    expect(next.players.p1.graveyard).toHaveLength(4);
  });
});