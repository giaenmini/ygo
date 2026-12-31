import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import { dispatchCommand } from './reducer';
import { computeBoardStats } from './stats';
import type { CardDefinition, CardInstance, GameState, PlayerId } from './types';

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
    matchId: 'dsl-int',
    rulesetVersion: 'dsl-int',
    seed: 777,
    rngState: 777,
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

const CAT: Record<string, CardDefinition> = {
  m_burn: {
    id: 'm_burn',
    name: 'Burn Summon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    level: 4,
    attack: 1500,
    defense: 1000,
    effects: [
      {
        id: 'burn_on_ns',
        trigger: 'ON_NORMAL_SUMMON',
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 500 }],
      },
    ],
  },
  m_vanilla: {
    id: 'm_vanilla',
    name: 'Vanilla Mate',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'EARTH',
    monsterType: 'WARRIOR',
    level: 4,
    attack: 1600,
    defense: 1200,
  },
  m_search_xyz: {
    id: 'm_search_xyz',
    name: 'Search Xyz',
    kind: 'MONSTER',
    monsterFrame: 'XYZ',
    rank: 4,
    attack: 2000,
    defense: 1500,
    effects: [
      {
        id: 'search_war',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DETACH_XYZ', amount: 1 },
        actions: [
          { op: 'SEARCH_TO_HAND', filter: { monsterType: 'WARRIOR' }, amount: 1, shuffle: false },
        ],
      },
    ],
  },
  m_fusion: {
    id: 'm_fusion',
    name: 'DSL Fusion',
    kind: 'MONSTER',
    monsterFrame: 'FUSION',
    level: 7,
    attack: 2500,
    defense: 2000,
    fusionMaterials: ['m_burn', 'm_vanilla'],
  },
  s_poly_dsl: {
    id: 's_poly_dsl',
    name: 'DSL Poly',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [{ id: 'fuse', trigger: 'ON_ACTIVATE', actions: [{ op: 'FUSION_SUMMON' }] }],
  },
  s_field_dsl: {
    id: 's_field_dsl',
    name: 'DSL Field',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [{ kind: 'STAT_AURA', side: 'SELF', atk: 300, def: 200 }],
  },
  s_temp_buff: {
    id: 's_temp_buff',
    name: 'Temp Buff',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'buff',
        trigger: 'ON_ACTIVATE',
        target: { id: 't', side: 'SELF', zone: 'MONSTERS', filter: { face: 'FACE_UP' } },
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'CHOSEN', targetKey: 't' }, atk: 700, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  t_mirror_dsl: {
    id: 't_mirror_dsl',
    name: 'DSL Mirror',
    kind: 'TRAP',
    effects: [
      {
        id: 'mirror',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [{ op: 'DESTROY', selector: { ref: 'ALL_ATTACKERS' } }],
      },
    ],
  },
  t_drown_dsl: {
    id: 't_drown_dsl',
    name: 'DSL Drown',
    kind: 'TRAP',
    effects: [
      {
        id: 'drown',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [{ op: 'SHUFFLE_TO_DECK', selector: { ref: 'ALL_ATTACKERS' } }],
      },
    ],
  },
};

