import { describe, expect, it } from 'vitest';
import { chooseBotCommand } from './bot';
import {
  AGGRO_DECK_IDS,
  AGGRO_EXTRA_DECK_IDS,
  CONTROL_DECK_IDS,
  CONTROL_EXTRA_DECK_IDS,
  STARTER_CARDS,
} from './cards';
import {
  MAX_DECK_SIZE,
  MAX_EXTRA_DECK_SIZE,
  MIN_DECK_SIZE,
  createMatchState,
  dispatchCommand,
} from './reducer';
import type { CardInstance, GameState } from './types';

const EXTRA_FRAMES = new Set(['FUSION', 'SYNCHRO', 'XYZ', 'LINK']);

function createCustomMatch(
  p1Deck: string[],
  p1Extra: string[],
  p2Deck: string[],
  p2Extra: string[],
  seed = 1
): GameState {
  return createMatchState({
    matchId: `exp_${seed}`,
    seed,
    p1Id: 'p1',
    p1DeckIds: p1Deck,
    p1ExtraDeckIds: p1Extra,
    p2Id: 'p2',
    p2DeckIds: p2Deck,
    p2ExtraDeckIds: p2Extra,
  }).state;
}

function giveToHand(state: GameState, playerId: string, definitionId: string): CardInstance {
  const player = state.players[playerId];
  const card = player.deck.pop()!;
  const def = STARTER_CARDS[definitionId];
  Object.assign(card, {
    definitionId,
    zone: 'HAND',
    isFaceDown: false,
    currentAttack: def.attack ?? 0,
    currentDefense: def.defense ?? 0,
  });
  player.hand.push(card);
  return card;
}

function placeOnBoard(
  state: GameState,
  playerId: string,
  slotIndex: number,
  definitionId: string
): CardInstance {
  const player = state.players[playerId];
  const card = player.deck.pop()!;
  const def = STARTER_CARDS[definitionId];
  Object.assign(card, {
    definitionId,
    zone: 'BOARD',
    slotIndex,
    position: 'ATK',
    isFaceDown: false,
    currentAttack: def.attack ?? 0,
    currentDefense: def.defense ?? 0,
  });
  player.board[slotIndex] = card;
  return card;
}

function basicMatch(): GameState {
  const filler = Array<string>(20).fill('celtic_guardian');
  return createCustomMatch(filler, [], filler, []);
}

