export type PlayerId = string;
export type CardKind = 'MONSTER' | 'SPELL' | 'TRAP';
export type MonsterFrame = 'NORMAL' | 'EFFECT' | 'FUSION' | 'SYNCHRO' | 'XYZ' | 'LINK';
export type MonsterPosition = 'ATK' | 'DEF';
export type SpellKind = 'NORMAL' | 'FIELD' | 'CONTINUOUS';
export type TrapTrigger = 'ON_ATTACK' | 'ON_SUMMON';
export type LinkArrow = 'TL' | 'T' | 'TR' | 'L' | 'R' | 'BL' | 'B' | 'BR';
export type CardZone =
  | 'DECK'
  | 'EXTRA_DECK'
  | 'HAND'
  | 'BOARD'
  | 'EMZ'
  | 'SPELL_TRAP'
  | 'FIELD'
  | 'GRAVEYARD';

export type MonsterEffect =
  | { type: 'DRAW'; amount: number }
  | { type: 'DAMAGE_OPP'; amount: number }
  | { type: 'BUFF_SELF_ATK'; amount: number }
  | { type: 'DESTROY_OPP_MONSTER' };

export type XyzEffect = { type: 'DESTROY_SET_CARD' } | { type: 'HEAL_SELF'; amount: number };

export type SpellEffect =
  | { type: 'DRAW'; amount: number }
  | { type: 'DAMAGE_OPP'; amount: number }
  | { type: 'HEAL_SELF'; amount: number }
  | { type: 'DESTROY_MONSTER' }
  | { type: 'DESTROY_ALL_MONSTERS' }
  | { type: 'BUFF_ATK'; amount: number }
  | { type: 'REVIVE_STRONGEST' }
  | { type: 'FUSION' }
  | { type: 'FIELD_BUFF'; atk: number; def: number };

export type TrapEffect =
  | { type: 'DESTROY_ALL_ATTACKERS' }
  | { type: 'DESTROY_SUMMONED'; minAtk: number };

export interface CardDefinition {
  id: string;
  name: string;
  kind: CardKind;
  monsterFrame?: MonsterFrame;
  level?: number;
  rank?: number;
  isTuner?: boolean;
  linkRating?: number;
  linkArrows?: LinkArrow[];
  fusionMaterials?: string[];
  xyzEffect?: XyzEffect;
  attack?: number;
  defense?: number;
  spellKind?: SpellKind;
  trapTrigger?: TrapTrigger;
  requiresTarget?: boolean;
  monsterEffect?: MonsterEffect;
  spellEffect?: SpellEffect;
  trapEffect?: TrapEffect;
}

export interface CardInstance {
  instanceId: string;
  definitionId: string;
  ownerId: PlayerId;
  controllerId: PlayerId;
  zone: CardZone;
  slotIndex?: number;
  position?: MonsterPosition;
  isFaceDown: boolean;
  setTurn?: number;
  summonedTurn?: number;
  hasAttacked: boolean;
  hasChangedPosition: boolean;
  atkModifier: number;
  defModifier: number;
  currentAttack: number;
  currentDefense: number;
  overlays: CardInstance[];
  effectUsedTurn?: number;
}

export interface HiddenCardSlot {
  isFaceDown: true;
  ownerId: PlayerId;
  controllerId: PlayerId;
  zone: 'BOARD' | 'SPELL_TRAP' | 'FIELD';
  slotIndex: number;
  position?: MonsterPosition;
}

export type PublicBoardSlot = CardInstance | HiddenCardSlot | null;

export interface PlayerState {
  id: PlayerId;
  hp: number;
  normalSummonUsed: boolean;
  deck: CardInstance[];
  extraDeck: CardInstance[];
  hand: CardInstance[];
  board: (CardInstance | null)[];
  spellTraps: (CardInstance | null)[];
  fieldSpell: CardInstance | null;
  graveyard: CardInstance[];
}

export type Phase = 'MAIN1' | 'BATTLE' | 'MAIN2';

export interface GameState {
  phase: Phase;
  matchId: string;
  rulesetVersion: string;
  seed: number;
  rngState: number;
  turnNumber: number;
  activePlayerId: PlayerId;
  winnerId: PlayerId | null;
  winReason: string | null;
  emz: [CardInstance | null, CardInstance | null];
  players: Record<PlayerId, PlayerState>;
  order: [PlayerId, PlayerId];
}

