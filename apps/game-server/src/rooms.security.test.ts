import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { STARTER_CARDS, isHiddenCard } from '@card-game/game-core';
import { parseClientMessage } from '@card-game/protocol';
import { RoomManager } from './rooms';

const GRACE_MS = 60_000;
const CLEANUP_MS = 120_000;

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
  const activeId: string = roomOf(manager).state.activePlayerId;
  return activeId === 'p1'
    ? { active: a, waiting: b, activeId }
    : { active: b, waiting: a, activeId };
}

function ensureInHand(playerState: any, predicate: (card: any) => boolean): any {
  const existing = playerState.hand.find(predicate);
  if (existing) return existing;
  const deckIdx = playerState.deck.findIndex(predicate);
  if (deckIdx === -1) throw new Error('Card not found in hand or deck');
  const pulled = playerState.deck.splice(deckIdx, 1)[0];
  const swapped = playerState.hand.pop();
  pulled.zone = 'HAND';
  pulled.slotIndex = undefined;
  playerState.hand.push(pulled);
  if (swapped) {
    swapped.zone = 'DECK';
    swapped.slotIndex = undefined;
    playerState.deck.push(swapped);
  }
  return pulled;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('anti-cheat and hidden data isolation', () => {
  it('strips opponent hand, deck and extraDeck ids in MATCH_STARTED', () => {
    const { manager, a } = startPvp();
    const state = roomOf(manager).state;
    const msg = a.last('MATCH_STARTED');
    const serialized = JSON.stringify(msg);

    expect(msg.snapshot.opponent).not.toHaveProperty('hand');
    expect(msg.snapshot.opponent).not.toHaveProperty('deck');
    expect(msg.snapshot.opponent).not.toHaveProperty('extraDeck');
    expect(msg.snapshot.opponent.handCount).toBe(state.players.p2.hand.length);
    expect(msg.snapshot.opponent.deckCount).toBe(state.players.p2.deck.length);
    expect(msg.snapshot.opponent.extraDeckCount).toBe(state.players.p2.extraDeck.length);

    for (const card of [
      ...state.players.p2.hand,
      ...state.players.p2.deck,
      ...state.players.p2.extraDeck,
    ]) {
      expect(serialized).not.toContain(JSON.stringify(card.instanceId));
    }

    for (const ev of msg.events) {
      if (ev.type === 'CARD_DRAWN' && ev.playerId === 'p2') {
        expect(ev.instanceId).toBe('HIDDEN');
        expect(ev).not.toHaveProperty('definitionId');
      }
    }
  });

  it('hides opponent face-down trap identity in snapshot and events', () => {
    const { manager, a, b } = startPvp();
    const { active, waiting, activeId } = bySeat(manager, a, b);
    const trap = ensureInHand(
      roomOf(manager).state.players[activeId],
      (c) => STARTER_CARDS[c.definitionId]?.kind === 'TRAP'
    );

    manager.handleMessage(asWs(active), {
      type: 'COMMAND',
      command: { type: 'SET_SPELL_TRAP', instanceId: trap.instanceId, slotIndex: 0 },
    });

    const update = waiting.last('STATE_UPDATE');
    const hiddenSlot = update.snapshot.opponent.spellTraps[0];
    expect(isHiddenCard(hiddenSlot)).toBe(true);
    expect(hiddenSlot).not.toHaveProperty('definitionId');
    expect(hiddenSlot).not.toHaveProperty('instanceId');

    const setEvent = update.events.find((ev: any) => ev.type === 'CARD_SET');
    expect(setEvent).toBeDefined();
    expect(setEvent.instanceId).toBe('HIDDEN');
    expect(setEvent).not.toHaveProperty('definitionId');
    expect(JSON.stringify(update)).not.toContain(JSON.stringify(trap.instanceId));
  });

  it('hides opponent face-down DEF monster identity in snapshot and events', () => {
    const { manager, a, b } = startPvp();
    const { active, waiting, activeId } = bySeat(manager, a, b);
    const monster = ensureInHand(
      roomOf(manager).state.players[activeId],
      (c) =>
        STARTER_CARDS[c.definitionId]?.kind === 'MONSTER' &&
        (STARTER_CARDS[c.definitionId]?.level ?? 9) <= 4
    );

    manager.handleMessage(asWs(active), {
      type: 'COMMAND',
      command: {
        type: 'NORMAL_SUMMON',
        instanceId: monster.instanceId,
        slotIndex: 0,
        position: 'DEF',
        faceDown: true,
      },
    });

    const update = waiting.last('STATE_UPDATE');
    const hiddenSlot = update.snapshot.opponent.board[0];
    expect(isHiddenCard(hiddenSlot)).toBe(true);
    expect(hiddenSlot.position).toBe('DEF');
    expect(hiddenSlot).not.toHaveProperty('definitionId');
    expect(hiddenSlot).not.toHaveProperty('instanceId');

    const summonEvent = update.events.find((ev: any) => ev.type === 'MONSTER_SUMMONED');
    expect(summonEvent).toBeDefined();
    expect(summonEvent.instanceId).toBe('HIDDEN');
    expect(summonEvent).not.toHaveProperty('definitionId');
    expect(JSON.stringify(update)).not.toContain(JSON.stringify(monster.instanceId));
  });

  it('strips spoofed playerId from incoming COMMAND payloads', () => {
    const parsed = parseClientMessage({
      type: 'COMMAND',
      command: { type: 'END_TURN', playerId: 'p2' },
    });
    expect(parsed).toEqual({ type: 'COMMAND', command: { type: 'END_TURN' } });
    expect('playerId' in (parsed as any).command).toBe(false);
  });
});

describe('reconnect, queue and error edge cases', () => {
  it('closes old socket on reconnect and ignores stale disconnect', () => {
    const { manager, b } = startPvp();
    const { roomCode, reconnectToken } = b.last('MATCH_STARTED');
    const b2 = new FakeSocket();

    manager.handleMessage(asWs(b2), {
      type: 'RECONNECT',
      roomCode,
      playerId: 'p2',
      reconnectToken,
    });

    expect(b.readyState).toBe(3);
    expect(b2.last('RECONNECTED').playerId).toBe('p2');

    manager.handleDisconnect(asWs(b));
    vi.advanceTimersByTime(GRACE_MS);
    expect(roomOf(manager).state.winnerId).toBeFalsy();
  });

  it('rejects valid token used with the wrong playerId', () => {
    const { manager, a, b } = startPvp();
    const { roomCode } = a.last('MATCH_STARTED');
    const { reconnectToken: tokenB } = b.last('MATCH_STARTED');
    const intruder = new FakeSocket();

    manager.handleMessage(asWs(intruder), {
      type: 'RECONNECT',
      roomCode,
      playerId: 'p1',
      reconnectToken: tokenB,
    });

    expect(intruder.last('ERROR').code).toBe('INVALID_TOKEN');
  });

  it('handles double disconnect deterministically and cleans up once', () => {
    const { manager, a, b } = startPvp();
    drop(manager, a);
    vi.advanceTimersByTime(10_000);
    drop(manager, b);

    vi.advanceTimersByTime(GRACE_MS - 10_000);
    expect(roomOf(manager).state.winnerId).toBe('p2');
    expect(roomOf(manager).state.winReason).toBe('DISCONNECT');

    vi.advanceTimersByTime(10_000);
    expect(roomOf(manager).state.winnerId).toBe('p2');

    vi.advanceTimersByTime(CLEANUP_MS - 10_000);
    expect(manager.getStats().activeRooms).toBe(0);
  });

  it('destroys an unstarted private room when host disconnects', () => {
    const manager = new RoomManager();
    const host = new FakeSocket();
    const guest = new FakeSocket();
    manager.handleMessage(asWs(host), { type: 'CREATE_ROOM', playerName: 'Host' });
    const roomCode: string = host.last('ROOM_CREATED').roomCode;

    drop(manager, host);
    expect(manager.getStats().activeRooms).toBe(0);

    manager.handleMessage(asWs(guest), { type: 'JOIN_ROOM', roomCode, playerName: 'Guest' });
    expect(guest.last('ERROR').code).toBe('ROOM_NOT_FOUND');
  });

  it('prevents self-matching and skips stale closed sockets in queue', () => {
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    manager.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    expect(manager.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 1 });

    a.close();
    const b = new FakeSocket();
    manager.handleMessage(asWs(b), { type: 'JOIN_QUEUE', playerName: 'B' });
    expect(manager.getStats()).toEqual({ activeRooms: 0, waitingPlayers: 1 });
    expect(b.last('QUEUED')).toBeDefined();
    expect(b.last('MATCH_STARTED')).toBeUndefined();
  });

  it('returns NOT_IN_ROOM, ALREADY_IN_ROOM and MATCH_ENDED properly', () => {
    const stray = new FakeSocket();
    const manager = new RoomManager();
    manager.handleMessage(asWs(stray), { type: 'COMMAND', command: { type: 'END_TURN' } });
    expect(stray.last('ERROR').code).toBe('NOT_IN_ROOM');

    const { manager: m2, a, b } = startPvp();
    m2.handleMessage(asWs(a), { type: 'JOIN_QUEUE', playerName: 'A' });
    expect(a.last('ERROR').code).toBe('ALREADY_IN_ROOM');
    m2.handleMessage(asWs(a), { type: 'CREATE_ROOM', playerName: 'A' });
    expect(a.last('ERROR').code).toBe('ALREADY_IN_ROOM');

    drop(m2, b);
    vi.advanceTimersByTime(GRACE_MS);
    m2.handleMessage(asWs(a), { type: 'COMMAND', command: { type: 'END_TURN' } });
    expect(a.last('ERROR').code).toBe('MATCH_ENDED');
  });

  it('clears bot timer and removes room after player disconnects from bot match', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = new RoomManager();
    const a = new FakeSocket();
    manager.handleMessage(asWs(a), {
      type: 'START_BOT',
      playerName: 'A',
      botDeckId: 'CONTROL',
    });

    drop(manager, a);
    vi.advanceTimersByTime(GRACE_MS);
    expect(roomOf(manager).state.winnerId).toBe('p2');
    expect(roomOf(manager).botTimer ?? null).toBeNull();
    expect(errors).not.toHaveBeenCalled();

    vi.advanceTimersByTime(CLEANUP_MS);
    expect(manager.getStats().activeRooms).toBe(0);
  });
});
