import { STARTER_CARDS } from './cards';
import { shuffle } from './rng';
import type {
  CardDefinition,
  CardInstance,
  GameCommand,
  GameEvent,
  GameState,
  PlayerId,
  PlayerState,
} from './types';

export const STARTING_HP = 4000;
export const BOARD_SLOTS = 3;
export const MAX_HAND_SIZE = 7;
export const MAX_ENERGY_CAP = 10;
export const MAX_TURNS = 60;

function cloneState(state: GameState): GameState {
  const clonePlayer = (p: PlayerState): PlayerState => ({
    ...p,
    deck: p.deck.map((c) => ({ ...c })),
    hand: p.hand.map((c) => ({ ...c })),
    board: p.board.map((c) => (c ? { ...c } : null)),
    graveyard: p.graveyard.map((c) => ({ ...c })),
  });

  return {
    ...state,
    order: [...state.order] as [PlayerId, PlayerId],
    players: {
      [state.order[0]]: clonePlayer(state.players[state.order[0]]),
      [state.order[1]]: clonePlayer(state.players[state.order[1]]),
    },
  };
}

function getOpponentId(state: GameState, playerId: PlayerId): PlayerId {
  return state.order[0] === playerId ? state.order[1] : state.order[0];
}

function drawCards(
  state: GameState,
  playerId: PlayerId,
  count: number,
  events: GameEvent[],
  loseOnEmpty: boolean
): void {
  const player = state.players[playerId];
  for (let i = 0; i < count; i += 1) {
    if (player.deck.length === 0) {
      if (loseOnEmpty && !state.winnerId) {
        const oppId = getOpponentId(state, playerId);
        state.winnerId = oppId;
        state.winReason = 'DECK_OUT';
        events.push({ type: 'MATCH_ENDED', winnerId: oppId, reason: 'DECK_OUT' });
      }
      return;
    }
    const card = player.deck.shift()!;
    if (player.hand.length >= MAX_HAND_SIZE) {
      card.zone = 'GRAVEYARD';
      player.graveyard.push(card);
      events.push({ type: 'CARD_DESTROYED', instanceId: card.instanceId, ownerId: playerId });
    } else {
      card.zone = 'HAND';
      player.hand.push(card);
      events.push({ type: 'CARD_DRAWN', playerId, instanceId: card.instanceId });
    }
  }
}

function destroyMonsterAt(
  state: GameState,
  ownerId: PlayerId,
  slotIndex: number,
  events: GameEvent[]
): void {
  const owner = state.players[ownerId];
  const card = owner.board[slotIndex];
  if (!card) return;
  owner.board[slotIndex] = null;
  card.zone = 'GRAVEYARD';
  card.slotIndex = undefined;
  card.position = undefined;
  owner.graveyard.push(card);
  events.push({ type: 'CARD_DESTROYED', instanceId: card.instanceId, ownerId });
}

function checkHpWinner(state: GameState, events: GameEvent[]): void {
  if (state.winnerId) return;
  const [p1, p2] = state.order;
  if (state.players[p1].hp <= 0 && state.players[p2].hp <= 0) {
    state.winnerId = p2;
    state.winReason = 'DOUBLE_KO';
    events.push({ type: 'MATCH_ENDED', winnerId: p2, reason: 'DOUBLE_KO' });
  } else if (state.players[p1].hp <= 0) {
    state.winnerId = p2;
    state.winReason = 'HP_ZERO';
    events.push({ type: 'MATCH_ENDED', winnerId: p2, reason: 'HP_ZERO' });
  } else if (state.players[p2].hp <= 0) {
    state.winnerId = p1;
    state.winReason = 'HP_ZERO';
    events.push({ type: 'MATCH_ENDED', winnerId: p1, reason: 'HP_ZERO' });
  }
}

export function createMatchState(params: {
  matchId: string;
  seed: number;
  p1Id: PlayerId;
  p1DeckIds: string[];
  p2Id: PlayerId;
  p2DeckIds: string[];
  catalog?: Record<string, CardDefinition>;
}): { state: GameState; events: GameEvent[] } {
  const catalog = params.catalog ?? STARTER_CARDS;
  const events: GameEvent[] = [];

  const buildDeck = (ownerId: PlayerId, ids: string[]): CardInstance[] =>
    ids.map((defId, idx) => {
      const def = catalog[defId];
      if (!def) throw new Error(`Unknown card definition: ${defId}`);
      return {
        instanceId: `${ownerId}_${idx}`,
        definitionId: def.id,
        ownerId,
        zone: 'DECK',
        hasAttacked: false,
        currentAttack: def.attack ?? 0,
        currentDefense: def.defense ?? 0,
      };
    });

  const s1 = shuffle(buildDeck(params.p1Id, params.p1DeckIds), params.seed);
  const s2 = shuffle(buildDeck(params.p2Id, params.p2DeckIds), s1.nextState);

  const state: GameState = {
    matchId: params.matchId,
    rulesetVersion: '0.1.0',
    seed: params.seed,
    rngState: s2.nextState,
    turnNumber: 1,
    activePlayerId: params.p1Id,
    winnerId: null,
    winReason: null,
    order: [params.p1Id, params.p2Id],
    players: {
      [params.p1Id]: {
        id: params.p1Id,
        hp: STARTING_HP,
        energy: 1,
        maxEnergy: 1,
        deck: s1.result,
        hand: [],
        board: Array(BOARD_SLOTS).fill(null),
        graveyard: [],
      },
      [params.p2Id]: {
        id: params.p2Id,
        hp: STARTING_HP,
        energy: 0,
        maxEnergy: 0,
        deck: s2.result,
        hand: [],
        board: Array(BOARD_SLOTS).fill(null),
        graveyard: [],
      },
    },
  };

  events.push({ type: 'MATCH_STARTED', firstPlayerId: params.p1Id });
  drawCards(state, params.p1Id, 4, events, false);
  drawCards(state, params.p2Id, 5, events, false);

  return { state, events };
}

