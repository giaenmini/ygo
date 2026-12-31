import type {
  CardDefinition,
  CardInstance,
  CardKind,
  GameEvent,
  GameState,
  MonsterFrame,
  MonsterPosition,
  PlayerId,
} from './types';

export type CardAttribute = 'DARK' | 'LIGHT' | 'EARTH' | 'WATER' | 'FIRE' | 'WIND' | 'DIVINE';

export type MonsterType =
  | 'WARRIOR'
  | 'SPELLCASTER'
  | 'DRAGON'
  | 'FIEND'
  | 'ZOMBIE'
  | 'MACHINE'
  | 'AQUA'
  | 'PYRO'
  | 'ROCK'
  | 'WINGED_BEAST'
  | 'PLANT'
  | 'INSECT'
  | 'THUNDER'
  | 'BEAST'
  | 'BEAST_WARRIOR'
  | 'DINOSAUR'
  | 'FISH'
  | 'SEA_SERPENT'
  | 'REPTILE'
  | 'FAIRY'
  | 'CYBERSE';

export type LimitStatus = 'UNLIMITED' | 'SEMI' | 'LIMITED' | 'FORBIDDEN';
export type OptScope = 'NONE' | 'SOFT' | 'HARD';

export interface CardFilter {
  kind?: CardKind;
  monsterFrame?: MonsterFrame | MonsterFrame[];
  attribute?: CardAttribute | CardAttribute[];
  monsterType?: MonsterType | MonsterType[];
  archetypesAny?: string[];
  nameIncludes?: string;
  isTuner?: boolean;
  levelMin?: number;
  levelMax?: number;
  rankMin?: number;
  rankMax?: number;
  atkMin?: number;
  atkMax?: number;
  defMin?: number;
  defMax?: number;
  face?: 'FACE_UP' | 'FACE_DOWN' | 'ANY';
  position?: MonsterPosition;
  definitionIds?: string[];
  excludeSelf?: boolean;
}

export type EffectTrigger =
  | 'ON_ACTIVATE'
  | 'IGNITION'
  | 'ON_NORMAL_SUMMON'
  | 'ON_SPECIAL_SUMMON'
  | 'ON_ANY_SUMMON'
  | 'ON_FLIP'
  | 'ON_TO_GRAVEYARD'
  | 'ON_DESTROYED'
  | 'ON_BATTLE_DESTROY'
  | 'ON_ATTACK_DECLARED'
  | 'ON_OPP_SUMMON'
  | 'ON_OPP_SPELL'
  | 'ON_TURN_END';

export type EffectCost =
  | { type: 'DETACH_XYZ'; amount: number }
  | { type: 'PAY_LP'; amount: number }
  | { type: 'DISCARD'; amount: number; filter?: CardFilter }
  | { type: 'TRIBUTE_SELF' }
  | { type: 'TRIBUTE'; amount: number; filter?: CardFilter }
  | { type: 'BANISH_FROM_GY'; amount: number; filter?: CardFilter }
  | { type: 'DESTROY_SELF' };

export type EffectCondition =
  | { type: 'MIN_OPP_MONSTERS'; count: number; filter?: CardFilter }
  | { type: 'MIN_SELF_MONSTERS'; count: number; filter?: CardFilter }
  | { type: 'SUMMONED_ATK_GTE'; value: number }
  | { type: 'SUMMONED_ATK_LTE'; value: number }
  | { type: 'SELF_HAS_OVERLAY'; min: number }
  | { type: 'SELF_LP_LTE'; value: number }
  | { type: 'SELF_LP_GTE'; value: number }
  | { type: 'GY_COUNT_GTE'; side: 'SELF' | 'OPP'; count: number; filter?: CardFilter }
  | { type: 'DIRECT_ATTACK_ONLY' }
  | { type: 'HAND_COUNT_LTE'; side: 'SELF' | 'OPP'; count: number }
  | { type: 'CUSTOM'; checkId: string };

