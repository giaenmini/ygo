import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import { STARTER_CARDS } from './cards';
import { formatCardEffectText } from './formatCard';
import { createMatchState, dispatchCommand } from './reducer';
import { sanitizeStateForPlayer } from './sanitize';

describe('Full catalog stress test', () => {
  const entries = Object.entries(STARTER_CARDS);

  it('mọi định nghĩa lá bài hợp lệ, nhất quán id/stats/fusionMaterials', () => {
    expect(entries.length).toBeGreaterThanOrEqual(450);
    for (const [key, def] of entries) {
      expect(def.id).toBe(key);
      expect(def.name.trim().length).toBeGreaterThan(0);
      if (def.kind === 'MONSTER') {
        expect(def.attack ?? 0).toBeGreaterThanOrEqual(0);
        expect(def.defense ?? 0).toBeGreaterThanOrEqual(0);
        if (def.monsterFrame === 'XYZ') expect(def.rank).toBeDefined();
        if (def.monsterFrame === 'SYNCHRO') expect(def.level).toBeDefined();
        if (def.fusionMaterials) {
          for (const matId of def.fusionMaterials) {
            expect(STARTER_CARDS[matId]).toBeDefined();
          }
        }
      }
      const text = formatCardEffectText(def, STARTER_CARDS);
      expect(typeof text).toBe('string');
      expect(text).not.toContain('undefined');
      expect(text).not.toContain('NaN');
      expect(text).not.toContain('[object Object]');
    }
  });

  it('mô phỏng 10 trận bot ngẫu nhiên phủ toàn bộ kho Main/Extra không crash và không rò dữ liệu ẩn', () => {
    const mainIds = entries
      .filter(
        ([, d]) =>
          d.kind !== 'MONSTER' ||
          (d.monsterFrame !== 'FUSION' &&
            d.monsterFrame !== 'SYNCHRO' &&
            d.monsterFrame !== 'XYZ' &&
            d.monsterFrame !== 'LINK')
      )
      .map(([id]) => id);
    const extraIds = entries
      .filter(
        ([, d]) =>
          d.monsterFrame === 'FUSION' ||
          d.monsterFrame === 'SYNCHRO' ||
          d.monsterFrame === 'XYZ'
      )
      .map(([id]) => id);

    const pick = (pool: string[], seed: number, count: number) =>
      Array.from({ length: count }, (_, i) => pool[(seed * 37 + i * 17) % pool.length]);

    for (let s = 1; s <= 10; s += 1) {
      let state = createMatchState({
        matchId: `stress-${s}`,
        seed: s * 101,
        p1Id: 'p1',
        p1DeckIds: pick(mainIds, s * 3, 26),
        p1ExtraDeckIds: pick(extraIds, s * 5, 10),
        p2Id: 'p2',
        p2DeckIds: pick(mainIds, s * 7 + 11, 26),
        p2ExtraDeckIds: pick(extraIds, s * 11 + 3, 10),
      }).state;

      for (let step = 0; step < 30 && !state.winnerId; step += 1) {
        const actor = state.activePlayerId;
        const cmd = chooseBotCommand(state, actor);
        state = dispatchCommand(state, cmd).state;
        const snap = sanitizeStateForPlayer(state, actor === 'p1' ? 'p2' : 'p1');
        expect(snap.opponent.handCount).toBeGreaterThanOrEqual(0);
        for (const slot of snap.opponent.spellTraps) {
          if (slot && slot.isFaceDown) {
            expect('definitionId' in slot).toBe(false);
          }
        }
      }
    }
  });
});