import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  AGGRO_DECK_IDS,
  AGGRO_EXTRA_DECK_IDS,
  CONTROL_DECK_IDS,
  CONTROL_EXTRA_DECK_IDS,
  DEFAULT_DECK_IDS,
  DEFAULT_EXTRA_DECK_IDS,
  createMatchState,
  chooseBotCommand,
  dispatchCommand,
  sanitizeEventForPlayer,
  sanitizeStateForPlayer,
  validateDeckLists,
} from '@card-game/game-core';
import type { GameEvent, GameState } from '@card-game/game-core';
import { toGameCommand } from '@card-game/protocol';
import type {
  BotDeckChoice,
  ClientCommand,
  ClientMessage,
  CustomDeckPayload,
  DeckPreset,
  ServerMessage,
} from '@card-game/protocol';

const TURN_MS = 45_000;
const GRACE_MS = 60_000;
const CLEANUP_MS = 120_000;
const BOT_WAIT_MS = 15_000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DECK_PRESETS: Record<DeckPreset, { deckIds: string[]; extraDeckIds: string[] }> = {
  DEFAULT: { deckIds: DEFAULT_DECK_IDS, extraDeckIds: DEFAULT_EXTRA_DECK_IDS },
  AGGRO: { deckIds: AGGRO_DECK_IDS, extraDeckIds: AGGRO_EXTRA_DECK_IDS },
  CONTROL: { deckIds: CONTROL_DECK_IDS, extraDeckIds: CONTROL_EXTRA_DECK_IDS },
};

const BOT_DECK_PRESETS: readonly DeckPreset[] = ['DEFAULT', 'AGGRO', 'CONTROL'];

interface ResolvedDeck {
  deckId: DeckPreset;
  deckIds: string[];
  extraDeckIds: string[];
}

type TimerHandle = ReturnType<typeof setTimeout>;

interface Seat {
  playerId: string;
  name: string;
  deckId: DeckPreset;
  deckIds: string[];
  extraDeckIds: string[];
  reconnectToken: string;
  ws: WebSocket | null;
  disconnectTimer: TimerHandle | null;
  isBot?: boolean;
}

interface Room {
  roomCode: string;
  seats: Seat[];
  state: GameState | null;
  turnDeadline: number | null;
  turnTimer: TimerHandle | null;
  cleanupTimer: TimerHandle | null;
  botTimer?: TimerHandle | null;
}

interface Session {
  roomCode: string;
  playerId: string;
}

interface QueueEntry {
  botTimer: TimerHandle;
  ws: WebSocket;
  playerName: string;
  deckId: DeckPreset;
  deckIds: string[];
  extraDeckIds: string[];
}

