import type { CardInstance, GameState, PlayerId, PlayerSnapshot } from './types';

function cloneCard(card: CardInstance): CardInstance {
  return { ...card };
}

function cloneBoard(board: (CardInstance | null)[]): (CardInstance | null)[] {
  return board.map((c) => (c ? { ...c } : null));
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
    turnNumber: state.turnNumber,
    activePlayerId: state.activePlayerId,
    winnerId: state.winnerId,
    winReason: state.winReason,
    self: {
      id: self.id,
      hp: self.hp,
      energy: self.energy,
      maxEnergy: self.maxEnergy,
      deckCount: self.deck.length,
      hand: self.hand.map(cloneCard),
      board: cloneBoard(self.board),
      graveyard: self.graveyard.map(cloneCard),
    },
    opponent: {
      id: opp.id,
      hp: opp.hp,
      energy: opp.energy,
      maxEnergy: opp.maxEnergy,
      deckCount: opp.deck.length,
      handCount: opp.hand.length,
      board: cloneBoard(opp.board),
      graveyard: opp.graveyard.map(cloneCard),
    },
  };
}