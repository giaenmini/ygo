import { STARTER_CARDS } from '@card-game/game-core';
import type { GameEvent, PlayerSnapshot } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';
import type { CustomDeck } from './customDecks';
import { grantMatchReward } from './economyStore';
import { HOME_DECKS } from './homeData';
import { recordProfileMatch } from './profileStore';
import type { MatchModeId, MatchRecord, MatchResult, MatchSummonBreakdown } from './profileTypes';

const TRACKER_KEY = 'yugi_h5_active_match_v1';
const DEFAULT_STARTING_LP = 6000;

interface ActiveMatchTracker {
  matchId: string;
  roomCode: string;
  playerId: string;
  opponentName: string;
  mode: MatchModeId;
  wentFirst: boolean;
  deckKey: string;
  deckName: string;
  startedAt: number;
  myLp: number;
  oppLp: number;
  minMyLp: number;
  summons: MatchSummonBreakdown;
  countedSummonIds: string[];
  recorded: boolean;
}

export interface MatchRewardSummary {
  matchId: string;
  mode: MatchModeId;
  result: MatchResult;
  goldDelta: number;
  diamondDelta: number;
  label: string;
  at: number;
}

let pendingRequestedMode: 'bot' | 'pvp' | null = null;
let lastRewardSummary: MatchRewardSummary | null = null;
const rewardListeners = new Set<() => void>();

function readStoredTracker(): ActiveMatchTracker | null {
  try {
    const raw = sessionStorage.getItem(TRACKER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveMatchTracker>;
    if (!parsed || typeof parsed.matchId !== 'string' || typeof parsed.roomCode !== 'string') {
      return null;
    }
    return {
      matchId: parsed.matchId,
      roomCode: parsed.roomCode,
      playerId: typeof parsed.playerId === 'string' ? parsed.playerId : '',
      opponentName: typeof parsed.opponentName === 'string' ? parsed.opponentName : 'Đối thủ',
      mode: parsed.mode === 'bot' ? 'bot' : 'pvp',
      wentFirst: Boolean(parsed.wentFirst),
      deckKey: typeof parsed.deckKey === 'string' ? parsed.deckKey : 'preset:DEFAULT',
      deckName: typeof parsed.deckName === 'string' ? parsed.deckName : 'Cân bằng',
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
      myLp: typeof parsed.myLp === 'number' ? parsed.myLp : DEFAULT_STARTING_LP,
      oppLp: typeof parsed.oppLp === 'number' ? parsed.oppLp : DEFAULT_STARTING_LP,
      minMyLp: typeof parsed.minMyLp === 'number' ? parsed.minMyLp : DEFAULT_STARTING_LP,
      summons: {
        fusion: parsed.summons?.fusion ?? 0,
        synchro: parsed.summons?.synchro ?? 0,
        xyz: parsed.summons?.xyz ?? 0,
      },
      countedSummonIds: Array.isArray(parsed.countedSummonIds) ? parsed.countedSummonIds : [],
      recorded: Boolean(parsed.recorded),
    };
  } catch {
    return null;
  }
}

function saveTracker(tracker: ActiveMatchTracker | null): void {
  try {
    if (!tracker) {
      sessionStorage.removeItem(TRACKER_KEY);
    } else {
      sessionStorage.setItem(TRACKER_KEY, JSON.stringify(tracker));
    }
  } catch {
    return;
  }
}

let activeTracker: ActiveMatchTracker | null = readStoredTracker();

export function markPendingMatchMode(mode: 'bot' | 'pvp'): void {
  pendingRequestedMode = mode;
}

export function getLastMatchReward(): MatchRewardSummary | null {
  return lastRewardSummary;
}

export function subscribeLastMatchReward(listener: () => void): () => void {
  rewardListeners.add(listener);
  return () => {
    rewardListeners.delete(listener);
  };
}

function emitReward(): void {
  rewardListeners.forEach((fn) => fn());
}

function inferMatchMode(opponentName: string, requestedMode: 'bot' | 'pvp' | null): MatchModeId {
  if (requestedMode === 'bot') return 'bot';
  const normalized = opponentName.trim().toLowerCase();
  if (
    normalized === 'bot' ||
    normalized === 'ai' ||
    normalized.startsWith('bot ') ||
    normalized.startsWith('bot(') ||
    normalized.startsWith('bot-') ||
    normalized.startsWith('ai ') ||
    normalized.includes('[bot]') ||
    normalized.includes('(bot)')
  ) {
    return 'bot';
  }
  return 'pvp';
}

function resolveDeckInfo(
  deckId: DeckPreset,
  activeCustomDeck: CustomDeck | null,
): { deckKey: string; deckName: string } {
  if (activeCustomDeck) {
    return {
      deckKey: `custom:${activeCustomDeck.id}`,
      deckName: activeCustomDeck.name.trim() || 'Bộ tùy chỉnh',
    };
  }
  const preset = HOME_DECKS.find((item) => item.id === deckId);
  return {
    deckKey: `preset:${deckId}`,
    deckName: preset?.name ?? deckId,
  };
}

function readLpFromPlayer(player: unknown): number | null {
  if (!player || typeof player !== 'object') return null;
  const obj = player as Record<string, unknown>;
  for (const key of ['lp', 'lifePoints', 'life']) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.max(0, Math.round(val));
    }
  }
  return null;
}

