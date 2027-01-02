export const ECONOMY_SCHEMA_VERSION = 1;
export const ECONOMY_STORAGE_KEY = 'yugi_h5_economy_v1';

export type CurrencyKind = 'GOLD' | 'DIAMOND';

export interface CurrencyBundle {
  gold: number;
  diamonds: number;
}

export type TransactionReason =
  | 'STARTER_GRANT'
  | 'MATCH_REWARD'
  | 'ACHIEVEMENT_CLAIM'
  | 'QUEST_CLAIM'
  | 'DAILY_CHECKIN'
  | 'SHOP_PURCHASE'
  | 'DECK_SLOT_PURCHASE'
  | 'REFUND'
  | 'ADMIN_ADJUST';

export interface EconomyTransaction {
  id: string;
  key: string;
  at: number;
  reason: TransactionReason;
  label: string;
  goldDelta: number;
  diamondDelta: number;
  goldAfter: number;
  diamondAfter: number;
}

export type ShopCategory = 'SKIN' | 'FRAME' | 'TITLE' | 'UTILITY' | 'PACK';

export interface ShopItemConfig {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  currency: CurrencyKind;
  price: number;
  repeatable?: boolean;
  maxPurchases?: number;
  badge?: string;
  enabled: boolean;
  unlockFrameId?: string;
  unlockTitleId?: string;
  unlockSkinId?: string;
  deckSlotBonus?: number;
}

export type QuestPeriod = 'DAILY' | 'WEEKLY';

export type QuestMetric =
  | 'matches'
  | 'wins'
  | 'pvpMatches'
  | 'pvpWins'
  | 'botWins'
  | 'fusionSummons'
  | 'synchroSummons'
  | 'xyzSummons'
  | 'goSecondWins';

export interface QuestConfig {
  id: string;
  period: QuestPeriod;
  title: string;
  desc: string;
  metric: QuestMetric;
  target: number;
  reward: CurrencyBundle;
}

export interface DailyRewardSlot {
  day: number;
  reward: CurrencyBundle;
  label: string;
}

export interface EconomyData {
  version: number;
  gold: number;
  diamonds: number;
  bonusDeckSlots: number;
  dailyDate: string;
  botRewardMatchesToday: number;
  checkInCycleDay: number;
  lastCheckInDate: string;
  claimedAchievementIds: string[];
  claimedQuestKeys: string[];
  ownedItemIds: string[];
  purchaseCounts: Record<string, number>;
  processedKeys: string[];
  ledger: EconomyTransaction[];
  updatedAt: number;
}

export interface EconomyAdapter {
  load(): EconomyData;
  save(data: EconomyData): void;
  reset(): EconomyData;
}

export type EconomyFailReason =
  | 'DUPLICATE'
  | 'INSUFFICIENT_FUNDS'
  | 'INVALID_AMOUNT'
  | 'ALREADY_OWNED'
  | 'LIMIT_REACHED'
  | 'DISABLED'
  | 'NOT_FOUND';

export interface EconomyMutationResult {
  ok: boolean;
  reason?: EconomyFailReason;
  data: EconomyData;
  transaction?: EconomyTransaction;
}