import { useSyncExternalStore } from 'react';
import {
  ACHIEVEMENT_REWARDS,
  DAILY_BOT_FULL_REWARD_CAP,
  DAILY_CHECKIN_REWARDS,
  FIRST_PVP_WIN_BONUS,
  MATCH_REWARD_TABLE,
  SHOP_ITEMS,
  STARTER_GRANT,
  getLocalDateKey,
} from './economyRegistry';
import {
  ECONOMY_SCHEMA_VERSION,
  ECONOMY_STORAGE_KEY,
} from './economyTypes';
import type {
  EconomyAdapter,
  EconomyData,
  EconomyMutationResult,
  EconomyTransaction,
  QuestConfig,
  TransactionReason,
} from './economyTypes';

const MAX_LEDGER_ITEMS = 100;
const MAX_PROCESSED_KEYS = 300;
const MAX_CLAIMED_QUEST_KEYS = 200;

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

function sanitizeInt(value: unknown, fallback = 0, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.round(value));
}

function sanitizeSignedInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.round(value);
}

function sanitizeStringArray(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim() && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function sanitizeCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.round(v);
    }
  }
  return out;
}

const VALID_REASONS = new Set<TransactionReason>([
  'STARTER_GRANT',
  'MATCH_REWARD',
  'ACHIEVEMENT_CLAIM',
  'QUEST_CLAIM',
  'DAILY_CHECKIN',
  'SHOP_PURCHASE',
  'DECK_SLOT_PURCHASE',
  'REFUND',
  'ADMIN_ADJUST',
]);

function sanitizeTransaction(raw: unknown): EconomyTransaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const key = typeof obj.key === 'string' && obj.key.trim() ? obj.key.trim() : '';
  if (!id || !key) return null;
  const reason = typeof obj.reason === 'string' && VALID_REASONS.has(obj.reason as TransactionReason)
    ? (obj.reason as TransactionReason)
    : 'ADMIN_ADJUST';
  return {
    id,
    key,
    at: sanitizeInt(obj.at, Date.now(), 0),
    reason,
    label: typeof obj.label === 'string' ? obj.label.slice(0, 80) : reason,
    goldDelta: sanitizeSignedInt(obj.goldDelta),
    diamondDelta: sanitizeSignedInt(obj.diamondDelta),
    goldAfter: sanitizeInt(obj.goldAfter, 0, 0),
    diamondAfter: sanitizeInt(obj.diamondAfter, 0, 0),
  };
}

function createDefaultEconomy(now = Date.now()): EconomyData {
  const starterTx: EconomyTransaction = {
    id: `tx_${now}_${randomHex(3)}`,
    key: 'starter_v1',
    at: now,
    reason: 'STARTER_GRANT',
    label: 'Quà tân thủ khởi đầu',
    goldDelta: STARTER_GRANT.gold,
    diamondDelta: STARTER_GRANT.diamonds,
    goldAfter: STARTER_GRANT.gold,
    diamondAfter: STARTER_GRANT.diamonds,
  };
  return {
    version: ECONOMY_SCHEMA_VERSION,
    gold: STARTER_GRANT.gold,
    diamonds: STARTER_GRANT.diamonds,
    bonusDeckSlots: 0,
    dailyDate: getLocalDateKey(now),
    botRewardMatchesToday: 0,
    checkInCycleDay: 0,
    lastCheckInDate: '',
    claimedAchievementIds: [],
    claimedQuestKeys: [],
    ownedItemIds: [],
    purchaseCounts: {},
    processedKeys: [starterTx.key],
    ledger: [starterTx],
    updatedAt: now,
  };
}

function normalizeDailyCounters(data: EconomyData, dateKey: string): EconomyData {
  if (data.dailyDate === dateKey) return data;
  return {
    ...data,
    dailyDate: dateKey,
    botRewardMatchesToday: 0,
  };
}

