import { describe, expect, it } from 'vitest';
import {
  AGGRO_DECK_IDS,
  AGGRO_EXTRA_DECK_IDS,
  CONTROL_DECK_IDS,
  CONTROL_EXTRA_DECK_IDS,
  DEFAULT_DECK_IDS,
  DEFAULT_EXTRA_DECK_IDS,
  STARTER_CARDS,
} from './cards';
import { CUSTOM_CHECKS, CUSTOM_HANDLERS } from './customHandlers';

describe('Card catalog integrity (DSL v2)', () => {
  const entries = Object.entries(STARTER_CARDS);

  it('contains all 54+ migrated cards with matching IDs and valid stats', () => {
    expect(entries.length).toBeGreaterThanOrEqual(54);
    for (const [key, def] of entries) {
      expect(def.id).toBe(key);
      expect(def.name.trim().length).toBeGreaterThan(0);

      if (def.kind === 'MONSTER') {
        expect(def.monsterFrame).toBeTruthy();
        expect(def.attribute).toBeTruthy();
        expect(def.monsterType).toBeTruthy();
        expect(typeof def.attack).toBe('number');
        expect(typeof def.defense).toBe('number');
        expect(def.attack!).toBeGreaterThanOrEqual(0);
        expect(def.defense!).toBeGreaterThanOrEqual(0);

        if (def.monsterFrame === 'XYZ') {
          expect(typeof def.rank).toBe('number');
        } else {
          expect(typeof def.level).toBe('number');
        }

        if (def.monsterFrame === 'FUSION') {
          expect(def.fusionMaterials?.length ?? 0).toBeGreaterThanOrEqual(2);
          for (const matId of def.fusionMaterials ?? []) {
            expect(STARTER_CARDS[matId], `${def.id} missing material ${matId}`).toBeDefined();
          }
        }
      }

      if (def.kind === 'SPELL') {
        expect(def.spellKind).toBeTruthy();
        expect((def.effects?.length ?? 0) + (def.continuousMods?.length ?? 0)).toBeGreaterThan(0);
      }

      if (def.kind === 'TRAP') {
        expect(def.effects?.length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it('validates DSL effect definitions, unique IDs, selectors, and custom hooks', () => {
    for (const [, def] of entries) {
      const seen = new Set<string>();
      for (const eff of def.effects ?? []) {
        expect(seen.has(eff.id), `${def.id} duplicate effect id ${eff.id}`).toBe(false);
        seen.add(eff.id);
        expect(eff.actions.length, `${def.id}:${eff.id} empty actions`).toBeGreaterThan(0);

        for (const cond of eff.conditions ?? []) {
          if (cond.type === 'CUSTOM') {
            expect(CUSTOM_CHECKS[cond.checkId], `${def.id} missing check ${cond.checkId}`).toBeDefined();
          }
        }

        for (const action of eff.actions) {
          if (action.op === 'CUSTOM') {
            expect(
              CUSTOM_HANDLERS[action.handlerId],
              `${def.id} missing handler ${action.handlerId}`
            ).toBeDefined();
          }
          if ('selector' in action && action.selector.ref === 'CHOSEN') {
            const key = action.selector.targetKey ?? eff.target?.id;
            expect(eff.target, `${def.id}:${eff.id} uses CHOSEN without target spec`).toBeDefined();
            expect(key).toBe(eff.target?.id);
          }
        }
      }
    }
  });

  it('validates all preset main and extra decks point to existing cards', () => {
    const decks = [
      { name: 'DEFAULT', ids: DEFAULT_DECK_IDS, len: 40 },
      { name: 'AGGRO', ids: AGGRO_DECK_IDS, len: 40 },
      { name: 'CONTROL', ids: CONTROL_DECK_IDS, len: 40 },
      { name: 'DEFAULT_EXTRA', ids: DEFAULT_EXTRA_DECK_IDS, len: 7 },
      { name: 'AGGRO_EXTRA', ids: AGGRO_EXTRA_DECK_IDS, len: 7 },
      { name: 'CONTROL_EXTRA', ids: CONTROL_EXTRA_DECK_IDS, len: 7 },
    ];
    for (const deck of decks) {
      expect(deck.ids.length, deck.name).toBe(deck.len);
      for (const id of deck.ids) {
        expect(STARTER_CARDS[id], `${deck.name} missing ${id}`).toBeDefined();
      }
    }
  });
});