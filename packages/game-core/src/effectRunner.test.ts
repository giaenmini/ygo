import { describe, expect, it } from 'vitest';
import { registerCustomHandler } from './customHandlers';
import {
  MAX_TRIGGER_DEPTH,
  resumePendingPrompt,
  runCardEffect,
  validateEffectTarget,
} from './effectRunner';
import type { EffectHost } from './effectTypes';
import { sanitizeStateForPlayer } from './sanitize';
import { computeBoardStats, matchesFilter, resetTempModifiers } from './stats';
import type { CardDefinition, CardInstance, GameEvent, GameState, PlayerId } from './types';

function makeCard(
  instanceId: string,
  definitionId: string,
  ownerId: PlayerId,
  overrides: Partial<CardInstance> = {}
): CardInstance {
  return {
    instanceId,
    definitionId,
    ownerId,
    controllerId: ownerId,
    zone: 'HAND',
    isFaceDown: false,
    hasAttacked: false,
    hasChangedPosition: false,
    atkModifier: 0,
    defModifier: 0,
    currentAttack: 0,
    currentDefense: 0,
    overlays: [],
    ...overrides,
  };
}

function makeState(): GameState {
  return {
    phase: 'MAIN1',
    matchId: 'm1',
    rulesetVersion: 'dsl-test',
    seed: 12345,
    rngState: 12345,
    turnNumber: 2,
    activePlayerId: 'p1',
    winnerId: null,
    winReason: null,
    emz: [null, null],
    order: ['p1', 'p2'],
    players: {
      p1: {
        id: 'p1',
        hp: 6000,
        normalSummonUsed: false,
        deck: [],
        extraDeck: [],
        hand: [],
        board: [null, null, null, null, null],
        spellTraps: [null, null, null, null, null],
        fieldSpell: null,
        graveyard: [],
      },
      p2: {
        id: 'p2',
        hp: 6000,
        normalSummonUsed: false,
        deck: [],
        extraDeck: [],
        hand: [],
        board: [null, null, null, null, null],
        spellTraps: [null, null, null, null, null],
        fieldSpell: null,
        graveyard: [],
      },
    },
  };
}

const mockHost: EffectHost = {
  drawCards(state, playerId, count, _catalog, events) {
    const p = state.players[playerId];
    for (let i = 0; i < count; i += 1) {
      const c = p.deck.shift();
      if (!c) break;
      c.zone = 'HAND';
      p.hand.push(c);
      events.push({ type: 'CARD_DRAWN', playerId, instanceId: c.instanceId });
    }
  },
  sendToGraveyard(state, card, _catalog, events, countAsDestroyed) {
    card.zone = 'GRAVEYARD';
    card.isFaceDown = false;
    state.players[card.ownerId].graveyard.push(card);
    if (countAsDestroyed) {
      events.push({ type: 'CARD_DESTROYED', instanceId: card.instanceId, ownerId: card.ownerId });
    }
  },
  recalculateStats(state, catalog) {
    computeBoardStats(state, catalog);
  },
  destroyMonsterAtRef(state, ref, catalog, events) {
    const c =
      ref.zone === 'EMZ' ? state.emz[ref.index] : state.players[ref.ownerId].board[ref.index];
    if (!c) return;
    if (ref.zone === 'EMZ') state.emz[ref.index] = null;
    else state.players[ref.ownerId].board[ref.index] = null;
    mockHost.sendToGraveyard(state, c, catalog, events, true);
  },
};