export type TargetZone =
  | 'MONSTERS'
  | 'BOARD'
  | 'SPELL_TRAP'
  | 'FIELD'
  | 'BACKROW'
  | 'GRAVEYARD'
  | 'HAND'
  | 'DECK'
  | 'BANISHED';

export interface TargetSpec {
  id: string;
  side: 'SELF' | 'OPP' | 'ANY';
  zone: TargetZone;
  filter?: CardFilter;
  min?: number;
  max?: number;
  prompt?: string;
}

export type TargetSelector =
  | { ref: 'SELF' }
  | { ref: 'TRIGGER_CARD' }
  | { ref: 'CHOSEN'; targetKey?: string }
  | { ref: 'ALL_ATTACKERS' }
  | { ref: 'ALL'; side: 'SELF' | 'OPP' | 'BOTH'; zone: TargetZone; filter?: CardFilter }
  | {
      ref: 'AUTO';
      side: 'SELF' | 'OPP' | 'ANY';
      zone: 'MONSTERS' | 'GRAVEYARD' | 'SPELL_TRAP';
      pick: 'HIGHEST_ATK' | 'LOWEST_ATK' | 'LOWEST_DEF' | 'RANDOM';
      filter?: CardFilter;
      count?: number;
    };

export interface CountExpr {
  side: 'SELF' | 'OPP' | 'BOTH';
  zone: TargetZone;
  filter?: CardFilter;
  cap?: number;
}

export type EffectAction =
  | { op: 'DRAW'; player: 'SELF' | 'OPP'; amount: number }
  | { op: 'DISCARD'; player: 'SELF' | 'OPP'; amount: number; random?: boolean; filter?: CardFilter }
  | { op: 'MILL'; player: 'SELF' | 'OPP'; amount: number }
  | { op: 'DAMAGE'; player: 'SELF' | 'OPP'; amount: number; per?: CountExpr }
  | { op: 'HEAL'; player: 'SELF' | 'OPP'; amount: number; per?: CountExpr }
  | { op: 'DESTROY'; selector: TargetSelector; damagePer?: number }
  | { op: 'SEND_TO_GY'; selector: TargetSelector }
  | { op: 'BANISH'; selector: TargetSelector }
  | { op: 'BOUNCE_TO_HAND'; selector: TargetSelector }
  | { op: 'SHUFFLE_TO_DECK'; selector: TargetSelector }
  | {
      op: 'MOD_STATS';
      selector: TargetSelector;
      atk: number;
      def: number;
      duration: 'PERMANENT' | 'END_OF_TURN';
      per?: CountExpr;
    }
  | { op: 'CHANGE_POS'; selector: TargetSelector; position?: MonsterPosition; faceDown?: boolean }
  | { op: 'SEARCH_TO_HAND'; filter: CardFilter; amount: number; shuffle?: boolean }
  | {
      op: 'SPECIAL_SUMMON';
      from: 'HAND' | 'DECK' | 'GRAVEYARD' | 'EXTRA_DECK' | 'BANISHED';
      owner?: 'SELF' | 'OPP' | 'ANY';
      filter?: CardFilter;
      pick: 'CHOSEN' | 'STRONGEST' | 'RANDOM';
      position?: MonsterPosition;
      count?: number;
    }
  | { op: 'NEGATE_ATTACK' }
  | { op: 'NEGATE_AND_DESTROY' }
  | { op: 'FUSION_SUMMON' }
  | { op: 'EQUIP_SELF'; selector: TargetSelector }
  | { op: 'CUSTOM'; handlerId: string; params?: Record<string, number | string | boolean> };

export interface CardEffectDef {
  id: string;
  trigger: EffectTrigger;
  cost?: EffectCost;
  conditions?: EffectCondition[];
  oncePerTurn?: OptScope;
  optional?: boolean;
  target?: TargetSpec;
  actions: EffectAction[];
}

