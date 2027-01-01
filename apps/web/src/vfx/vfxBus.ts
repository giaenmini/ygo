import { STARTER_CARDS, isHiddenCard } from '@card-game/game-core';
import type { CardDefinition, GameEvent, PlayerSnapshot } from '@card-game/game-core';
import { hasSpecialSummonWav, playSfx, scheduleSfx } from './sfx';

export interface ArenaVfxPacket {
  events: GameEvent[];
  myId: string;
  snapshot: PlayerSnapshot;
}

export interface EmitArenaVfxOptions {
  skipAttackSfx?: boolean;
}

export interface ArenaSpritePacket {
  kind: 'slash' | 'shatter';
  x: number;
  y: number;
  size: number;
}

export interface ArenaBossBurstPacket {
  x: number;
  y: number;
  size: number;
  color: number;
}

type ArenaVfxListener = (packet: ArenaVfxPacket) => void;
type ArenaSpriteListener = (packet: ArenaSpritePacket) => void;
type ArenaBossBurstListener = (packet: ArenaBossBurstPacket) => void;

const listeners = new Set<ArenaVfxListener>();
const spriteListeners = new Set<ArenaSpriteListener>();
const bossBurstListeners = new Set<ArenaBossBurstListener>();

let overlayReady = false;
let bossCutinReady = false;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function setVfxOverlayReady(ready: boolean): void {
  overlayReady = ready;
}

export function setBossCutinReady(ready: boolean): void {
  bossCutinReady = ready;
}

export function isBossCutinReady(): boolean {
  return bossCutinReady && !prefersReducedMotion();
}

export function subscribeArenaVfx(listener: ArenaVfxListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeArenaSprite(listener: ArenaSpriteListener): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

export function subscribeArenaBossBurst(listener: ArenaBossBurstListener): () => void {
  bossBurstListeners.add(listener);
  return () => {
    bossBurstListeners.delete(listener);
  };
}

export function emitArenaSprite(packet: ArenaSpritePacket): void {
  for (const listener of spriteListeners) listener(packet);
}

export function emitArenaBossBurst(packet: ArenaBossBurstPacket): void {
  for (const listener of bossBurstListeners) listener(packet);
}

export function isBossSummonDef(def: CardDefinition | null): boolean {
  if (!def || def.kind !== 'MONSTER') return false;
  if (
    def.monsterFrame === 'FUSION' ||
    def.monsterFrame === 'XYZ' ||
    def.monsterFrame === 'SYNCHRO'
  ) {
    return true;
  }
  return (def.level ?? 0) >= 7;
}

export function isReviveBatch(events: GameEvent[]): boolean {
  return events.some(
    (ev) =>
      ev.type === 'SPELL_CAST' &&
      Boolean(STARTER_CARDS[ev.definitionId]?.effects?.some((e) => e.actions.some((a) => a.op === 'SPECIAL_SUMMON' && a.from === 'GRAVEYARD')))
  );
}

export function playSummonSfx(def: CardDefinition | null, isRevive = false): void {
  if (def?.monsterFrame === 'FUSION') playSfx('bossFusion');
  else if (def?.monsterFrame === 'XYZ') playSfx('bossXyz');
  else if (def?.monsterFrame === 'SYNCHRO') playSfx('bossSynchro');
  else if ((def && (def.level ?? 0) >= 7) || isRevive) playSfx('summonBoss');
  else playSfx('summon');
}

export function playBossCutinSfx(def: CardDefinition | null): void {
  if (hasSpecialSummonWav()) {
    playSfx('specialSummon');
    return;
  }
  playSummonSfx(def, true);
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

function playPacketSfx(
  events: GameEvent[],
  myId: string,
  snapshot: PlayerSnapshot,
  options?: EmitArenaVfxOptions
): void {
  const hasMatchStarted = events.some((ev) => ev.type === 'MATCH_STARTED');
  const revive = isReviveBatch(events);
  const reduced = prefersReducedMotion();
  const deferNormalSummon = overlayReady && !reduced;
  const deferBossSummon = bossCutinReady && !reduced;

  let drawCount = 0;
  let playedDestroy = false;
  let maxDmg = 0;

  for (const ev of events) {
    switch (ev.type) {
      case 'CARD_DRAWN':
        if (!hasMatchStarted) {
          drawCount += 1;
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
        if (isBossSummonDef(def)) {
          if (!deferBossSummon) playBossCutinSfx(def);
        } else if (!deferNormalSummon) {
          playSummonSfx(def, revive);
        }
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
        if (ev.playerId !== myId) playSfx('uiClick');
        break;
      case 'ATTACK_DECLARED':
        if (!options?.skipAttackSfx) {
          playSfx(!ev.targetId && ev.targetSlot === undefined ? 'directAttack' : 'attack');
        }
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
        if (!hasMatchStarted) {
          playSfx(ev.nextPlayerId === myId ? 'turnMine' : 'turnOpp');
        }
        break;
      case 'MATCH_ENDED':
        break;
      case 'MATCH_STARTED':
        break;
    }
  }

  if (!hasMatchStarted && drawCount > 0) {
    const clampedDraws = Math.min(drawCount, 5);
    for (let i = 0; i < clampedDraws; i += 1) {
      if (i === 0) playSfx('draw');
      else scheduleSfx('draw', i * 120);
    }
  }

  if (maxDmg > 0) {
    const dmgSfx = maxDmg >= 1200 ? 'hitHeavy' : 'hit';
    if (playedDestroy) scheduleSfx(dmgSfx, 55);
    else playSfx(dmgSfx);
  }
}

export function emitArenaVfx(
  events: GameEvent[],
  myId: string,
  snapshot: PlayerSnapshot,
  options?: EmitArenaVfxOptions
): void {
  playPacketSfx(events, myId, snapshot, options);
  const packet: ArenaVfxPacket = { events, myId, snapshot };
  for (const listener of listeners) {
    listener(packet);
  }
}