function tokensMatch(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly socketToSession = new Map<WebSocket, Session>();
  private waitingQueue: QueueEntry[] = [];

  getStats(): { activeRooms: number; waitingPlayers: number } {
    return {
      activeRooms: this.rooms.size,
      waitingPlayers: this.waitingQueue.filter((e) => e.ws.readyState === e.ws.OPEN).length,
    };
  }

  send(ws: WebSocket | null, payload: ServerMessage): void {
    if (ws && ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  handleMessage(ws: WebSocket, msg: ClientMessage): void {
    switch (msg.type) {
      case 'PING':
        this.send(ws, { type: 'PONG', serverTime: Date.now() });
        return;
      case 'JOIN_QUEUE':
        this.handleJoinQueue(ws, msg.playerName ?? 'Duelist', msg.deckId ?? 'DEFAULT', msg.customDeck);
        return;
      case 'LEAVE_QUEUE':
        this.removeFromQueue(ws);
        this.send(ws, { type: 'QUEUE_LEFT' });
        return;
      case 'START_BOT':
        this.handleStartBot(
          ws,
          msg.playerName ?? 'Duelist',
          msg.deckId ?? 'DEFAULT',
          msg.customDeck,
          msg.botDeckId ?? 'RANDOM'
        );
        return;
      case 'CREATE_ROOM':
        this.handleCreateRoom(ws, msg.playerName ?? 'Duelist', msg.deckId ?? 'DEFAULT', msg.customDeck);
        return;
      case 'JOIN_ROOM':
        this.handleJoinRoom(
          ws,
          msg.roomCode.toUpperCase(),
          msg.playerName ?? 'Duelist',
          msg.deckId ?? 'DEFAULT',
          msg.customDeck
        );
        return;
      case 'RECONNECT':
        this.handleReconnect(ws, msg.roomCode.toUpperCase(), msg.playerId, msg.reconnectToken);
        return;
      case 'COMMAND':
        this.handleCommand(ws, msg.command);
        return;
    }
  }

  handleDisconnect(ws: WebSocket): void {
    this.removeFromQueue(ws);
    const session = this.socketToSession.get(ws);
    if (!session) return;
    this.socketToSession.delete(ws);

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const seat = room.seats.find((s) => s.playerId === session.playerId);
    if (!seat || seat.ws !== ws) return;
    seat.ws = null;

    if (!room.state) {
      this.destroyRoom(room);
      return;
    }

    if (room.state.winnerId) {
      if (room.seats.every((s) => s.ws === null)) {
        this.destroyRoom(room);
      }
      return;
    }

    const opp = room.seats.find((s) => s.playerId !== seat.playerId);
    if (opp) {
      this.send(opp.ws, { type: 'OPPONENT_CONNECTION', connected: false, graceMs: GRACE_MS });
    }

    if (seat.disconnectTimer) clearTimeout(seat.disconnectTimer);
    seat.disconnectTimer = setTimeout(() => {
      if (!room.state || room.state.winnerId || seat.ws !== null) return;
      const winner = room.seats.find((s) => s.playerId !== seat.playerId);
      if (!winner) return;
      room.state.winnerId = winner.playerId;
      room.state.winReason = 'DISCONNECT';
      this.clearTurnTimer(room);
      this.clearDisconnectTimers(room);
      this.clearBotTimer(room);
      const events: GameEvent[] = [
        { type: 'MATCH_ENDED', winnerId: winner.playerId, reason: 'DISCONNECT' },
      ];
      this.broadcastState(room, events);
      this.scheduleCleanup(room);
    }, GRACE_MS);
  }

  private removeFromQueue(ws: WebSocket): void {
    this.waitingQueue = this.waitingQueue.filter((e) => {
      const keep = e.ws !== ws && e.ws.readyState === e.ws.OPEN;
      if (!keep) clearTimeout(e.botTimer);
      return keep;
    });
  }

  private allocateRoomCode(): string {
    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }
    return code;
  }

  private resolveDeck(
    ws: WebSocket,
    deckId: DeckPreset,
    customDeck?: CustomDeckPayload
  ): ResolvedDeck | null {
    if (!customDeck) {
      const preset = DECK_PRESETS[deckId];
      return { deckId, deckIds: preset.deckIds, extraDeckIds: preset.extraDeckIds };
    }
    const validation = validateDeckLists({
      name: customDeck.name,
      mainIds: customDeck.mainIds,
      extraIds: customDeck.extraIds,
    });
    if (!validation.ok) {
      this.send(ws, {
        type: 'ERROR',
        code: 'INVALID_DECK',
        message: validation.errors[0] ?? 'Invalid custom deck',
      });
      return null;
    }
    return {
      deckId,
      deckIds: [...customDeck.mainIds],
      extraDeckIds: [...customDeck.extraIds],
    };
  }

  private handleJoinQueue(
    ws: WebSocket,
    playerName: string,
    deckId: DeckPreset,
    customDeck?: CustomDeckPayload
  ): void {
    if (this.socketToSession.has(ws)) {
      this.send(ws, { type: 'ERROR', code: 'ALREADY_IN_ROOM', message: 'You are already in a room' });
      return;
    }
    const resolved = this.resolveDeck(ws, deckId, customDeck);
    if (!resolved) return;
    this.removeFromQueue(ws);

    while (this.waitingQueue.length > 0) {
      const candidate = this.waitingQueue.shift()!;
      clearTimeout(candidate.botTimer);
      if (candidate.ws === ws || candidate.ws.readyState !== candidate.ws.OPEN) {
        continue;
      }
      const roomCode = this.allocateRoomCode();
      const seat1: Seat = {
        playerId: 'p1',
        name: candidate.playerName,
        deckId: candidate.deckId,
        deckIds: candidate.deckIds,
        extraDeckIds: candidate.extraDeckIds,
        reconnectToken: randomBytes(24).toString('hex'),
        ws: candidate.ws,
        disconnectTimer: null,
      };
      const seat2: Seat = {
        playerId: 'p2',
        name: playerName,
        deckId: resolved.deckId,
        deckIds: resolved.deckIds,
        extraDeckIds: resolved.extraDeckIds,
        reconnectToken: randomBytes(24).toString('hex'),
        ws,
        disconnectTimer: null,
      };
      const room: Room = {
        roomCode,
        seats: [seat1, seat2],
        state: null,
        turnDeadline: null,
        turnTimer: null,
        cleanupTimer: null,
      };
      this.rooms.set(roomCode, room);
      this.socketToSession.set(candidate.ws, { roomCode, playerId: seat1.playerId });
      this.socketToSession.set(ws, { roomCode, playerId: seat2.playerId });
      this.startMatch(room);
      return;
    }

    const botTimer = setTimeout(() => this.startBotMatch(ws, playerName, resolved), BOT_WAIT_MS);
    this.waitingQueue.push({
      ws,
      playerName,
      deckId: resolved.deckId,
      deckIds: resolved.deckIds,
      extraDeckIds: resolved.extraDeckIds,
      botTimer,
    });
    this.send(ws, { type: 'QUEUED' });
  }

  private handleCreateRoom(
    ws: WebSocket,
    playerName: string,
    deckId: DeckPreset,
    customDeck?: CustomDeckPayload
  ): void {
    if (this.socketToSession.has(ws)) {
      this.send(ws, { type: 'ERROR', code: 'ALREADY_IN_ROOM', message: 'You are already in a room' });
      return;
    }
    const resolved = this.resolveDeck(ws, deckId, customDeck);
    if (!resolved) return;
    this.removeFromQueue(ws);

    const roomCode = this.allocateRoomCode();
    const seat: Seat = {
      playerId: 'p1',
      name: playerName,
      deckId: resolved.deckId,
      deckIds: resolved.deckIds,
      extraDeckIds: resolved.extraDeckIds,
      reconnectToken: randomBytes(24).toString('hex'),
      ws,
      disconnectTimer: null,
    };
    const room: Room = {
      roomCode,
      seats: [seat],
      state: null,
      turnDeadline: null,
      turnTimer: null,
      cleanupTimer: null,
    };
    this.rooms.set(roomCode, room);
    this.socketToSession.set(ws, { roomCode, playerId: seat.playerId });
    this.send(ws, {
      type: 'ROOM_CREATED',
      roomCode,
      playerId: seat.playerId,
      reconnectToken: seat.reconnectToken,
    });
  }

  private handleJoinRoom(
    ws: WebSocket,
    roomCode: string,
    playerName: string,
    deckId: DeckPreset,
    customDeck?: CustomDeckPayload
  ): void {
    if (this.socketToSession.has(ws)) {
      this.send(ws, { type: 'ERROR', code: 'ALREADY_IN_ROOM', message: 'You are already in a room' });
      return;
    }
    const room = this.rooms.get(roomCode);
    if (!room) {
      this.send(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'Room not found' });
      return;
    }
    if (room.state !== null || room.seats.length !== 1) {
      this.send(ws, { type: 'ERROR', code: 'ROOM_FULL', message: 'Room is already full' });
      return;
    }
    const resolved = this.resolveDeck(ws, deckId, customDeck);
    if (!resolved) return;
    this.removeFromQueue(ws);

    const seat: Seat = {
      playerId: 'p2',
      name: playerName,
      deckId: resolved.deckId,
      deckIds: resolved.deckIds,
      extraDeckIds: resolved.extraDeckIds,
      reconnectToken: randomBytes(24).toString('hex'),
      ws,
      disconnectTimer: null,
    };
    room.seats.push(seat);
    this.socketToSession.set(ws, { roomCode, playerId: seat.playerId });
    this.startMatch(room);
  }

  private handleReconnect(ws: WebSocket, roomCode: string, playerId: string, token: string): void {
    if (this.socketToSession.has(ws)) {
      this.send(ws, { type: 'ERROR', code: 'ALREADY_IN_ROOM', message: 'You are already in a room' });
      return;
    }
    const room = this.rooms.get(roomCode);
    if (!room || !room.state) {
      this.send(ws, { type: 'ERROR', code: 'ROOM_NOT_FOUND', message: 'Match not found' });
      return;
    }
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat || !tokensMatch(seat.reconnectToken, token)) {
      this.send(ws, { type: 'ERROR', code: 'INVALID_TOKEN', message: 'Invalid reconnect token' });
      return;
    }
    this.removeFromQueue(ws);

    if (seat.disconnectTimer) {
      clearTimeout(seat.disconnectTimer);
      seat.disconnectTimer = null;
    }
    if (seat.ws && seat.ws !== ws) {
      this.socketToSession.delete(seat.ws);
      seat.ws.close();
    }
    seat.ws = ws;
    this.socketToSession.set(ws, { roomCode, playerId: seat.playerId });

    const opp = room.seats.find((s) => s.playerId !== seat.playerId);
    this.send(ws, {
      type: 'RECONNECTED',
      roomCode,
      playerId: seat.playerId,
      opponentName: opp?.name ?? 'Opponent',
      turnDeadline: room.turnDeadline,
      snapshot: sanitizeStateForPlayer(room.state, seat.playerId),
    });
    if (opp) {
      this.send(opp.ws, { type: 'OPPONENT_CONNECTION', connected: true });
    }
  }

  private handleCommand(ws: WebSocket, command: ClientCommand): void {
    const session = this.socketToSession.get(ws);
    if (!session) {
      this.send(ws, { type: 'ERROR', code: 'NOT_IN_ROOM', message: 'You are not in an active match' });
      return;
    }
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.state) {
      this.send(ws, { type: 'ERROR', code: 'MATCH_NOT_STARTED', message: 'Match has not started' });
      return;
    }
    if (room.state.winnerId) {
      this.send(ws, { type: 'ERROR', code: 'MATCH_ENDED', message: 'Match has already ended' });
      return;
    }

    const fullCommand = toGameCommand(session.playerId, command);
    try {
      this.applyCommand(room, fullCommand);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid action';
      this.send(ws, { type: 'ERROR', code: 'INVALID_ACTION', message });
    }
  }

  private pickBotDeck(choice: BotDeckChoice): ResolvedDeck {
    const deckId =
      choice === 'RANDOM'
        ? BOT_DECK_PRESETS[randomInt(0, BOT_DECK_PRESETS.length)]
        : choice;
    const preset = DECK_PRESETS[deckId];
    return {
      deckId,
      deckIds: preset.deckIds,
      extraDeckIds: preset.extraDeckIds,
    };
  }

  private handleStartBot(
    ws: WebSocket,
    playerName: string,
    deckId: DeckPreset,
    customDeck: CustomDeckPayload | undefined,
    botDeckId: BotDeckChoice
  ): void {
    if (this.socketToSession.has(ws)) {
      this.send(ws, { type: 'ERROR', code: 'ALREADY_IN_ROOM', message: 'You are already in a room' });
      return;
    }
    const resolved = this.resolveDeck(ws, deckId, customDeck);
    if (!resolved) return;
    this.startBotMatch(ws, playerName, resolved, botDeckId);
  }

  private startBotMatch(
    ws: WebSocket,
    playerName: string,
    playerDeck: ResolvedDeck,
    botDeckId: BotDeckChoice = 'DEFAULT'
  ): void {
    this.removeFromQueue(ws);
    if (ws.readyState !== ws.OPEN || this.socketToSession.has(ws)) return;
    const roomCode = this.allocateRoomCode();
    const makeSeat = (
      playerId: string,
      name: string,
      deck: ResolvedDeck,
      sock: WebSocket | null
    ): Seat => ({
      playerId,
      name,
      deckId: deck.deckId,
      deckIds: deck.deckIds,
      extraDeckIds: deck.extraDeckIds,
      reconnectToken: randomBytes(24).toString('hex'),
      ws: sock,
      disconnectTimer: null,
    });
    const botDeck = this.pickBotDeck(botDeckId);
    const room: Room = {
      roomCode,
      seats: [
        makeSeat('p1', playerName, playerDeck, ws),
        { ...makeSeat('p2', 'Bot (AI)', botDeck, null), isBot: true },
      ],
      state: null,
      turnDeadline: null,
      turnTimer: null,
      cleanupTimer: null,
    };
    this.rooms.set(roomCode, room);
    this.socketToSession.set(ws, { roomCode, playerId: 'p1' });
    this.startMatch(room);
  }

  private scheduleBot(room: Room): void {
    const bot = room.seats.find((s) => s.isBot);
    if (!bot || room.botTimer) return;
    if (!room.state || room.state.winnerId || room.state.activePlayerId !== bot.playerId) return;

    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!room.state || room.state.winnerId || room.state.activePlayerId !== bot.playerId) return;
      try {
        this.applyCommand(room, chooseBotCommand(room.state, bot.playerId));
      } catch (err) {
        console.error('Bot error:', err);
        try {
          this.applyCommand(room, { type: 'END_TURN', playerId: bot.playerId });
        } catch (fallback) {
          console.error('Bot fallback error:', fallback);
        }
      }
    }, randomInt(800, 1500));
  }

  private applyCommand(room: Room, command: Parameters<typeof dispatchCommand>[1]): void {
    const result = dispatchCommand(room.state!, command);
    room.state = result.state;
    if (result.state.winnerId) {
      this.clearTurnTimer(room);
      this.clearDisconnectTimers(room);
      this.clearBotTimer(room);
      this.scheduleCleanup(room);
    } else if (command.type === 'END_TURN') {
      this.resetTurnTimer(room);
    }
    this.broadcastState(room, result.events);
  }

  private startMatch(room: Room): void {
    const seed = randomInt(1, 2_147_483_647);
    const p1 = room.seats[0];
    const p2 = room.seats[1];
    const { state, events } = createMatchState({
      matchId: `${room.roomCode}_${Date.now()}`,
      seed,
      p1Id: p1.playerId,
      p1DeckIds: p1.deckIds,
      p1ExtraDeckIds: p1.extraDeckIds,
      p2Id: p2.playerId,
      p2DeckIds: p2.deckIds,
      p2ExtraDeckIds: p2.extraDeckIds,
    });
    room.state = state;
    this.resetTurnTimer(room);

    for (let i = 0; i < room.seats.length; i += 1) {
      const seat = room.seats[i];
      const opp = room.seats[i === 0 ? 1 : 0];
      this.send(seat.ws, {
        type: 'MATCH_STARTED',
        roomCode: room.roomCode,
        playerId: seat.playerId,
        reconnectToken: seat.reconnectToken,
        opponentName: opp.name,
        turnDeadline: room.turnDeadline ?? Date.now() + TURN_MS,
        snapshot: sanitizeStateForPlayer(state, seat.playerId),
        events: events.map((ev) => sanitizeEventForPlayer(ev, seat.playerId)),
      });
    }
    this.scheduleBot(room);
  }

  private broadcastState(room: Room, events: GameEvent[]): void {
    if (!room.state) return;
    for (const seat of room.seats) {
      this.send(seat.ws, {
        type: 'STATE_UPDATE',
        turnDeadline: room.turnDeadline,
        snapshot: sanitizeStateForPlayer(room.state, seat.playerId),
        events: events.map((ev) => sanitizeEventForPlayer(ev, seat.playerId)),
      });
    }
    this.scheduleBot(room);
  }

  private clearBotTimer(room: Room): void {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
  }

  private clearTurnTimer(room: Room): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    room.turnDeadline = null;
  }

  private clearDisconnectTimers(room: Room): void {
    for (const seat of room.seats) {
      if (seat.disconnectTimer) {
        clearTimeout(seat.disconnectTimer);
        seat.disconnectTimer = null;
      }
    }
  }

  private resetTurnTimer(room: Room): void {
    this.clearTurnTimer(room);
    if (!room.state || room.state.winnerId) return;

    const expectedTurn = room.state.turnNumber;
    const expectedPlayer = room.state.activePlayerId;
    room.turnDeadline = Date.now() + TURN_MS;

    room.turnTimer = setTimeout(() => {
      if (!room.state || room.state.winnerId) return;
      if (room.state.turnNumber !== expectedTurn || room.state.activePlayerId !== expectedPlayer) return;
      try {
        let current = room.state;
        const allEvents: GameEvent[] = [];
        let guard = 0;
        while (current.pendingPrompt && !current.winnerId && guard < 4) {
          guard += 1;
          const p = current.pendingPrompt;
          const autoPick = p.candidates.slice(0, p.min).map((c) => c.id);
          const selRes = dispatchCommand(current, {
            type: 'SELECT_CARDS',
            playerId: p.chooserId,
            promptId: p.promptId,
            selectedIds: autoPick,
          });
          current = selRes.state;
          allEvents.push(...selRes.events);
        }
        if (!current.winnerId) {
          const endRes = dispatchCommand(current, { type: 'END_TURN', playerId: expectedPlayer });
          current = endRes.state;
          allEvents.push(...endRes.events);
        }
        room.state = current;
        if (current.winnerId) {
          this.clearTurnTimer(room);
          this.clearDisconnectTimers(room);
          this.clearBotTimer(room);
          this.scheduleCleanup(room);
        } else {
          this.resetTurnTimer(room);
        }
        this.broadcastState(room, allEvents);
      } catch {
        this.clearTurnTimer(room);
      }
    }, TURN_MS);
  }

  private scheduleCleanup(room: Room): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => this.destroyRoom(room), CLEANUP_MS);
  }

  private destroyRoom(room: Room): void {
    this.clearBotTimer(room);
    this.clearTurnTimer(room);
    this.clearDisconnectTimers(room);
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    for (const seat of room.seats) {
      if (seat.ws) this.socketToSession.delete(seat.ws);
    }
    this.rooms.delete(room.roomCode);
  }
}
