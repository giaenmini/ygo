import { describe, expect, it } from 'vitest';
import { STARTER_CARDS } from './cards';
import { formatCardEffectText } from './formatCard';

describe('formatCardEffectText', () => {
  it('generates clean non-empty text for every card in STARTER_CARDS', () => {
    const entries = Object.values(STARTER_CARDS);
    expect(entries.length).toBeGreaterThanOrEqual(104);
    for (const def of entries) {
      const text = formatCardEffectText(def, STARTER_CARDS);
      expect(text.trim().length, def.id).toBeGreaterThan(0);
      expect(text, def.id).not.toContain('undefined');
      expect(text, def.id).not.toContain('NaN');
      expect(text, def.id).not.toContain('[object Object]');
    }
  });

  it('includes HARD/SOFT OPT, targeting mode, filters, shuffle, and limit labels', () => {
    const arma = formatCardEffectText(STARTER_CARDS.armageddon_knight, STARTER_CARDS);
    expect(arma).toContain('[Giới hạn: 1 bản]');
    expect(arma).toContain('[1 lần/lượt theo tên lá]');
    expect(arma).toMatch(/đẩy 2 lá đầu Bộ bài/i);

    const snipe = formatCardEffectText(STARTER_CARDS.snipe_hunter, STARTER_CARDS);
    expect(snipe).toContain('[1 lần/lượt]');
    expect(snipe).toContain('bỏ 1 lá trên tay');
    expect(snipe).toContain('[Tự động]');
    expect(snipe).toContain('đang ngửa');
    expect(snipe).toContain('ATK cao nhất');

    const monk = formatCardEffectText(STARTER_CARDS.summoner_monk, STARTER_CARDS);
    expect(monk).toContain('[Bán giới hạn: 2 bản]');
    expect(monk).toContain('ở thế ATK');
    expect(monk).toContain('cấp 4');

    const rota = formatCardEffectText(STARTER_CARDS.reinforcement_of_the_army, STARTER_CARDS);
    expect(rota).toContain('[Giới hạn: 1 bản]');
    expect(rota).toContain('Chiến Binh (WARRIOR)');
    expect(rota).toContain('cấp 4 trở xuống');
    expect(rota).toContain('xào lại Bộ bài');

    const cyclone = formatCardEffectText(STARTER_CARDS.cosmic_cyclone, STARTER_CARDS);
    expect(cyclone).toContain('trả 1000 LP');
    expect(cyclone).toContain('[Ngẫu nhiên]');
    expect(cyclone).toContain('trục xuất');

    const mound = formatCardEffectText(STARTER_CARDS.mound_of_the_bound_creator, STARTER_CARDS);
    expect(mound).toContain('+300 ATK / +300 DEF');
    expect(mound).toContain('không thể bị phá hủy bởi hiệu ứng');

    const spikes = formatCardEffectText(STARTER_CARDS.traphole_of_spikes, STARTER_CARDS);
    expect(spikes).toContain('ATK ≥ 1500');
    expect(spikes).toContain('800 sát thương lên LP đối thủ');
  });
});