import type { InternalPendingPrompt, PublicPendingPrompt } from './effectTypes';
import type {
  CardInstance,
  GameEvent,
  GameState,
  HiddenCardSlot,
  PlayerId,
  PlayerSnapshot,
  PublicBoardSlot,
} from './types';

export function isHiddenCard(slot: PublicBoardSlot): slot is HiddenCardSlot {
  return slot !== null && !('definitionId' in slot);
}

function cloneCard(card: CardInstance): CardInstance {
  return {
    ...card,
    overlays: card.overlays.map(cloneCard),
  };
}

function maskSlot(
  card: CardInstance | null,
  zone: 'BOARD' | 'SPELL_TRAP' | 'FIELD',
  slotIndex: number
): PublicBoardSlot {
  if (!card) return null;
  if (card.isFaceDown) {
    const hidden: HiddenCardSlot = {
      isFaceDown: true,
      ownerId: card.ownerId,
      controllerId: card.controllerId,
      zone,
      slotIndex,
    };
    if (zone === 'BOARD') {
      hidden.position = card.position;
    }
    return hidden;
  }
  return cloneCard(card);
}

export function sanitizeStateForPlayer(state: GameState, viewerId: PlayerId): PlayerSnapshot {
  const opponentId = state.order.find((id) => id !== viewerId);
  if (!opponentId || !state.players[viewerId]) {
    throw new Error('Viewer does not belong to this match');
  }

  const self = state.players[viewerId];
  const opp = state.players[opponentId];

  const snapshot: PlayerSnapshot = {
    matchId: state.matchId,
    rulesetVersion: state.rulesetVersion,
    phase: state.phase,
    turnNumber: state.turnNumber,
    activePlayerId: state.activePlayerId,
    winnerId: state.winnerId,
    winReason: state.winReason,
    emz: [
      state.emz[0] ? cloneCard(state.emz[0]) : null,
      state.emz[1] ? cloneCard(state.emz[1]) : null,
    ],
    self: {
      id: self.id,
      hp: self.hp,
      normalSummonUsed: self.normalSummonUsed,
      deckCount: self.deck.length,
      extraDeck: self.extraDeck.map(cloneCard),
      hand: self.hand.map(cloneCard),
      board: self.board.map((c) => (c ? cloneCard(c) : null)),
      spellTraps: self.spellTraps.map((c) => (c ? cloneCard(c) : null)),
      fieldSpell: self.fieldSpell ? cloneCard(self.fieldSpell) : null,
      graveyard: self.graveyard.map(cloneCard),
      banished: (self.banished ?? []).map(cloneCard),
    },
    opponent: {
      id: opp.id,
      hp: opp.hp,
      normalSummonUsed: opp.normalSummonUsed,
      deckCount: opp.deck.length,
      extraDeckCount: opp.extraDeck.length,
      handCount: opp.hand.length,
      board: opp.board.map((c, idx) => maskSlot(c, 'BOARD', idx)),
      spellTraps: opp.spellTraps.map((c, idx) => maskSlot(c, 'SPELL_TRAP', idx)),
      fieldSpell: maskSlot(opp.fieldSpell, 'FIELD', 0),
      graveyard: opp.graveyard.map(cloneCard),
      banishedCount: (opp.banished ?? []).length,
      banished: (opp.banished ?? []).filter((c) => !c.isFaceDown).map(cloneCard),
    },
  };

  const usedAltXyzIds = Object.entries(self.optUsed ?? {})
    .filter(([k, turn]) => k.startsWith('alt_xyz:') && turn === state.turnNumber)
    .map(([k]) => k.slice('alt_xyz:'.length));
  if (usedAltXyzIds.length > 0) {
    snapshot.self.usedAltXyzIds = usedAltXyzIds;
  }
  if (state.xyzBattledTurn !== undefined) {
    snapshot.xyzBattledTurn = state.xyzBattledTurn;
  }
  const maskedPrompt = maskPendingPrompt(state.pendingPrompt, viewerId);
  if (maskedPrompt) {
    snapshot.pendingPrompt = maskedPrompt;
  }
  return snapshot;
}

function maskPendingPrompt(
  prompt: InternalPendingPrompt | null | undefined,
  viewerId: PlayerId
): PublicPendingPrompt | null {
  if (!prompt) return null;
  if (prompt.chooserId !== viewerId) {
    return {
      promptId: prompt.promptId,
      chooserId: prompt.chooserId,
      min: prompt.min,
      max: prompt.max,
      label: prompt.label,
      waiting: true,
    };
  }
  return {
    promptId: prompt.promptId,
    chooserId: prompt.chooserId,
    sourceInstanceId: prompt.sourceInstanceId,
    effectId: prompt.effectId,
    min: prompt.min,
    max: prompt.max,
    label: prompt.label,
    candidates: prompt.candidates.map((c) =>
      c.isFaceDown && c.side === 'OPP'
        ? {
            id: c.id,
            zone: c.zone,
            side: c.side,
            ...(c.slotIndex !== undefined ? { slotIndex: c.slotIndex } : {}),
            isFaceDown: true,
          }
        : { ...c }
    ),
  };
}

export function sanitizeEventForPlayer(event: GameEvent, viewerId: PlayerId): GameEvent {
  if (event.type === 'CARD_DRAWN' && event.playerId !== viewerId) {
    return { ...event, instanceId: 'HIDDEN' };
  }
  if (event.type === 'CARD_SET' && event.playerId !== viewerId) {
    return { ...event, instanceId: 'HIDDEN' };
  }
  if (event.type === 'MONSTER_SUMMONED' && event.faceDown && event.playerId !== viewerId) {
    return { ...event, instanceId: 'HIDDEN' };
  }
  return event;
}