export interface PlayerSnapshot {
  phase: Phase;
  matchId: string;
  rulesetVersion: string;
  turnNumber: number;
  activePlayerId: PlayerId;
  winnerId: PlayerId | null;
  winReason: string | null;
  emz: [CardInstance | null, CardInstance | null];
  self: {
    id: PlayerId;
    hp: number;
    normalSummonUsed: boolean;
    deckCount: number;
    extraDeck: CardInstance[];
    hand: CardInstance[];
    board: (CardInstance | null)[];
    spellTraps: (CardInstance | null)[];
    fieldSpell: CardInstance | null;
    graveyard: CardInstance[];
  };
  opponent: {
    id: PlayerId;
    hp: number;
    normalSummonUsed: boolean;
    deckCount: number;
    extraDeckCount: number;
    handCount: number;
    board: PublicBoardSlot[];
    spellTraps: PublicBoardSlot[];
    fieldSpell: PublicBoardSlot;
    graveyard: CardInstance[];
  };
}

export type GameCommand =
  | {
      type: 'NORMAL_SUMMON';
      playerId: PlayerId;
      instanceId: string;
      slotIndex: number;
      position: MonsterPosition;
      faceDown?: boolean;
      tributeIds?: string[];
      targetId?: string;
      targetSlot?: number;
    }
  | {
      type: 'FUSION_SUMMON';
      playerId: PlayerId;
      instanceId: string;
      fusionId: string;
      materialIds: string[];
      emzIndex: number;
      position: MonsterPosition;
    }
  | {
      type: 'XYZ_SUMMON';
      playerId: PlayerId;
      instanceId: string;
      materialIds: string[];
      emzIndex: number;
      position: MonsterPosition;
    }
  | {
      type: 'SYNCHRO_SUMMON';
      playerId: PlayerId;
      instanceId: string;
      materialIds: string[];
      emzIndex: number;
      position: MonsterPosition;
    }
  | {
      type: 'ACTIVATE_EFFECT';
      playerId: PlayerId;
      instanceId: string;
      targetSlot?: number;
    }
  | {
      type: 'CHANGE_POSITION';
      playerId: PlayerId;
      instanceId: string;
    }
  | {
      type: 'SET_SPELL_TRAP';
      playerId: PlayerId;
      instanceId: string;
      slotIndex?: number;
    }
  | {
      type: 'PLAY_SPELL';
      playerId: PlayerId;
      instanceId: string;
      slotIndex?: number;
      targetId?: string;
      targetSlot?: number;
    }
  | {
      type: 'ATTACK';
      playerId: PlayerId;
      attackerId: string;
      targetId?: string;
      targetSlot?: number;
    }
  | {
      type: 'NEXT_PHASE';
      playerId: PlayerId;
    }
  | {
      type: 'END_TURN';
      playerId: PlayerId;
    };

export type GameEvent =
  | { type: 'MATCH_STARTED'; firstPlayerId: PlayerId }
  | { type: 'CARD_DRAWN'; playerId: PlayerId; instanceId: string }
  | {
      type: 'MONSTER_SUMMONED';
      playerId: PlayerId;
      instanceId: string;
      slotIndex: number;
      position: MonsterPosition;
      faceDown: boolean;
      zone?: 'EMZ';
    }
  | { type: 'EFFECT_ACTIVATED'; playerId: PlayerId; instanceId: string; definitionId: string }
  | { type: 'MONSTER_FLIPPED'; playerId: PlayerId; instanceId: string }
  | { type: 'POSITION_CHANGED'; playerId: PlayerId; instanceId: string; position: MonsterPosition }
  | {
      type: 'CARD_SET';
      playerId: PlayerId;
      zone: 'SPELL_TRAP' | 'FIELD';
      slotIndex: number;
      instanceId: string;
    }
  | { type: 'SPELL_CAST'; playerId: PlayerId; definitionId: string; targetId?: string }
  | { type: 'ATTACK_DECLARED'; playerId: PlayerId; attackerId: string; targetId?: string; targetSlot?: number }
  | { type: 'TRAP_TRIGGERED'; playerId: PlayerId; definitionId: string; slotIndex: number }
  | { type: 'CARD_DESTROYED'; instanceId: string; ownerId: PlayerId }
  | { type: 'DAMAGE_DEALT'; targetPlayerId: PlayerId; amount: number; source: 'BATTLE' | 'EFFECT' }
  | { type: 'HEALED'; targetPlayerId: PlayerId; amount: number }
  | { type: 'TURN_CHANGED'; nextPlayerId: PlayerId; turnNumber: number }
  | { type: 'MATCH_ENDED'; winnerId: PlayerId; reason: string };