describe('card expansion v0.2', () => {
  it('validates catalog integrity and both themed decks', () => {
    expect(Object.keys(STARTER_CARDS).length).toBeGreaterThanOrEqual(54);
    for (const [key, def] of Object.entries(STARTER_CARDS)) {
      expect(def.id).toBe(key);
    }

    for (const deck of [AGGRO_DECK_IDS, CONTROL_DECK_IDS]) {
      expect(deck.length).toBe(40);
      expect(deck.length).toBeGreaterThanOrEqual(MIN_DECK_SIZE);
      expect(deck.length).toBeLessThanOrEqual(MAX_DECK_SIZE);
      for (const id of deck) {
        const def = STARTER_CARDS[id];
        expect(def).toBeDefined();
        expect(EXTRA_FRAMES.has(def.monsterFrame ?? '')).toBe(false);
      }
    }

    for (const extra of [AGGRO_EXTRA_DECK_IDS, CONTROL_EXTRA_DECK_IDS]) {
      expect(extra.length).toBe(7);
      expect(extra.length).toBeLessThanOrEqual(MAX_EXTRA_DECK_SIZE);
      for (const id of extra) {
        const def = STARTER_CARDS[id];
        expect(def).toBeDefined();
        expect(EXTRA_FRAMES.has(def.monsterFrame ?? '')).toBe(true);
      }
    }
  });

  it('resolves new spells including Molten Destruction field boost', () => {
    let state = basicMatch();
    placeOnBoard(state, 'p1', 0, 'alexandrite_dragon');
    const target = placeOnBoard(state, 'p2', 0, 'gemini_elf');

    const field = giveToHand(state, 'p1', 'molten_destruction');
    state = dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: field.instanceId }).state;
    expect(state.players.p1.board[0]?.currentAttack).toBe(2400);
    expect(state.players.p1.board[0]?.currentDefense).toBe(100);

    const ookazi = giveToHand(state, 'p1', 'ookazi');
    state = dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: ookazi.instanceId }).state;
    expect(state.players.p2.hp).toBe(7200);

    const dian = giveToHand(state, 'p1', 'dian_keto');
    state = dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: dian.instanceId }).state;
    expect(state.players.p1.hp).toBe(9000);

    const upstart = giveToHand(state, 'p1', 'upstart_goblin');
    const handBefore = state.players.p1.hand.length;
    const deckBefore = state.players.p1.deck.length;
    state = dispatchCommand(state, { type: 'PLAY_SPELL', playerId: 'p1', instanceId: upstart.instanceId }).state;
    expect(state.players.p1.hand).toHaveLength(handBefore);
    expect(state.players.p1.deck).toHaveLength(deckBefore - 1);

    const smashing = giveToHand(state, 'p1', 'smashing_ground');
    state = dispatchCommand(state, {
      type: 'PLAY_SPELL',
      playerId: 'p1',
      instanceId: smashing.instanceId,
      targetId: target.instanceId,
    }).state;
    expect(state.players.p2.board[0]).toBeNull();
  });

  it('triggers Bottomless Trap Hole, Acid Trap Hole, and Drowning Mirror Force', () => {
    const checkSummonTrap = (trapId: string, monId: string, shouldDestroy: boolean) => {
      let state = basicMatch();
      const trap = giveToHand(state, 'p1', trapId);
      state = dispatchCommand(state, {
        type: 'SET_SPELL_TRAP',
        playerId: 'p1',
        instanceId: trap.instanceId,
        slotIndex: 0,
      }).state;
      state = dispatchCommand(state, { type: 'END_TURN', playerId: 'p1' }).state;
      const mon = giveToHand(state, 'p2', monId);
      state = dispatchCommand(state, {
        type: 'NORMAL_SUMMON',
        playerId: 'p2',
        instanceId: mon.instanceId,
        slotIndex: 0,
        position: 'ATK',
      }).state;
      expect(state.players.p2.board[0] === null).toBe(shouldDestroy);
    };

    checkSummonTrap('bottomless_trap_hole', 'celtic_guardian', false);
    checkSummonTrap('bottomless_trap_hole', 'alexandrite_dragon', true);
    checkSummonTrap('acid_trap_hole', 'kuriboh_guard', false);
    checkSummonTrap('acid_trap_hole', 'white_stone', true);

    let state = basicMatch();
    const wall = giveToHand(state, 'p1', 'drowning_mirror_force');
    state = dispatchCommand(state, {
      type: 'SET_SPELL_TRAP',
      playerId: 'p1',
      instanceId: wall.instanceId,
      slotIndex: 0,
    }).state;
    state = dispatchCommand(state, { type: 'END_TURN', playerId: 'p1' }).state;
    const attacker = placeOnBoard(state, 'p2', 0, 'alexandrite_dragon');
    state = dispatchCommand(state, { type: 'ATTACK', playerId: 'p2', attackerId: attacker.instanceId }).state;
    expect(state.players.p2.board[0]).toBeNull();
    expect(state.players.p1.spellTraps[0]).toBeNull();
  });

  it('summons the 4 new Extra Deck monsters and resolves Zaborg tribute removal', () => {
    const filler = Array<string>(20).fill('celtic_guardian');
    const extras = ['black_skull_dragon', 'twin_headed_dragon', 'sword_breaker', 'red_dragon_archfiend'];

    let s1 = createCustomMatch(filler, extras, filler, []);
    const poly1 = giveToHand(s1, 'p1', 'polymerization');
    const re = giveToHand(s1, 'p1', 'red_eyes');
    const sk = giveToHand(s1, 'p1', 'summoned_skull');
    const bsd = s1.players.p1.extraDeck.find((c) => c.definitionId === 'black_skull_dragon')!;
    s1 = dispatchCommand(s1, {
      type: 'FUSION_SUMMON',
      playerId: 'p1',
      instanceId: poly1.instanceId,
      fusionId: bsd.instanceId,
      materialIds: [re.instanceId, sk.instanceId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(s1.emz[0]?.definitionId).toBe('black_skull_dragon');
    expect(s1.emz[0]?.currentAttack).toBe(3200);

    let s2 = createCustomMatch(filler, extras, filler, []);
    const poly2 = giveToHand(s2, 'p1', 'polymerization');
    const ax = giveToHand(s2, 'p1', 'alexandrite_dragon');
    const ld = giveToHand(s2, 'p1', 'luster_dragon');
    const thd = s2.players.p1.extraDeck.find((c) => c.definitionId === 'twin_headed_dragon')!;
    s2 = dispatchCommand(s2, {
      type: 'FUSION_SUMMON',
      playerId: 'p1',
      instanceId: poly2.instanceId,
      fusionId: thd.instanceId,
      materialIds: [ax.instanceId, ld.instanceId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(s2.emz[0]?.definitionId).toBe('twin_headed_dragon');
    expect(s2.emz[0]?.currentAttack).toBe(2800);

    let s3 = createCustomMatch(filler, extras, filler, []);
    const m1 = placeOnBoard(s3, 'p1', 0, 'summoned_skull');
    const m2 = placeOnBoard(s3, 'p1', 1, 'frostosaurus');
    const setTrap = s3.players.p2.deck.pop()!;
    Object.assign(setTrap, { zone: 'SPELL_TRAP', slotIndex: 1, isFaceDown: true });
    s3.players.p2.spellTraps[1] = setTrap;
    const sb = s3.players.p1.extraDeck.find((c) => c.definitionId === 'sword_breaker')!;
    s3 = dispatchCommand(s3, {
      type: 'XYZ_SUMMON',
      playerId: 'p1',
      instanceId: sb.instanceId,
      materialIds: [m1.instanceId, m2.instanceId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(s3.emz[0]?.overlays).toHaveLength(2);
    s3 = dispatchCommand(s3, {
      type: 'ACTIVATE_EFFECT',
      playerId: 'p1',
      instanceId: sb.instanceId,
      targetSlot: 1,
    }).state;
    expect(s3.players.p2.spellTraps[1]).toBeNull();
    expect(s3.emz[0]?.overlays).toHaveLength(1);

    let s4 = createCustomMatch(filler, extras, filler, []);
    const tuner = placeOnBoard(s4, 'p1', 0, 'white_stone');
    const nonTuner = placeOnBoard(s4, 'p1', 1, 'red_eyes');
    const rda = s4.players.p1.extraDeck.find((c) => c.definitionId === 'red_dragon_archfiend')!;
    s4 = dispatchCommand(s4, {
      type: 'SYNCHRO_SUMMON',
      playerId: 'p1',
      instanceId: rda.instanceId,
      materialIds: [tuner.instanceId, nonTuner.instanceId],
      emzIndex: 0,
      position: 'ATK',
    }).state;
    expect(s4.emz[0]?.definitionId).toBe('red_dragon_archfiend');
    expect(s4.players.p2.hp).toBe(7400);

    let s5 = basicMatch();
    const trib = placeOnBoard(s5, 'p1', 0, 'celtic_guardian');
    const foe = placeOnBoard(s5, 'p2', 0, 'alexandrite_dragon');
    const zaborg = giveToHand(s5, 'p1', 'zaborg_monarch');
    s5 = dispatchCommand(s5, {
      type: 'NORMAL_SUMMON',
      playerId: 'p1',
      instanceId: zaborg.instanceId,
      slotIndex: 0,
      position: 'ATK',
      tributeIds: [trib.instanceId],
      targetId: foe.instanceId,
    }).state;
    expect(s5.players.p1.board[0]?.definitionId).toBe('zaborg_monarch');
    expect(s5.players.p2.board[0]).toBeNull();
  });

  it('completes 300 Aggro vs Control bot matches cleanly', () => {
    let fusions = 0;
    let xyzs = 0;
    let synchros = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const aggroFirst = seed % 2 === 1;
      let state = createCustomMatch(
        aggroFirst ? AGGRO_DECK_IDS : CONTROL_DECK_IDS,
        aggroFirst ? AGGRO_EXTRA_DECK_IDS : CONTROL_EXTRA_DECK_IDS,
        aggroFirst ? CONTROL_DECK_IDS : AGGRO_DECK_IDS,
        aggroFirst ? CONTROL_EXTRA_DECK_IDS : AGGRO_EXTRA_DECK_IDS,
        seed
      );
      for (let step = 0; step < 2000 && !state.winnerId; step += 1) {
        const command = chooseBotCommand(state, state.activePlayerId);
        if (command.type === 'FUSION_SUMMON') fusions += 1;
        if (command.type === 'XYZ_SUMMON') xyzs += 1;
        if (command.type === 'SYNCHRO_SUMMON') synchros += 1;
        state = dispatchCommand(state, command).state;
      }
      expect(state.winnerId).not.toBeNull();
    }
    expect(fusions).toBeGreaterThan(0);
    expect(xyzs).toBeGreaterThan(0);
    expect(synchros).toBeGreaterThan(0);
  });
});