function sanitizeEconomy(raw: unknown): EconomyData {
  if (!raw || typeof raw !== 'object') return createDefaultEconomy();
  const obj = raw as Record<string, unknown>;
  const today = getLocalDateKey();
  const ledgerRaw = Array.isArray(obj.ledger) ? obj.ledger : [];
  const ledger: EconomyTransaction[] = [];
  for (const item of ledgerRaw) {
    const clean = sanitizeTransaction(item);
    if (clean) ledger.push(clean);
    if (ledger.length >= MAX_LEDGER_ITEMS) break;
  }
  ledger.sort((a, b) => b.at - a.at);

  const rawCycle = sanitizeInt(obj.checkInCycleDay, 0, 0);
  const checkInCycleDay = rawCycle >= DAILY_CHECKIN_REWARDS.length ? 0 : rawCycle;

  const base: EconomyData = {
    version: ECONOMY_SCHEMA_VERSION,
    gold: sanitizeInt(obj.gold, STARTER_GRANT.gold, 0),
    diamonds: sanitizeInt(obj.diamonds, STARTER_GRANT.diamonds, 0),
    bonusDeckSlots: sanitizeInt(obj.bonusDeckSlots, 0, 0),
    dailyDate: typeof obj.dailyDate === 'string' && obj.dailyDate.trim() ? obj.dailyDate.trim() : today,
    botRewardMatchesToday: sanitizeInt(obj.botRewardMatchesToday, 0, 0),
    checkInCycleDay,
    lastCheckInDate: typeof obj.lastCheckInDate === 'string' ? obj.lastCheckInDate.trim() : '',
    claimedAchievementIds: sanitizeStringArray(obj.claimedAchievementIds, 120),
    claimedQuestKeys: sanitizeStringArray(obj.claimedQuestKeys, MAX_CLAIMED_QUEST_KEYS),
    ownedItemIds: sanitizeStringArray(obj.ownedItemIds, 160),
    purchaseCounts: sanitizeCounts(obj.purchaseCounts),
    processedKeys: sanitizeStringArray(obj.processedKeys, MAX_PROCESSED_KEYS),
    ledger,
    updatedAt: sanitizeInt(obj.updatedAt, Date.now(), 0),
  };

  return normalizeDailyCounters(base, today);
}

export function createLocalStorageEconomyAdapter(storageKey = ECONOMY_STORAGE_KEY): EconomyAdapter {
  return {
    load() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) {
          const initial = createDefaultEconomy();
          localStorage.setItem(storageKey, JSON.stringify(initial));
          return initial;
        }
        return sanitizeEconomy(JSON.parse(raw));
      } catch {
        return createDefaultEconomy();
      }
    },
    save(data: EconomyData) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch {
        return;
      }
    },
    reset() {
      const fresh = createDefaultEconomy();
      try {
        localStorage.setItem(storageKey, JSON.stringify(fresh));
      } catch {
        return fresh;
      }
      return fresh;
    },
  };
}

let activeAdapter: EconomyAdapter = createLocalStorageEconomyAdapter();
let currentEconomy: EconomyData | null = null;
const listeners = new Set<() => void>();
let storageBound = false;

function ensureLoaded(): EconomyData {
  if (!currentEconomy) {
    currentEconomy = activeAdapter.load();
  }
  if (!storageBound && typeof window !== 'undefined') {
    storageBound = true;
    window.addEventListener('storage', (event) => {
      if (event.key === ECONOMY_STORAGE_KEY || event.key === null) {
        currentEconomy = activeAdapter.load();
        emit();
      }
    });
  }
  return currentEconomy;
}

function emit(): void {
  listeners.forEach((fn) => fn());
}

function commit(next: EconomyData): EconomyData {
  currentEconomy = { ...next, updatedAt: Date.now() };
  activeAdapter.save(currentEconomy);
  emit();
  return currentEconomy;
}

function applyTransaction(params: {
  base: EconomyData;
  key: string;
  reason: TransactionReason;
  label: string;
  goldDelta: number;
  diamondDelta: number;
  at?: number;
  patch?: Partial<EconomyData>;
}): EconomyMutationResult {
  const { base, key, reason, label, goldDelta, diamondDelta, patch } = params;
  if (base.processedKeys.includes(key)) {
    return { ok: false, reason: 'DUPLICATE', data: base };
  }
  const gDelta = Math.round(goldDelta);
  const dDelta = Math.round(diamondDelta);
  if (!Number.isFinite(gDelta) || !Number.isFinite(dDelta)) {
    return { ok: false, reason: 'INVALID_AMOUNT', data: base };
  }
  const nextGold = base.gold + gDelta;
  const nextDiamonds = base.diamonds + dDelta;
  if (nextGold < 0 || nextDiamonds < 0) {
    return { ok: false, reason: 'INSUFFICIENT_FUNDS', data: base };
  }
  const now = params.at ?? Date.now();
  const tx: EconomyTransaction = {
    id: `tx_${now}_${randomHex(3)}`,
    key,
    at: now,
    reason,
    label: label.slice(0, 80),
    goldDelta: gDelta,
    diamondDelta: dDelta,
    goldAfter: nextGold,
    diamondAfter: nextDiamonds,
  };
  const baseKeys = patch?.processedKeys ?? base.processedKeys;
  const processedKeys = [key, ...baseKeys.filter((k) => k !== key)].slice(0, MAX_PROCESSED_KEYS);
  const ledger = [tx, ...base.ledger].slice(0, MAX_LEDGER_ITEMS);
  const saved = commit({
    ...base,
    ...patch,
    gold: nextGold,
    diamonds: nextDiamonds,
    processedKeys,
    ledger,
  });
  return { ok: true, data: saved, transaction: tx };
}

