import { castFx } from './fxQueue';
import { emitArenaVfx } from './vfx/vfxBus';
import { ATTACK_IMPACT_MS, clearCardMotion, playCardMotion } from './vfx/cardMotion';
import { stopResultMusic } from './vfx/bgm';
import { playSfx } from './vfx/sfx';
import { clearSfxTimers } from './vfx/sfx';
import { create } from 'zustand';
import { STARTER_CARDS } from '@card-game/game-core';
import type { GameEvent, PlayerSnapshot } from '@card-game/game-core';
import type {
  BotDeckChoice,
  ClientCommand,
  ClientMessage,
  CustomDeckPayload,
  DeckPreset,
  ServerMessage,
} from '@card-game/protocol';
import {
  MAX_CUSTOM_DECKS,
  isPlayableCustomDeck,
  readActiveCustomDeckId,
  readCustomDecks,
  saveActiveCustomDeckId,
  saveCustomDecks,
  toCustomDeckPayload,
} from './home/customDecks';
import type { CustomDeck } from './home/customDecks';
import { getEconomySnapshot } from './home/economyStore';
import {
  beginMatchTracking,
  ensureMatchTrackingOnReconnect,
  markPendingMatchMode,
  trackMatchStateUpdate,
} from './home/matchTracker';

type ConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED';
type LobbyPhase = 'LOBBY' | 'QUEUED' | 'WAITING_ROOM' | 'IN_MATCH';

interface StoredSession {
  roomCode: string;
  playerId: string;
  reconnectToken: string;
  opponentName: string;
}

export interface LogEntry {
  id: number;
  text: string;
}

interface GameStore {
  connection: ConnectionStatus;
  phase: LobbyPhase;
  playerName: string;
  deckId: DeckPreset;
  customDecks: CustomDeck[];
  activeCustomDeckId: string | null;
  roomCode: string | null;
  playerId: string | null;
  opponentName: string;
  opponentConnected: boolean;
  opponentGraceMs: number | null;
  turnDeadline: number | null;
  snapshot: PlayerSnapshot | null;
  logs: LogEntry[];
  errorMessage: string | null;
  openingDrawDone: boolean;
  openingDrawSeq: number;
  markOpeningDrawDone: () => void;
  setPlayerName: (name: string) => void;
  setDeckId: (deckId: DeckPreset) => void;
  setActiveCustomDeck: (id: string | null) => void;
  saveCustomDeck: (deck: CustomDeck, equip?: boolean) => boolean;
  deleteCustomDeck: (id: string) => void;
  reloadCustomDecks: () => void;
  clearError: () => void;
  connect: () => void;
  joinQueue: () => void;
  leaveQueue: () => void;
  startBot: (botDeckId?: BotDeckChoice) => void;
  createRoom: () => void;
  joinRoom: (code: string) => void;
  sendCommand: (command: ClientCommand) => void;
  resetToLobby: () => void;
}

const SESSION_KEY = 'yugi_h5_session_v1';
const NAME_KEY = 'yugi_h5_name_v1';
const DECK_KEY = 'yugi_h5_deck_v1';

