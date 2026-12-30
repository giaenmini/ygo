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

  return {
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
    },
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