export function dispatchCommand(
  currentState: GameState,
  command: GameCommand,
  catalog: Record<string, CardDefinition> = STARTER_CARDS
): { state: GameState; events: GameEvent[] } {
  if (currentState.winnerId) {
    throw new Error('Match has already ended');
  }
  if (command.playerId !== currentState.activePlayerId) {
    throw new Error('Not your turn');
  }

  const state = cloneState(currentState);
  const events: GameEvent[] = [];
  const player = state.players[command.playerId];
  const oppId = getOpponentId(state, command.playerId);
  const opp = state.players[oppId];

  if (command.type === 'PLAY_MONSTER') {
    if (command.slotIndex < 0 || command.slotIndex >= BOARD_SLOTS) {
      throw new Error('Invalid board slot');
    }
    if (player.board[command.slotIndex] !== null) {
      throw new Error('Board slot is occupied');
    }
    const handIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    if (handIdx === -1) throw new Error('Card not in hand');

    const card = player.hand[handIdx];
    const def = catalog[card.definitionId];
    if (!def || def.kind !== 'MONSTER') throw new Error('Card is not a monster');
    if (player.energy < def.cost) throw new Error('Insufficient energy');

    player.energy -= def.cost;
    player.hand.splice(handIdx, 1);
    card.zone = 'BOARD';
    card.slotIndex = command.slotIndex;
    card.position = command.position;
    card.hasAttacked = false;
    player.board[command.slotIndex] = card;

    events.push({
      type: 'MONSTER_SUMMONED',
      playerId: player.id,
      instanceId: card.instanceId,
      slotIndex: command.slotIndex,
      position: command.position,
    });

    if (def.monsterEffect) {
      const eff = def.monsterEffect;
      if (eff.type === 'DRAW') {
        drawCards(state, player.id, eff.amount, events, false);
      } else if (eff.type === 'DAMAGE_OPP') {
        opp.hp -= eff.amount;
        events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: eff.amount, source: 'EFFECT' });
      } else if (eff.type === 'BUFF_SELF_ATK') {
        card.currentAttack += eff.amount;
      } else if (eff.type === 'DESTROY_OPP_MONSTER' && command.targetId) {
        const targetSlot = opp.board.findIndex((m) => m?.instanceId === command.targetId);
        if (targetSlot !== -1) {
          destroyMonsterAt(state, opp.id, targetSlot, events);
        }
      }
    }

    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'PLAY_SPELL') {
    const handIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    if (handIdx === -1) throw new Error('Card not in hand');

    const card = player.hand[handIdx];
    const def = catalog[card.definitionId];
    if (!def || def.kind !== 'SPELL' || !def.spellEffect) {
      throw new Error('Card is not a valid spell');
    }
    if (player.energy < def.cost) throw new Error('Insufficient energy');

    const eff = def.spellEffect;
    if (eff.type === 'DESTROY_MONSTER') {
      const slot = opp.board.findIndex((m) => m?.instanceId === command.targetId);
      if (slot === -1) throw new Error('Valid enemy monster target required');
      destroyMonsterAt(state, opp.id, slot, events);
    } else if (eff.type === 'BUFF_ATK') {
      const target = player.board.find((m) => m?.instanceId === command.targetId);
      if (!target) throw new Error('Valid friendly monster target required');
      target.currentAttack += eff.amount;
    } else if (eff.type === 'DRAW') {
      drawCards(state, player.id, eff.amount, events, false);
    } else if (eff.type === 'DAMAGE_OPP') {
      opp.hp -= eff.amount;
      events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: eff.amount, source: 'EFFECT' });
    } else if (eff.type === 'HEAL_SELF') {
      player.hp += eff.amount;
      events.push({ type: 'HEALED', targetPlayerId: player.id, amount: eff.amount });
    } else if (eff.type === 'DESTROY_ALL_MONSTERS') {
      for (let i = 0; i < BOARD_SLOTS; i += 1) {
        if (player.board[i]) destroyMonsterAt(state, player.id, i, events);
        if (opp.board[i]) destroyMonsterAt(state, opp.id, i, events);
      }
    } else if (eff.type === 'REVIVE_STRONGEST') {
      const openSlot = player.board.findIndex((s) => s === null);
      if (openSlot === -1) throw new Error('No open board slot');
      const monstersInGy = player.graveyard.filter((c) => catalog[c.definitionId]?.kind === 'MONSTER');
      if (monstersInGy.length === 0) throw new Error('No monster in graveyard');

      monstersInGy.sort((a, b) => (catalog[b.definitionId].attack ?? 0) - (catalog[a.definitionId].attack ?? 0));
      const chosen = monstersInGy[0];
      const gyIdx = player.graveyard.findIndex((c) => c.instanceId === chosen.instanceId);
      player.graveyard.splice(gyIdx, 1);

      const baseDef = catalog[chosen.definitionId];
      chosen.zone = 'BOARD';
      chosen.slotIndex = openSlot;
      chosen.position = 'ATK';
      chosen.hasAttacked = false;
      chosen.currentAttack = baseDef.attack ?? 0;
      chosen.currentDefense = baseDef.defense ?? 0;
      player.board[openSlot] = chosen;

      events.push({
        type: 'MONSTER_SUMMONED',
        playerId: player.id,
        instanceId: chosen.instanceId,
        slotIndex: openSlot,
        position: 'ATK',
      });
    }

    player.energy -= def.cost;
    player.hand.splice(handIdx, 1);
    card.zone = 'GRAVEYARD';
    player.graveyard.push(card);
    events.push({
      type: 'SPELL_CAST',
      playerId: player.id,
      definitionId: def.id,
      targetId: command.targetId,
    });

    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'ATTACK') {
    if (state.turnNumber === 1) {
      throw new Error('First player cannot attack on turn 1');
    }
    const attackerSlot = player.board.findIndex((m) => m?.instanceId === command.attackerId);
    if (attackerSlot === -1) throw new Error('Attacker not on board');

    const attacker = player.board[attackerSlot]!;
    if (attacker.position !== 'ATK') throw new Error('Monster must be in ATK position to attack');
    if (attacker.hasAttacked) throw new Error('Monster has already attacked this turn');

    const enemyMonsters = opp.board.filter((m): m is CardInstance => m !== null);
    attacker.hasAttacked = true;

    if (enemyMonsters.length === 0) {
      opp.hp -= attacker.currentAttack;
      events.push({
        type: 'DAMAGE_DEALT',
        targetPlayerId: opp.id,
        amount: attacker.currentAttack,
        source: 'BATTLE',
      });
    } else {
      const targetSlot = opp.board.findIndex((m) => m?.instanceId === command.targetId);
      if (targetSlot === -1) throw new Error('Must target an enemy monster');
      const target = opp.board[targetSlot]!;

      if (target.position === 'ATK') {
        if (attacker.currentAttack > target.currentAttack) {
          const diff = attacker.currentAttack - target.currentAttack;
          destroyMonsterAt(state, opp.id, targetSlot, events);
          opp.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: diff, source: 'BATTLE' });
        } else if (attacker.currentAttack < target.currentAttack) {
          const diff = target.currentAttack - attacker.currentAttack;
          destroyMonsterAt(state, player.id, attackerSlot, events);
          player.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: player.id, amount: diff, source: 'BATTLE' });
        } else {
          destroyMonsterAt(state, opp.id, targetSlot, events);
          destroyMonsterAt(state, player.id, attackerSlot, events);
        }
      } else {
        if (attacker.currentAttack > target.currentDefense) {
          destroyMonsterAt(state, opp.id, targetSlot, events);
        } else if (attacker.currentAttack < target.currentDefense) {
          const diff = target.currentDefense - attacker.currentAttack;
          player.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: player.id, amount: diff, source: 'BATTLE' });
        }
      }
    }

    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'END_TURN') {
    if (state.turnNumber >= MAX_TURNS) {
      const [p1, p2] = state.order;
      const winner = state.players[p1].hp > state.players[p2].hp ? p1 : p2;
      state.winnerId = winner;
      state.winReason = 'TURN_LIMIT';
      events.push({ type: 'MATCH_ENDED', winnerId: winner, reason: 'TURN_LIMIT' });
      return { state, events };
    }

    state.turnNumber += 1;
    state.activePlayerId = opp.id;
    opp.maxEnergy = Math.min(MAX_ENERGY_CAP, opp.maxEnergy + 1);
    opp.energy = opp.maxEnergy;

    for (const m of opp.board) {
      if (m) m.hasAttacked = false;
    }

    events.push({ type: 'TURN_CHANGED', nextPlayerId: opp.id, turnNumber: state.turnNumber });
    drawCards(state, opp.id, 1, events, true);
    return { state, events };
  }

  throw new Error('Unsupported command');
}