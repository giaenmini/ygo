import { useSyncExternalStore } from 'react';
import { getAllCardsSorted } from './homeData';
import {
  DEFAULT_FRAME,
  DEFAULT_SEASON_ID,
  DEFAULT_TITLE,
  PROFILE_ACHIEVEMENTS,
  PROFILE_FRAMES,
  PROFILE_TITLES,
} from './profileRegistry';
import {
  PROFILE_SCHEMA_VERSION,
  PROFILE_STORAGE_KEY,
} from './profileTypes';
import type {
  AchievementMetric,
  ComputedProfileStats,
  DeckStatRow,
  EvaluatedAchievement,
  FrameConfig,
  MatchModeFilter,
  MatchModeId,
  MatchRecord,
  MatchResult,
  PlayerProfileData,
  ProfileAdapter,
  RadarAxis,
  TitleConfig,
} from './profileTypes';

const MAX_BIO_LENGTH = 120;
const MAX_MATCH_HISTORY = 200;
const MAX_FAVORITE_CARDS = 60;
const VALID_MODES = new Set<MatchModeId>(['pvp', 'bot', 'ranked', 'event']);
const VALID_RESULTS = new Set<MatchResult>(['WIN', 'LOSS', 'DRAW']);

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < bytes; i += 1) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function generateDuelistId(): string {
  const hex = randomHex(4);
  return `YH-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

function getKnownCardIdSet(): Set<string> {
  return new Set(getAllCardsSorted().map((card) => card.id));
}

function resolveDefaultAces(): [string, string, string] {
  const cards = getAllCardsSorted();
  const findOr = (id: string, fallbackIdx: number): string => {
    const exact = cards.find((card) => card.id === id);
    if (exact) return exact.id;
    return cards[Math.min(fallbackIdx, Math.max(0, cards.length - 1))]?.id ?? id;
  };
  return [
    findOr('blue_eyes', 0),
    findOr('red_dragon_archfiend', 1),
    findOr('dark_magician', 2),
  ];
}

function createDefaultProfile(): PlayerProfileData {
  const aces = resolveDefaultAces();
  return {
    version: PROFILE_SCHEMA_VERSION,
    duelistId: generateDuelistId(),
    avatarCardId: aces[0],
    frameId: DEFAULT_FRAME.id,
    titleId: DEFAULT_TITLE.id,
    bio: '',
    aceSlots: aces,
    favoriteCardIds: [],
    unlockedSkinIds: ['classic_matte'],
    activeSkinId: 'classic_matte',
    visitCount: 0,
    updatedAt: Date.now(),
    matches: [],
  };
}

function sanitizeNumber(value: unknown, fallback = 0, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.round(value));
}

function sanitizeMatchRecord(raw: unknown): MatchRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  if (!id) return null;
  const mode = typeof obj.mode === 'string' && VALID_MODES.has(obj.mode as MatchModeId)
    ? (obj.mode as MatchModeId)
    : 'bot';
  const result = typeof obj.result === 'string' && VALID_RESULTS.has(obj.result as MatchResult)
    ? (obj.result as MatchResult)
    : 'LOSS';
  const summonsRaw = (obj.summons && typeof obj.summons === 'object')
    ? (obj.summons as Record<string, unknown>)
    : {};
  return {
    id,
    playedAt: sanitizeNumber(obj.playedAt, Date.now(), 0),
    seasonId: typeof obj.seasonId === 'string' && obj.seasonId.trim() ? obj.seasonId.trim() : DEFAULT_SEASON_ID,
    mode,
    result,
    wentFirst: Boolean(obj.wentFirst),
    deckKey: typeof obj.deckKey === 'string' && obj.deckKey.trim() ? obj.deckKey.trim() : 'preset:DEFAULT',
    deckName: typeof obj.deckName === 'string' && obj.deckName.trim() ? obj.deckName.trim() : 'Cân bằng',
    opponentName: typeof obj.opponentName === 'string' && obj.opponentName.trim() ? obj.opponentName.trim() : 'Đối thủ',
    opponentTag: typeof obj.opponentTag === 'string' && obj.opponentTag.trim() ? obj.opponentTag.trim() : undefined,
    turns: sanitizeNumber(obj.turns, 1, 0),
    myFinalLp: sanitizeNumber(obj.myFinalLp, 0, 0),
    oppFinalLp: sanitizeNumber(obj.oppFinalLp, 0, 0),
    minMyLp: typeof obj.minMyLp === 'number' && Number.isFinite(obj.minMyLp) ? Math.max(0, Math.round(obj.minMyLp)) : undefined,
    reason: typeof obj.reason === 'string' ? obj.reason.slice(0, 48) : '',
    summons: {
      fusion: sanitizeNumber(summonsRaw.fusion, 0, 0),
      synchro: sanitizeNumber(summonsRaw.synchro, 0, 0),
      xyz: sanitizeNumber(summonsRaw.xyz, 0, 0),
    },
    replayId: typeof obj.replayId === 'string' && obj.replayId.trim() ? obj.replayId.trim() : undefined,
    starred: Boolean(obj.starred),
  };
}

function sanitizeProfile(raw: unknown): PlayerProfileData {
  const fallback = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const knownIds = getKnownCardIdSet();
  const safeCard = (id: unknown, defaultId: string): string => {
    if (typeof id === 'string' && knownIds.has(id)) return id;
    return defaultId;
  };
  const rawAces = Array.isArray(obj.aceSlots) ? obj.aceSlots : [];
  const aceSlots: [string, string, string] = [
    safeCard(rawAces[0], fallback.aceSlots[0]),
    safeCard(rawAces[1], fallback.aceSlots[1]),
    safeCard(rawAces[2], fallback.aceSlots[2]),
  ];
  const rawFavs = Array.isArray(obj.favoriteCardIds) ? obj.favoriteCardIds : [];
  const favoriteCardIds: string[] = [];
  for (const item of rawFavs) {
    if (typeof item === 'string' && knownIds.has(item) && !favoriteCardIds.includes(item)) {
      favoriteCardIds.push(item);
      if (favoriteCardIds.length >= MAX_FAVORITE_CARDS) break;
    }
  }
  const rawSkins = Array.isArray(obj.unlockedSkinIds) ? obj.unlockedSkinIds : fallback.unlockedSkinIds;
  const unlockedSkinIds = Array.from(
    new Set(rawSkins.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)),
  );
  if (unlockedSkinIds.length === 0) unlockedSkinIds.push('classic_matte');
  const rawMatches = Array.isArray(obj.matches) ? obj.matches : [];
  const matches: MatchRecord[] = [];
  for (const item of rawMatches) {
    const clean = sanitizeMatchRecord(item);
    if (clean) matches.push(clean);
  }
  matches.sort((a, b) => b.playedAt - a.playedAt);

  const frameId = typeof obj.frameId === 'string' && PROFILE_FRAMES.some((f) => f.id === obj.frameId)
    ? obj.frameId
    : DEFAULT_FRAME.id;
  const titleId = typeof obj.titleId === 'string' && PROFILE_TITLES.some((t) => t.id === obj.titleId)
    ? obj.titleId
    : DEFAULT_TITLE.id;

  return {
    version: PROFILE_SCHEMA_VERSION,
    duelistId: typeof obj.duelistId === 'string' && obj.duelistId.trim() ? obj.duelistId.trim() : fallback.duelistId,
    avatarCardId: safeCard(obj.avatarCardId, fallback.avatarCardId),
    frameId,
    titleId,
    bio: typeof obj.bio === 'string' ? obj.bio.slice(0, MAX_BIO_LENGTH) : '',
    aceSlots,
    favoriteCardIds,
    unlockedSkinIds,
    activeSkinId: typeof obj.activeSkinId === 'string' && unlockedSkinIds.includes(obj.activeSkinId) ? obj.activeSkinId : 'classic_matte',
    visitCount: sanitizeNumber(obj.visitCount, 0, 0),
    updatedAt: sanitizeNumber(obj.updatedAt, Date.now(), 0),
    matches: matches.slice(0, MAX_MATCH_HISTORY),
  };
}

export function createLocalStorageAdapter(storageKey = PROFILE_STORAGE_KEY): ProfileAdapter {
  return {
    load() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) {
          const initial = createDefaultProfile();
          localStorage.setItem(storageKey, JSON.stringify(initial));
          return initial;
        }
        return sanitizeProfile(JSON.parse(raw));
      } catch {
        return createDefaultProfile();
      }
    },
    save(data: PlayerProfileData) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch {
        return;
      }
    },
    reset() {
      const fresh = createDefaultProfile();
      try {
        localStorage.setItem(storageKey, JSON.stringify(fresh));
      } catch {
        return fresh;
      }
      return fresh;
    },
  };
}

let activeAdapter: ProfileAdapter = createLocalStorageAdapter();
let currentProfile: PlayerProfileData | null = null;
const listeners = new Set<() => void>();
let storageBound = false;

function ensureLoaded(): PlayerProfileData {
  if (!currentProfile) {
    currentProfile = activeAdapter.load();
  }
  if (!storageBound && typeof window !== 'undefined') {
    storageBound = true;
    window.addEventListener('storage', (event) => {
      if (event.key === PROFILE_STORAGE_KEY || event.key === null) {
        currentProfile = activeAdapter.load();
        emit();
      }
    });
  }
  return currentProfile;
}

function emit(): void {
  listeners.forEach((fn) => fn());
}

function commit(next: PlayerProfileData): void {
  currentProfile = { ...next, updatedAt: Date.now() };
  activeAdapter.save(currentProfile);
  emit();
}

export function setProfileAdapter(adapter: ProfileAdapter): void {
  activeAdapter = adapter;
  currentProfile = adapter.load();
  emit();
}

export function getProfileSnapshot(): PlayerProfileData {
  return ensureLoaded();
}

export function subscribeProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useProfile(): PlayerProfileData {
  return useSyncExternalStore(subscribeProfile, getProfileSnapshot, getProfileSnapshot);
}

export function updateProfileIdentity(patch: {
  avatarCardId?: string;
  frameId?: string;
  titleId?: string;
  bio?: string;
}): void {
  const prev = ensureLoaded();
  commit({
    ...prev,
    avatarCardId: patch.avatarCardId ?? prev.avatarCardId,
    frameId: patch.frameId ?? prev.frameId,
    titleId: patch.titleId ?? prev.titleId,
    bio: patch.bio !== undefined ? patch.bio.slice(0, MAX_BIO_LENGTH) : prev.bio,
  });
}

export function setProfileAceSlot(slotIndex: 0 | 1 | 2, cardId: string): void {
  const prev = ensureLoaded();
  const nextSlots: [string, string, string] = [...prev.aceSlots];
  nextSlots[slotIndex] = cardId;
  commit({
    ...prev,
    aceSlots: nextSlots,
  });
}

export function toggleFavoriteCard(cardId: string): boolean {
  const prev = ensureLoaded();
  const exists = prev.favoriteCardIds.includes(cardId);
  const nextFavs = exists
    ? prev.favoriteCardIds.filter((id) => id !== cardId)
    : [cardId, ...prev.favoriteCardIds].slice(0, MAX_FAVORITE_CARDS);
  commit({
    ...prev,
    favoriteCardIds: nextFavs,
  });
  return !exists;
}

export function toggleStarMatch(matchId: string): void {
  const prev = ensureLoaded();
  const nextMatches = prev.matches.map((m) =>
    m.id === matchId ? { ...m, starred: !m.starred } : m,
  );
  commit({
    ...prev,
    matches: nextMatches,
  });
}

export function recordProfileMatch(
  entry: Omit<MatchRecord, 'id' | 'playedAt' | 'seasonId'> & {
    id?: string;
    playedAt?: number;
    seasonId?: string;
  },
): MatchRecord {
  const prev = ensureLoaded();
  const record: MatchRecord = {
    ...entry,
    id: entry.id ?? `m_${Date.now()}_${randomHex(3)}`,
    playedAt: entry.playedAt ?? Date.now(),
    seasonId: entry.seasonId ?? DEFAULT_SEASON_ID,
  };
  if (prev.matches.some((m) => m.id === record.id)) {
    return record;
  }
  const nextMatches = [record, ...prev.matches]
    .sort((a, b) => b.playedAt - a.playedAt)
    .slice(0, MAX_MATCH_HISTORY);
  commit({
    ...prev,
    matches: nextMatches,
  });
  return record;
}

export function resetProfileData(): void {
  currentProfile = activeAdapter.reset();
  emit();
}

export function computeProfileStats(
  matches: readonly MatchRecord[],
  modeFilter: MatchModeFilter = 'all',
  seasonFilter = 'all',
): ComputedProfileStats {
  const filtered = matches.filter((m) => {
    if (modeFilter !== 'all' && m.mode !== modeFilter) return false;
    if (seasonFilter !== 'all' && m.seasonId !== seasonFilter) return false;
    return true;
  });

  const chronological = [...filtered].sort((a, b) => a.playedAt - b.playedAt);
  let wins = 0;
  let losses = 0;
  let draws = 0;
  let firstTotal = 0;
  let firstWins = 0;
  let secondTotal = 0;
  let secondWins = 0;
  let turnSum = 0;
  let comebackWins = 0;
  let fusion = 0;
  let synchro = 0;
  let xyz = 0;
  let runningStreak = 0;
  let bestStreak = 0;
  let pvpCount = 0;
  const deckMap = new Map<string, { deckName: string; total: number; wins: number }>();

  for (const m of chronological) {
    turnSum += m.turns;
    fusion += m.summons.fusion;
    synchro += m.summons.synchro;
    xyz += m.summons.xyz;
    if (m.mode === 'pvp' || m.mode === 'ranked') pvpCount += 1;

    if (m.wentFirst) {
      firstTotal += 1;
      if (m.result === 'WIN') firstWins += 1;
    } else {
      secondTotal += 1;
      if (m.result === 'WIN') secondWins += 1;
    }

    if (m.result === 'WIN') {
      wins += 1;
      runningStreak += 1;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
      const lowLp = m.minMyLp ?? m.myFinalLp;
      if (lowLp <= 1500 || m.turns >= 8) comebackWins += 1;
    } else if (m.result === 'LOSS') {
      losses += 1;
      runningStreak = 0;
    } else {
      draws += 1;
      runningStreak = 0;
    }

    const row = deckMap.get(m.deckKey) ?? { deckName: m.deckName, total: 0, wins: 0 };
    row.total += 1;
    if (m.result === 'WIN') row.wins += 1;
    deckMap.set(m.deckKey, row);
  }

  const total = filtered.length;
  const recent = filtered.slice(0, 10);
  const recentWins = recent.filter((m) => m.result === 'WIN').length;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
  const firstWinRate = firstTotal > 0 ? Math.round((firstWins / firstTotal) * 100) : 0;
  const secondWinRate = secondTotal > 0 ? Math.round((secondWins / secondTotal) * 100) : 0;
  const formRate = recent.length > 0 ? Math.round((recentWins / recent.length) * 100) : 0;
  const pvpShare = total > 0 ? Math.round((pvpCount / total) * 100) : 0;
  const expFactor = Math.min(100, total * 8);
  const opponentPower = total > 0 ? Math.min(100, Math.round(pvpShare * 0.65 + expFactor * 0.35)) : 0;
  const resilience = total > 0
    ? Math.min(100, Math.round((comebackWins / Math.max(1, wins)) * 60 + Math.min(40, bestStreak * 10)))
    : 0;
  const summonKinds = (fusion > 0 ? 1 : 0) + (synchro > 0 ? 1 : 0) + (xyz > 0 ? 1 : 0);
  const versatility = total > 0
    ? Math.min(100, deckMap.size * 20 + summonKinds * 20)
    : 0;

  const radar: RadarAxis[] = [
    { key: 'first', label: 'Đi Trước', value: firstWinRate, detail: `${firstWins}/${firstTotal} trận` },
    { key: 'second', label: 'Đi Sau', value: secondWinRate, detail: `${secondWins}/${secondTotal} trận` },
    { key: 'tier', label: 'Tầm Đối Thủ', value: opponentPower, detail: `${pvpCount} trận PvP` },
    { key: 'form', label: 'Phong Độ', value: formRate, detail: `${recentWins}/${recent.length} gần nhất` },
    { key: 'grit', label: 'Bản Lĩnh', value: resilience, detail: `${comebackWins} trận bền bỉ` },
    { key: 'versatile', label: 'Đa Năng', value: versatility, detail: `${deckMap.size} bộ · ${summonKinds}/3 Extra` },
  ];

  const deckBreakdown: DeckStatRow[] = Array.from(deckMap.entries())
    .map(([deckKey, info]) => ({
      deckKey,
      deckName: info.deckName,
      total: info.total,
      wins: info.wins,
      winRate: info.total > 0 ? Math.round((info.wins / info.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || b.winRate - a.winRate)
    .slice(0, 6);

  return {
    total,
    wins,
    losses,
    draws,
    winRate,
    currentStreak: runningStreak,
    bestStreak,
    firstTotal,
    firstWins,
    firstWinRate,
    secondTotal,
    secondWins,
    secondWinRate,
    avgTurns: total > 0 ? Math.round((turnSum / total) * 10) / 10 : 0,
    summons: { fusion, synchro, xyz },
    recent,
    radar,
    deckBreakdown,
  };
}

export function evaluateAchievements(
  profile: PlayerProfileData,
  customDeckCount: number,
  poolSize: number,
): { items: EvaluatedAchievement[]; unlockedIds: Set<string> } {
  const allStats = computeProfileStats(profile.matches, 'all', 'all');
  const pvpWins = profile.matches.filter((m) => m.mode === 'pvp' && m.result === 'WIN').length;
  const botWins = profile.matches.filter((m) => m.mode === 'bot' && m.result === 'WIN').length;
  const comebackWins = profile.matches.filter((m) => {
    if (m.result !== 'WIN') return false;
    const lowLp = m.minMyLp ?? m.myFinalLp;
    return lowLp <= 1000;
  }).length;

  const getMetricValue = (metric: AchievementMetric, seasonId?: string): number => {
    if (seasonId) {
      const sStats = computeProfileStats(profile.matches, 'all', seasonId);
      if (metric === 'matches') return sStats.total;
      if (metric === 'wins') return sStats.wins;
    }
    switch (metric) {
      case 'matches':
        return allStats.total;
      case 'wins':
        return allStats.wins;
      case 'pvpWins':
        return pvpWins;
      case 'botWins':
        return botWins;
      case 'bestStreak':
        return allStats.bestStreak;
      case 'firstWins':
        return allStats.firstWins;
      case 'secondWins':
        return allStats.secondWins;
      case 'fusionSummons':
        return allStats.summons.fusion;
      case 'synchroSummons':
        return allStats.summons.synchro;
      case 'xyzSummons':
        return allStats.summons.xyz;
      case 'comebackWins':
        return comebackWins;
      case 'customDecks':
        return customDeckCount;
      case 'favorites':
        return profile.favoriteCardIds.length;
      case 'poolSeen':
        return poolSize;
    }
  };

  const unlockedIds = new Set<string>();
  const items: EvaluatedAchievement[] = PROFILE_ACHIEVEMENTS.map((config) => {
    const rawProgress = getMetricValue(config.metric, config.seasonId);
    const progress = Math.min(config.target, rawProgress);
    const unlocked = rawProgress >= config.target;
    if (unlocked) unlockedIds.add(config.id);
    const percent = Math.min(100, Math.round((progress / Math.max(1, config.target)) * 100));
    return { config, progress, unlocked, percent };
  });

  return { items, unlockedIds };
}

export function isFrameUnlocked(
  frame: FrameConfig,
  unlockedIds: Set<string>,
  ownedShopIds?: ReadonlySet<string>,
): boolean {
  if (frame.unlockShopItemId) return Boolean(ownedShopIds?.has(frame.unlockShopItemId));
  if (!frame.unlockAchievementId) return true;
  return unlockedIds.has(frame.unlockAchievementId);
}

export function isTitleUnlocked(
  title: TitleConfig,
  unlockedIds: Set<string>,
  ownedShopIds?: ReadonlySet<string>,
): boolean {
  if (title.unlockShopItemId) return Boolean(ownedShopIds?.has(title.unlockShopItemId));
  if (!title.unlockAchievementId) return true;
  return unlockedIds.has(title.unlockAchievementId);
}

export function unlockProfileSkin(skinId: string, equip = false): void {
  const clean = skinId.trim();
  if (!clean) return;
  const prev = ensureLoaded();
  const nextSkins = prev.unlockedSkinIds.includes(clean)
    ? prev.unlockedSkinIds
    : [...prev.unlockedSkinIds, clean];
  commit({
    ...prev,
    unlockedSkinIds: nextSkins,
    activeSkinId: equip ? clean : (prev.activeSkinId ?? 'classic_matte'),
  });
}

export function setActiveProfileSkin(skinId: string): void {
  const clean = skinId.trim();
  if (!clean) return;
  const prev = ensureLoaded();
  if (!prev.unlockedSkinIds.includes(clean)) return;
  commit({
    ...prev,
    activeSkinId: clean,
  });
}