export type ContinuousKeyword =
  | 'PIERCING'
  | 'CANNOT_BE_DESTROYED_BATTLE'
  | 'CANNOT_BE_DESTROYED_EFFECT'
  | 'CANNOT_BE_TARGETED'
  | 'DIRECT_ATTACK'
  | 'DOUBLE_ATTACK';

export type ContinuousMod =
  | {
      kind: 'STAT_AURA';
      side: 'SELF' | 'OPP' | 'BOTH';
      filter?: CardFilter;
      atk: number;
      def: number;
    }
  | {
      kind: 'STAT_PER_CARD';
      side: 'SELF' | 'OPP' | 'BOTH';
      targetFilter?: CardFilter;
      count: CountExpr;
      atkPer: number;
      defPer: number;
    }
  | {
      kind: 'KEYWORD';
      side: 'SELF' | 'OPP';
      filter?: CardFilter;
      keyword: ContinuousKeyword;
    };

export interface EffectMonsterRef {
  zone: 'BOARD' | 'EMZ';
  ownerId: PlayerId;
  index: number;
}

export interface PromptCandidateView {
  id: string;
  definitionId?: string;
  zone: TargetZone;
  side: 'SELF' | 'OPP';
  slotIndex?: number;
  isFaceDown?: boolean;
}

export interface InternalPendingPrompt {
  promptId: string;
  chooserId: PlayerId;
  sourceInstanceId: string;
  effectId: string;
  min: number;
  max: number;
  label: string;
  candidates: PromptCandidateView[];
  resumeAction: EffectAction;
  remainingActions: EffectAction[];
  chosenIds: Record<string, string[]>;
  triggerCardId?: string;
  attackingIds?: string[];
  depth: number;
}

export type PublicPendingPrompt =
  | {
      promptId: string;
      chooserId: PlayerId;
      sourceInstanceId: string;
      effectId: string;
      min: number;
      max: number;
      label: string;
      candidates: PromptCandidateView[];
    }
  | {
      promptId: string;
      chooserId: PlayerId;
      min: number;
      max: number;
      label: string;
      waiting: true;
    };

export interface EffectHost {
  drawCards: (
    state: GameState,
    playerId: PlayerId,
    count: number,
    catalog: Record<string, CardDefinition>,
    events: GameEvent[],
    loseOnEmpty: boolean
  ) => void;
  sendToGraveyard: (
    state: GameState,
    card: CardInstance,
    catalog: Record<string, CardDefinition>,
    events: GameEvent[],
    countAsDestroyed: boolean
  ) => void;
  recalculateStats: (state: GameState, catalog: Record<string, CardDefinition>) => void;
  destroyMonsterAtRef: (
    state: GameState,
    ref: EffectMonsterRef,
    catalog: Record<string, CardDefinition>,
    events: GameEvent[]
  ) => void;
}

export interface EffectRunContext {
  playerId: PlayerId;
  sourceCard: CardInstance;
  effect: CardEffectDef;
  catalog: Record<string, CardDefinition>;
  events: GameEvent[];
  chosenIds?: Record<string, string[]>;
  triggerCardId?: string;
  isDirectAttack?: boolean;
  attackingIds?: string[];
  depth?: number;
  allowPrompt?: boolean;
  throwOnFail?: boolean;
  promptIdPrefix?: string;
}

export interface EffectRunResult {
  paused: boolean;
  negated: boolean;
  skipped?: boolean;
  delegate?: 'FUSION_SUMMON';
}

export type CustomHandlerFn = (
  state: GameState,
  host: EffectHost,
  ctx: EffectRunContext,
  params?: Record<string, number | string | boolean>
) => void;

export type CustomCheckFn = (
  state: GameState,
  ctx: {
    playerId: PlayerId;
    sourceCard: CardInstance;
    catalog: Record<string, CardDefinition>;
    triggerCard?: CardInstance;
    isDirectAttack?: boolean;
  }
) => boolean;