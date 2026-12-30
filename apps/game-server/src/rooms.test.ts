import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { RoomManager } from './rooms';

const TURN_MS = 45_000;
const GRACE_MS = 60_000;
const CLEANUP_MS = 120_000;
const BOT_WAIT_MS = 15_000;

class FakeSocket {
  readonly OPEN = 1;
  readyState = 1;
  sent: any[] = [];
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
  last(type: string): any {
    return [...this.sent].reverse().find((m) => m.type === type);
  }
}

const asWs = (s: FakeSocket) => s as unknown as WebSocket;
const roomOf = (m: RoomManager): any => [...(m as any).rooms.values()][0];

function drop(manager: RoomManager, socket: FakeSocket): void {
  socket.close();
  manager.handleDisconnect(asWs(socket));
}

function startPvp() {
  const manager = new RoomManager();
  const a = new FakeSocket();
  const b = new FakeSocket();
  manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
  manager.handleMessage(asWs(b), { type: 'JOIN_QUEUE', playerName: 'B' });
  return { manager, a, b };
}

function bySeat(manager: RoomManager, a: FakeSocket, b: FakeSocket) {
  return roomOf(manager).state.activePlayerId === 'p1'
    ? { active: a, waiting: b }
    : { active: b, waiting: a };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('queue', () => {
  it('matches two players and never starts a bot afterwards', () => {
    const { manager, a, b } = startPvp();
    expect(a.last('QUEUED')).toBeDefined();
    expect(a.last('MATCH_STARTED').playerId).toBe('p1');
    expect(b.last('MATCH_STARTED').playerId).toBe('p2');
    vi.advanceTimersByTime(BOT_WAIT_MS);
    expect(manager.getStats()).toEqual({ activeRooms: 1, waitingPlayers: 0 });
  });

  it('starts a bot match only after the wait time', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    vi.advanceTimersByTime(BOT_WAIT_MS - 1);
    expect(a.last('MATCH_STARTED')).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(a.last('MATCH_STARTED').opponentName).toBe('Bot (AI)');
  });

  it.each(['leave', 'disconnect'])('cancels the bot on %s', (how) => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    if (how === 'leave') manager.handleMessage(asWs(a), { type: 'LEAVE_QUEUE' });
    else drop(manager, a);
    vi.advanceTimersByTime(BOT_WAIT_MS);
    expect(manager.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 0 });
  });
});

describe('private room', () => {
  it('accepts a lowercase code and rejects a third player', () => {
    const manager = new RoomManager();
    const [a, b, c] = [new FakeSocket(), new FakeSocket(), new FakeSocket()];
    manager.handleMessage(asWs(a), { type: 'CREATE_ROOM', playerName: 'A' });
    const code: string = a.last('ROOM_CREATED').roomCode;
    manager.handleMessage(asWs(b), { type: 'JOIN_ROOM', roomCode: code.toLowerCase(), playerName: 'B' });
    expect(b.last('MATCH_STARTED').roomCode).toBe(code);
    manager.handleMessage(asWs(c), { type: 'JOIN_ROOM', roomCode: code, playerName: 'C' });
    expect(c.last('ERROR').code).toBe('ROOM_FULL');
  });
});

describe('turns and secrets', () => {
  it('rejects a command from the waiting player', () => {
    const { manager, a, b } = startPvp();
    const { waiting } = bySeat(manager, a, b);
    manager.handleMessage(asWs(waiting), { type: 'COMMAND', command: { type: 'END_TURN' } });
    expect(waiting.last('ERROR').code).toBe('INVALID_ACTION');
  });

  it('passes the turn on timeout', () => {
    const { manager } = startPvp();
    const before = roomOf(manager).state.activePlayerId;
    vi.advanceTimersByTime(TURN_MS);
    expect(roomOf(manager).state.activePlayerId).not.toBe(before);
  });

  it('never sends a reconnect token to the opponent', () => {
    const { a, b } = startPvp();
    const tokenA: string = a.last('MATCH_STARTED').reconnectToken;
    const tokenB: string = b.last('MATCH_STARTED').reconnectToken;
    vi.advanceTimersByTime(TURN_MS);
    expect(JSON.stringify(a.sent)).not.toContain(tokenB);
    expect(JSON.stringify(b.sent)).not.toContain(tokenA);
  });
});

describe('disconnect and reconnect', () => {
  it('gives the win after the grace time, then removes the room', () => {
    const { manager, a, b } = startPvp();
    drop(manager, b);
    expect(a.last('OPPONENT_CONNECTION').connected).toBe(false);
    vi.advanceTimersByTime(GRACE_MS);
    expect(roomOf(manager).state.winnerId).toBe('p1');
    expect(roomOf(manager).state.winReason).toBe('DISCONNECT');
    vi.advanceTimersByTime(CLEANUP_MS);
    expect(manager.getStats().activeRooms).toBe(0);
  });

  it('keeps the match when the player returns in time', () => {
    const { manager, a, b } = startPvp();
    const { roomCode, reconnectToken } = b.last('MATCH_STARTED');
    drop(manager, b);
    const b2 = new FakeSocket();
    manager.handleMessage(asWs(b2), { type: 'RECONNECT', roomCode, playerId: 'p2', reconnectToken });
    expect(b2.last('RECONNECTED').playerId).toBe('p2');
    expect(a.last('OPPONENT_CONNECTION').connected).toBe(true);
    vi.advanceTimersByTime(GRACE_MS);
    expect(roomOf(manager).state.winnerId).toBeFalsy();
  });

  it('rejects a wrong token', () => {
    const { manager, b } = startPvp();
    const { roomCode } = b.last('MATCH_STARTED');
    drop(manager, b);
    const intruder = new FakeSocket();
    manager.handleMessage(asWs(intruder), {
      type: 'RECONNECT',
      roomCode,
      playerId: 'p2',
      reconnectToken: 'x'.repeat(48),
    });
    expect(intruder.last('ERROR').code).toBe('INVALID_TOKEN');
  });
});

describe('bot turn', () => {
  it('hands the turn back before the turn timer and without errors', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    vi.advanceTimersByTime(BOT_WAIT_MS);
    if (roomOf(manager).state.activePlayerId === 'p1') {
      manager.handleMessage(asWs(a), { type: 'COMMAND', command: { type: 'END_TURN' } });
    }
    expect(roomOf(manager).state.activePlayerId).toBe('p2');
    for (let i = 0; i < 20 && roomOf(manager).state.activePlayerId === 'p2'; i += 1) {
      vi.advanceTimersByTime(1500);
    }
    expect(roomOf(manager).state.activePlayerId).toBe('p1');
    expect(errors).not.toHaveBeenCalled();
  });
});