import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { parseClientMessage } from '@card-game/protocol';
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
describe('deck selection', () => {
  const extraIds = (s: FakeSocket): string[] =>
    s.last('MATCH_STARTED').snapshot.self.extraDeck.map((c: { definitionId: string }) => c.definitionId);

  it('matches queued players with chosen decks without leaking opponent extra deck', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    const b = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A', deckId: 'AGGRO' });
    manager.handleMessage(asWs(b), { type: 'JOIN_QUEUE', playerName: 'B', deckId: 'CONTROL' });
    expect(extraIds(a)).toContain('black_skull_dragon');
    expect(extraIds(a)).toContain('sword_breaker');
    expect(extraIds(b)).toContain('spring_sprite');
    expect(extraIds(b)).toContain('red_dragon_archfiend');
    expect(JSON.stringify(b.last('MATCH_STARTED'))).not.toContain('black_skull_dragon');
  });

  it('applies chosen decks in private rooms', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    const b = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'CREATE_ROOM', playerName: 'A', deckId: 'CONTROL' });
    const code: string = a.last('ROOM_CREATED').roomCode;
    manager.handleMessage(asWs(b), { type: 'JOIN_ROOM', roomCode: code, playerName: 'B', deckId: 'AGGRO' });
    expect(extraIds(a)).toContain('forest_guardian');
    expect(extraIds(a)).toContain('red_dragon_archfiend');
    expect(extraIds(b)).toContain('black_skull_dragon');
    expect(extraIds(b)).not.toContain('spring_sprite');
  });

  it('applies player deck when queue falls back to bot', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A', deckId: 'AGGRO' });
    vi.advanceTimersByTime(BOT_WAIT_MS);
    expect(extraIds(a)).toContain('black_skull_dragon');
    expect(roomOf(manager).seats[0].deckId).toBe('AGGRO');
    expect(roomOf(manager).seats[1].deckId).toBe('DEFAULT');
  });

  it('rejects unknown deckId in protocol validation', () => {
    expect(parseClientMessage({ type: 'JOIN_QUEUE', playerName: 'A', deckId: 'INVALID' })).toBeNull();
    expect(parseClientMessage({ type: 'CREATE_ROOM', playerName: 'A', deckId: 'CONTROL' })).not.toBeNull();
  });
});
describe('custom deck', () => {
  const customMain = [
    ...Array<string>(3).fill('celtic_guardian'),
    ...Array<string>(3).fill('alexandrite_dragon'),
    ...Array<string>(3).fill('vorse_raider'),
    ...Array<string>(3).fill('gemini_elf'),
    ...Array<string>(3).fill('luster_dragon'),
    ...Array<string>(3).fill('pot_of_greed'),
    'monster_reborn',
    'dark_hole',
  ];

  const extraIds = (s: FakeSocket): string[] =>
    s.last('MATCH_STARTED').snapshot.self.extraDeck.map((c: { definitionId: string }) => c.definitionId);

  it('matches queued players with custom decks without leaking opponent extra deck', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    const b = new FakeSocket();
    manager.handleMessage(asWs(a), {
      type: 'JOIN_QUEUE',
      playerName: 'A',
      customDeck: { name: 'Rong', mainIds: customMain, extraIds: ['black_skull_dragon'] },
    });
    manager.handleMessage(asWs(b), {
      type: 'JOIN_QUEUE',
      playerName: 'B',
      customDeck: { name: 'Thu', mainIds: customMain, extraIds: ['spring_sprite'] },
    });
    expect(extraIds(a)).toEqual(['black_skull_dragon']);
    expect(extraIds(b)).toEqual(['spring_sprite']);
    expect(JSON.stringify(b.last('MATCH_STARTED'))).not.toContain('black_skull_dragon');
  });

  it('applies custom deck in private rooms and bot fallback', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    const b = new FakeSocket();
    manager.handleMessage(asWs(a), {
      type: 'CREATE_ROOM',
      playerName: 'A',
      customDeck: { name: 'CustomA', mainIds: customMain, extraIds: ['sword_breaker'] },
    });
    const code: string = a.last('ROOM_CREATED').roomCode;
    manager.handleMessage(asWs(b), {
      type: 'JOIN_ROOM',
      roomCode: code,
      playerName: 'B',
      customDeck: { name: 'CustomB', mainIds: customMain, extraIds: ['rune_breaker'] },
    });
    expect(extraIds(a)).toEqual(['sword_breaker']);
    expect(extraIds(b)).toEqual(['rune_breaker']);

    const manager2 = new RoomManager();
    const c = new FakeSocket();
    manager2.handleMessage(asWs(c), {
      type: 'JOIN_QUEUE',
      playerName: 'C',
      customDeck: { name: 'Solo', mainIds: customMain, extraIds: ['red_dragon_archfiend'] },
    });
    vi.advanceTimersByTime(BOT_WAIT_MS);
    expect(extraIds(c)).toEqual(['red_dragon_archfiend']);
  });

  it('rejects invalid custom deck without creating a room or entering queue', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), {
      type: 'CREATE_ROOM',
      playerName: 'A',
      customDeck: { name: 'Bad', mainIds: ['celtic_guardian'], extraIds: [] },
    });
    expect(a.last('ERROR').code).toBe('INVALID_DECK');
    expect(manager.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 0 });

    const overflow = [...Array<string>(4).fill('celtic_guardian'), ...customMain.slice(0, 16)];
    manager.handleMessage(asWs(a), {
      type: 'JOIN_QUEUE',
      playerName: 'A',
      customDeck: { name: 'TooMany', mainIds: overflow, extraIds: [] },
    });
    expect(a.last('ERROR').code).toBe('INVALID_DECK');
    expect(manager.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 0 });
  });
});
