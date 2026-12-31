import { canActivateEffect, resumePendingPrompt, runCardEffect, validateEffectTarget } from './effectRunner';
import type { EffectHost } from './effectTypes';
import { computeBoardStats, resetTempModifiers } from './stats';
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

export const STARTING_HP = 8000;
export const BOARD_SLOTS = 5;
export const SPELL_TRAP_SLOTS = 5;
export const EMZ_SLOTS = 2;
export const XYZ_MATERIAL_COUNT = 2;
export const EMZ_LINKED_COLUMNS = [1, 3] as const;
export const MAX_HAND_SIZE = 7;
export const MAX_TURNS = 100;
export const MIN_DECK_SIZE = 40;
export const MAX_DECK_SIZE = 60;
export const MAX_EXTRA_DECK_SIZE = 15;

type MonsterRef =
  | { zone: 'BOARD'; ownerId: PlayerId; index: number }
  | { zone: 'EMZ'; index: number };

export function getRequiredTributes(level?: number): number {
  const lv = level ?? 4;
  if (lv <= 4) return 0;
  if (lv <= 6) return 1;
  return 2;
}

function isExtraDeckFrame(def: CardDefinition): boolean {
  return (
    def.monsterFrame === 'FUSION' ||
    def.monsterFrame === 'SYNCHRO' ||
    def.monsterFrame === 'XYZ' ||
    def.monsterFrame === 'LINK'
  );
}

function cloneCard(card: CardInstance): CardInstance {
  return {
    ...card,
    overlays: card.overlays.map(cloneCard),
  };
}

function cloneState(state: GameState): GameState {
  const clonePlayer = (p: PlayerState): PlayerState => ({
    ...p,
    deck: p.deck.map(cloneCard),
    extraDeck: p.extraDeck.map(cloneCard),
    hand: p.hand.map(cloneCard),
    board: p.board.map((c) => (c ? cloneCard(c) : null)),
    spellTraps: p.spellTraps.map((c) => (c ? cloneCard(c) : null)),
    fieldSpell: p.fieldSpell ? cloneCard(p.fieldSpell) : null,
    graveyard: p.graveyard.map(cloneCard),
    ...(p.banished ? { banished: p.banished.map(cloneCard) } : {}),
    ...(p.optUsed ? { optUsed: { ...p.optUsed } } : {}),
  });

  return {
    ...state,
    emz: [
      state.emz[0] ? cloneCard(state.emz[0]) : null,
      state.emz[1] ? cloneCard(state.emz[1]) : null,
    ],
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

function getCardAtRef(state: GameState, ref: MonsterRef): CardInstance | null {
  if (ref.zone === 'EMZ') return state.emz[ref.index];
  return state.players[ref.ownerId].board[ref.index];
}

function findControlledMonsterRef(
  state: GameState,
  controllerId: PlayerId,
  instanceId: string
): MonsterRef | null {
  const board = state.players[controllerId].board;
  for (let i = 0; i < BOARD_SLOTS; i += 1) {
    if (board[i]?.instanceId === instanceId) {
      return { zone: 'BOARD', ownerId: controllerId, index: i };
    }
  }
  for (let i = 0; i < EMZ_SLOTS; i += 1) {
    const card = state.emz[i];
    if (card && card.controllerId === controllerId && card.instanceId === instanceId) {
      return { zone: 'EMZ', index: i };
    }
  }
  return null;
}

function findEnemyMonsterRef(
  state: GameState,
  oppId: PlayerId,
  targetId?: string,
  targetSlot?: number
): MonsterRef | null {
  if (targetId) {
    return findControlledMonsterRef(state, oppId, targetId);
  }
  if (targetSlot !== undefined && targetSlot >= 0 && targetSlot < BOARD_SLOTS) {
    if (state.players[oppId].board[targetSlot]) {
      return { zone: 'BOARD', ownerId: oppId, index: targetSlot };
    }
  }
  return null;
}

function listControlledMonsterRefs(state: GameState, controllerId: PlayerId): MonsterRef[] {
  const refs: MonsterRef[] = [];
  const board = state.players[controllerId].board;
  for (let i = 0; i < BOARD_SLOTS; i += 1) {
    if (board[i]) refs.push({ zone: 'BOARD', ownerId: controllerId, index: i });
  }
  for (let i = 0; i < EMZ_SLOTS; i += 1) {
    if (state.emz[i]?.controllerId === controllerId) refs.push({ zone: 'EMZ', index: i });
  }
  return refs;
}

function sendCardToGraveyard(
  state: GameState,
  card: CardInstance,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[],
  emitDestroyed: boolean
): void {
  const overlays = card.overlays.splice(0, card.overlays.length);
  for (const ov of overlays) {
    sendCardToGraveyard(state, ov, catalog, events, true);
  }
  const def = catalog[card.definitionId];
  card.zone = 'GRAVEYARD';
  card.controllerId = card.ownerId;
  card.slotIndex = undefined;
  card.position = undefined;
  card.isFaceDown = false;
  card.setTurn = undefined;
  card.summonedTurn = undefined;
  card.hasAttacked = false;
  card.hasChangedPosition = false;
  card.atkModifier = 0;
  card.defModifier = 0;
  card.effectUsedTurn = undefined;
  card.currentAttack = def?.attack ?? 0;
  card.currentDefense = def?.defense ?? 0;
  state.players[card.ownerId].graveyard.push(card);
  if (emitDestroyed) {
    events.push({ type: 'CARD_DESTROYED', instanceId: card.instanceId, ownerId: card.ownerId });
  }
}

function destroyMonsterAtRef(
  state: GameState,
  ref: MonsterRef,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[],
  emitDestroyed = true
): void {
  const card = getCardAtRef(state, ref);
  if (!card) return;
  if (ref.zone === 'EMZ') {
    state.emz[ref.index] = null;
  } else {
    state.players[ref.ownerId].board[ref.index] = null;
  }
  sendCardToGraveyard(state, card, catalog, events, emitDestroyed);
}

function recalculateBoardStats(state: GameState, catalog: Record<string, CardDefinition>): void {
  computeBoardStats(state, catalog);
}

function makeEffectHost(): EffectHost {
  return {
    drawCards,
    sendToGraveyard: sendCardToGraveyard,
    recalculateStats: recalculateBoardStats,
    destroyMonsterAtRef,
  };
}

function drawCards(
  state: GameState,
  playerId: PlayerId,
  count: number,
  catalog: Record<string, CardDefinition>,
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
      sendCardToGraveyard(state, card, catalog, events, true);
    } else {
      card.zone = 'HAND';
      card.isFaceDown = false;
      player.hand.push(card);
      events.push({ type: 'CARD_DRAWN', playerId, instanceId: card.instanceId });
    }
  }
}