let activeSocket: WebSocket | null = null;
let manualClose = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;
let logSeq = 0;
const vfxDelayTimers = new Set<ReturnType<typeof setTimeout>>();
let busyUntil = 0;

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function resolveWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.hostname}:3001/ws`;
}

function readPlayerName(): string {
  try {
    return sessionStorage.getItem(NAME_KEY) || `Duelist-${Math.floor(100 + Math.random() * 899)}`;
  } catch {
    return 'Duelist';
  }
}

function savePlayerName(name: string): void {
  try {
    sessionStorage.setItem(NAME_KEY, name);
  } catch {
    return;
  }
}

function readDeckId(): DeckPreset {
  try {
    const saved = sessionStorage.getItem(DECK_KEY);
    if (saved === 'AGGRO' || saved === 'CONTROL' || saved === 'DEFAULT') return saved;
    return 'DEFAULT';
  } catch {
    return 'DEFAULT';
  }
}

function saveDeckId(deckId: DeckPreset): void {
  try {
    sessionStorage.setItem(DECK_KEY, deckId);
  } catch {
    return;
  }
}

function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.reconnectToken === 'string'
    ) {
      return {
        roomCode: parsed.roomCode,
        playerId: parsed.playerId,
        reconnectToken: parsed.reconnectToken,
        opponentName: typeof parsed.opponentName === 'string' ? parsed.opponentName : 'Opponent',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    return;
  }
}

function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    return;
  }
}

function formatEvent(ev: GameEvent, myId: string, opponentName: string): string {
  const actor = (id: string) => (id === myId ? 'Bạn' : opponentName);
  switch (ev.type) {
    case 'ATTACK_DECLARED':
      return '';
    case 'MATCH_STARTED':
      return `Trận bắt đầu — ${actor(ev.firstPlayerId)} đi trước`;
    case 'CARD_DRAWN':
      return ev.playerId === myId ? 'Bạn rút 1 lá' : `${opponentName} rút 1 lá`;
    case 'MONSTER_SUMMONED':
      if (ev.zone === 'EMZ') return `${actor(ev.playerId)} triệu hồi vào EMZ-${ev.slotIndex + 1} (${ev.position})`;
      if (ev.faceDown) return `${actor(ev.playerId)} úp 1 quái ở ô ${ev.slotIndex + 1}`;
      return `${actor(ev.playerId)} triệu hồi ô ${ev.slotIndex + 1} (${ev.position})`;
    case 'EFFECT_ACTIVATED':
      return `${actor(ev.playerId)} kích hoạt hiệu ứng ${STARTER_CARDS[ev.definitionId]?.name ?? ev.definitionId}`;
    case 'MONSTER_FLIPPED':
      return `${actor(ev.playerId)} lật ngửa 1 quái`;
    case 'POSITION_CHANGED':
      return `${actor(ev.playerId)} đổi thế quái sang ${ev.position}`;
    case 'CARD_SET':
      return ev.zone === 'FIELD'
        ? `${actor(ev.playerId)} úp 1 lá Sân`
        : `${actor(ev.playerId)} úp 1 Bẫy ô ${ev.slotIndex + 1}`;
    case 'SPELL_CAST':
      return `${actor(ev.playerId)} kích hoạt ${STARTER_CARDS[ev.definitionId]?.name ?? ev.definitionId}`;
    case 'TRAP_TRIGGERED':
      return `${actor(ev.playerId)} kích hoạt bẫy ${STARTER_CARDS[ev.definitionId]?.name ?? ev.definitionId}`;
    case 'CARD_DESTROYED':
      return `1 lá vào mộ (${actor(ev.ownerId)})`;
    case 'DAMAGE_DEALT':
      return `${actor(ev.targetPlayerId)} mất ${ev.amount} LP (${ev.source === 'BATTLE' ? 'giao tranh' : 'hiệu ứng'})`;
    case 'HEALED':
      return `${actor(ev.targetPlayerId)} hồi ${ev.amount} LP`;
    case 'TURN_CHANGED':
      return `Lượt ${ev.turnNumber}: ${actor(ev.nextPlayerId)}`;
    case 'MATCH_ENDED':
      return `Kết thúc (${ev.reason}): ${actor(ev.winnerId)} thắng`;
  }
}

function sendRaw(msg: ClientMessage): void {
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
    activeSocket.send(JSON.stringify(msg));
  }
}

export const useGameStore = create<GameStore>((set, get) => {
  const showError = (text: string) => {
    if (errorTimer) clearTimeout(errorTimer);
    set({ errorMessage: text });
    errorTimer = setTimeout(() => {
      set({ errorMessage: null });
    }, 3500);
  };

  const openSocket = () => {
    if (
      activeSocket &&
      (activeSocket.readyState === WebSocket.OPEN || activeSocket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    manualClose = false;
    set({ connection: 'CONNECTING' });
    const ws = new WebSocket(resolveWsUrl());
    activeSocket = ws;

    ws.onopen = () => {
      if (activeSocket !== ws) return;
      set({ connection: 'CONNECTED' });
      const stored = readSession();
      if (stored) {
        sendRaw({
          type: 'RECONNECT',
          roomCode: stored.roomCode,
          playerId: stored.playerId,
          reconnectToken: stored.reconnectToken,
        });
      }
    };

    ws.onmessage = (event) => {
      if (activeSocket !== ws) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'QUEUED') {
        set({ phase: 'QUEUED' });
      } else if (msg.type === 'QUEUE_LEFT') {
        set({ phase: 'LOBBY' });
      } else if (msg.type === 'ROOM_CREATED') {
        saveSession({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          reconnectToken: msg.reconnectToken,
          opponentName: 'Opponent',
        });
        set({
          phase: 'WAITING_ROOM',
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          errorMessage: null,
        });
      } else if (msg.type === 'MATCH_STARTED') {
        const prevPhase = get().phase;
        stopResultMusic();
        clearCardMotion();
        if (prevPhase !== 'IN_MATCH') {
          playSfx('playerEnter');
        }
        saveSession({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          reconnectToken: msg.reconnectToken,
          opponentName: msg.opponentName,
        });
        const newLogs = msg.events.map((ev) => {
          logSeq += 1;
          return { id: logSeq, text: formatEvent(ev, msg.playerId, msg.opponentName) };
        });
        set({
          phase: 'IN_MATCH',
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          opponentName: msg.opponentName,
          opponentConnected: true,
          opponentGraceMs: null,
          turnDeadline: msg.turnDeadline,
          snapshot: msg.snapshot,
          logs: newLogs.reverse(),
          errorMessage: null,
          openingDrawDone: isReducedMotion(),
          openingDrawSeq: get().openingDrawSeq + 1,
        });
        const startState = get();
        beginMatchTracking({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          opponentName: msg.opponentName,
          events: msg.events,
          snapshot: msg.snapshot,
          deckId: startState.deckId,
          activeCustomDeck: startState.activeCustomDeckId
            ? startState.customDecks.find((d) => d.id === startState.activeCustomDeckId) ?? null
            : null,
        });
      } else if (msg.type === 'RECONNECTED') {
        const stored = readSession();
        if (stored) {
          saveSession({ ...stored, opponentName: msg.opponentName });
        }
        logSeq += 1;
        set({
          phase: 'IN_MATCH',
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          opponentName: msg.opponentName,
          opponentConnected: true,
          opponentGraceMs: null,
          turnDeadline: msg.turnDeadline,
          snapshot: msg.snapshot,
          logs: [{ id: logSeq, text: 'Đã khôi phục kết nối vào trận đấu' }],
          errorMessage: null,
          openingDrawDone: true,
        });
        const reState = get();
        ensureMatchTrackingOnReconnect({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          opponentName: msg.opponentName,
          snapshot: msg.snapshot,
          deckId: reState.deckId,
          activeCustomDeck: reState.activeCustomDeckId
            ? reState.customDecks.find((d) => d.id === reState.activeCustomDeckId) ?? null
            : null,
        });
      } else if (msg.type === 'STATE_UPDATE') {
        const current = get();
        const myId = current.playerId ?? msg.snapshot.self.id;
        const hasTurnChanged = msg.events.some((ev) => ev.type === 'TURN_CHANGED');
        if (
          current.snapshot &&
          !msg.snapshot.winnerId &&
          !hasTurnChanged &&
          current.snapshot.turnNumber === msg.snapshot.turnNumber &&
          current.snapshot.phase !== msg.snapshot.phase
        ) {
          playSfx('phaseChange');
        }
        const apply = () => {
          const current = get();
          const hasAttack = playCardMotion(msg.events, myId, msg.snapshot);
          if (hasAttack) {
            const delayedEvents = msg.events;
            const delayedSnapshot = msg.snapshot;
            const timerId = setTimeout(() => {
              vfxDelayTimers.delete(timerId);
              emitArenaVfx(delayedEvents, myId, delayedSnapshot, { skipAttackSfx: true });
            }, ATTACK_IMPACT_MS);
            vfxDelayTimers.add(timerId);
          } else {
            emitArenaVfx(msg.events, myId, msg.snapshot);
          }
          const added = msg.events.map((ev) => {
            logSeq += 1;
            return { id: logSeq, text: formatEvent(ev, myId, current.opponentName) };
          }).filter((entry) => entry.text.length > 0);
          set({
            turnDeadline: msg.turnDeadline,
            snapshot: msg.snapshot,
            logs: [...added.reverse(), ...current.logs].slice(0, 60),
          });
          trackMatchStateUpdate({
            playerId: myId,
            opponentName: current.opponentName,
            events: msg.events,
            snapshot: msg.snapshot,
          });
        };
        const now = performance.now();
        const start = Math.max(now, busyUntil);
        busyUntil = start + castFx(msg.events, myId, start - now);
        if (busyUntil <= now) {
          apply();
        } else {
          const holdId = setTimeout(() => {
            vfxDelayTimers.delete(holdId);
            apply();
          }, busyUntil - now);
          vfxDelayTimers.add(holdId);
        }
      } else if (msg.type === 'OPPONENT_CONNECTION') {
        set({
          opponentConnected: msg.connected,
          opponentGraceMs: msg.connected ? null : msg.graceMs ?? 60000,
        });
      } else if (msg.type === 'ERROR') {
        if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'INVALID_TOKEN') {
          if (get().phase === 'LOBBY') {
            clearSession();
          }
        }
        showError(msg.message);
      }
    };

    ws.onclose = () => {
      if (activeSocket !== ws) return;
      activeSocket = null;
      set({ connection: 'DISCONNECTED' });
      if (!manualClose) {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          openSocket();
        }, 2000);
      }
    };
  };

  const initialCustomDecks = readCustomDecks();
  const rawActiveCustomId = readActiveCustomDeckId();
  const initialActiveCustomId =
    rawActiveCustomId &&
    initialCustomDecks.some((d) => d.id === rawActiveCustomId && isPlayableCustomDeck(d))
      ? rawActiveCustomId
      : null;
  if (rawActiveCustomId && !initialActiveCustomId) {
    saveActiveCustomDeckId(null);
  }

  const buildDeckArgs = (): { deckId: DeckPreset; customDeck?: CustomDeckPayload } => {
    const state = get();
    if (state.activeCustomDeckId) {
      const found = state.customDecks.find((d) => d.id === state.activeCustomDeckId);
      if (found && isPlayableCustomDeck(found)) {
        return { deckId: state.deckId, customDeck: toCustomDeckPayload(found) };
      }
    }
    return { deckId: state.deckId };
  };

  return {
    connection: 'DISCONNECTED',
    phase: 'LOBBY',
    playerName: readPlayerName(),
    deckId: readDeckId(),
    customDecks: initialCustomDecks,
    activeCustomDeckId: initialActiveCustomId,
    roomCode: null,
    playerId: null,
    opponentName: 'Opponent',
    opponentConnected: true,
    opponentGraceMs: null,
    turnDeadline: null,
    snapshot: null,
    logs: [],
    errorMessage: null,
    openingDrawDone: true,
    openingDrawSeq: 0,

    markOpeningDrawDone: () => set({ openingDrawDone: true }),

    setPlayerName: (name) => {
      savePlayerName(name);
      set({ playerName: name });
    },

    setDeckId: (deckId) => {
      saveDeckId(deckId);
      saveActiveCustomDeckId(null);
      set({ deckId, activeCustomDeckId: null });
    },

    setActiveCustomDeck: (id) => {
      if (!id) {
        saveActiveCustomDeckId(null);
        set({ activeCustomDeckId: null });
        return;
      }
      const found = get().customDecks.find((d) => d.id === id);
      if (!found || !isPlayableCustomDeck(found)) {
        showError('Bộ bài chưa hợp lệ để trang bị');
        return;
      }
      saveActiveCustomDeckId(id);
      set({ activeCustomDeckId: id });
    },

    saveCustomDeck: (deck, equip = false) => {
      if (!isPlayableCustomDeck(deck)) {
        showError('Bộ bài chưa hợp lệ');
        return false;
      }
      const current = get().customDecks;
      const idx = current.findIndex((d) => d.id === deck.id);
      const deckCap = MAX_CUSTOM_DECKS + getEconomySnapshot().bonusDeckSlots;
      if (idx < 0 && current.length >= deckCap) {
        showError(`Đã đạt giới hạn ${deckCap} bộ tự ghép`);
        return false;
      }
      const next =
        idx >= 0
          ? current.map((d) => (d.id === deck.id ? deck : d))
          : [...current, deck];
      saveCustomDecks(next);
      if (equip) {
        saveActiveCustomDeckId(deck.id);
        set({ customDecks: next, activeCustomDeckId: deck.id });
      } else {
        set({ customDecks: next });
      }
      return true;
    },

    deleteCustomDeck: (id) => {
      const next = get().customDecks.filter((d) => d.id !== id);
      saveCustomDecks(next);
      if (get().activeCustomDeckId === id) {
        saveActiveCustomDeckId(null);
        set({ customDecks: next, activeCustomDeckId: null });
      } else {
        set({ customDecks: next });
      }
    },

    reloadCustomDecks: () => {
      const next = readCustomDecks();
      const activeId = get().activeCustomDeckId;
      const stillValid =
        activeId && next.some((d) => d.id === activeId && isPlayableCustomDeck(d))
          ? activeId
          : null;
      if (activeId && !stillValid) {
        saveActiveCustomDeckId(null);
      }
      set({ customDecks: next, activeCustomDeckId: stillValid });
    },

    clearError: () => set({ errorMessage: null }),

    connect: () => openSocket(),

    joinQueue: () => {
      markPendingMatchMode('pvp');
      const name = get().playerName.trim() || 'Duelist';
      sendRaw({ type: 'JOIN_QUEUE', playerName: name, ...buildDeckArgs() });
    },

    leaveQueue: () => {
      sendRaw({ type: 'LEAVE_QUEUE' });
    },

    startBot: (botDeckId = 'RANDOM') => {
      markPendingMatchMode('bot');
      const name = get().playerName.trim() || 'Duelist';
      sendRaw({ type: 'START_BOT', playerName: name, ...buildDeckArgs(), botDeckId });
    },

    createRoom: () => {
      markPendingMatchMode('pvp');
      const name = get().playerName.trim() || 'Duelist';
      sendRaw({ type: 'CREATE_ROOM', playerName: name, ...buildDeckArgs() });
    },

    joinRoom: (code) => {
      markPendingMatchMode('pvp');
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) {
        showError('Nhập mã phòng trước khi vào');
        return;
      }
      const name = get().playerName.trim() || 'Duelist';
      sendRaw({ type: 'JOIN_ROOM', roomCode: trimmed, playerName: name, ...buildDeckArgs() });
    },

    sendCommand: (command) => {
      sendRaw({ type: 'COMMAND', command });
    },

    resetToLobby: () => {
      vfxDelayTimers.forEach((id) => clearTimeout(id));
      vfxDelayTimers.clear();
      busyUntil = 0;
      clearSfxTimers();
      stopResultMusic();
      clearCardMotion();
      clearSession();
      manualClose = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (activeSocket) {
        const old = activeSocket;
        activeSocket = null;
        old.close();
      }
      set({
        phase: 'LOBBY',
        roomCode: null,
        playerId: null,
        opponentName: 'Opponent',
        opponentConnected: true,
        opponentGraceMs: null,
        turnDeadline: null,
        snapshot: null,
        logs: [],
        errorMessage: null,
        openingDrawDone: true,
      });
      openSocket();
    },
  };
});