export function setEconomyAdapter(adapter: EconomyAdapter): void {
  activeAdapter = adapter;
  currentEconomy = adapter.load();
  emit();
}

export function getEconomySnapshot(): EconomyData {
  return ensureLoaded();
}

export function subscribeEconomy(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useEconomy(): EconomyData {
  return useSyncExternalStore(subscribeEconomy, getEconomySnapshot, getEconomySnapshot);
}

export function grantMatchReward(input: {
  matchId: string;
  mode: 'pvp' | 'bot' | 'ranked' | 'event';
  result: 'WIN' | 'LOSS' | 'DRAW';
  playedAt?: number;
}): EconomyMutationResult {
  const now = input.playedAt ?? Date.now();
  const dateKey = getLocalDateKey(now);
  const base = normalizeDailyCounters(ensureLoaded(), dateKey);
  const key = `match:${input.matchId}`;

  if (base.processedKeys.includes(key)) {
    return { ok: false, reason: 'DUPLICATE', data: base };
  }

  let gold = 0;
  let diamonds = 0;
  let botCount = base.botRewardMatchesToday;
  let label = 'Thưởng trận đấu';

  if (input.mode === 'bot') {
    const capped = botCount >= DAILY_BOT_FULL_REWARD_CAP;
    const reward = capped
      ? MATCH_REWARD_TABLE.botCapped[input.result]
      : MATCH_REWARD_TABLE.bot[input.result];
    gold = reward.gold;
    diamonds = reward.diamonds;
    botCount += 1;
    label = capped
      ? `Luyện Bot (${input.result === 'WIN' ? 'Thắng' : input.result === 'LOSS' ? 'Thua' : 'Hòa'} · hết trần ngày)`
      : `Luyện Bot (${input.result === 'WIN' ? 'Thắng' : input.result === 'LOSS' ? 'Thua' : 'Hòa'})`;
  } else {
    const reward = MATCH_REWARD_TABLE[input.mode][input.result];
    gold = reward.gold;
    diamonds = reward.diamonds;
    const modeLabel = input.mode === 'pvp' ? 'PvP' : input.mode === 'ranked' ? 'Xếp Hạng' : 'Sự Kiện';
    const resultLabel = input.result === 'WIN' ? 'Thắng' : input.result === 'LOSS' ? 'Thua' : 'Hòa';
    label = `${modeLabel} (${resultLabel})`;

    if (input.mode === 'pvp' && input.result === 'WIN') {
      const firstKey = `first_pvp_win:${dateKey}`;
      if (!base.processedKeys.includes(firstKey)) {
        gold += FIRST_PVP_WIN_BONUS.gold;
        diamonds += FIRST_PVP_WIN_BONUS.diamonds;
        label = 'PvP (Thắng đầu ngày)';
        const firstMarked = applyTransaction({
          base,
          key,
          reason: 'MATCH_REWARD',
          label,
          goldDelta: gold,
          diamondDelta: diamonds,
          at: now,
          patch: {
            botRewardMatchesToday: botCount,
            processedKeys: [firstKey, ...base.processedKeys].slice(0, MAX_PROCESSED_KEYS),
          },
        });
        return firstMarked;
      }
    }
  }

  return applyTransaction({
    base,
    key,
    reason: 'MATCH_REWARD',
    label,
    goldDelta: gold,
    diamondDelta: diamonds,
    at: now,
    patch: { botRewardMatchesToday: botCount },
  });
}

export function claimAchievementReward(achievementId: string, title?: string): EconomyMutationResult {
  const base = ensureLoaded();
  const reward = ACHIEVEMENT_REWARDS[achievementId];
  if (!reward) return { ok: false, reason: 'NOT_FOUND', data: base };
  if (base.claimedAchievementIds.includes(achievementId)) {
    return { ok: false, reason: 'DUPLICATE', data: base };
  }
  return applyTransaction({
    base,
    key: `ach:${achievementId}`,
    reason: 'ACHIEVEMENT_CLAIM',
    label: title ? `Thành tựu: ${title}` : `Thành tựu: ${achievementId}`,
    goldDelta: reward.gold,
    diamondDelta: reward.diamonds,
    patch: {
      claimedAchievementIds: [achievementId, ...base.claimedAchievementIds],
    },
  });
}

export function claimDailyCheckIn(now = Date.now()): EconomyMutationResult {
  const dateKey = getLocalDateKey(now);
  const base = normalizeDailyCounters(ensureLoaded(), dateKey);
  if (base.lastCheckInDate === dateKey) {
    return { ok: false, reason: 'DUPLICATE', data: base };
  }
  const slotIndex = base.checkInCycleDay % DAILY_CHECKIN_REWARDS.length;
  const slot = DAILY_CHECKIN_REWARDS[slotIndex] ?? DAILY_CHECKIN_REWARDS[0]!;
  const nextCycle = (slotIndex + 1) % DAILY_CHECKIN_REWARDS.length;

  return applyTransaction({
    base,
    key: `checkin:${dateKey}`,
    reason: 'DAILY_CHECKIN',
    label: `Điểm danh ngày ${slot.day}`,
    goldDelta: slot.reward.gold,
    diamondDelta: slot.reward.diamonds,
    at: now,
    patch: {
      lastCheckInDate: dateKey,
      checkInCycleDay: nextCycle,
    },
  });
}

export function claimQuestReward(quest: QuestConfig, dateKey = getLocalDateKey()): EconomyMutationResult {
  const base = normalizeDailyCounters(ensureLoaded(), dateKey);
  const questKey = `${dateKey}:${quest.id}`;
  if (base.claimedQuestKeys.includes(questKey)) {
    return { ok: false, reason: 'DUPLICATE', data: base };
  }
  return applyTransaction({
    base,
    key: `quest:${questKey}`,
    reason: 'QUEST_CLAIM',
    label: `Nhiệm vụ: ${quest.title}`,
    goldDelta: quest.reward.gold,
    diamondDelta: quest.reward.diamonds,
    patch: {
      claimedQuestKeys: [questKey, ...base.claimedQuestKeys].slice(0, MAX_CLAIMED_QUEST_KEYS),
    },
  });
}

export function purchaseShopItem(itemId: string): EconomyMutationResult {
  const base = ensureLoaded();
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, reason: 'NOT_FOUND', data: base };
  if (!item.enabled) return { ok: false, reason: 'DISABLED', data: base };

  const currentCount = base.purchaseCounts[item.id] ?? 0;
  if (!item.repeatable && base.ownedItemIds.includes(item.id)) {
    return { ok: false, reason: 'ALREADY_OWNED', data: base };
  }
  if (item.maxPurchases !== undefined && currentCount >= item.maxPurchases) {
    return { ok: false, reason: 'LIMIT_REACHED', data: base };
  }

  const nextCount = currentCount + 1;
  const key = `buy:${item.id}:${nextCount}`;
  const goldDelta = item.currency === 'GOLD' ? -item.price : 0;
  const diamondDelta = item.currency === 'DIAMOND' ? -item.price : 0;
  const ownedItemIds = item.repeatable || base.ownedItemIds.includes(item.id)
    ? base.ownedItemIds
    : [item.id, ...base.ownedItemIds];
  const bonusDeckSlots = base.bonusDeckSlots + (item.deckSlotBonus ?? 0);

  return applyTransaction({
    base,
    key,
    reason: item.deckSlotBonus ? 'DECK_SLOT_PURCHASE' : 'SHOP_PURCHASE',
    label: `Mua: ${item.name}`,
    goldDelta,
    diamondDelta,
    patch: {
      ownedItemIds,
      bonusDeckSlots,
      purchaseCounts: { ...base.purchaseCounts, [item.id]: nextCount },
    },
  });
}

export function resetEconomyData(): void {
  currentEconomy = activeAdapter.reset();
  emit();
}