const TEST_CATALOG: Record<string, CardDefinition> = {
  hero_warrior: {
    id: 'hero_warrior',
    name: 'Hero Warrior',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'WARRIOR',
    archetypes: ['HERO'],
    level: 4,
    attack: 1600,
    defense: 1200,
  },
  dark_dragon: {
    id: 'dark_dragon',
    name: 'Dark Dragon',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    level: 7,
    attack: 2500,
    defense: 2000,
  },
  shield_field: {
    id: 'shield_field',
    name: 'Warrior Sanctuary',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { monsterType: 'WARRIOR' },
        atk: 500,
        def: 300,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { archetypesAny: ['HERO'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },
  legacy_field: {
    id: 'legacy_field',
    name: 'Legacy Yami',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [{ kind: 'STAT_AURA', side: 'BOTH', atk: 200, def: 200 }],
  },
  extra_synchro: {
    id: 'extra_synchro',
    name: 'Test Synchro',
    kind: 'MONSTER',
    monsterFrame: 'SYNCHRO',
    level: 7,
    attack: 2600,
    defense: 2100,
  },
  secret_trap: {
    id: 'secret_trap',
    name: 'Secret Trap',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
  },
};

describe('DSL stats & filters', () => {
  it('filters cards by attribute, monsterType, archetype, and level range', () => {
    const hero = makeCard('c1', 'hero_warrior', 'p1', { zone: 'BOARD', position: 'ATK' });
    const dragon = makeCard('c2', 'dark_dragon', 'p1', { zone: 'BOARD', position: 'ATK' });
    expect(
      matchesFilter(hero, TEST_CATALOG.hero_warrior, {
        attribute: 'LIGHT',
        monsterType: 'WARRIOR',
        archetypesAny: ['HERO'],
        levelMin: 3,
        levelMax: 4,
      })
    ).toBe(true);
    expect(
      matchesFilter(dragon, TEST_CATALOG.dark_dragon, {
        monsterType: ['WARRIOR', 'SPELLCASTER'],
      })
    ).toBe(false);
    expect(
      matchesFilter(hero, TEST_CATALOG.hero_warrior, { excludeSelf: true }, 'c1')
    ).toBe(false);
  });

  it('recomputes STAT_AURA, KEYWORD, tempAtkModifier, and legacy FIELD_BUFF cleanly without drift', () => {
    const state = makeState();
    const hero = makeCard('h1', 'hero_warrior', 'p1', { zone: 'BOARD', position: 'ATK', tempAtkModifier: 400 });
    const fd = makeCard('d1', 'dark_dragon', 'p2', { zone: 'BOARD', position: 'DEF', isFaceDown: true });
    state.players.p1.board[0] = hero;
    state.players.p2.board[0] = fd;
    state.players.p1.fieldSpell = makeCard('f1', 'shield_field', 'p1', { zone: 'FIELD' });

    computeBoardStats(state, TEST_CATALOG);
    expect(hero.currentAttack).toBe(1600 + 500 + 400);
    expect(hero.currentDefense).toBe(1200 + 300);
    expect(hero.keywords).toEqual(['CANNOT_BE_DESTROYED_EFFECT']);
    expect(fd.currentAttack).toBe(2500);

    // Removing Field Spell + EOT reset restores exact base stats
    state.players.p1.fieldSpell = null;
    resetTempModifiers(state);
    computeBoardStats(state, TEST_CATALOG);
    expect(hero.currentAttack).toBe(1600);
    expect(hero.currentDefense).toBe(1200);
    expect(hero.keywords).toBeUndefined();

    // Legacy FIELD_BUFF still applies to both sides
    state.players.p1.fieldSpell = makeCard('f2', 'legacy_field', 'p1', { zone: 'FIELD' });
    const dragonUp = makeCard('d2', 'dark_dragon', 'p2', { zone: 'BOARD', position: 'ATK' });
    state.players.p2.board[1] = dragonUp;
    computeBoardStats(state, TEST_CATALOG);
    expect(hero.currentAttack).toBe(1800);
    expect(dragonUp.currentAttack).toBe(2700);
  });
});

describe('DSL effectRunner', () => {
  it('enforces SOFT/HARD OPT, DETACH_XYZ cost, destruction protection, and SEND_TO_GY bypass', () => {
    const state = makeState();
    const events: GameEvent[] = [];
    const xyz = makeCard('x1', 'hero_warrior', 'p1', {
      zone: 'EMZ',
      position: 'ATK',
      overlays: [makeCard('ov1', 'dark_dragon', 'p1', { zone: 'GRAVEYARD' })],
    });
    const protectedHero = makeCard('h1', 'hero_warrior', 'p1', { zone: 'BOARD', position: 'ATK' });
    state.emz[0] = xyz;
    state.players.p1.board[0] = protectedHero;
    state.players.p1.fieldSpell = makeCard('f1', 'shield_field', 'p1', { zone: 'FIELD' });
    computeBoardStats(state, TEST_CATALOG);

    const destroyEff = {
      id: 'pop_test',
      trigger: 'IGNITION' as const,
      oncePerTurn: 'HARD' as const,
      cost: { type: 'DETACH_XYZ' as const, amount: 1 },
      actions: [{ op: 'DESTROY' as const, selector: { ref: 'CHOSEN' as const, targetKey: 't' } }],
    };

    runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: xyz,
      effect: destroyEff,
      catalog: TEST_CATALOG,
      events,
      chosenIds: { t: ['h1'] },
      throwOnFail: true,
    });

    expect(xyz.overlays.length).toBe(0);
    expect(xyz.effectUsedTurn).toBe(2);
    expect(state.players.p1.optUsed?.['hero_warrior:pop_test']).toBe(2);
    expect(state.players.p1.board[0]).not.toBeNull(); // protected by keyword

    // HARD OPT blocks a second copy with same definitionId
    const secondCopy = makeCard('x2', 'hero_warrior', 'p1', {
      zone: 'BOARD',
      overlays: [makeCard('ov2', 'dark_dragon', 'p1', { zone: 'GRAVEYARD' })],
    });
    expect(() =>
      runCardEffect(state, mockHost, {
        playerId: 'p1',
        sourceCard: secondCopy,
        effect: destroyEff,
        catalog: TEST_CATALOG,
        events,
        chosenIds: { t: ['h1'] },
        throwOnFail: true,
      })
    ).toThrow(/already used/);

    // SEND_TO_GY bypasses destruction protection
    runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: xyz,
      effect: {
        id: 'send_test',
        trigger: 'ON_ACTIVATE',
        actions: [{ op: 'SEND_TO_GY', selector: { ref: 'CHOSEN', targetKey: 't' } }],
      },
      catalog: TEST_CATALOG,
      events,
      chosenIds: { t: ['h1'] },
    });
    expect(state.players.p1.board[0]).toBeNull();
  });

  it('destroys face-down opponent spell/trap via slot token without leaking definitionId', () => {
    const state = makeState();
    const events: GameEvent[] = [];
    const src = makeCard('s1', 'hero_warrior', 'p1', { zone: 'EMZ' });
    const oppTrap = makeCard('t1', 'secret_trap', 'p2', { zone: 'SPELL_TRAP', isFaceDown: true });
    state.emz[0] = src;
    state.players.p2.spellTraps[2] = oppTrap;

    const spec = {
      id: 't',
      side: 'OPP' as const,
      zone: 'SPELL_TRAP' as const,
      filter: { face: 'FACE_DOWN' as const },
    };
    const picked = validateEffectTarget(
      state,
      'p1',
      src,
      spec,
      undefined,
      'SPELL_TRAP',
      2,
      TEST_CATALOG
    );
    expect(picked?.stIndex).toBe(2);

    runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: src,
      effect: {
        id: 'pop_set',
        trigger: 'IGNITION',
        actions: [{ op: 'DESTROY', selector: { ref: 'CHOSEN', targetKey: 't' } }],
      },
      catalog: TEST_CATALOG,
      events,
      chosenIds: { t: ['slot:SPELL_TRAP:2'] },
    });
    expect(state.players.p2.spellTraps[2]).toBeNull();
    expect(state.players.p2.graveyard[0]?.instanceId).toBe('t1');
  });

  it('pauses on SEARCH_TO_HAND prompt, hides candidates from opponent, and resumes remaining actions', () => {
    const state = makeState();
    const events: GameEvent[] = [];
    state.players.p1.deck = [
      makeCard('w1', 'hero_warrior', 'p1', { zone: 'DECK' }),
      makeCard('w2', 'hero_warrior', 'p1', { zone: 'DECK' }),
      makeCard('d1', 'dark_dragon', 'p1', { zone: 'DECK' }),
    ];
    const caster = makeCard('c0', 'hero_warrior', 'p1', { zone: 'HAND' });

    const res = runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: caster,
      effect: {
        id: 'search_and_draw',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'SEARCH_TO_HAND', filter: { monsterType: 'WARRIOR' }, amount: 1, shuffle: false },
          { op: 'DRAW', player: 'SELF', amount: 1 },
        ],
      },
      catalog: TEST_CATALOG,
      events,
      allowPrompt: true,
    });

    expect(res.paused).toBe(true);
    const p1Snap = sanitizeStateForPlayer(state, 'p1');
    const p2Snap = sanitizeStateForPlayer(state, 'p2');
    expect(p1Snap.pendingPrompt && 'candidates' in p1Snap.pendingPrompt).toBe(true);
    expect(p2Snap.pendingPrompt && 'waiting' in p2Snap.pendingPrompt).toBe(true);

    const promptId = state.pendingPrompt!.promptId;
    expect(() =>
      resumePendingPrompt(state, mockHost, 'p2', promptId, ['w2'], TEST_CATALOG, events)
    ).toThrow(/Not allowed/);

    resumePendingPrompt(state, mockHost, 'p1', promptId, ['w2'], TEST_CATALOG, events);
    expect(state.pendingPrompt).toBeNull();
    expect(state.players.p1.hand.map((c) => c.instanceId)).toEqual(['w2', 'w1']);
  });

  it('supports EXTRA_DECK shuffle return, BANISH, CUSTOM handlers, and MAX_TRIGGER_DEPTH guard', () => {
    const state = makeState();
    const events: GameEvent[] = [];
    const syn = makeCard('sy1', 'extra_synchro', 'p1', { zone: 'EMZ', position: 'ATK' });
    const d1 = makeCard('d1', 'dark_dragon', 'p1', { zone: 'BOARD', position: 'ATK' });
    state.emz[0] = syn;
    state.players.p1.board[0] = d1;

    registerCustomHandler('bonus_burn_300', (s, _h, ctx) => {
      s.players['p2'].hp -= 300;
      ctx.events.push({ type: 'DAMAGE_DEALT', targetPlayerId: 'p2', amount: 300, source: 'EFFECT' });
    });

    runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: syn,
      effect: {
        id: 'combo',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'SHUFFLE_TO_DECK', selector: { ref: 'CHOSEN', targetKey: 's' } },
          { op: 'BANISH', selector: { ref: 'CHOSEN', targetKey: 'b' } },
          { op: 'CUSTOM', handlerId: 'bonus_burn_300' },
        ],
      },
      catalog: TEST_CATALOG,
      events,
      chosenIds: { s: ['sy1'], b: ['d1'] },
    });

    expect(state.players.p1.extraDeck[0]?.instanceId).toBe('sy1');
    expect(state.players.p1.banished?.[0]?.instanceId).toBe('d1');
    expect(state.players.p2.hp).toBe(5700);

    const skipped = runCardEffect(state, mockHost, {
      playerId: 'p1',
      sourceCard: d1,
      effect: { id: 'deep', trigger: 'ON_DESTROYED', actions: [{ op: 'DAMAGE', player: 'OPP', amount: 999 }] },
      catalog: TEST_CATALOG,
      events,
      depth: MAX_TRIGGER_DEPTH,
    });
    expect(skipped.skipped).toBe(true);
    expect(state.players.p2.hp).toBe(5700);
  });
});