function readSnapshotLps(snapshot: PlayerSnapshot): { myLp: number | null; oppLp: number | null } {
  const root = snapshot as unknown as Record<string, unknown>;
  return {
    myLp: readLpFromPlayer(root.self),
    oppLp: readLpFromPlayer(root.opponent),
  };
}

function findCardDefinitionId(
  node: unknown,
  targetInstanceId: string,
  visited: WeakSet<object>,
  depth: number,
): string | null {
  if (!node || typeof node !== 'object' || depth > 5) return null;
  if (visited.has(node)) return null;
  visited.add(node);

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findCardDefinitionId(item, targetInstanceId, visited, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const obj = node as Record<string, unknown>;
  if (obj.instanceId === targetInstanceId) {
    for (const key of ['definitionId', 'cardId']) {
      const candidate = obj[key];
      if (typeof candidate === 'string' && STARTER_CARDS[candidate]) {
        return candidate;
      }
    }
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') {
      const found = findCardDefinitionId(value, targetInstanceId, visited, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function applyEventsToTracker(
  tracker: ActiveMatchTracker,
  events: readonly GameEvent[],
  snapshot: PlayerSnapshot,
): void {
  const lps = readSnapshotLps(snapshot);
  let sawMyLpSnapshot = false;
  let sawOppLpSnapshot = false;
  if (lps.myLp !== null) {
    tracker.myLp = lps.myLp;
    tracker.minMyLp = Math.min(tracker.minMyLp, lps.myLp);
    sawMyLpSnapshot = true;
  }
  if (lps.oppLp !== null) {
    tracker.oppLp = lps.oppLp;
    sawOppLpSnapshot = true;
  }

  for (const ev of events) {
    if (ev.type === 'DAMAGE_DEALT') {
      if (!sawMyLpSnapshot && ev.targetPlayerId === tracker.playerId) {
        tracker.myLp = Math.max(0, tracker.myLp - Math.round(ev.amount));
        tracker.minMyLp = Math.min(tracker.minMyLp, tracker.myLp);
      } else if (!sawOppLpSnapshot && ev.targetPlayerId !== tracker.playerId) {
        tracker.oppLp = Math.max(0, tracker.oppLp - Math.round(ev.amount));
      }
    } else if (ev.type === 'HEALED') {
      if (!sawMyLpSnapshot && ev.targetPlayerId === tracker.playerId) {
        tracker.myLp = Math.max(0, tracker.myLp + Math.round(ev.amount));
      } else if (!sawOppLpSnapshot && ev.targetPlayerId !== tracker.playerId) {
        tracker.oppLp = Math.max(0, tracker.oppLp + Math.round(ev.amount));
      }
    } else if (ev.type === 'MONSTER_SUMMONED' && ev.playerId === tracker.playerId) {
      if (tracker.countedSummonIds.includes(ev.instanceId)) continue;
      const defId = findCardDefinitionId(snapshot, ev.instanceId, new WeakSet<object>(), 0);
      if (!defId) continue;
      const frame = STARTER_CARDS[defId]?.monsterFrame;
      if (frame === 'FUSION') {
        tracker.summons.fusion += 1;
        tracker.countedSummonIds.push(ev.instanceId);
      } else if (frame === 'SYNCHRO') {
        tracker.summons.synchro += 1;
        tracker.countedSummonIds.push(ev.instanceId);
      } else if (frame === 'XYZ') {
        tracker.summons.xyz += 1;
        tracker.countedSummonIds.push(ev.instanceId);
      }
    }
  }
}

export function beginMatchTracking(input: {
  roomCode: string;
  playerId: string;
  opponentName: string;
  events: readonly GameEvent[];
  snapshot: PlayerSnapshot;
  deckId: DeckPreset;
  activeCustomDeck: CustomDeck | null;
}): void {
  const startEv = input.events.find((ev) => ev.type === 'MATCH_STARTED');
  const firstPlayerId = startEv && startEv.type === 'MATCH_STARTED' ? startEv.firstPlayerId : '';
  const requested = pendingRequestedMode;
  pendingRequestedMode = null;

  if (
    activeTracker &&
    !activeTracker.recorded &&
    activeTracker.roomCode === input.roomCode &&
    input.snapshot.turnNumber > 1
  ) {
    applyEventsToTracker(activeTracker, input.events, input.snapshot);
    saveTracker(activeTracker);
    return;
  }

  lastRewardSummary = null;
  emitReward();

  const now = Date.now();
  const deck = resolveDeckInfo(input.deckId, input.activeCustomDeck);
  const lps = readSnapshotLps(input.snapshot);
  const startMyLp = lps.myLp ?? DEFAULT_STARTING_LP;
  const startOppLp = lps.oppLp ?? DEFAULT_STARTING_LP;

  activeTracker = {
    matchId: `${input.roomCode}_${now}`,
    roomCode: input.roomCode,
    playerId: input.playerId,
    opponentName: input.opponentName || 'Đối thủ',
    mode: inferMatchMode(input.opponentName, requested),
    wentFirst: firstPlayerId === input.playerId,
    deckKey: deck.deckKey,
    deckName: deck.deckName,
    startedAt: now,
    myLp: startMyLp,
    oppLp: startOppLp,
    minMyLp: startMyLp,
    summons: { fusion: 0, synchro: 0, xyz: 0 },
    countedSummonIds: [],
    recorded: false,
  };

  applyEventsToTracker(activeTracker, input.events, input.snapshot);
  saveTracker(activeTracker);
}

export function ensureMatchTrackingOnReconnect(input: {
  roomCode: string;
  playerId: string;
  opponentName: string;
  snapshot: PlayerSnapshot;
  deckId: DeckPreset;
  activeCustomDeck: CustomDeck | null;
}): void {
  if (activeTracker && activeTracker.roomCode === input.roomCode && !activeTracker.recorded) {
    activeTracker.opponentName = input.opponentName || activeTracker.opponentName;
    const lps = readSnapshotLps(input.snapshot);
    if (lps.myLp !== null) {
      activeTracker.myLp = lps.myLp;
      activeTracker.minMyLp = Math.min(activeTracker.minMyLp, lps.myLp);
    }
    if (lps.oppLp !== null) {
      activeTracker.oppLp = lps.oppLp;
    }
    saveTracker(activeTracker);
    return;
  }

  const now = Date.now();
  const deck = resolveDeckInfo(input.deckId, input.activeCustomDeck);
  const lps = readSnapshotLps(input.snapshot);
  const myLp = lps.myLp ?? DEFAULT_STARTING_LP;
  const oppLp = lps.oppLp ?? DEFAULT_STARTING_LP;

  activeTracker = {
    matchId: `${input.roomCode}_${now}`,
    roomCode: input.roomCode,
    playerId: input.playerId,
    opponentName: input.opponentName || 'Đối thủ',
    mode: inferMatchMode(input.opponentName, null),
    wentFirst: false,
    deckKey: deck.deckKey,
    deckName: deck.deckName,
    startedAt: now,
    myLp,
    oppLp,
    minMyLp: myLp,
    summons: { fusion: 0, synchro: 0, xyz: 0 },
    countedSummonIds: [],
    recorded: false,
  };
  saveTracker(activeTracker);
}

export function trackMatchStateUpdate(input: {
  playerId: string;
  opponentName: string;
  events: readonly GameEvent[];
  snapshot: PlayerSnapshot;
}): MatchRecord | null {
  if (!activeTracker) return null;
  if (activeTracker.recorded) return null;
  if (!activeTracker.playerId && input.playerId) {
    activeTracker.playerId = input.playerId;
  }
  if (input.opponentName) {
    activeTracker.opponentName = input.opponentName;
  }

  applyEventsToTracker(activeTracker, input.events, input.snapshot);

  const endedEvent = input.events.find((ev) => ev.type === 'MATCH_ENDED');
  const winnerId =
    endedEvent && endedEvent.type === 'MATCH_ENDED'
      ? endedEvent.winnerId
      : input.snapshot.winnerId;

  if (!winnerId) {
    saveTracker(activeTracker);
    return null;
  }

  const reason = endedEvent && endedEvent.type === 'MATCH_ENDED' ? endedEvent.reason : '';
  const result: MatchResult =
    winnerId === 'DRAW' ? 'DRAW' : winnerId === activeTracker.playerId ? 'WIN' : 'LOSS';
  const playedAt = Date.now();

  activeTracker.recorded = true;
  const record = recordProfileMatch({
    id: activeTracker.matchId,
    playedAt,
    mode: activeTracker.mode,
    result,
    wentFirst: activeTracker.wentFirst,
    deckKey: activeTracker.deckKey,
    deckName: activeTracker.deckName,
    opponentName: activeTracker.opponentName,
    turns: Math.max(1, input.snapshot.turnNumber),
    myFinalLp: activeTracker.myLp,
    oppFinalLp: activeTracker.oppLp,
    minMyLp: activeTracker.minMyLp,
    reason,
    summons: { ...activeTracker.summons },
  });

  const rewardResult = grantMatchReward({
    matchId: record.id,
    mode: record.mode,
    result: record.result,
    playedAt: record.playedAt,
  });

  if (rewardResult.ok && rewardResult.transaction) {
    lastRewardSummary = {
      matchId: record.id,
      mode: record.mode,
      result: record.result,
      goldDelta: rewardResult.transaction.goldDelta,
      diamondDelta: rewardResult.transaction.diamondDelta,
      label: rewardResult.transaction.label,
      at: rewardResult.transaction.at,
    };
    emitReward();
  }

  saveTracker(null);
  return record;
}