function resolveMonsterEffect(
  state: GameState,
  player: PlayerState,
  opp: PlayerState,
  card: CardInstance,
  def: CardDefinition,
  targetId: string | undefined,
  targetSlot: number | undefined,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[],
  trigger: 'ON_NORMAL_SUMMON' | 'ON_SPECIAL_SUMMON' | 'ON_FLIP' = 'ON_NORMAL_SUMMON'
): void {
  const dslEffects = def.effects?.filter(
    (e) => e.trigger === trigger || (trigger !== 'ON_FLIP' && e.trigger === 'ON_ANY_SUMMON')
  );
  if (dslEffects && dslEffects.length > 0) {
    const host = makeEffectHost();
    for (const dslEff of dslEffects) {
      const chosenIds: Record<string, string[]> = {};
      if (dslEff.target) {
        if (targetId === undefined && targetSlot === undefined) continue;
        const picked = validateEffectTarget(
          state,
          player.id,
          card,
          dslEff.target,
          targetId,
          undefined,
          targetSlot,
          catalog
        );
        if (!picked) continue;
        chosenIds[dslEff.target.id] = [
          picked.card.isFaceDown && picked.stIndex !== undefined
            ? `slot:SPELL_TRAP:${picked.stIndex}`
            : picked.card.isFaceDown && picked.ref?.zone === 'BOARD'
              ? `slot:BOARD:${picked.ref.index}`
              : picked.card.instanceId,
        ];
      }
      runCardEffect(state, host, {
        playerId: player.id,
        sourceCard: card,
        effect: dslEff,
        catalog,
        events,
        chosenIds,
        allowPrompt: false,
      });
    }
    return;
  }
  const eff = def.monsterEffect;
  if (!eff) return;
  if (eff.type === 'DRAW') {
    drawCards(state, player.id, eff.amount, catalog, events, false);
  } else if (eff.type === 'DAMAGE_OPP') {
    opp.hp -= eff.amount;
    events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: eff.amount, source: 'EFFECT' });
  } else if (eff.type === 'BUFF_SELF_ATK') {
    card.atkModifier += eff.amount;
  } else if (eff.type === 'DESTROY_OPP_MONSTER' && (targetId || targetSlot !== undefined)) {
    const targetRef = findEnemyMonsterRef(state, opp.id, targetId, targetSlot);
    if (targetRef) {
      destroyMonsterAtRef(state, targetRef, catalog, events);
    }
  }
}

function triggerOnSummonTrap(
  state: GameState,
  defenderId: PlayerId,
  summonedRef: MonsterRef,
  summonedCard: CardInstance,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[]
): boolean {
  const defender = state.players[defenderId];
  for (let i = 0; i < SPELL_TRAP_SLOTS; i += 1) {
    const trap = defender.spellTraps[i];
    if (!trap || !trap.isFaceDown) continue;
    if (trap.setTurn === undefined || trap.setTurn >= state.turnNumber) continue;
    const def = catalog[trap.definitionId];
    const dslTrap =
      def?.kind === 'TRAP' ? def.effects?.find((e) => e.trigger === 'ON_OPP_SUMMON') : undefined;
    if (def && dslTrap && canActivateEffect(state, defenderId, trap, dslTrap, catalog, summonedCard)) {
      defender.spellTraps[i] = null;
      trap.isFaceDown = false;
      events.push({ type: 'TRAP_TRIGGERED', playerId: defenderId, definitionId: def.id, slotIndex: i });
      runCardEffect(state, makeEffectHost(), {
        playerId: defenderId,
        sourceCard: trap,
        effect: dslTrap,
        catalog,
        events,
        triggerCardId: summonedCard.instanceId,
        allowPrompt: false,
      });
      sendCardToGraveyard(state, trap, catalog, events, false);
      return true;
    }
    if (!def || def.kind !== 'TRAP' || def.trapTrigger !== 'ON_SUMMON' || !def.trapEffect) continue;
    if (def.trapEffect.type === 'DESTROY_SUMMONED' && summonedCard.currentAttack >= def.trapEffect.minAtk) {
      defender.spellTraps[i] = null;
      trap.isFaceDown = false;
      events.push({ type: 'TRAP_TRIGGERED', playerId: defenderId, definitionId: def.id, slotIndex: i });
      destroyMonsterAtRef(state, summonedRef, catalog, events);
      sendCardToGraveyard(state, trap, catalog, events, false);
      return true;
    }
  }
  return false;
}