describe('DSL reducer & bot integration', () => {
  it('gates commands during pendingPrompt and resumes on SELECT_CARDS', () => {
    const state = makeState();
    const xyz = makeCard('x1', 'm_search_xyz', 'p1', {
      zone: 'EMZ',
      position: 'ATK',
      overlays: [makeCard('ov1', 'm_vanilla', 'p1', { zone: 'GRAVEYARD' })],
    });
    state.emz[0] = xyz;
    state.players.p1.deck = [
      makeCard('w1', 'm_vanilla', 'p1', { zone: 'DECK' }),
      makeCard('w2', 'm_vanilla', 'p1', { zone: 'DECK' }),
    ];
    computeBoardStats(state, CAT);

    const step1 = dispatchCommand(
      state,
      { type: 'ACTIVATE_EFFECT', playerId: 'p1', instanceId: 'x1', effectId: 'search_war' },
      CAT
    );
    expect(step1.state.pendingPrompt).toBeTruthy();

    expect(() =>
      dispatchCommand(step1.state, { type: 'END_TURN', playerId: 'p1' }, CAT)
    ).toThrow(/pending card selection/);

    const promptId = step1.state.pendingPrompt!.promptId;
    expect(() =>
      dispatchCommand(
        step1.state,
        { type: 'SELECT_CARDS', playerId: 'p2', promptId, selectedIds: ['w2'] },
        CAT
      )
    ).toThrow(/Not allowed/);

    const botCmd = chooseBotCommand(step1.state, 'p1');
    expect(botCmd.type).toBe('SELECT_CARDS');

    const step2 = dispatchCommand(
      step1.state,
      { type: 'SELECT_CARDS', playerId: 'p1', promptId, selectedIds: ['w2'] },
      CAT
    );
    expect(step2.state.pendingPrompt).toBeNull();
    expect(step2.state.players.p1.hand.map((c) => c.instanceId)).toEqual(['w2']);
  });

  it('runs DSL ON_ATTACK_DECLARED for DESTROY and SHUFFLE_TO_DECK', () => {
    const runTrap = (trapDefId: string) => {
      const state = makeState();
      state.phase = 'BATTLE';
      state.players.p1.board[0] = makeCard('a1', 'm_vanilla', 'p1', {
        zone: 'BOARD',
        slotIndex: 0,
        position: 'ATK',
      });
      state.players.p1.board[1] = makeCard('a2', 'm_burn', 'p1', {
        zone: 'BOARD',
        slotIndex: 1,
        position: 'ATK',
      });
      state.players.p2.spellTraps[0] = makeCard('tr1', trapDefId, 'p2', {
        zone: 'SPELL_TRAP',
        slotIndex: 0,
        isFaceDown: true,
        setTurn: 1,
      });
      computeBoardStats(state, CAT);
      return dispatchCommand(state, { type: 'ATTACK', playerId: 'p1', attackerId: 'a1' }, CAT);
    };

    const mirror = runTrap('t_mirror_dsl');
    expect(mirror.state.players.p1.board[0]).toBeNull();
    expect(mirror.state.players.p1.board[1]).toBeNull();
    expect(mirror.state.players.p1.graveyard.length).toBe(2);

    const drown = runTrap('t_drown_dsl');
    expect(drown.state.players.p1.board[0]).toBeNull();
    expect(drown.state.players.p1.board[1]).toBeNull();
    expect(drown.state.players.p1.deck.length).toBe(2);
  });

  it('runs DSL NORMAL_SUMMON, FIELD/NORMAL PLAY_SPELL, FUSION_SUMMON, and END_TURN reset', () => {
    let state = makeState();
    state.players.p1.hand = [
      makeCard('hb', 'm_burn', 'p1'),
      makeCard('hv', 'm_vanilla', 'p1'),
      makeCard('hp', 's_poly_dsl', 'p1'),
      makeCard('hf', 's_field_dsl', 'p1'),
      makeCard('ht', 's_temp_buff', 'p1'),
    ];
    state.players.p1.extraDeck = [makeCard('ef', 'm_fusion', 'p1', { zone: 'EXTRA_DECK' })];
    state.players.p2.deck = [makeCard('d2', 'm_vanilla', 'p2', { zone: 'DECK' })];

    state = dispatchCommand(
      state,
      { type: 'NORMAL_SUMMON', playerId: 'p1', instanceId: 'hb', slotIndex: 0, position: 'ATK', faceDown: false },
      CAT
    ).state;
    expect(state.players.p2.hp).toBe(5500);

    state = dispatchCommand(
      state,
      { type: 'PLAY_SPELL', playerId: 'p1', instanceId: 'hf' },
      CAT
    ).state;
    expect(state.players.p1.board[0]?.currentAttack).toBe(1800);

    state = dispatchCommand(
      state,
      { type: 'PLAY_SPELL', playerId: 'p1', instanceId: 'ht', targetId: 'hb' },
      CAT
    ).state;
    expect(state.players.p1.board[0]?.currentAttack).toBe(2500);

    state = dispatchCommand(
      state,
      {
        type: 'FUSION_SUMMON',
        playerId: 'p1',
        instanceId: 'hp',
        fusionId: 'ef',
        materialIds: ['hb', 'hv'],
        emzIndex: 0,
        position: 'ATK',
      },
      CAT
    ).state;
    expect(state.emz[0]?.definitionId).toBe('m_fusion');
    expect(state.emz[0]?.currentAttack).toBe(2800);

    // Apply temp buff on fusion then END_TURN to verify reset keeps only Field aura
    state.players.p1.hand.push(makeCard('ht2', 's_temp_buff', 'p1'));
    state = dispatchCommand(
      state,
      { type: 'PLAY_SPELL', playerId: 'p1', instanceId: 'ht2', targetId: 'ef' },
      CAT
    ).state;
    expect(state.emz[0]?.currentAttack).toBe(3500);

    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'p1' }, CAT).state;
    expect(state.emz[0]?.currentAttack).toBe(2800);
  });
});