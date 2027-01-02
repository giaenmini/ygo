export const PROFILE_SCHEMA_VERSION = 1;
export const PROFILE_STORAGE_KEY = 'yugi_h5_profile_v1';

export type ProfileTabId = 'OVERVIEW' | 'FAVORITES' | 'STATS' | 'ACHIEVEMENTS' | 'DECKS';
export type MatchModeId = 'pvp' | 'bot' | 'ranked' | 'event';
export type MatchModeFilter = 'all' | MatchModeId;
export type MatchResult = 'WIN' | 'LOSS' | 'DRAW';
export type AchievementScope = 'TROPHY' | 'SEASON';

export type AchievementIconKey =
  | 'trophy'
  | 'flame'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'shield'
  | 'deck'
  | 'star'
  | 'cards'
  | 'crown';

export type AchievementMetric =
  | 'matches'
  | 'wins'
  | 'pvpWins'
  | 'botWins'
  | 'bestStreak'
  | 'firstWins'
  | 'secondWins'
  | 'fusionSummons'
  | 'synchroSummons'
  | 'xyzSummons'
  | 'comebackWins'
  | 'customDecks'
  | 'favorites'
  | 'poolSeen';

export interface MatchSummonBreakdown {
  fusion: number;
  synchro: number;
  xyz: number;
}

export interface MatchRecord {
  id: string;
  playedAt: number;
  seasonId: string;
  mode: MatchModeId;
  result: MatchResult;
  wentFirst: boolean;
  deckKey: string;
  deckName: string;
  opponentName: string;
  opponentTag?: string;
  turns: number;
  myFinalLp: number;
  oppFinalLp: number;
  minMyLp?: number;
  reason: string;
  summons: MatchSummonBreakdown;
  replayId?: string;
  starred?: boolean;
}

export interface PlayerProfileData {
  version: number;
  duelistId: string;
  avatarCardId: string;
  frameId: string;
  titleId: string;
  bio: string;
  aceSlots: [string, string, string];
  favoriteCardIds: string[];
  unlockedSkinIds: string[];
  activeSkinId?: string;
  visitCount: number;
  updatedAt: number;
  matches: MatchRecord[];
}

export interface ModeConfig {
  id: MatchModeFilter;
  label: string;
  shortLabel: string;
  enabled: boolean;
  accent: string;
  description: string;
  badge?: string;
}

export interface SeasonConfig {
  id: string;
  label: string;
  active: boolean;
  dateRange: string;
}

export interface FrameConfig {
  id: string;
  label: string;
  description: string;
  tier: 'COMMON' | 'RARE' | 'EPIC' | 'MYTHIC';
  unlockAchievementId?: string;
  unlockShopItemId?: string;
  border: string;
  inner: string;
  corner: string;
  badgeBg: string;
  badgeInk: string;
}

export interface TitleConfig {
  id: string;
  label: string;
  unlockAchievementId?: string;
  unlockShopItemId?: string;
  tone: 'muted' | 'brass' | 'accent' | 'emerald' | 'slate';
}

export interface AchievementConfig {
  id: string;
  scope: AchievementScope;
  seasonId?: string;
  title: string;
  desc: string;
  metric: AchievementMetric;
  target: number;
  icon: AchievementIconKey;
  rewardFrameId?: string;
  rewardTitleId?: string;
  rewardLabel?: string;
}

export interface ProfileAdapter {
  load(): PlayerProfileData;
  save(data: PlayerProfileData): void;
  reset(): PlayerProfileData;
}

export interface RadarAxis {
  key: string;
  label: string;
  value: number;
  detail: string;
}

export interface DeckStatRow {
  deckKey: string;
  deckName: string;
  total: number;
  wins: number;
  winRate: number;
}

export interface ComputedProfileStats {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  firstTotal: number;
  firstWins: number;
  firstWinRate: number;
  secondTotal: number;
  secondWins: number;
  secondWinRate: number;
  avgTurns: number;
  summons: MatchSummonBreakdown;
  recent: MatchRecord[];
  radar: RadarAxis[];
  deckBreakdown: DeckStatRow[];
}

export interface EvaluatedAchievement {
  config: AchievementConfig;
  progress: number;
  unlocked: boolean;
  percent: number;
}