function triggerOnAttackTrap(
  state: GameState,
  defenderId: PlayerId,
  attackerId: PlayerId,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[]
): boolean {
  const defender = state.players[defenderId];
  for (let i = 0; i < SPELL_TRAP_SLOTS; i += 1) {
    const trap = defender.spellTraps[i];
    if (!trap || !trap.isFaceDown) continue;
    if (trap.setTurn === undefined || trap.setTurn >= state.turnNumber) continue;
    const def = catalog[trap.definitionId];
    const dslTrap =
      def?.kind === 'TRAP'
        ? def.effects?.find((e) => e.trigger === 'ON_ATTACK_DECLARED')
        : undefined;
    if (def && dslTrap && canActivateEffect(state, defenderId, trap, dslTrap, catalog)) {
      defender.spellTraps[i] = null;
      trap.isFaceDown = false;
      events.push({ type: 'TRAP_TRIGGERED', playerId: defenderId, definitionId: def.id, slotIndex: i });
      const attackingIds = listControlledMonsterRefs(state, attackerId)
        .map((ref) => getCardAtRef(state, ref))
        .filter((m): m is CardInstance => Boolean(m && !m.isFaceDown && m.position === 'ATK'))
        .map((m) => m.instanceId);
      runCardEffect(state, makeEffectHost(), {
        playerId: defenderId,
        sourceCard: trap,
        effect: dslTrap,
        catalog,
        events,
        attackingIds,
        allowPrompt: false,
      });
      sendCardToGraveyard(state, trap, catalog, events, false);
      return true;
    }
    if (!def || def.kind !== 'TRAP' || def.trapTrigger !== 'ON_ATTACK' || !def.trapEffect) continue;
    if (def.trapEffect.type === 'DESTROY_ALL_ATTACKERS') {
      defender.spellTraps[i] = null;
      trap.isFaceDown = false;
      events.push({ type: 'TRAP_TRIGGERED', playerId: defenderId, definitionId: def.id, slotIndex: i });
      const attackerRefs = listControlledMonsterRefs(state, attackerId);
      for (const ref of attackerRefs) {
        const m = getCardAtRef(state, ref);
        if (m && !m.isFaceDown && m.position === 'ATK') {
          destroyMonsterAtRef(state, ref, catalog, events);
        }
      }
      sendCardToGraveyard(state, trap, catalog, events, false);
      return true;
    }
  }
  return false;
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
  p1ExtraDeckIds?: string[];
  p2Id: PlayerId;
  p2DeckIds: string[];
  p2ExtraDeckIds?: string[];
  catalog?: Record<string, CardDefinition>;
}): { state: GameState; events: GameEvent[] } {
  const catalog = params.catalog ?? STARTER_CARDS;
  const events: GameEvent[] = [];

  const buildCards = (
    ownerId: PlayerId,
    ids: string[],
    zone: 'DECK' | 'EXTRA_DECK'
  ): CardInstance[] =>
    ids.map((defId) => {
      const def = catalog[defId];
      if (!def) throw new Error(`Unknown card definition: ${defId}`);
      return {
        instanceId: '',
        definitionId: def.id,
        ownerId,
        controllerId: ownerId,
        zone,
        isFaceDown: false,
        hasAttacked: false,
        hasChangedPosition: false,
        atkModifier: 0,
        defModifier: 0,
        currentAttack: def.attack ?? 0,
        currentDefense: def.defense ?? 0,
        overlays: [],
      };
    });

  const s1 = shuffle(buildCards(params.p1Id, params.p1DeckIds, 'DECK'), params.seed);
  const s2 = shuffle(buildCards(params.p2Id, params.p2DeckIds, 'DECK'), s1.nextState);
  const p1Extra = buildCards(params.p1Id, params.p1ExtraDeckIds ?? [], 'EXTRA_DECK');
  const p2Extra = buildCards(params.p2Id, params.p2ExtraDeckIds ?? [], 'EXTRA_DECK');

  const totalCards = s1.result.length + s2.result.length + p1Extra.length + p2Extra.length;
  const tokenPool = Array.from({ length: totalCards }, (_, i) => `c${(i + 1).toString(36).padStart(3, '0')}`);
  const sIds = shuffle(tokenPool, s2.nextState);
  let cursor = 0;

  for (const card of s1.result) card.instanceId = sIds.result[cursor++];
  for (const card of s2.result) card.instanceId = sIds.result[cursor++];
  for (const card of p1Extra) card.instanceId = sIds.result[cursor++];
  for (const card of p2Extra) card.instanceId = sIds.result[cursor++];

  const state: GameState = {
    matchId: params.matchId,
    rulesetVersion: '0.3.0',
    seed: params.seed,
    rngState: sIds.nextState,
    turnNumber: 1,
    phase: 'MAIN1',
    activePlayerId: params.p1Id,
    winnerId: null,
    winReason: null,
    emz: [null, null],
    order: [params.p1Id, params.p2Id],
    players: {
      [params.p1Id]: {
        id: params.p1Id,
        hp: STARTING_HP,
        normalSummonUsed: false,
        deck: s1.result,
        extraDeck: p1Extra,
        hand: [],
        board: Array(BOARD_SLOTS).fill(null),
        spellTraps: Array(SPELL_TRAP_SLOTS).fill(null),
        fieldSpell: null,
        graveyard: [],
      },
      [params.p2Id]: {
        id: params.p2Id,
        hp: STARTING_HP,
        normalSummonUsed: false,
        deck: s2.result,
        extraDeck: p2Extra,
        hand: [],
        board: Array(BOARD_SLOTS).fill(null),
        spellTraps: Array(SPELL_TRAP_SLOTS).fill(null),
        fieldSpell: null,
        graveyard: [],
      },
    },
  };

  events.push({ type: 'MATCH_STARTED', firstPlayerId: params.p1Id });
  drawCards(state, params.p1Id, 4, catalog, events, false);
  drawCards(state, params.p2Id, 5, catalog, events, false);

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
  if (currentState.pendingPrompt) {
    if (command.type !== 'SELECT_CARDS') {
      throw new Error('Must resolve pending card selection first');
    }
    if (command.playerId !== currentState.pendingPrompt.chooserId) {
      throw new Error('Not allowed to answer this prompt');
    }
    const state = cloneState(currentState);
    state.pendingPrompt = JSON.parse(JSON.stringify(currentState.pendingPrompt));
    if (currentState.promptSeq !== undefined) {
      state.promptSeq = currentState.promptSeq;
    }
    const events: GameEvent[] = [];
    resumePendingPrompt(
      state,
      makeEffectHost(),
      command.playerId,
      command.promptId,
      command.selectedIds,
      catalog,
      events
    );
    recalculateBoardStats(state, catalog);
    checkHpWinner(state, events);
    return { state, events };
  }
  if (command.type === 'SELECT_CARDS') {
    throw new Error('No pending card selection');
  }
  if (command.playerId !== currentState.activePlayerId) {
    throw new Error('Not your turn');
  }

  const state = cloneState(currentState);
  const events: GameEvent[] = [];
  const player = state.players[command.playerId];
  const oppId = getOpponentId(state, command.playerId);
  const opp = state.players[oppId];

  if (command.type === 'NEXT_PHASE') {
    if (state.phase === 'MAIN2') throw new Error('No further phase this turn');
    if (state.turnNumber === 1) throw new Error('No Battle Phase on turn 1');
    state.phase = state.phase === 'MAIN1' ? 'BATTLE' : 'MAIN2';
    return { state, events };
  }

  if (state.phase === 'BATTLE' && command.type !== 'ATTACK' && command.type !== 'END_TURN') {
    throw new Error('Only attacks are allowed in the Battle Phase');
  }

  if (command.type === 'NORMAL_SUMMON') {
    if (player.normalSummonUsed) {
      throw new Error('Normal Summon already used this turn');
    }
    if (command.slotIndex < 0 || command.slotIndex >= BOARD_SLOTS) {
      throw new Error('Invalid board slot');
    }
    const handIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    if (handIdx === -1) throw new Error('Card not in hand');

    const card = player.hand[handIdx];
    const def = catalog[card.definitionId];
    if (!def || def.kind !== 'MONSTER' || isExtraDeckFrame(def)) {
      throw new Error('Card cannot be normal summoned');
    }

    const requiredTributes = getRequiredTributes(def.level);
    const tributeIds = command.tributeIds ?? [];
    if (tributeIds.length !== requiredTributes) {
      throw new Error(`Requires exactly ${requiredTributes} tribute(s)`);
    }
    if (new Set(tributeIds).size !== tributeIds.length) {
      throw new Error('Duplicate tribute target');
    }

    const tributeRefs: MonsterRef[] = [];
    for (const tid of tributeIds) {
      const ref = findControlledMonsterRef(state, player.id, tid);
      if (!ref) throw new Error('Invalid tribute monster');
      tributeRefs.push(ref);
    }

    const boardOccupiedCount = player.board.filter((s) => s !== null).length;
    const freedBoardCount = tributeRefs.filter(
      (r) => r.zone === 'BOARD' && r.ownerId === player.id
    ).length;
    if (boardOccupiedCount - freedBoardCount >= player.board.length) {
      throw new Error('No open Monster Zone slot after tributes');
    }

    const slotFreedByTribute = tributeRefs.some(
      (r) => r.zone === 'BOARD' && r.ownerId === player.id && r.index === command.slotIndex
    );
    if (player.board[command.slotIndex] !== null && !slotFreedByTribute) {
      throw new Error('Board slot is occupied');
    }

    for (const ref of tributeRefs) {
      destroyMonsterAtRef(state, ref, catalog, events, true);
    }

    if (command.faceDown) {
      throw new Error('Monsters cannot be set face-down');
    }
    const faceDown = false;
    const position = command.position;

    player.hand.splice(handIdx, 1);
    player.normalSummonUsed = true;
    card.zone = 'BOARD';
    card.controllerId = player.id;
    card.slotIndex = command.slotIndex;
    card.position = position;
    card.isFaceDown = faceDown;
    card.summonedTurn = state.turnNumber;
    card.hasAttacked = false;
    card.hasChangedPosition = false;
    card.atkModifier = 0;
    card.defModifier = 0;
    player.board[command.slotIndex] = card;

    events.push({
      type: 'MONSTER_SUMMONED',
      playerId: player.id,
      instanceId: card.instanceId,
      slotIndex: command.slotIndex,
      position,
      faceDown,
    });

    recalculateBoardStats(state, catalog);

    if (!faceDown) {
      const summonedRef: MonsterRef = { zone: 'BOARD', ownerId: player.id, index: command.slotIndex };
      const destroyedByTrap = triggerOnSummonTrap(state, opp.id, summonedRef, card, catalog, events);
      if (!destroyedByTrap) {
        resolveMonsterEffect(state, player, opp, card, def, command.targetId, command.targetSlot, catalog, events, 'ON_NORMAL_SUMMON');
        recalculateBoardStats(state, catalog);
      }
    }

    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'FUSION_SUMMON') {
    const handIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    const stIdx = player.spellTraps.findIndex((c) => c?.instanceId === command.instanceId);
    const spell = handIdx !== -1 ? player.hand[handIdx] : stIdx !== -1 ? player.spellTraps[stIdx] : null;
    const fusionSpellDef = spell ? catalog[spell.definitionId] : undefined;
    const isFusionSpell =
      fusionSpellDef?.spellEffect?.type === 'FUSION' ||
      fusionSpellDef?.effects?.some(
        (e) => e.trigger === 'ON_ACTIVATE' && e.actions.some((a) => a.op === 'FUSION_SUMMON')
      );
    if (!spell || !isFusionSpell) {
      throw new Error('Fusion spell not found');
    }
    if (handIdx !== -1 && !player.spellTraps.includes(null)) {
      throw new Error('No open spell/trap slot');
    }

    const extraIdx = player.extraDeck.findIndex((c) => c.instanceId === command.fusionId);
    if (extraIdx === -1) throw new Error('Card not in Extra Deck');
    const fusion = player.extraDeck[extraIdx];
    const def = catalog[fusion.definitionId];
    if (!def || def.monsterFrame !== 'FUSION' || !def.fusionMaterials) {
      throw new Error('Card is not a Fusion monster');
    }

    const materialIds = command.materialIds;
    if (new Set(materialIds).size !== materialIds.length) {
      throw new Error('Duplicate fusion material');
    }
    const materials = materialIds.map((id) => {
      const inHand = player.hand.find((c) => c.instanceId === id);
      const ref = inHand ? null : findControlledMonsterRef(state, player.id, id);
      const card = inHand ?? (ref ? getCardAtRef(state, ref) : null);
      if (!card) throw new Error('Invalid fusion material');
      return { card, ref };
    });
    const given = materials.map((m) => m.card.definitionId).sort();
    const required = [...def.fusionMaterials].sort();
    if (given.length !== required.length || given.some((id, i) => id !== required[i])) {
      throw new Error('Materials do not match the Fusion monster');
    }

    const { emzIndex, position } = command;
    if (emzIndex !== 0 && emzIndex !== 1) throw new Error('Invalid Extra Monster Zone');
    const freed = (i: number) => materials.some((m) => m.ref?.zone === 'EMZ' && m.ref.index === i);
    if (state.emz[emzIndex] && !freed(emzIndex)) {
      throw new Error('Extra Monster Zone is occupied');
    }
    if (state.emz.some((c, i) => c?.controllerId === player.id && !freed(i))) {
      throw new Error('You already control a monster in an Extra Monster Zone');
    }

    for (const { card, ref } of materials) {
      if (ref) {
        destroyMonsterAtRef(state, ref, catalog, events, false);
      } else {
        player.hand.splice(player.hand.indexOf(card), 1);
        sendCardToGraveyard(state, card, catalog, events, false);
      }
    }

    if (handIdx !== -1) {
      player.hand.splice(player.hand.indexOf(spell), 1);
    } else {
      player.spellTraps[stIdx] = null;
    }
    sendCardToGraveyard(state, spell, catalog, events, false);
    events.push({ type: 'SPELL_CAST', playerId: player.id, definitionId: spell.definitionId });

    player.extraDeck.splice(extraIdx, 1);
    fusion.zone = 'EMZ';
    fusion.slotIndex = emzIndex;
    fusion.position = position;
    fusion.isFaceDown = false;
    fusion.summonedTurn = state.turnNumber;
    state.emz[emzIndex] = fusion;
    events.push({
      type: 'MONSTER_SUMMONED',
      playerId: player.id,
      instanceId: fusion.instanceId,
      slotIndex: emzIndex,
      position,
      faceDown: false,
      zone: 'EMZ',
    });

    recalculateBoardStats(state, catalog);
    triggerOnSummonTrap(state, opp.id, { zone: 'EMZ', index: emzIndex }, fusion, catalog, events);
    recalculateBoardStats(state, catalog);
    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'XYZ_SUMMON') {
    const extraIdx = player.extraDeck.findIndex((c) => c.instanceId === command.instanceId);
    if (extraIdx === -1) throw new Error('Card not in Extra Deck');
    const xyz = player.extraDeck[extraIdx];
    const def = catalog[xyz.definitionId];
    if (!def || def.monsterFrame !== 'XYZ' || def.rank === undefined) {
      throw new Error('Card is not an Xyz monster');
    }

    const { materialIds, emzIndex, position } = command;
    if (materialIds.length !== XYZ_MATERIAL_COUNT) {
      throw new Error(`Requires exactly ${XYZ_MATERIAL_COUNT} Xyz materials`);
    }
    if (new Set(materialIds).size !== materialIds.length) {
      throw new Error('Duplicate Xyz material');
    }
    const materials = materialIds.map((id) => {
      const ref = findControlledMonsterRef(state, player.id, id);
      const card = ref ? getCardAtRef(state, ref) : null;
      if (!ref || !card || card.isFaceDown || catalog[card.definitionId]?.level !== def.rank) {
        throw new Error('Invalid Xyz material');
      }
      return { card, ref };
    });

    if (emzIndex !== 0 && emzIndex !== 1) throw new Error('Invalid Extra Monster Zone');
    const freed = (i: number) => materials.some((m) => m.ref.zone === 'EMZ' && m.ref.index === i);
    if (state.emz[emzIndex] && !freed(emzIndex)) {
      throw new Error('Extra Monster Zone is occupied');
    }
    if (state.emz.some((c, i) => c?.controllerId === player.id && !freed(i))) {
      throw new Error('You already control a monster in an Extra Monster Zone');
    }

    for (const { card, ref } of materials) {
      if (ref.zone === 'EMZ') {
        state.emz[ref.index] = null;
      } else {
        player.board[ref.index] = null;
      }
      card.slotIndex = undefined;
      card.position = undefined;
      card.atkModifier = 0;
      card.defModifier = 0;
      card.currentAttack = catalog[card.definitionId]?.attack ?? 0;
      card.currentDefense = catalog[card.definitionId]?.defense ?? 0;
      xyz.overlays.push(card);
    }

    player.extraDeck.splice(extraIdx, 1);
    xyz.zone = 'EMZ';
    xyz.slotIndex = emzIndex;
    xyz.position = position;
    xyz.isFaceDown = false;
    xyz.summonedTurn = state.turnNumber;
    state.emz[emzIndex] = xyz;
    events.push({
      type: 'MONSTER_SUMMONED',
      playerId: player.id,
      instanceId: xyz.instanceId,
      slotIndex: emzIndex,
      position,
      faceDown: false,
      zone: 'EMZ',
    });

    recalculateBoardStats(state, catalog);
    triggerOnSummonTrap(state, opp.id, { zone: 'EMZ', index: emzIndex }, xyz, catalog, events);
    recalculateBoardStats(state, catalog);
    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'SYNCHRO_SUMMON') {
    const extraIdx = player.extraDeck.findIndex((c) => c.instanceId === command.instanceId);
    if (extraIdx === -1) throw new Error('Card not in Extra Deck');
    const synchro = player.extraDeck[extraIdx];
    const def = catalog[synchro.definitionId];
    if (!def || def.monsterFrame !== 'SYNCHRO' || def.level === undefined) {
      throw new Error('Card is not a Synchro monster');
    }

    const { materialIds, emzIndex, position } = command;
    if (new Set(materialIds).size !== materialIds.length) {
      throw new Error('Duplicate Synchro material');
    }
    let tuners = 0;
    let totalLevel = 0;
    const materials = materialIds.map((id) => {
      const ref = findControlledMonsterRef(state, player.id, id);
      const card = ref ? getCardAtRef(state, ref) : null;
      const matDef = card ? catalog[card.definitionId] : undefined;
      if (!ref || !card || card.isFaceDown || matDef?.level === undefined) {
        throw new Error('Invalid Synchro material');
      }
      if (matDef.isTuner) tuners += 1;
      totalLevel += matDef.level;
      return { ref };
    });
    if (tuners !== 1 || materials.length < 2) {
      throw new Error('Requires exactly 1 Tuner and at least 1 non-Tuner');
    }
    if (totalLevel !== def.level) {
      throw new Error('Material levels do not match the Synchro monster');
    }

    if (emzIndex !== 0 && emzIndex !== 1) throw new Error('Invalid Extra Monster Zone');
    const freed = (i: number) => materials.some((m) => m.ref.zone === 'EMZ' && m.ref.index === i);
    if (state.emz[emzIndex] && !freed(emzIndex)) {
      throw new Error('Extra Monster Zone is occupied');
    }
    if (state.emz.some((c, i) => c?.controllerId === player.id && !freed(i))) {
      throw new Error('You already control a monster in an Extra Monster Zone');
    }

    for (const { ref } of materials) {
      destroyMonsterAtRef(state, ref, catalog, events, false);
    }

    player.extraDeck.splice(extraIdx, 1);
    synchro.zone = 'EMZ';
    synchro.slotIndex = emzIndex;
    synchro.position = position;
    synchro.isFaceDown = false;
    synchro.summonedTurn = state.turnNumber;
    state.emz[emzIndex] = synchro;
    events.push({
      type: 'MONSTER_SUMMONED',
      playerId: player.id,
      instanceId: synchro.instanceId,
      slotIndex: emzIndex,
      position,
      faceDown: false,
      zone: 'EMZ',
    });

    recalculateBoardStats(state, catalog);
    const summonedRef: MonsterRef = { zone: 'EMZ', index: emzIndex };
    if (!triggerOnSummonTrap(state, opp.id, summonedRef, synchro, catalog, events)) {
      resolveMonsterEffect(state, player, opp, synchro, def, undefined, undefined, catalog, events, 'ON_SPECIAL_SUMMON');
    }
    recalculateBoardStats(state, catalog);
    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'ACTIVATE_EFFECT') {
    const ref = findControlledMonsterRef(state, player.id, command.instanceId);
    if (!ref) throw new Error('Monster not on board');
    const card = getCardAtRef(state, ref)!;
    const def = catalog[card.definitionId];
    const dslIgnition = def?.effects?.find(
      (e) => e.trigger === 'IGNITION' && (!command.effectId || e.id === command.effectId)
    );
    if (def && dslIgnition && !card.isFaceDown) {
      const chosenIds: Record<string, string[]> = {};
      if (dslIgnition.target) {
        const picked = validateEffectTarget(
          state,
          player.id,
          card,
          dslIgnition.target,
          command.targetId,
          command.targetZone,
          command.targetSlot,
          catalog
        );
        if (!picked) throw new Error('Valid effect target required');
        chosenIds[dslIgnition.target.id] = [
          picked.card.isFaceDown && picked.stIndex !== undefined
            ? `slot:SPELL_TRAP:${picked.stIndex}`
            : picked.card.isFaceDown && picked.ref?.zone === 'BOARD'
              ? `slot:BOARD:${picked.ref.index}`
              : picked.card.instanceId,
        ];
      }
      runCardEffect(state, makeEffectHost(), {
        playerId: player.id,
        sourceCard: card,
        effect: dslIgnition,
        catalog,
        events,
        chosenIds,
        allowPrompt: true,
        throwOnFail: true,
      });
      return { state, events };
    }
    const eff = def?.xyzEffect;
    if (!def || !eff || card.isFaceDown) throw new Error('Monster has no effect to activate');
    if (card.effectUsedTurn === state.turnNumber) throw new Error('Effect already used this turn');
    if (card.overlays.length === 0) throw new Error('No overlay material left');

    let targetIdx = -1;
    if (eff.type === 'DESTROY_SET_CARD') {
      targetIdx = command.targetSlot ?? -1;
      if (!opp.spellTraps[targetIdx]?.isFaceDown) throw new Error('Face-down spell/trap target required');
    }

    card.effectUsedTurn = state.turnNumber;
    sendCardToGraveyard(state, card.overlays.pop()!, catalog, events, false);
    events.push({ type: 'EFFECT_ACTIVATED', playerId: player.id, instanceId: card.instanceId, definitionId: def.id });

    if (eff.type === 'DESTROY_SET_CARD') {
      const target = opp.spellTraps[targetIdx]!;
      opp.spellTraps[targetIdx] = null;
      sendCardToGraveyard(state, target, catalog, events, true);
    } else {
      player.hp += eff.amount;
      events.push({ type: 'HEALED', targetPlayerId: player.id, amount: eff.amount });
    }
    return { state, events };
  }

  if (command.type === 'CHANGE_POSITION') {
    const ref = findControlledMonsterRef(state, player.id, command.instanceId);
    if (!ref) throw new Error('Monster not on board');
    const card = getCardAtRef(state, ref)!;
    if (card.summonedTurn === state.turnNumber && card.isFaceDown) {
      throw new Error('Cannot flip a monster on the turn it was set');
    }
    if (card.hasAttacked) {
      throw new Error('Cannot change position after attacking');
    }
    if (card.hasChangedPosition) {
      throw new Error('Position already changed this turn');
    }

    const wasFaceDown = card.isFaceDown;
    card.hasChangedPosition = true;
    if (wasFaceDown) {
      card.isFaceDown = false;
      card.position = 'ATK';
      events.push({ type: 'MONSTER_FLIPPED', playerId: player.id, instanceId: card.instanceId });
      events.push({
        type: 'POSITION_CHANGED',
        playerId: player.id,
        instanceId: card.instanceId,
        position: 'ATK',
      });
      recalculateBoardStats(state, catalog);
      const def = catalog[card.definitionId];
      if (def) {
        resolveMonsterEffect(state, player, opp, card, def, undefined, undefined, catalog, events, 'ON_FLIP');
        recalculateBoardStats(state, catalog);
      }
    } else {
      card.position = card.position === 'ATK' ? 'DEF' : 'ATK';
      events.push({
        type: 'POSITION_CHANGED',
        playerId: player.id,
        instanceId: card.instanceId,
        position: card.position,
      });
    }

    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'SET_SPELL_TRAP') {
    const handIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    if (handIdx === -1) throw new Error('Card not in hand');
    const card = player.hand[handIdx];
    const def = catalog[card.definitionId];
    if (!def || def.kind !== 'TRAP') {
      throw new Error('Only traps can be set face-down; activate spells directly');
    }

    const slotIndex =
      command.slotIndex !== undefined
        ? command.slotIndex
        : player.spellTraps.findIndex((s) => s === null);
    if (slotIndex < 0 || slotIndex >= SPELL_TRAP_SLOTS) {
      throw new Error('No open spell/trap slot');
    }
    if (player.spellTraps[slotIndex] !== null) {
      throw new Error('Spell/trap slot is occupied');
    }

    player.hand.splice(handIdx, 1);
    card.zone = 'SPELL_TRAP';
    card.slotIndex = slotIndex;
    card.isFaceDown = true;
    card.setTurn = state.turnNumber;
    player.spellTraps[slotIndex] = card;

    events.push({
      type: 'CARD_SET',
      playerId: player.id,
      zone: 'SPELL_TRAP',
      slotIndex,
      instanceId: card.instanceId,
    });
    return { state, events };
  }

  if (command.type === 'PLAY_SPELL') {
    let source: 'HAND' | 'SPELL_TRAP' | 'FIELD' = 'HAND';
    let sourceIdx = player.hand.findIndex((c) => c.instanceId === command.instanceId);
    let card: CardInstance | null = sourceIdx !== -1 ? player.hand[sourceIdx] : null;

    if (!card) {
      const stIdx = player.spellTraps.findIndex((c) => c?.instanceId === command.instanceId);
      if (stIdx !== -1) {
        source = 'SPELL_TRAP';
        sourceIdx = stIdx;
        card = player.spellTraps[stIdx];
      }
    }
    if (!card && player.fieldSpell?.instanceId === command.instanceId) {
      source = 'FIELD';
      card = player.fieldSpell;
    }

    if (!card) throw new Error('Spell not found');
    const def = catalog[card.definitionId];
    const hasDslSpell =
      def?.kind === 'SPELL' &&
      ((def.effects?.length ?? 0) > 0 || (def.continuousMods?.length ?? 0) > 0);
    if (def && hasDslSpell) {
      if (source === 'FIELD' && !card.isFaceDown) {
        throw new Error('Field spell is already active');
      }
      if (source === 'SPELL_TRAP' && !card.isFaceDown) {
        throw new Error('Spell is already face-up');
      }
      if (
        def.effects?.some(
          (e) => e.trigger === 'ON_ACTIVATE' && e.actions.some((a) => a.op === 'FUSION_SUMMON')
        )
      ) {
        throw new Error('Use FUSION_SUMMON to activate this card');
      }
      const spellKind = def.spellKind ?? 'NORMAL';
      if (spellKind === 'FIELD') {
        if (source === 'HAND') {
          if (player.fieldSpell) {
            sendCardToGraveyard(state, player.fieldSpell, catalog, events, false);
            player.fieldSpell = null;
          }
          player.hand.splice(sourceIdx, 1);
          card.zone = 'FIELD';
          card.slotIndex = 0;
          card.isFaceDown = false;
          player.fieldSpell = card;
        } else {
          card.isFaceDown = false;
        }
        events.push({ type: 'SPELL_CAST', playerId: player.id, definitionId: def.id });
        recalculateBoardStats(state, catalog);
        return { state, events };
      }

      let slot = source === 'SPELL_TRAP' ? sourceIdx : -1;
      if (source === 'HAND') {
        slot =
          command.slotIndex !== undefined
            ? command.slotIndex
            : player.spellTraps.findIndex((s) => s === null);
        if (slot < 0 || slot >= SPELL_TRAP_SLOTS) {
          throw new Error('No open spell/trap slot');
        }
        if (player.spellTraps[slot] !== null) {
          throw new Error('Spell/trap slot is occupied');
        }
      }

      const dslEff = def.effects?.find((e) => e.trigger === 'ON_ACTIVATE');
      const chosenIds: Record<string, string[]> = {};
      if (dslEff) {
        if (dslEff.target) {
          const picked = validateEffectTarget(
            state,
            player.id,
            card,
            dslEff.target,
            command.targetId,
            undefined,
            command.targetSlot,
            catalog
          );
          if (!picked) throw new Error('Valid effect target required');
          chosenIds[dslEff.target.id] = [
            picked.card.isFaceDown && picked.stIndex !== undefined
              ? `slot:SPELL_TRAP:${picked.stIndex}`
              : picked.card.isFaceDown && picked.ref?.zone === 'BOARD'
                ? `slot:BOARD:${picked.ref.index}`
                : picked.card.instanceId,
          ];
        }
        if (!canActivateEffect(state, player.id, card, dslEff, catalog)) {
          throw new Error('Spell cannot be activated right now');
        }
      }

      if (source === 'HAND') {
        player.hand.splice(sourceIdx, 1);
        card.zone = 'SPELL_TRAP';
        card.slotIndex = slot;
        card.isFaceDown = false;
        player.spellTraps[slot] = card;
      } else {
        card.isFaceDown = false;
      }
      events.push({ type: 'SPELL_CAST', playerId: player.id, definitionId: def.id });

      let paused = false;
      if (dslEff) {
        const res = runCardEffect(state, makeEffectHost(), {
          playerId: player.id,
          sourceCard: card,
          effect: dslEff,
          catalog,
          events,
          chosenIds,
          allowPrompt: false,
          throwOnFail: true,
        });
        paused = res.paused;
      }
      recalculateBoardStats(state, catalog);
      if (
        spellKind === 'NORMAL' &&
        !paused &&
        player.spellTraps[slot]?.instanceId === card.instanceId
      ) {
        player.spellTraps[slot] = null;
        sendCardToGraveyard(state, card, catalog, events, false);
      }
      return { state, events };
    }
    if (!def || def.kind !== 'SPELL' || !def.spellEffect) {
      throw new Error('Card is not a valid spell');
    }
    if (source === 'FIELD' && !card.isFaceDown) {
      throw new Error('Field spell is already active');
    }
    if (source === 'SPELL_TRAP' && !card.isFaceDown) {
      throw new Error('Spell is already face-up');
    }

    if (def.spellEffect.type === 'FUSION') {
      throw new Error('Use FUSION_SUMMON to activate this card');
    }

    const spellKind = def.spellKind ?? 'NORMAL';
    if (spellKind === 'FIELD') {
      if (source === 'HAND') {
        if (player.fieldSpell) {
          sendCardToGraveyard(state, player.fieldSpell, catalog, events, false);
          player.fieldSpell = null;
        }
        player.hand.splice(sourceIdx, 1);
        card.zone = 'FIELD';
        card.slotIndex = 0;
        card.isFaceDown = false;
        player.fieldSpell = card;
      } else {
        card.isFaceDown = false;
      }
      events.push({ type: 'SPELL_CAST', playerId: player.id, definitionId: def.id });
      recalculateBoardStats(state, catalog);
      return { state, events };
    }

    let targetSlot = source === 'SPELL_TRAP' ? sourceIdx : -1;
    if (source === 'HAND') {
      targetSlot =
        command.slotIndex !== undefined
          ? command.slotIndex
          : player.spellTraps.findIndex((s) => s === null);
      if (targetSlot < 0 || targetSlot >= SPELL_TRAP_SLOTS) {
        throw new Error('No open spell/trap slot');
      }
      if (player.spellTraps[targetSlot] !== null) {
        throw new Error('Spell/trap slot is occupied');
      }
    }

    const eff = def.spellEffect;
    if (eff.type === 'DESTROY_MONSTER') {
      const targetRef = findEnemyMonsterRef(state, opp.id, command.targetId, command.targetSlot);
      if (!targetRef) throw new Error('Valid enemy monster target required');
      destroyMonsterAtRef(state, targetRef, catalog, events);
    } else if (eff.type === 'BUFF_ATK') {
      if (!command.targetId) throw new Error('Valid friendly monster target required');
      const targetRef = findControlledMonsterRef(state, player.id, command.targetId);
      const target = targetRef ? getCardAtRef(state, targetRef) : null;
      if (!target || target.isFaceDown) throw new Error('Valid face-up friendly monster target required');
      target.atkModifier += eff.amount;
    } else if (eff.type === 'DRAW') {
      drawCards(state, player.id, eff.amount, catalog, events, false);
    } else if (eff.type === 'DAMAGE_OPP') {
      opp.hp -= eff.amount;
      events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: eff.amount, source: 'EFFECT' });
    } else if (eff.type === 'HEAL_SELF') {
      player.hp += eff.amount;
      events.push({ type: 'HEALED', targetPlayerId: player.id, amount: eff.amount });
    } else if (eff.type === 'DESTROY_ALL_MONSTERS') {
      for (let i = 0; i < BOARD_SLOTS; i += 1) {
        if (player.board[i]) {
          destroyMonsterAtRef(state, { zone: 'BOARD', ownerId: player.id, index: i }, catalog, events);
        }
        if (opp.board[i]) {
          destroyMonsterAtRef(state, { zone: 'BOARD', ownerId: opp.id, index: i }, catalog, events);
        }
      }
      for (let i = 0; i < EMZ_SLOTS; i += 1) {
        if (state.emz[i]) destroyMonsterAtRef(state, { zone: 'EMZ', index: i }, catalog, events);
      }
    } else if (eff.type === 'REVIVE_STRONGEST') {
      const openSlot = player.board.findIndex((s) => s === null);
      if (openSlot === -1) throw new Error('No open board slot');
      const monstersInGy = player.graveyard.filter((c) => catalog[c.definitionId]?.kind === 'MONSTER');
      if (monstersInGy.length === 0) throw new Error('No monster in graveyard');

      monstersInGy.sort(
        (a, b) => (catalog[b.definitionId]?.attack ?? 0) - (catalog[a.definitionId]?.attack ?? 0)
      );
      const chosen = monstersInGy[0];
      const gyIdx = player.graveyard.findIndex((c) => c.instanceId === chosen.instanceId);
      player.graveyard.splice(gyIdx, 1);

      chosen.zone = 'BOARD';
      chosen.controllerId = player.id;
      chosen.slotIndex = openSlot;
      chosen.position = 'ATK';
      chosen.isFaceDown = false;
      chosen.summonedTurn = state.turnNumber;
      chosen.hasAttacked = false;
      chosen.hasChangedPosition = false;
      chosen.atkModifier = 0;
      chosen.defModifier = 0;
      player.board[openSlot] = chosen;

      events.push({
        type: 'MONSTER_SUMMONED',
        playerId: player.id,
        instanceId: chosen.instanceId,
        slotIndex: openSlot,
        position: 'ATK',
        faceDown: false,
      });
    }

    if (source === 'HAND') {
      player.hand.splice(sourceIdx, 1);
    } else if (source === 'SPELL_TRAP') {
      player.spellTraps[sourceIdx] = null;
    }

    if (spellKind === 'CONTINUOUS') {
      card.zone = 'SPELL_TRAP';
      card.slotIndex = targetSlot;
      card.isFaceDown = false;
      player.spellTraps[targetSlot] = card;
    } else {
      sendCardToGraveyard(state, card, catalog, events, false);
    }

    events.push({
      type: 'SPELL_CAST',
      playerId: player.id,
      definitionId: def.id,
      targetId: command.targetId,
    });

    recalculateBoardStats(state, catalog);
    checkHpWinner(state, events);
    return { state, events };
  }

  if (command.type === 'ATTACK') {
    if (state.turnNumber === 1) {
      throw new Error('First player cannot attack on turn 1');
    }
    if (state.phase === 'MAIN2') throw new Error('Cannot attack in Main Phase 2');
    state.phase = 'BATTLE';
    const attackerRef = findControlledMonsterRef(state, player.id, command.attackerId);
    if (!attackerRef) throw new Error('Attacker not on board');
    const attacker = getCardAtRef(state, attackerRef)!;
    if (attacker.isFaceDown || attacker.position !== 'ATK') {
      throw new Error('Monster must be face-up ATK position to attack');
    }
    if (attacker.hasAttacked) {
      throw new Error('Monster has already attacked this turn');
    }

    events.push({ type: 'ATTACK_DECLARED', playerId: player.id, attackerId: command.attackerId, targetId: command.targetId, targetSlot: command.targetSlot });
    attacker.hasAttacked = true;
    const stoppedByTrap = triggerOnAttackTrap(state, opp.id, player.id, catalog, events);
    if (stoppedByTrap) {
      recalculateBoardStats(state, catalog);
      checkHpWinner(state, events);
      return { state, events };
    }

    const enemyRefs = listControlledMonsterRefs(state, opp.id);
    if (enemyRefs.length === 0) {
      opp.hp -= attacker.currentAttack;
      events.push({
        type: 'DAMAGE_DEALT',
        targetPlayerId: opp.id,
        amount: attacker.currentAttack,
        source: 'BATTLE',
      });
    } else {
      const targetRef = findEnemyMonsterRef(state, opp.id, command.targetId, command.targetSlot);
      if (!targetRef) throw new Error('Must target an enemy monster');
      const target = getCardAtRef(state, targetRef)!;

      if (target.isFaceDown) {
        target.isFaceDown = false;
        events.push({ type: 'MONSTER_FLIPPED', playerId: opp.id, instanceId: target.instanceId });
        recalculateBoardStats(state, catalog);
      }

      if (target.position === 'ATK') {
        if (attacker.currentAttack > target.currentAttack) {
          const diff = attacker.currentAttack - target.currentAttack;
          destroyMonsterAtRef(state, targetRef, catalog, events);
          opp.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: opp.id, amount: diff, source: 'BATTLE' });
        } else if (attacker.currentAttack < target.currentAttack) {
          const diff = target.currentAttack - attacker.currentAttack;
          destroyMonsterAtRef(state, attackerRef, catalog, events);
          player.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: player.id, amount: diff, source: 'BATTLE' });
        } else if (attacker.currentAttack > 0) {
          destroyMonsterAtRef(state, targetRef, catalog, events);
          destroyMonsterAtRef(state, attackerRef, catalog, events);
        }
      } else {
        if (attacker.currentAttack > target.currentDefense) {
          destroyMonsterAtRef(state, targetRef, catalog, events);
        } else if (attacker.currentAttack < target.currentDefense) {
          const diff = target.currentDefense - attacker.currentAttack;
          player.hp -= diff;
          events.push({ type: 'DAMAGE_DEALT', targetPlayerId: player.id, amount: diff, source: 'BATTLE' });
        }
      }
    }

    recalculateBoardStats(state, catalog);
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
    state.phase = 'MAIN1';
    state.activePlayerId = opp.id;
    opp.normalSummonUsed = false;
    resetTempModifiers(state);
    recalculateBoardStats(state, catalog);

    for (const ref of listControlledMonsterRefs(state, opp.id)) {
      const m = getCardAtRef(state, ref);
      if (m) {
        m.hasAttacked = false;
        m.hasChangedPosition = false;
      }
    }

    events.push({ type: 'TURN_CHANGED', nextPlayerId: opp.id, turnNumber: state.turnNumber });
    drawCards(state, opp.id, 1, catalog, events, true);
    return { state, events };
  }

  throw new Error('Unsupported command');
}
