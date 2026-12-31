import { STARTER_CARDS, isHiddenCard } from '@card-game/game-core';
import type { CardDefinition, GameEvent, PlayerSnapshot } from '@card-game/game-core';
import { playSfx } from './sfx';

export interface ArenaVfxPacket {
  events: GameEvent[];
  myId: string;
  snapshot: PlayerSnapshot;
}

type ArenaVfxListener = (packet: ArenaVfxPacket) => void;

const listeners = new Set<ArenaVfxListener>();

export function subscribeArenaVfx(listener: ArenaVfxListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function findVisibleSummonedDef(
  instanceId: string,
  snapshot: PlayerSnapshot
): CardDefinition | null {
  for (const s of snapshot.emz) {
    if (s && s.instanceId === instanceId) return STARTER_CARDS[s.definitionId] ?? null;
  }
  for (const s of snapshot.self.board) {
    if (s && s.instanceId === instanceId) return STARTER_CARDS[s.definitionId] ?? null;
  }
  for (const s of snapshot.opponent.board) {
    if (s && !isHiddenCard(s) && s.instanceId === instanceId) {
      return STARTER_CARDS[s.definitionId] ?? null;
    }
  }
  return null;
}

function playPacketSfx(events: GameEvent[], myId: string, snapshot: PlayerSnapshot): void {
  let playedDraw = false;
  let playedDestroy = false;
  let maxDmg = 0;

  for (const ev of events) {
    switch (ev.type) {
      case 'CARD_DRAWN':
        if (!playedDraw) {
          playedDraw = true;
          playSfx('draw');
        }
        break;
      case 'CARD_SET':
        playSfx('setCard');
        break;
      case 'MONSTER_SUMMONED': {
        if (ev.faceDown) {
          playSfx('setCard');
          break;
        }
        const def = findVisibleSummonedDef(ev.instanceId, snapshot);
        if (def?.monsterFrame === 'FUSION') playSfx('bossFusion');
        else if (def?.monsterFrame === 'XYZ') playSfx('bossXyz');
        else if (def?.monsterFrame === 'SYNCHRO') playSfx('bossSynchro');
        else if (def && (def.level ?? 0) >= 7) playSfx('summonBoss');
        else playSfx('summon');
        break;
      }
      case 'SPELL_CAST':
        playSfx('spell');
        break;
      case 'TRAP_TRIGGERED':
        playSfx('trap');
        break;
      case 'EFFECT_ACTIVATED':
        playSfx('spell');
        break;
      case 'MONSTER_FLIPPED':
        playSfx('summon');
        break;
      case 'POSITION_CHANGED':
        playSfx('uiClick');
        break;
      case 'ATTACK_DECLARED':
        playSfx('attack');
        break;
      case 'CARD_DESTROYED':
        if (!playedDestroy) {
          playedDestroy = true;
          playSfx('destroy');
        }
        break;
      case 'DAMAGE_DEALT':
        if (ev.amount > maxDmg) maxDmg = ev.amount;
        break;
      case 'HEALED':
        playSfx('heal');
        break;
      case 'TURN_CHANGED':
        playSfx(ev.nextPlayerId === myId ? 'turnMine' : 'turnOpp');
        break;
      case 'MATCH_ENDED':
        playSfx(ev.winnerId === myId ? 'victory' : 'defeat');
        break;
      case 'MATCH_STARTED':
        playSfx('turnMine');
        break;
    }
  }

  if (maxDmg >= 1200) playSfx('hitHeavy');
  else if (maxDmg > 0) playSfx('hit');
}

export interface ArenaSpritePacket {
  kind: 'slash' | 'shatter';
  x: number;
  y: number;
  size: number;
}

const spriteListeners = new Set<(packet: ArenaSpritePacket) => void>();

export function subscribeArenaSprite(listener: (packet: ArenaSpritePacket) => void): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

export function emitArenaSprite(packet: ArenaSpritePacket): void {
  for (const listener of spriteListeners) listener(packet);
}

export function emitArenaVfx(
  events: GameEvent[],
  myId: string,
  snapshot: PlayerSnapshot
): void {
  playPacketSfx(events, myId, snapshot);
  const packet: ArenaVfxPacket = { events, myId, snapshot };
  for (const listener of listeners) {
    listener(packet);
  }
}
