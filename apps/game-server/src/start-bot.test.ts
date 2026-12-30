import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { parseClientMessage } from '@card-game/protocol';
import type { ServerMessage } from '@card-game/protocol';
import { RoomManager } from './rooms';

interface MockSocket {
  OPEN: number;
  readyState: number;
  messages: ServerMessage[];
  send: (data: string) => void;
  close: () => void;
}

function createMockSocket(): MockSocket {
  const sock: MockSocket = {
    OPEN: 1,
    readyState: 1,
    messages: [],
    send(data: string) {
      sock.messages.push(JSON.parse(data) as ServerMessage);
    },
    close() {
      sock.readyState = 3;
    },
  };
  return sock;
}

function asWs(sock: MockSocket): WebSocket {
  return sock as unknown as WebSocket;
}

describe('START_BOT', () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('validates START_BOT schema with botDeckId options', () => {
    expect(parseClientMessage({ type: 'START_BOT' })).toEqual({ type: 'START_BOT' });
    expect(parseClientMessage({ type: 'START_BOT', botDeckId: 'RANDOM' })).not.toBeNull();
    expect(parseClientMessage({ type: 'START_BOT', botDeckId: 'AGGRO' })).not.toBeNull();
    expect(parseClientMessage({ type: 'START_BOT', botDeckId: 'CONTROL' })).not.toBeNull();
    expect(parseClientMessage({ type: 'START_BOT', botDeckId: 'DEFAULT' })).not.toBeNull();
    expect(parseClientMessage({ type: 'START_BOT', botDeckId: 'INVALID' })).toBeNull();
  });

  it('starts a bot match immediately for each botDeckId choice', () => {
    vi.useFakeTimers();
    const choices = ['RANDOM', 'DEFAULT', 'AGGRO', 'CONTROL'] as const;

    for (const botDeckId of choices) {
      const rooms = new RoomManager();
      const ws = createMockSocket();
      rooms.handleMessage(asWs(ws), {
        type: 'START_BOT',
        playerName: 'Tester',
        deckId: 'DEFAULT',
        botDeckId,
      });

      expect(rooms.getStats()).toEqual({ activeRooms: 1, waitingPlayers: 0 });
      expect(ws.messages).toHaveLength(1);
      const msg = ws.messages[0];
      expect(msg.type).toBe('MATCH_STARTED');
      if (msg.type === 'MATCH_STARTED') {
        expect(msg.playerId).toBe('p1');
        expect(msg.opponentName).toBe('Bot (AI)');
        expect(msg.roomCode).toHaveLength(6);
        expect(msg.snapshot.self.id).toBe('p1');
      }
      vi.clearAllTimers();
    }
  });

  it('cancels waiting queue when switching directly to START_BOT', () => {
    vi.useFakeTimers();
    const rooms = new RoomManager();
    const ws = createMockSocket();

    rooms.handleMessage(asWs(ws), { type: 'JOIN_QUEUE', playerName: 'Tester', deckId: 'DEFAULT' });
    expect(rooms.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 1 });

    rooms.handleMessage(asWs(ws), {
      type: 'START_BOT',
      playerName: 'Tester',
      deckId: 'AGGRO',
      botDeckId: 'CONTROL',
    });
    expect(rooms.getStats()).toEqual({ activeRooms: 1, waitingPlayers: 0 });
    expect(ws.messages.map((m) => m.type)).toEqual(['QUEUED', 'MATCH_STARTED']);

    vi.advanceTimersByTime(15_000);
    expect(rooms.getStats()).toEqual({ activeRooms: 1, waitingPlayers: 0 });
  });

  it('rejects START_BOT with an invalid custom deck', () => {
    const rooms = new RoomManager();
    const ws = createMockSocket();

    rooms.handleMessage(asWs(ws), {
      type: 'START_BOT',
      playerName: 'Tester',
      customDeck: { name: 'Bad', mainIds: ['blue_eyes'], extraIds: [] },
      botDeckId: 'RANDOM',
    });

    expect(rooms.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 0 });
    expect(ws.messages[0]).toMatchObject({ type: 'ERROR', code: 'INVALID_DECK' });
  });

  it('rejects START_BOT when already in a room', () => {
    vi.useFakeTimers();
    const rooms = new RoomManager();
    const ws = createMockSocket();

    rooms.handleMessage(asWs(ws), { type: 'CREATE_ROOM', playerName: 'Host', deckId: 'DEFAULT' });
    rooms.handleMessage(asWs(ws), { type: 'START_BOT', playerName: 'Host', botDeckId: 'RANDOM' });

    expect(rooms.getStats()).toEqual({ activeRooms: 1, waitingPlayers: 0 });
    expect(ws.messages.map((m) => m.type)).toEqual(['ROOM_CREATED', 'ERROR']);
    expect(ws.messages[1]).toMatchObject({ type: 'ERROR', code: 'ALREADY_IN_ROOM' });
  });
});
