export type PlayerId = string;
export type CardKind = 'MONSTER' | 'SPELL';
export type MonsterPosition = 'ATK' | 'DEF';
export type CardZone = 'DECK' | 'HAND' | 'BOARD' | 'GRAVEYARD';

export type MonsterEffect =
  | { type: 'DRAW'; amount: number }
  | { type: 'DAMAGE_OPP'; amount: number }
  | { type: 'BUFF_SELF_ATK'; amount: number }
  | { type: 'DESTROY_OPP_MONSTER' };

export type SpellEffect =
  | { type: 'DRAW'; amount: number }
  | { type: 'DAMAGE_OPP'; amount: number }
  | { type: 'HEAL_SELF'; amount: number }
  | { type: 'DESTROY_MONSTER' }
  | { type: 'DESTROY_ALL_MONSTERS' }
  | { type: 'BUFF_ATK'; amount: number }
  | { type: 'REVIVE_STRONGEST' };

export interface CardDefinition {
  id: string;
  name: string;
  kind: CardKind;
  cost: number;
  attack?: number;
  defense?: number;
  requiresTarget?: boolean;
  monsterEffect?: MonsterEffect;
  spellEffect?: SpellEffect;
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: PlayerId;
  zone: CardZone;
  slotIndex?: number;
  position?: MonsterPosition;
  hasAttacked: boolean;
  currentAttack: number;
  currentDefense: number;
}

export interface PlayerState {
  id: PlayerId;
  hp: number;
  energy: number;
  maxEnergy: number;
  deck: CardInstance[];
  hand: CardInstance[];
  board: (CardInstance | null)[];
  graveyard: CardInstance[];
}

export interface GameState {
  matchId: string;
  rulesetVersion: string;
  seed: number;
  rngState: number;
  turnNumber: number;
  activePlayerId: PlayerId;
  winnerId: PlayerId | null;
  winReason: string | null;
  players: Record<PlayerId, PlayerState>;
  order: [PlayerId, PlayerId];
}

export interface PlayerSnapshot {
  matchId: string;
  rulesetVersion: string;
  turnNumber: number;
  activePlayerId: PlayerId;
  winnerId: PlayerId | null;
  winReason: string | null;
  self: {
    id: PlayerId;
    hp: number;
    energy: number;
    maxEnergy: number;
    deckCount: number;
    hand: CardInstance[];
    board: (CardInstance | null)[];
    graveyard: CardInstance[];
  };
  opponent: {
    id: PlayerId;
    hp: number;
    energy: number;
    maxEnergy: number;
    deckCount: number;
    handCount: number;
    board: (CardInstance | null)[];
    graveyard: CardInstance[];
  };
}

export type GameCommand =
  | {
      type: 'PLAY_MONSTER';
      playerId: PlayerId;
      instanceId: string;
      slotIndex: number;
      position: MonsterPosition;
      targetId?: string;
    }
  | {
      type: 'PLAY_SPELL';
      playerId: PlayerId;
      instanceId: string;
      targetId?: string;
    }
  | {
      type: 'ATTACK';
      playerId: PlayerId;
      attackerId: string;
      targetId?: string;
    }
  | {
      type: 'END_TURN';
      playerId: PlayerId;
    };

export type GameEvent =
  | { type: 'MATCH_STARTED'; firstPlayerId: PlayerId }
  | { type: 'CARD_DRAWN'; playerId: PlayerId; instanceId: string }
  | { type: 'MONSTER_SUMMONED'; playerId: PlayerId; instanceId: string; slotIndex: number; position: MonsterPosition }
  | { type: 'SPELL_CAST'; playerId: PlayerId; definitionId: string; targetId?: string }
  | { type: 'CARD_DESTROYED'; instanceId: string; ownerId: PlayerId }
  | { type: 'DAMAGE_DEALT'; targetPlayerId: PlayerId; amount: number; source: 'BATTLE' | 'EFFECT' }
  | { type: 'HEALED'; targetPlayerId: PlayerId; amount: number }
  | { type: 'TURN_CHANGED'; nextPlayerId: PlayerId; turnNumber: number }
  | { type: 'MATCH_ENDED'; winnerId: PlayerId; reason: string };