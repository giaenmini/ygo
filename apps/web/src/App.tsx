import { HomeHub } from './home/HomeHub';
import { CardCornerBadge } from './components/CardCornerBadge';
import { getCardAttributeLabel } from './components/cardAttribute';
import { GameButton, GameToast, ConfirmModal } from './components/ui';
import {useEffect, useState, useRef} from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  BOARD_SLOTS,
  SPELL_TRAP_SLOTS,
  STARTER_CARDS,
  getRequiredTributes,
  isHiddenCard,
} from '@card-game/game-core';
import type {
  CardInstance,
  MonsterPosition,
  PlayerSnapshot,
  PublicBoardSlot,
} from '@card-game/game-core';
import { formatCardEffect, formatWinReason } from './cardText';
import { getCardArtUrl } from './lib/cardArt';
import { useGameStore } from './store';
import { resolveCustomAceId } from './home/customDecks';
import { getDeckInfo } from './home/homeData';
import { resolveArenaSkinTheme } from './home/arenaSkins';
import { MatchRewardChip } from './home/MatchRewardChip';
import { useProfile } from './home/profileStore';
import type { LogEntry } from './store';
import { BattleFx, LpValue } from './BattleFx';
import { ArenaStage } from './vfx/ArenaStage';
import { isSfxEnabled, playSfx, preloadSfx, setSfxEnabled, unlockSfx } from './vfx/sfx';
import {
  isBgmEnabled,
  playResultMusic,
  preloadResultMusic,
  setBgmEnabled,
  stopResultMusic,
  syncBgmPlayback,
  unlockBgmOnGesture,
} from './vfx/bgm';

type PendingAction =
  | { kind: 'NONE' }
  | { kind: 'SUMMON_TRIBUTE'; card: CardInstance; required: number; tributeIds: string[] }
  | { kind: 'SUMMON'; card: CardInstance; tributeIds: string[] }
  | { kind: 'SUMMON_TARGET'; card: CardInstance; slotIndex: number; tributeIds: string[] }
  | { kind: 'ST_READY'; card: CardInstance; canPlay: boolean; canSet: boolean }
  | { kind: 'ST_ACTIVATE'; card: CardInstance }
  | { kind: 'SPELL_TARGET'; card: CardInstance; side: 'ENEMY' | 'SELF' }
  | { kind: 'MONSTER_ACTION'; card: CardInstance; canAttack: boolean; canChangePos: boolean }
  | { kind: 'FUSION_PICK'; card: CardInstance }
  | { kind: 'FUSION_MATERIAL'; card: CardInstance; fusion: CardInstance; materialIds: string[] }
  | { kind: 'XYZ_PICK'; card: null }
  | { kind: 'XYZ_MATERIAL'; card: CardInstance; materialIds: string[] }
  | { kind: 'SYNCHRO_PICK'; card: null }
  | { kind: 'EFFECT_PICK'; card: null }
  | { kind: 'SYNCHRO_MATERIAL'; card: CardInstance; materialIds: string[] }
  | { kind: 'EFFECT_TARGET'; card: CardInstance };

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).slice(0, 2);
  return words.map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
}

function getControlledMonsters(snapshot: PlayerSnapshot, controllerId: string): CardInstance[] {
  const result: CardInstance[] = [];
  const sourceBoard =
    controllerId === snapshot.self.id
      ? snapshot.self.board
      : snapshot.opponent.board;
  for (const slot of sourceBoard) {
    if (slot && !isHiddenCard(slot)) result.push(slot);
  }
  for (const m of snapshot.emz) {
    if (m && m.controllerId === controllerId) result.push(m);
  }
  return result;
}

function enemyHasAnyMonster(snapshot: PlayerSnapshot): boolean {
  if (snapshot.opponent.board.some((s) => s !== null)) return true;
  return snapshot.emz.some((m) => m !== null && m.controllerId === snapshot.opponent.id);
}

function getFusionPool(snapshot: PlayerSnapshot): CardInstance[] {
  return [...getControlledMonsters(snapshot, snapshot.self.id), ...snapshot.self.hand];
}

function canUseEmz(snapshot: PlayerSnapshot, materialIds: string[], index: number): boolean {
  const freed = (i: number) => materialIds.includes(snapshot.emz[i]?.instanceId ?? '');
  if (snapshot.emz[index] && !freed(index)) return false;
  return !snapshot.emz.some((m, i) => m?.controllerId === snapshot.self.id && !freed(i));
}

function canFuse(fusion: CardInstance, snapshot: PlayerSnapshot): boolean {
  const required = STARTER_CARDS[fusion.definitionId]?.fusionMaterials;
  if (!required) return false;
  const pool = getFusionPool(snapshot);
  const ids: string[] = [];
  for (const id of required) {
    const found = pool.findIndex((c) => c.definitionId === id);
    if (found === -1) return false;
    ids.push(...pool.splice(found, 1).map((c) => c.instanceId));
  }
  return canUseEmz(snapshot, ids, 0) || canUseEmz(snapshot, ids, 1);
}

function isFusionMaterial(
  card: CardInstance,
  fusion: CardInstance,
  chosen: string[],
  snapshot: PlayerSnapshot
): boolean {
  if (chosen.includes(card.instanceId)) return true;
  const missing = [...(STARTER_CARDS[fusion.definitionId]?.fusionMaterials ?? [])];
  for (const c of getFusionPool(snapshot)) {
    if (!chosen.includes(c.instanceId)) continue;
    const i = missing.indexOf(c.definitionId);
    if (i !== -1) missing.splice(i, 1);
  }
  return missing.includes(card.definitionId);
}

function isRegularXyzMaterial(card: CardInstance, xyz: CardInstance): boolean {
  const rank = STARTER_CARDS[xyz.definitionId]?.rank;
  return rank !== undefined && !card.isFaceDown && STARTER_CARDS[card.definitionId]?.level === rank;
}

function isAltXyzMaterial(card: CardInstance, xyz: CardInstance, snapshot: PlayerSnapshot): boolean {
  const def = STARTER_CARDS[xyz.definitionId];
  if (def?.altXyzOverlay !== 'ANY_XYZ_AFTER_BATTLE') return false;
  if (snapshot.xyzBattledTurn !== snapshot.turnNumber) return false;
  if (snapshot.self.usedAltXyzIds?.includes(def.id)) return false;
  return !card.isFaceDown && STARTER_CARDS[card.definitionId]?.monsterFrame === 'XYZ';
}

function isXyzMaterial(card: CardInstance, xyz: CardInstance, snapshot?: PlayerSnapshot): boolean {
  return (
    isRegularXyzMaterial(card, xyz) ||
    (snapshot !== undefined && isAltXyzMaterial(card, xyz, snapshot))
  );
}

function isXyzSet(xyz: CardInstance, ids: string[], snapshot: PlayerSnapshot): boolean {
  if (ids.length !== 1 && ids.length !== 2) return false;
  const pool = getControlledMonsters(snapshot, snapshot.self.id);
  const picked = ids.map((id) => pool.find((m) => m.instanceId === id));
  if (picked.some((c) => !c)) return false;
  const cards = picked as CardInstance[];
  const valid =
    ids.length === 1
      ? isAltXyzMaterial(cards[0], xyz, snapshot)
      : cards.every((c) => isRegularXyzMaterial(c, xyz));
  return valid && (canUseEmz(snapshot, ids, 0) || canUseEmz(snapshot, ids, 1));
}

function canPickXyzMaterial(
  card: CardInstance,
  xyz: CardInstance,
  chosen: string[],
  snapshot: PlayerSnapshot
): boolean {
  if (chosen.includes(card.instanceId)) return true;
  if (chosen.length >= 2) return false;
  const pool = getControlledMonsters(snapshot, snapshot.self.id);
  if (chosen.length === 1) {
    const first = pool.find((m) => m.instanceId === chosen[0]);
    if (!first || !isRegularXyzMaterial(first, xyz) || !isRegularXyzMaterial(card, xyz)) return false;
    return (
      canUseEmz(snapshot, [chosen[0], card.instanceId], 0) ||
      canUseEmz(snapshot, [chosen[0], card.instanceId], 1)
    );
  }
  if (
    isAltXyzMaterial(card, xyz, snapshot) &&
    (canUseEmz(snapshot, [card.instanceId], 0) || canUseEmz(snapshot, [card.instanceId], 1))
  ) {
    return true;
  }
  if (!isRegularXyzMaterial(card, xyz)) return false;
  return pool.some(
    (m) =>
      m.instanceId !== card.instanceId &&
      isRegularXyzMaterial(m, xyz) &&
      (canUseEmz(snapshot, [card.instanceId, m.instanceId], 0) ||
        canUseEmz(snapshot, [card.instanceId, m.instanceId], 1))
  );
}

function canXyz(xyz: CardInstance, snapshot: PlayerSnapshot): boolean {
  if (STARTER_CARDS[xyz.definitionId]?.monsterFrame !== 'XYZ') return false;
  const pool = getControlledMonsters(snapshot, snapshot.self.id);
  const hasAlt = pool.some(
    (m) =>
      isAltXyzMaterial(m, xyz, snapshot) &&
      (canUseEmz(snapshot, [m.instanceId], 0) || canUseEmz(snapshot, [m.instanceId], 1))
  );
  if (hasAlt) return true;
  const reg = pool.filter((m) => isRegularXyzMaterial(m, xyz));
  if (reg.length < 2) return false;
  const emzMat = reg.find((m) => m.zone === 'EMZ');
  const matIds = emzMat ? [emzMat.instanceId] : [];
  return canUseEmz(snapshot, matIds, 0) || canUseEmz(snapshot, matIds, 1);
}

function getSynchroPool(snapshot: PlayerSnapshot): CardInstance[] {
  return getControlledMonsters(snapshot, snapshot.self.id).filter((c) => {
    const def = STARTER_CARDS[c.definitionId];
    return !c.isFaceDown && def !== undefined && def.rank === undefined;
  });
}

// Đúng 1 Tuner, ít nhất 1 non-Tuner, tổng cấp bằng cấp Synchro, còn ô EMZ.
function isSynchroSet(synchro: CardInstance, ids: string[], snapshot: PlayerSnapshot): boolean {
  if (ids.length < 2 || ids.length > 5) return false;
  const cards = getSynchroPool(snapshot).filter((c) => ids.includes(c.instanceId));
  if (cards.length !== ids.length) return false;
  if (cards.filter((c) => STARTER_CARDS[c.definitionId]?.isTuner).length !== 1) return false;
  const total = cards.reduce((sum, c) => sum + (STARTER_CARDS[c.definitionId]?.level ?? 4), 0);
  if (total !== STARTER_CARDS[synchro.definitionId]?.level) return false;
  return canUseEmz(snapshot, ids, 0) || canUseEmz(snapshot, ids, 1);
}

// Có tổ hợp hợp lệ nào chứa toàn bộ các lá đã chọn không.
function hasSynchroCombo(synchro: CardInstance, chosen: string[], snapshot: PlayerSnapshot): boolean {
  const rest = getSynchroPool(snapshot)
    .map((c) => c.instanceId)
    .filter((id) => !chosen.includes(id));
  const search = (start: number, ids: string[]): boolean =>
    isSynchroSet(synchro, ids, snapshot) ||
    rest.slice(start).some((id, i) => search(start + i + 1, [...ids, id]));
  return search(0, chosen);
}

function canSynchro(synchro: CardInstance, snapshot: PlayerSnapshot): boolean {

  if (STARTER_CARDS[synchro.definitionId]?.monsterFrame !== 'SYNCHRO') return false;
  return hasSynchroCombo(synchro, [], snapshot);
}

function isSynchroMaterial(
  card: CardInstance,
  synchro: CardInstance,
  chosen: string[],
  snapshot: PlayerSnapshot
): boolean {
  if (chosen.includes(card.instanceId)) return true;
  if (!getSynchroPool(snapshot).some((c) => c.instanceId === card.instanceId)) return false;
  return hasSynchroCombo(synchro, [...chosen, card.instanceId], snapshot);
}

function canActivateEffect(card: CardInstance, snapshot: PlayerSnapshot): boolean {
  const def = STARTER_CARDS[card.definitionId];
  const ign = def?.effects?.find((e) => e.trigger === 'IGNITION');
  if (!ign || card.isFaceDown) return false;
  if (ign.cost?.type === 'DETACH_XYZ' && card.overlays.length < ign.cost.amount) return false;
  if (card.effectUsedTurn === snapshot.turnNumber) return false;
  if (
    ign.target?.side === 'OPP' &&
    ign.target.zone === 'SPELL_TRAP' &&
    ign.target.filter?.face === 'FACE_DOWN'
  ) {
    return snapshot.opponent.spellTraps.some((s) => s !== null && isHiddenCard(s));
  }
  if (
    !ign.target &&
    ign.actions.length > 0 &&
    ign.actions.every(
      (a) => a.op === 'DESTROY' && 'selector' in a && a.selector?.ref === 'ALL' && a.selector.side === 'OPP'
    )
  ) {
    const hasOppMon =
      snapshot.opponent.board.some((c) => c !== null) ||
      snapshot.emz.some((c) => c?.controllerId === snapshot.opponent.id);
    const hasOppSt = snapshot.opponent.spellTraps.some((c) => c !== null);
    const wantsMon = ign.actions.some(
      (a) => a.op === 'DESTROY' && 'selector' in a && a.selector.ref === 'ALL' && a.selector.zone === 'MONSTERS'
    );
    const wantsSt = ign.actions.some(
      (a) => a.op === 'DESTROY' && 'selector' in a && a.selector.ref === 'ALL' && a.selector.zone === 'SPELL_TRAP'
    );
    if ((wantsMon && hasOppMon) || (wantsSt && hasOppSt)) return true;
    return false;
  }
  return true;
}

function describeCard(def: (typeof STARTER_CARDS)[string]): string {
  return formatCardEffect(def);
}

function findLiveCard(snapshot: PlayerSnapshot, target: CardInstance | null): CardInstance | null {
  if (!target) return null;
  const selfPools: ReadonlyArray<ReadonlyArray<CardInstance | null>> = [
    snapshot.self.hand,
    snapshot.self.board,
    snapshot.self.spellTraps,
    snapshot.self.extraDeck,
    snapshot.self.graveyard,
    snapshot.emz,
    snapshot.opponent.graveyard,
  ];
  for (const pool of selfPools) {
    for (const item of pool) {
      if (item && item.instanceId === target.instanceId) return item;
    }
  }
  if (snapshot.self.fieldSpell?.instanceId === target.instanceId) return snapshot.self.fieldSpell;
  for (const item of snapshot.opponent.board) {
    if (item && !isHiddenCard(item) && item.instanceId === target.instanceId) return item;
  }
  for (const item of snapshot.opponent.spellTraps) {
    if (item && !isHiddenCard(item) && item.instanceId === target.instanceId) return item;
  }
  if (
    snapshot.opponent.fieldSpell &&
    !isHiddenCard(snapshot.opponent.fieldSpell) &&
    snapshot.opponent.fieldSpell.instanceId === target.instanceId
  ) {
    return snapshot.opponent.fieldSpell;
  }
  return target;
}

function canPlaySpellNow(card: CardInstance, snapshot: PlayerSnapshot, fromHand: boolean): boolean {

  const def = STARTER_CARDS[card.definitionId];
  if (!def || def.kind !== 'SPELL') return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  const spellKind = def.spellKind ?? 'NORMAL';
  if (fromHand && spellKind !== 'FIELD' && !snapshot.self.spellTraps.some((s) => s === null)) {
    return false;
  }
  const dslEff = def.effects?.find((e) => e.trigger === 'ON_ACTIVATE');
  if (dslEff?.actions.some((a) => a.op === 'FUSION_SUMMON')) {
    return snapshot.self.extraDeck.some((f) => canFuse(f, snapshot));
  }
  if (dslEff?.target?.side === 'OPP' && dslEff.target.zone === 'MONSTERS') {
    return enemyHasAnyMonster(snapshot);
  }
  if (dslEff?.target?.side === 'SELF' && dslEff.target.zone === 'MONSTERS') {
    return getControlledMonsters(snapshot, snapshot.self.id).some((m) => !m.isFaceDown);
  }
  if (dslEff?.actions.some((a) => a.op === 'SPECIAL_SUMMON' && a.from === 'GRAVEYARD')) {
    return (
      snapshot.self.board.some((s) => s === null) &&
      snapshot.self.graveyard.some((g) => STARTER_CARDS[g.definitionId]?.kind === 'MONSTER')
    );
  }
  return true;
}

function canSetCardNow(card: CardInstance, snapshot: PlayerSnapshot): boolean {

  const def = STARTER_CARDS[card.definitionId];
  if (!def || def.kind !== 'TRAP') return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  return snapshot.self.spellTraps.some((s) => s === null);
}

function canSummonCardNow(card: CardInstance, snapshot: PlayerSnapshot): boolean {

  const def = STARTER_CARDS[card.definitionId];
  if (!def || def.kind !== 'MONSTER') return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  if (snapshot.self.normalSummonUsed) return false;
  const required = getRequiredTributes(def.level);
  const controlled = getControlledMonsters(snapshot, snapshot.self.id);
  if (controlled.length < required) return false;
  if (required === 0 && !snapshot.self.board.some((s) => s === null)) return false;
  return true;
}

function canPickEmzTribute(
  snapshot: PlayerSnapshot,
  summonCard: CardInstance,
  emzCard: CardInstance,
  tributeIds: string[]
): boolean {
  if (tributeIds.includes(emzCard.instanceId)) return true;
  const boardIsFull = snapshot.self.board.every((s) => s !== null);
  if (!boardIsFull) return true;
  const required = getRequiredTributes(STARTER_CARDS[summonCard.definitionId]?.level ?? 0);
  const hasBoardTribute = tributeIds.some((id) =>
    snapshot.self.board.some((b) => b?.instanceId === id)
  );
  return hasBoardTribute || tributeIds.length + 1 < required;
}

function getFaceDownTrapStatus(
  card: CardInstance,
  snapshot: PlayerSnapshot
): 'NONE' | 'TRAP_ARMED' | 'TRAP_ALERT' {
  if (!card.isFaceDown || snapshot.winnerId) return 'NONE';
  const def = STARTER_CARDS[card.definitionId];
  if (!def || def.kind !== 'TRAP') return 'NONE';
  if (card.setTurn !== undefined && card.setTurn >= snapshot.turnNumber) return 'NONE';
  if (snapshot.activePlayerId === snapshot.self.id) return 'NONE';

  const hasOnAttack = def.effects?.some((e) => e.trigger === 'ON_ATTACK_DECLARED');
  const hasOnSummon = def.effects?.some((e) => e.trigger === 'ON_OPP_SUMMON');
  if (hasOnAttack) {
    if (snapshot.turnNumber <= 1) return 'NONE';
    const oppHasAttacker =
      snapshot.opponent.board.some(
        (s) => s !== null && !isHiddenCard(s) && s.position === 'ATK'
      ) ||
      snapshot.emz.some(
        (m) =>
          m !== null &&
          m.controllerId === snapshot.opponent.id &&
          !m.isFaceDown &&
          m.position === 'ATK'
      );
    if (!oppHasAttacker) return 'NONE';
    return snapshot.phase === 'BATTLE' ? 'TRAP_ALERT' : 'TRAP_ARMED';
  }

  if (hasOnSummon) {
    return snapshot.phase !== 'BATTLE' ? 'TRAP_ARMED' : 'NONE';
  }

  return 'NONE';
}

function showActionToast(text: string) {
  document.querySelectorAll('.drag-toast').forEach((n) => n.remove());
  const el = document.createElement('div');
  el.className = 'drag-toast';
  el.textContent = text;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1700);
}

function OpponentBossAvatar() {
  return (
    <svg className="opp-boss-svg" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="oppBgGlow" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#6b1a24" />
          <stop offset="58%" stopColor="#210912" />
          <stop offset="100%" stopColor="#07050a" />
        </radialGradient>
        <linearGradient id="oppHelmMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#677087" />
          <stop offset="48%" stopColor="#252936" />
          <stop offset="100%" stopColor="#101219" />
        </linearGradient>
        <linearGradient id="oppHornGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5d98a" />
          <stop offset="52%" stopColor="#a87630" />
          <stop offset="100%" stopColor="#4f3311" />
        </linearGradient>
        <radialGradient id="oppEyeCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff0b5" />
          <stop offset="35%" stopColor="#ff4747" />
          <stop offset="100%" stopColor="#850c1a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" fill="url(#oppBgGlow)" />
      <path d="M18 26 L9 10 L21 19 Z" fill="url(#oppHornGold)" stroke="#1b1109" strokeWidth="1" />
      <path d="M46 26 L55 10 L43 19 Z" fill="url(#oppHornGold)" stroke="#1b1109" strokeWidth="1" />
      <path d="M32 7 L36 16 L32 19 L28 16 Z" fill="url(#oppHornGold)" stroke="#1b1109" strokeWidth="0.9" />
      <path d="M16 25 L23 17 L32 14 L41 17 L48 25 L49 38 L42 50 L32 56 L22 50 L15 38 Z" fill="url(#oppHelmMetal)" stroke="#090a0f" strokeWidth="1.6" />
      <path d="M19 27 L25 20 L32 18 L39 20 L45 27 L44 33 L32 29 L20 33 Z" fill="#131620" stroke="#7c879f" strokeWidth="0.6" strokeOpacity="0.45" />
      <path d="M18 33 L32 30 L46 33 L43 44 L32 51 L21 44 Z" fill="#07050a" stroke="#a87630" strokeWidth="0.9" strokeOpacity="0.65" />
      <path d="M32 30 L32 51" stroke="#3c4457" strokeWidth="1.2" />
      <path d="M23 39 L28 43 L24 46 Z" fill="#2c3242" />
      <path d="M41 39 L36 43 L40 46 Z" fill="#2c3242" />
      <ellipse cx="32" cy="36" rx="11" ry="6" fill="url(#oppEyeCore)" />
      <path d="M22.5 36 Q32 29.5 41.5 36 Q32 42.5 22.5 36 Z" fill="#2d070e" stroke="#f0a25d" strokeWidth="1.1" />
      <circle cx="32" cy="36" r="3.4" fill="#ff3c42" />
      <ellipse cx="32" cy="36" rx="1.2" ry="3.1" fill="#fff2c2" />
      <path d="M32 14 L32 28" stroke="#f2d488" strokeWidth="1.2" strokeOpacity="0.7" />
      <circle cx="32" cy="24" r="1.8" fill="#d93844" stroke="#f5d98a" strokeWidth="0.7" />
    </svg>
  );
}

function HandCardsIcon() {
  return (
    <svg className="opp-hand-icon" viewBox="0 0 24 20" aria-hidden="true">
      <rect x="2" y="3.5" width="9" height="13" rx="1.4" transform="rotate(-14 6.5 10)" fill="#2a1d32" stroke="#c9a24b" strokeWidth="1.2" />
      <rect x="7.5" y="2.2" width="9" height="13.5" rx="1.4" fill="#3a212e" stroke="#e4c171" strokeWidth="1.25" />
      <rect x="13" y="3.5" width="9" height="13" rx="1.4" transform="rotate(14 17.5 10)" fill="#2a1d32" stroke="#c9a24b" strokeWidth="1.2" />
      <path d="M12 6.2 L13.8 9 L12 11.8 L10.2 9 Z" fill="#f2d388" />
    </svg>
  );
}

function GyTopArt({ card }: { card: CardInstance | undefined }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  if (!card || failedId === card.definitionId) return null;
  return (
    <img
      key={card.definitionId}
      src={getCardArtUrl(card.definitionId)}
      alt=""
      className="pile-gy-art"
      draggable={false}
      onError={() => setFailedId(card.definitionId)}
    />
  );
}

function CardArtwork({ cardId, name }: { cardId: string; name: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <div className="card-art-fallback">{getInitials(name)}</div>;
  }

  return (
    <img
      src={getCardArtUrl(cardId)}
      alt={name}
      className="card-art-img"
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

interface CardTileProps {
  card: CardInstance;
  selected?: boolean;
  highlight?: 'NONE' | 'ACTION' | 'TARGET' | 'ATTACK' | 'TRIBUTE';
  glow?: 'NONE' | 'SUMMON' | 'SPELL' | 'TRAP' | 'MATERIAL';
  disabled?: boolean;
  compact?: boolean;
  ownerSide?: 'self' | 'opp';
  slotIndex?: number;
  canAttackNow?: boolean;
  canChangePos?: boolean;
  attackLock?: string;
  onDoubleClick?: () => void;
  hasEffectReady?: boolean;
  onClick?: () => void;
  onInspect?: () => void;
}

// Lá bài phóng to khi rê chuột. Chỉ CardTile dùng, nên không bao giờ hiện bài ẩn.
function CardPreview({ card, left, top }: { card: CardInstance; left: number; top: number }) {
  const def = STARTER_CARDS[card.definitionId];
  if (!def) return null;
  const isMonster = def.kind === 'MONSTER';
  const frame = isMonster ? (def.monsterFrame ?? 'NORMAL') : def.kind;
  const attrLabel = isMonster ? getCardAttributeLabel(def.attribute) : null;
  const typeLine = !isMonster
    ? def.kind === 'TRAP'
      ? 'Bài bẫy'
      : def.spellKind === 'FIELD'
        ? 'Phép sân'
        : 'Bài phép'
    : [
        'Quái',
        def.monsterFrame === 'FUSION' ? 'Fusion' : def.monsterFrame === 'XYZ' ? 'Xyz' : def.monsterFrame === 'SYNCHRO' ? 'Synchro' : null,
        def.isTuner ? 'Tuner' : null,
      ]
        .filter(Boolean)
        .join(' / ') + (attrLabel ? ' · ' + attrLabel : '');

  return createPortal(
    <div className={`card-preview preview-${frame.toLowerCase()}`} style={{ left, top }}>
      <div className="preview-head">
        <div className="preview-name">{def.name}</div>
        <CardCornerBadge def={def} size="lg" />
      </div>
      {isMonster && (
        <div className="preview-stars">
          {def.rank !== undefined ? `Rank ${def.rank} ` : ''}
          {'★'.repeat(def.rank ?? def.level ?? 4)}
        </div>
      )}
      <div className="preview-art">
        <CardArtwork key={def.id} cardId={def.id} name={def.name} />
      </div>
      <div className="preview-text">
        <div className="preview-type">[{typeLine}]</div>
        <div>{describeCard(def)}</div>
        {card.overlays.length > 0 && <div>Overlay: {card.overlays.length}</div>}
      </div>
      {isMonster && (
        <div className="preview-stats">
          <span>ATK {card.currentAttack}</span>
          <span>DEF {card.currentDefense}</span>
        </div>
      )}
    </div>,
    document.body
  );
}

function CardTile({
  card,
  selected = false,
  highlight = 'NONE',
  glow = 'NONE',
  disabled = false,
  compact = false,
  hasEffectReady = false,
  ownerSide,
  slotIndex,
  canAttackNow = false,
  canChangePos = false,
  attackLock,
  onDoubleClick,
  onClick,
  onInspect,
}: CardTileProps) {
  const def = STARTER_CARDS[card.definitionId];
  const [preview, setPreview] = useState<{ left: number; top: number } | null>(null);
  if (!def) return null;

  const isMonster = def.kind === 'MONSTER';
  const isField = def.kind === 'SPELL' && def.spellKind === 'FIELD';
  const isExtra =
    def.monsterFrame === 'FUSION' ||
    def.monsterFrame === 'XYZ' ||
    def.monsterFrame === 'SYNCHRO';
  const isEffectMonster =
    isMonster &&
    !isExtra &&
    (def.monsterFrame === 'EFFECT' || (!def.monsterFrame && Boolean(def.effects?.length)));
  const kindClass =
    def.kind === 'TRAP'
      ? 'card-trap'
      : isField
        ? 'card-field'
        : def.kind === 'SPELL'
          ? 'card-spell'
          : 'card-monster';

  const classes = [
    'card',
    kindClass,
    isMonster ? 'card-is-monster' : 'card-is-st',
    isMonster && !isExtra ? (isEffectMonster ? 'card-effect' : 'card-normal') : '',
    def.monsterFrame === 'FUSION' ? 'card-fusion' : '',
    def.monsterFrame === 'XYZ' ? 'card-xyz' : '',
    def.monsterFrame === 'SYNCHRO' ? 'card-synchro' : '',
    compact ? 'card-compact' : '',
    isMonster && (def.level ?? 0) >= 7 ? 'card-boss' : '',
    card.position === 'DEF' ? 'card-def' : '',
    card.isFaceDown ? 'card-facedown-self' : '',
    selected ? 'card-selected' : '',
    highlight === 'ACTION' ? 'card-playable' : '',
    highlight === 'TARGET' ? 'card-target' : '',
    highlight === 'ATTACK' ? 'card-ready-attack' : '',
    highlight === 'TRIBUTE' ? 'card-tribute' : '',
    glow === 'SUMMON' || glow === 'MATERIAL' ? 'card-glow-summon' : '',
    glow === 'SPELL' ? 'card-glow-spell' : '',
    glow === 'TRAP' ? 'card-glow-trap' : '',
    disabled ? 'card-dim' : '',
    hasEffectReady ? 'card-effect-ready' : '',
    !onClick ? 'card-inert' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const starCount = Math.max(1, Math.min(12, def.rank ?? def.level ?? 4));
  const compactBadge =
    def.rank !== undefined
      ? `R${def.rank}${card.overlays.length > 0 ? ` \u25c6${card.overlays.length}` : ''}`
      : `\u2605${def.level ?? 4}`;

  return (
    <button
      type="button"
      className={classes}
      onClick={() => {
        setPreview(null);
        if (onClick) onClick();
        else if (onInspect) onInspect();
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        const width = 300;
        const height = Math.min(480, window.innerHeight - 16);
        const right = r.right + 14;
        const left = right + width > window.innerWidth - 8 ? Math.max(8, r.left - width - 14) : right;
        const top = Math.max(8, Math.min(r.top + r.height / 2 - height / 2, window.innerHeight - height - 8));
        setPreview({ left, top });
      }}
      onPointerLeave={() => setPreview(null)}
      onMouseEnter={onInspect}
      onFocus={onInspect}
      onDoubleClick={onDoubleClick}
      data-iid={card.instanceId}
      data-owner={ownerSide}
      data-slot-index={slotIndex !== undefined ? String(slotIndex) : undefined}
      data-pos={isMonster ? (card.position ?? 'ATK') : undefined}
      data-can-attack={canAttackNow ? 'true' : undefined}
      data-can-rotate={canChangePos ? 'true' : undefined}
      data-attack-lock={attackLock}
    >
      <div className="card-name-row">
        <span className="card-name" title={def.name}>
          {def.name}
        </span>
        <CardCornerBadge def={def} size="sm" />
      </div>

      {isMonster && (
        <div
          className={`card-stars-row${def.rank !== undefined ? ' is-rank' : ''}${def.isTuner ? ' is-tuner' : ''}${starCount >= 9 ? ' is-dense' : ''}`}
          aria-label={def.rank !== undefined ? `Rank ${starCount}` : `Cấp ${starCount}`}
        >
          <div className="card-stars-list">
            {Array.from({ length: starCount }).map((_, idx) => (
              <span key={idx} className="card-star">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.2l2.9 6.26 6.84.74-5.12 4.62 1.4 6.72L12 17.15l-6.02 3.39 1.4-6.72L2.26 9.2l6.84-.74L12 2.2z" />
                </svg>
              </span>
            ))}
          </div>
          {def.rank !== undefined && card.overlays.length > 0 && (
            <span className="card-overlay-pip">&#9670;{card.overlays.length}</span>
          )}
        </div>
      )}

      {isMonster && (
        <div className="card-compact-top">
          <span className="card-badge badge-lv">{compactBadge}</span>
          <span className="card-compact-right">
            {hasEffectReady && (
              <span className="card-compact-icon card-compact-fx" title="Có thể kích hoạt hiệu ứng">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" />
                </svg>
              </span>
            )}
            {card.isFaceDown ? (
              <span className="card-compact-down">ÚP</span>
            ) : card.position === 'DEF' ? (
              <span className="card-compact-icon card-compact-def" title="Thế Phòng thủ">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 3l8 3.2v5.4c0 4.6-3.2 8.7-8 9.9-4.8-1.2-8-5.3-8-9.9V6.2L12 3z" />
                </svg>
              </span>
            ) : null}
            <CardCornerBadge def={def} size="xs" />
          </span>
        </div>
      )}

      <div className="card-art">
        <CardArtwork key={def.id} cardId={def.id} name={def.name} />
      </div>

      {isMonster && (
        <div className="card-stats">
          <span className="stat-atk">
            <small>ATK</small>
            <strong>{card.currentAttack}</strong>
          </span>
          <span className="stat-sep" aria-hidden="true" />
          <span className="stat-def">
            <small>DEF</small>
            <strong>{card.currentDefense}</strong>
          </span>
        </div>
      )}

      {preview && <CardPreview card={card} left={preview.left} top={preview.top} />}
    </button>
  );
}

function HiddenMonsterTile({
  label,
  highlightTarget,
  ownerSide,
  slotIndex,
  onClick,
}: {
  label: string;
  highlightTarget: boolean;
  ownerSide?: 'self' | 'opp';
  slotIndex?: number;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`hidden-card-tile ${highlightTarget ? 'card-target' : ''}`}
      data-owner={ownerSide}
      data-slot-index={slotIndex !== undefined ? String(slotIndex) : undefined}
      onClick={onClick}
    >
      <div className="hidden-card-inner">
        <span className="hidden-card-label">{label}</span>
      </div>
    </button>
  );
}

function SpellTrapSquare({
  slot,
  emptyLabel,
  isField,
  isSelf,
  highlight,
  selected,
  onClick,
  onInspect,
}: {
  slot: PublicBoardSlot;
  emptyLabel: string;
  isField?: boolean;
  isSelf: boolean;
  highlight?: 'NONE' | 'SET' | 'PLAY' | 'TARGET' | 'TRAP_ARMED' | 'TRAP_ALERT';
  selected?: boolean;
  onClick?: () => void;
  onInspect?: (card: CardInstance) => void;
}) {
  const classes = [
    'st-slot',
    isField ? 'st-field' : '',
    highlight === 'SET' ? 'slot-summon' : '',
    highlight === 'PLAY' ? 'st-ready' : '',
    highlight === 'TARGET' ? 'st-target' : '',
    highlight === 'TRAP_ARMED' ? 'st-trap-armed' : '',
    highlight === 'TRAP_ALERT' ? 'st-trap-alert' : '',
    selected ? 'card-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!slot) {
    return (
      <button type="button" className={classes} onClick={onClick} disabled={!onClick}>
        <span className="st-empty">{emptyLabel}</span>
      </button>
    );
  }

  if (isHiddenCard(slot)) {
    return (
      <div className={`${classes} st-back`} title="Lá bài úp" onClick={onClick}>
        <div className="st-back-inner">{isField ? 'F' : ''}</div>
      </div>
    );
  }

  const def = STARTER_CARDS[slot.definitionId];
  if (!def) return null;

  return (
    <button
      type="button"
      className={`${classes} ${slot.isFaceDown && isSelf ? 'st-facedown-self' : ''} ${
        def.kind === 'TRAP' ? 'st-kind-trap' : isField ? 'st-kind-field' : 'st-kind-spell'
      }`}
      title={def.name}
      data-iid={slot.instanceId}
      onClick={() => {
        if (onClick) onClick();
        else if (onInspect) onInspect(slot);
      }}
      onMouseEnter={() => onInspect?.(slot)}
      onFocus={() => onInspect?.(slot)}
    >
      <CardArtwork key={def.id} cardId={def.id} name={def.name} />
      {slot.isFaceDown && isSelf && <span className="st-tag">ÚP</span>}
    </button>
  );
}

function CardListModal({
  title,
  cards,
  emptyText,
  onClose,
}: {
  title: string;
  cards: CardInstance[];
  emptyText: string;
  onClose: () => void;
}) {
  const [focused, setFocused] = useState<CardInstance | null>(cards[0] ?? null);
  const focusedDef = focused ? STARTER_CARDS[focused.definitionId] : undefined;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            {title} ({cards.length})
          </h3>
          <button type="button" className="btn btn-compact btn-secondary" onClick={onClose}>
            Đóng
          </button>
        </div>
        {focused && focusedDef && (
          <div className="modal-preview">
            <strong>{focusedDef.name}</strong>
            <span>{describeCard(focusedDef)}</span>
          </div>
        )}
        {cards.length === 0 ? (
          <p className="muted-text">{emptyText}</p>
        ) : (
          <div className="modal-grid">
            {cards.map((c) => (
              <CardTile
                key={c.instanceId}
                card={c}
                compact
                selected={focused?.instanceId === c.instanceId}
                onInspect={() => setFocused(c)}
                onClick={() => setFocused(c)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LogModal({
  logs,
  onExit,
  onClose,
}: {
  logs: LogEntry[];
  onExit: () => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>NHẬT KÝ TRẬN</h3>
          <div className="modal-actions">
            <button type="button" className="btn btn-compact btn-danger" onClick={onExit}>
              Thoát trận
            </button>
            <button type="button" className="btn btn-compact btn-secondary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
        <div className="log-list modal-log-list">
          {logs.length === 0 ? (
            <p className="muted-text">Chưa có hành động nào.</p>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="log-item">
                {entry.text}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function LobbyView() {
  return <HomeHub />;
}

function BoardView({ snapshot }: { snapshot: PlayerSnapshot }) {
  const {
    playerName,
    opponentName,
    opponentConnected,
    roomCode,
    deckId,
    customDecks,
    activeCustomDeckId,
    turnDeadline,
    logs,
    errorMessage,
    sendCommand: sendRawCommand,
    resetToLobby,
  } = useGameStore();

  const [pending, setPending] = useState<PendingAction>({ kind: 'NONE' });
  const [timeLeft, setTimeLeft] = useState(0);
  const [listModal, setListModal] = useState<{ title: string; cards: CardInstance[]; emptyText: string } | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(null);
  const [askLeave, setAskLeave] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [bgmOn, setBgmOn] = useState(() => isBgmEnabled());
  const openingDrawDone = useGameStore((s) => s.openingDrawDone);
  const profile = useProfile();
  const arenaSkin = resolveArenaSkinTheme(profile.activeSkinId);
  const arenaSkinStyle = {
    '--arena-skin-bg': arenaSkin.bg,
    '--arena-skin-line': arenaSkin.line,
    '--arena-skin-slot': arenaSkin.slot,
    '--arena-skin-surface': arenaSkin.surface,
    '--arena-skin-emz': arenaSkin.emz,
    '--arena-skin-center': arenaSkin.centerLine,
    '--arena-skin-accent': arenaSkin.accent,
  } as CSSProperties;

  const myDeck = customDecks.find((d) => d.id === activeCustomDeckId);
  const myAceId = myDeck ? resolveCustomAceId(myDeck) : getDeckInfo(deckId).aceId;

  const isMyTurn = snapshot.activePlayerId === snapshot.self.id && !snapshot.winnerId;
  const enemyHasMonsters = enemyHasAnyMonster(snapshot);
  const canAttackTurn = snapshot.turnNumber > 1 && snapshot.phase !== 'MAIN2';

  const sendCommand = (command: Parameters<typeof sendRawCommand>[0]) => {
    if (
      snapshot.phase === 'BATTLE' &&
      command.type !== 'ATTACK' &&
      command.type !== 'END_TURN' &&
      command.type !== 'NEXT_PHASE'
    ) {
      sendRawCommand({ type: 'NEXT_PHASE' });
    }
    sendRawCommand(command);
  };

  const pendingCard = pending.kind === 'NONE' ? null : pending.card;
  const xyzAvailable = snapshot.self.extraDeck.some((x) => canXyz(x, snapshot));
  const synchroAvailable = snapshot.self.extraDeck.some((x) => canSynchro(x, snapshot));
  const materialChoices: { card: CardInstance; usable: boolean }[] =
    pending.kind === 'XYZ_MATERIAL'
      ? getControlledMonsters(snapshot, snapshot.self.id).flatMap((c) => {
          if (!isXyzMaterial(c, pending.card, snapshot)) return [];
          return [
            {
              card: c,
              usable: canPickXyzMaterial(c, pending.card, pending.materialIds, snapshot),
            },
          ];
        })
      : pending.kind === 'SYNCHRO_MATERIAL'
        ? getSynchroPool(snapshot)
            .filter((c) => isSynchroMaterial(c, pending.card, [], snapshot))
            .map((c) => ({ card: c, usable: isSynchroMaterial(c, pending.card, pending.materialIds, snapshot) }))
        : pending.kind === 'FUSION_MATERIAL'
          ? getFusionPool(snapshot)
              .filter((c) => isFusionMaterial(c, pending.fusion, [], snapshot))
              .map((c) => ({ card: c, usable: isFusionMaterial(c, pending.fusion, pending.materialIds, snapshot) }))
          : [];
  const canOpenSkill = isMyTurn && (pending.kind === 'NONE' || pending.kind === 'MONSTER_ACTION');
  const effectCards = [...snapshot.self.board, ...snapshot.emz.filter((c) => c?.controllerId === snapshot.self.id)]
    .flatMap((c) => (c && canActivateEffect(c, snapshot) ? [c] : []));
  const previewCard = findLiveCard(snapshot, inspectedCard ?? pendingCard);
  const previewDef = previewCard ? STARTER_CARDS[previewCard.definitionId] : undefined;

  useEffect(() => {
    setPending({ kind: 'NONE' });
  }, [snapshot.turnNumber, snapshot.activePlayerId, snapshot.winnerId, snapshot.phase]);

  const directRef = useRef({
    snapshot,
    isMyTurn,
    canAttackTurn,
    enemyHasMonsters,
    sendCommand,
    setPending,
  });
  directRef.current = {
    snapshot,
    isMyTurn,
    canAttackTurn,
    enemyHasMonsters,
    sendCommand,
    setPending,
  };

  useEffect(() => {
    const onCardAction = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        type: 'ATTACK_TARGET' | 'ATTACK_DIRECT' | 'CHANGE_POS';
        attackerId?: string;
        targetId?: string;
        targetSlot?: number;
        instanceId?: string;
        desired?: 'ATK' | 'DEF';
      }>).detail;
      if (!detail) return;
      const cur = directRef.current;
      const snap = cur.snapshot;

      if (!cur.isMyTurn) {
        showActionToast('Chưa đến lượt của bạn');
        return;
      }

      if (detail.type === 'CHANGE_POS' && detail.instanceId) {
        const monster = getControlledMonsters(snap, snap.self.id).find(
          (m) => m.instanceId === detail.instanceId
        );
        if (!monster) return;
        if (detail.desired && monster.position === detail.desired) return;
        if (monster.summonedTurn === snap.turnNumber && monster.isFaceDown) {
          showActionToast('Quái vừa úp trong lượt này chưa lật được');
          return;
        }
        if (monster.hasAttacked) {
          showActionToast('Quái đã tấn công trong lượt này không thể đổi thế');
          return;
        }
        if (monster.hasChangedPosition) {
          showActionToast('Mỗi quái chỉ đổi thế được 1 lần mỗi lượt');
          return;
        }
        unlockSfx();
        playSfx('uiClick');
        cur.sendCommand({ type: 'CHANGE_POSITION', instanceId: monster.instanceId });
        cur.setPending({ kind: 'NONE' });
        return;
      }

      if ((detail.type === 'ATTACK_TARGET' || detail.type === 'ATTACK_DIRECT') && detail.attackerId) {
        if (snap.turnNumber === 1) {
          showActionToast('Lượt đầu tiên không được tấn công');
          return;
        }
        if (snap.phase === 'MAIN2') {
          showActionToast('Đã ở Main Phase 2 — không thể tấn công tiếp');
          return;
        }
        const attacker = getControlledMonsters(snap, snap.self.id).find(
          (m) => m.instanceId === detail.attackerId
        );
        if (!attacker || attacker.isFaceDown || attacker.position !== 'ATK') {
          showActionToast('Chỉ quái ở thế ATK mới tấn công được');
          return;
        }
        if (attacker.hasAttacked) {
          showActionToast('Quái này đã tấn công trong lượt');
          return;
        }
        if (detail.type === 'ATTACK_DIRECT') {
          if (cur.enemyHasMonsters) {
            showActionToast('Kéo thẳng vào 1 quái đối thủ để tấn công');
            return;
          }
          unlockSfx();
          cur.sendCommand({ type: 'ATTACK', attackerId: attacker.instanceId });
          cur.setPending({ kind: 'NONE' });
          return;
        }
        unlockSfx();
        cur.sendCommand({
          type: 'ATTACK',
          attackerId: attacker.instanceId,
          targetId: detail.targetId,
          targetSlot: detail.targetSlot,
        });
        cur.setPending({ kind: 'NONE' });
      }
    };

    window.addEventListener('ygo:card-action', onCardAction);
    return () => window.removeEventListener('ygo:card-action', onCardAction);
  }, []);

  const winnerId = snapshot.winnerId;
  const selfId = snapshot.self.id;

  useEffect(() => {
    preloadSfx();
    preloadResultMusic();
  }, []);

  useEffect(() => {
    unlockBgmOnGesture();
    return () => {
      syncBgmPlayback(false);
      stopResultMusic();
    };
  }, []);

  useEffect(() => {
    if (winnerId) {
      playResultMusic(winnerId === selfId ? 'WIN' : 'LOSE');
      return;
    }
    stopResultMusic();
    syncBgmPlayback(true);
  }, [winnerId, selfId]);

  useEffect(() => {
    const tick = () => {
      if (!turnDeadline || snapshot.winnerId) {
        setTimeLeft(0);
        return;
      }
      setTimeLeft(Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [turnDeadline, snapshot.winnerId]);

  const toggleMaterial = (card: CardInstance) => {
    if (pending.kind !== 'FUSION_MATERIAL') return;
    if (!isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot)) return;
    const materialIds = pending.materialIds.includes(card.instanceId)
      ? pending.materialIds.filter((id) => id !== card.instanceId)
      : [...pending.materialIds, card.instanceId];
    const required = STARTER_CARDS[pending.fusion.definitionId]?.fusionMaterials?.length ?? 0;
    if (materialIds.length <= required) setPending({ ...pending, materialIds });
  };

  const materialsReady = (): boolean => {
    if (pending.kind === 'SUMMON_TRIBUTE') return pending.tributeIds.length === pending.required;
    if (pending.kind === 'XYZ_MATERIAL') return isXyzSet(pending.card, pending.materialIds, snapshot);
    if (pending.kind === 'SYNCHRO_MATERIAL') return isSynchroSet(pending.card, pending.materialIds, snapshot);
    if (pending.kind === 'FUSION_MATERIAL') {
      const required = STARTER_CARDS[pending.fusion.definitionId]?.fusionMaterials?.length ?? 0;
      return (
        pending.materialIds.length === required &&
        (canUseEmz(snapshot, pending.materialIds, 0) || canUseEmz(snapshot, pending.materialIds, 1))
      );
    }
    return false;
  };

  const confirmMaterials = () => {
    if (!materialsReady()) return;
    unlockSfx();
    playSfx('uiClick');
    if (pending.kind === 'SUMMON_TRIBUTE') {
      setPending({ kind: 'SUMMON', card: pending.card, tributeIds: pending.tributeIds });
      return;
    }
    if (pending.kind !== 'FUSION_MATERIAL' && pending.kind !== 'XYZ_MATERIAL' && pending.kind !== 'SYNCHRO_MATERIAL') return;
    const materialIds = pending.materialIds;
    const emzIndex = [0, 1].find((i) => canUseEmz(snapshot, materialIds, i));
    if (emzIndex === undefined) {
      showActionToast('Không còn ô EMZ trống');
      return;
    }
    if (pending.kind === 'FUSION_MATERIAL') {
      sendCommand({ type: 'FUSION_SUMMON', instanceId: pending.card.instanceId, fusionId: pending.fusion.instanceId, materialIds, emzIndex, position: 'ATK' });
    } else if (pending.kind === 'XYZ_MATERIAL') {
      sendCommand({ type: 'XYZ_SUMMON', instanceId: pending.card.instanceId, materialIds, emzIndex, position: 'ATK' });
    } else {
      sendCommand({ type: 'SYNCHRO_SUMMON', instanceId: pending.card.instanceId, materialIds, emzIndex, position: 'ATK' });
    }
    setPending({ kind: 'NONE' });
  };

  const toggleXyzMaterial = (card: CardInstance) => {
    if (pending.kind !== 'XYZ_MATERIAL') return;
    if (!canPickXyzMaterial(card, pending.card, pending.materialIds, snapshot)) return;
    const materialIds = pending.materialIds.includes(card.instanceId)
      ? pending.materialIds.filter((id) => id !== card.instanceId)
      : [...pending.materialIds, card.instanceId];
    setPending({ ...pending, materialIds });
  };

  const toggleSynchroMaterial = (card: CardInstance) => {
    if (pending.kind !== 'SYNCHRO_MATERIAL') return;
    if (!isSynchroMaterial(card, pending.card, pending.materialIds, snapshot)) return;
    const materialIds = pending.materialIds.includes(card.instanceId)
      ? pending.materialIds.filter((id) => id !== card.instanceId)
      : [...pending.materialIds, card.instanceId];
    setPending({ ...pending, materialIds });
  };

  const handleEffect = (card: CardInstance) => {
    const ign = STARTER_CARDS[card.definitionId]?.effects?.find((e) => e.trigger === 'IGNITION');
    if (ign?.target?.side === 'OPP' && ign.target.zone === 'SPELL_TRAP') {
      setPending({ kind: 'EFFECT_TARGET', card });
      return;
    }
    sendCommand({ type: 'ACTIVATE_EFFECT', instanceId: card.instanceId, effectId: ign?.id });
    setPending({ kind: 'NONE' });
  };

  const handleEffectTarget = (targetSlot: number) => {
    if (pending.kind !== 'EFFECT_TARGET') return;
    sendCommand({ type: 'ACTIVATE_EFFECT', instanceId: pending.card.instanceId, targetSlot });
    setPending({ kind: 'NONE' });
  };

  const handleHandClick = (card: CardInstance) => {
    setInspectedCard(card);
    if (!isMyTurn) return;

    if (pending.kind === 'FUSION_MATERIAL') {
      if (card.instanceId === pending.card.instanceId) setPending({ kind: 'NONE' });
      else toggleMaterial(card);
      return;
    }

    if (
      (pending.kind === 'SUMMON_TRIBUTE' ||
        pending.kind === 'SUMMON' ||
        pending.kind === 'SUMMON_TARGET' ||
        pending.kind === 'ST_READY' ||
        pending.kind === 'SPELL_TARGET') &&
      pending.card.instanceId === card.instanceId
    ) {
      setPending({ kind: 'NONE' });
      return;
    }

    const def = STARTER_CARDS[card.definitionId];
    if (!def) return;

    if (def.kind === 'MONSTER') {
      if (!canSummonCardNow(card, snapshot)) return;
      const req = getRequiredTributes(def.level);
      if (req > 0) {
        setPending({ kind: 'SUMMON_TRIBUTE', card, required: req, tributeIds: [] });
      } else {
        setPending({ kind: 'SUMMON', card, tributeIds: [] });
      }
      return;
    }

    const canPlay = def.kind === 'SPELL' ? canPlaySpellNow(card, snapshot, true) : false;
    const canSet = canSetCardNow(card, snapshot);
    if (!canPlay && !canSet) return;
    const activation = def.kind === 'SPELL' ? def.effects?.find((e) => e.trigger === 'ON_ACTIVATE') : undefined;
    if (canPlay && !canSet && activation?.target?.zone === 'MONSTERS') {
      handleTriggerSpellPlay(card);
      return;
    }
    setPending({ kind: 'ST_READY', card, canPlay, canSet });
  };

  const handleTriggerSpellPlay = (card: CardInstance) => {
    const def = STARTER_CARDS[card.definitionId];
    if (!def || def.kind !== 'SPELL') return;
    const dslEff = def.effects?.find((e) => e.trigger === 'ON_ACTIVATE');
    if (dslEff?.actions.some((a) => a.op === 'FUSION_SUMMON')) {
      setPending({ kind: 'FUSION_PICK', card });
    } else if (dslEff?.target?.side === 'OPP' && dslEff.target.zone === 'MONSTERS') {
      setPending({ kind: 'SPELL_TARGET', card, side: 'ENEMY' });
    } else if (dslEff?.target?.side === 'SELF' && dslEff.target.zone === 'MONSTERS') {
      setPending({ kind: 'SPELL_TARGET', card, side: 'SELF' });
    } else {
      sendCommand({ type: 'PLAY_SPELL', instanceId: card.instanceId });
      setPending({ kind: 'NONE' });
    }
  };

  const handleSelfMonsterClick = (slotIndex: number, monster: CardInstance | null) => {
    if (monster) setInspectedCard(monster);
    if (!isMyTurn) return;

    if (pending.kind === 'FUSION_MATERIAL') {
      if (monster) toggleMaterial(monster);
      return;
    }
    if (pending.kind === 'XYZ_MATERIAL') {
      if (monster) toggleXyzMaterial(monster);
      return;
    }
    if (pending.kind === 'SYNCHRO_MATERIAL') {
      if (monster) toggleSynchroMaterial(monster);
      return;
    }

    if (pending.kind === 'SUMMON_TRIBUTE' && monster) {
      if (
        slotIndex < 0 &&
        !canPickEmzTribute(snapshot, pending.card, monster, pending.tributeIds)
      ) {
        return;
      }
      const exists = pending.tributeIds.includes(monster.instanceId);
      const next = exists
        ? pending.tributeIds.filter((id) => id !== monster.instanceId)
        : [...pending.tributeIds, monster.instanceId];
      if (next.length <= pending.required) setPending({ ...pending, tributeIds: next });
      return;
    }

    if (pending.kind === 'SUMMON') {
      const canPlaceHere =
        slotIndex >= 0 &&
        (monster === null || pending.tributeIds.includes(monster.instanceId));
      if (!canPlaceHere) return;
      const def = STARTER_CARDS[pending.card.definitionId];
      if (def?.effects?.some((e) => e.trigger === 'ON_NORMAL_SUMMON' && e.target?.side === 'OPP' && e.target.zone === 'MONSTERS') && enemyHasMonsters) {
        setPending({
          kind: 'SUMMON_TARGET',
          card: pending.card,
          slotIndex,
          tributeIds: pending.tributeIds,
        });
        return;
      }
      sendCommand({
        type: 'NORMAL_SUMMON',
        instanceId: pending.card.instanceId,
        slotIndex,
        position: 'ATK',
        faceDown: false,
        tributeIds: pending.tributeIds,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'SPELL_TARGET' && pending.side === 'SELF' && monster && !monster.isFaceDown) {
      sendCommand({
        type: 'PLAY_SPELL',
        instanceId: pending.card.instanceId,
        targetId: monster.instanceId,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (!monster) return;
    if (pending.kind === 'MONSTER_ACTION' && pending.card.instanceId === monster.instanceId) {
      setPending({ kind: 'NONE' });
      return;
    }

    const canAttack = canAttackTurn && !monster.isFaceDown && monster.position === 'ATK' && !monster.hasAttacked;
    const canChangePos =
      (monster.summonedTurn !== snapshot.turnNumber || !monster.isFaceDown) && !monster.hasAttacked && !monster.hasChangedPosition;

    if (canAttack || canChangePos || canActivateEffect(monster, snapshot)) {
      setPending({ kind: 'MONSTER_ACTION', card: monster, canAttack, canChangePos });
    }
  };

  const handleOpponentMonsterClick = (slotIndex: number, slot: PublicBoardSlot) => {
    if (slot && !isHiddenCard(slot)) setInspectedCard(slot);
    if (!isMyTurn) return;

    const targetId = slot && !isHiddenCard(slot) ? slot.instanceId : undefined;
    const targetSlot = slot && isHiddenCard(slot) ? slotIndex : undefined;

    if (pending.kind === 'SUMMON_TARGET' && slot) {
      sendCommand({
        type: 'NORMAL_SUMMON',
        instanceId: pending.card.instanceId,
        slotIndex: pending.slotIndex,
        position: 'ATK',
        faceDown: false,
        tributeIds: pending.tributeIds,
        targetId,
        targetSlot,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY' && slot) {
      sendCommand({
        type: 'PLAY_SPELL',
        instanceId: pending.card.instanceId,
        targetId,
        targetSlot,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'MONSTER_ACTION' && pending.canAttack) {
      if (!enemyHasMonsters) {
        sendCommand({ type: 'ATTACK', attackerId: pending.card.instanceId });
        setPending({ kind: 'NONE' });
      } else if (slot) {
        sendCommand({
          type: 'ATTACK',
          attackerId: pending.card.instanceId,
          targetId,
          targetSlot,
        });
        setPending({ kind: 'NONE' });
      }
    }
  };

  const handleSelfStSlotClick = (slotIndex: number, card: CardInstance | null, isField: boolean) => {
    if (card) setInspectedCard(card);
    if (!isMyTurn) return;

    if (pending.kind === 'ST_READY' && pending.canSet && !card && !isField) {
      sendCommand({
        type: 'SET_SPELL_TRAP',
        instanceId: pending.card.instanceId,
        slotIndex,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (card && card.isFaceDown && canPlaySpellNow(card, snapshot, false)) {
      setPending({ kind: 'ST_ACTIVATE', card });
    }
  };

  const renderEmzSlot = (emzIdx: 0 | 1) => {
    const card = snapshot.emz[emzIdx];
    const isMine = card !== null && card.controllerId === snapshot.self.id;
    const isEnemy = card !== null && card.controllerId === snapshot.opponent.id;
    const isTribute =
      pending.kind === 'SUMMON_TRIBUTE' &&
      isMine &&
      card !== null &&
      canPickEmzTribute(snapshot, pending.card, card, pending.tributeIds);
    const isMaterial =
      pending.kind === 'FUSION_MATERIAL' &&
      card !== null &&
      isMine &&
      isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot);
    const isXyzCandidate =
      pending.kind === 'XYZ_MATERIAL' &&
      card !== null &&
      isMine &&
      isXyzMaterial(card, pending.card, snapshot);
    const canUseFx = isMyTurn && card !== null && isMine && canActivateEffect(card, snapshot);
    const isSynchroCandidate =
      pending.kind === 'SYNCHRO_MATERIAL' &&
      card !== null &&
      isMine &&
      isSynchroMaterial(card, pending.card, pending.materialIds, snapshot);
    const isTarget =
      isEnemy &&
      ((pending.kind === 'MONSTER_ACTION' && pending.canAttack) ||
        pending.kind === 'SUMMON_TARGET' ||
        (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY'));

    return (
      <div
        key={`emz_${emzIdx}`}
        className={`emz-slot ${isTarget ? 'slot-target' : ''} ${
          isTribute ? 'slot-summon' : ''
        }`}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          if (card && isMine) handleSelfMonsterClick(-1, card);
          if (card && isEnemy) handleOpponentMonsterClick(-1, card);
        }}
      >
        {card ? (
          <><CardTile card={card}
            compact
            selected={
              (pending.kind === 'SUMMON_TRIBUTE' && pending.tributeIds.includes(card.instanceId)) ||
              (pending.kind === 'FUSION_MATERIAL' && pending.materialIds.includes(card.instanceId)) ||
              (pending.kind === 'XYZ_MATERIAL' &&
                pending.materialIds.includes(card.instanceId)) ||
              (pending.kind === 'SYNCHRO_MATERIAL' &&
                pending.materialIds.includes(card.instanceId))
            }
            highlight={isTarget ? 'TARGET' : isTribute || isMaterial || isXyzCandidate || isSynchroCandidate ? 'TRIBUTE' : 'NONE'}
            hasEffectReady={pending.kind === 'NONE' && canUseFx}
            onInspect={() => setInspectedCard(card)}
            ownerSide={isMine ? 'self' : 'opp'}
            canAttackNow={isMine && isMyTurn && canAttackTurn && !card.isFaceDown && card.position === 'ATK' && !card.hasAttacked}
            canChangePos={isMine && isMyTurn && (card.summonedTurn !== snapshot.turnNumber || !card.isFaceDown) && !card.hasAttacked && !card.hasChangedPosition}
            attackLock={
              !isMine
                ? undefined
                : !isMyTurn
                  ? 'NOT_TURN'
                  : card.position !== 'ATK'
                    ? 'DEF'
                    : snapshot.turnNumber === 1
                      ? 'TURN1'
                      : snapshot.phase === 'MAIN2'
                        ? 'MAIN2'
                        : card.hasAttacked
                          ? 'ATTACKED'
                          : undefined
            }
            onDoubleClick={
              isMine
                ? () =>
                    window.dispatchEvent(
                      new CustomEvent('ygo:card-action', {
                        detail: { type: 'CHANGE_POS', instanceId: card.instanceId },
                      })
                    )
                : undefined
            }
            onClick={() => (isMine ? handleSelfMonsterClick(-1, card) : handleOpponentMonsterClick(-1, card))}
          />{isMine &&
            pending.kind === 'MONSTER_ACTION' &&
            pending.card.instanceId === card.instanceId &&
            (card.summonedTurn !== snapshot.turnNumber || !card.isFaceDown) &&
            !card.hasAttacked &&
            !card.hasChangedPosition && (
              <button
                type="button"
                className="mon-rotate-fab"
                title={card.position === 'ATK' ? 'Đổi sang Phòng thủ (DEF)' : 'Đổi sang Tấn công (ATK)'}
                aria-label={card.position === 'ATK' ? 'Đổi sang DEF' : 'Đổi sang ATK'}
                onClick={(e) => {
                  e.stopPropagation();
                  unlockSfx();
                  playSfx('uiClick');
                  sendCommand({ type: 'CHANGE_POSITION', instanceId: card.instanceId });
                  setPending({ kind: 'NONE' });
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 0 0-7.75 6h2.08A6 6 0 0 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35zM12 18a6 6 0 0 1-5.67-4H4.25A8 8 0 0 0 12 20c3.31 0 6.15-2.02 7.36-4.9l-1.9-.65A6 6 0 0 1 12 18z" />
                </svg>
              </button>
            )}</>
        ) : (
          <span className="slot-empty">EMZ-{emzIdx + 1}</span>
        )}
      </div>
    );
  };

  return (
    <div className="arena-layout">
      <BattleFx snapshot={snapshot} />
      <div className="arena-main" data-arena-skin={arenaSkin.id} style={arenaSkinStyle}>
        <ArenaStage snapshot={snapshot} />
        <header className="hud-bar hud-top">
          <div className="hud-identity">
            <span className="hud-avatar hud-avatar-opp" aria-hidden="true">
              <span className="hud-avatar-inner">
                <OpponentBossAvatar />
              </span>
            </span>
            <div className="hud-name-row">
              <span className="hud-name">{opponentName}</span>
              {roomCode && <span className="room-tag">#{roomCode}</span>}
              {!opponentConnected && <span className="warn-badge">MẤT KN</span>}
            </div>
            <div className="opp-hand-inline" title={`Bài trên tay đối thủ: ${snapshot.opponent.handCount} lá`}>
              <HandCardsIcon />
              <span className="opp-hand-count">{snapshot.opponent.handCount}</span>
            </div>
          </div>
          <div className="hud-stats">
            <span
              className={`stat-lp stat-lp-opp${snapshot.opponent.hp <= 2000 && snapshot.opponent.hp > 0 ? ' is-low' : ''}`}
              style={{ '--lp': Math.min(1, Math.max(0, snapshot.opponent.hp / 8000)) } as CSSProperties}
            >
              <span className="lp-track" aria-hidden="true">
                <span
                  className={`lp-fill${snapshot.opponent.hp <= 0 ? ' is-empty' : ''}`}
                  style={{ width: `${Math.min(100, Math.max(0, (snapshot.opponent.hp / 8000) * 100))}%` }}
                />
              </span>
              <span className="lp-text">
                <LpValue value={snapshot.opponent.hp} />
              </span>
            </span>
            <details className="hud-menu"><summary aria-label="Menu">&#9776;</summary><div className="hud-menu-list"><button
              type="button"
              className="mini-btn battle-log-btn"
              onClick={() => setShowLogModal(true)}
            >
              Nhật ký
            </button>
            <button
              type="button"
              className={`mini-btn vfx-sfx-btn ${sfxOn ? 'is-on' : ''}`}
              onClick={() => {
                unlockSfx();
                const next = !sfxOn;
                setSfxEnabled(next);
                setSfxOn(next);
                if (next) playSfx('uiClick');
              }}
            >
              {sfxOn ? 'SFX: BẬT' : 'SFX: TẮT'}
            </button>
            <button
              type="button"
              className={`mini-btn vfx-bgm-btn ${bgmOn ? 'is-on' : ''}`}
              onClick={() => {
                const next = !bgmOn;
                setBgmEnabled(next);
                setBgmOn(next);
                if (next && sfxOn) {
                  unlockSfx();
                  playSfx('uiClick');
                }
              }}
            >
              {bgmOn ? 'NHẠC: BẬT' : 'NHẠC: TẮT'}
            </button>
            <GameButton variant="danger" onClick={() => (snapshot.winnerId ? resetToLobby() : setAskLeave(true))}>
              {snapshot.winnerId ? 'Thoát' : 'Đầu hàng'}
            </GameButton></div></details>
          </div>
        </header>

        <div className="field-wings">
          <div className="wing-left">
            <div className="stack-group">
              <div className="pile-box pile-deck" data-empty={snapshot.opponent.deckCount === 0 ? 'true' : 'false'}>
                <span className="pile-label">DECK</span>
                <span className="pile-count">{snapshot.opponent.deckCount}</span>
              </div>
              <button
                type="button"
                className={`pile-box pile-btn pile-gy${snapshot.opponent.graveyard.length > 0 ? ' has-cards' : ''}`}
                onClick={() =>
                  setListModal({
                    title: `Mộ ${opponentName}`,
                    cards: snapshot.opponent.graveyard,
                    emptyText: 'Mộ đối thủ đang trống.',
                  })
                }
              >
                <GyTopArt card={snapshot.opponent.graveyard[snapshot.opponent.graveyard.length - 1]} />
                <span className="pile-label">GY</span>
                <span className="pile-count">{snapshot.opponent.graveyard.length}</span>
              </button>
              <div className="pile-box pile-extra" data-empty={snapshot.opponent.extraDeckCount === 0 ? 'true' : 'false'}>
                <span className="pile-label">EXTRA</span>
                <span className="pile-count">{snapshot.opponent.extraDeckCount}</span>
              </div>
            </div>

            <div className="stack-group">
              <button
                type="button"
                className="pile-box pile-btn pile-extra"
                data-empty={snapshot.self.extraDeck.length === 0 ? 'true' : 'false'}
                onClick={() =>
                  setListModal({
                    title: 'Extra Deck của bạn',
                    cards: snapshot.self.extraDeck,
                    emptyText: 'Extra Deck đang trống.',
                  })
                }
              >
                <span className="pile-label">EXTRA</span>
                <span className="pile-count">{snapshot.self.extraDeck.length}</span>
              </button>
              <button
                type="button"
                className={`pile-box pile-btn pile-gy${snapshot.self.graveyard.length > 0 ? ' has-cards' : ''}`}
                onClick={() =>
                  setListModal({
                    title: 'Mộ của bạn',
                    cards: snapshot.self.graveyard,
                    emptyText: 'Mộ bài đang trống.',
                  })
                }
              >
                <GyTopArt card={snapshot.self.graveyard[snapshot.self.graveyard.length - 1]} />
                <span className="pile-label">GY</span>
                <span className="pile-count">{snapshot.self.graveyard.length}</span>
              </button>
              <div className="pile-box pile-deck" data-empty={snapshot.self.deckCount === 0 ? 'true' : 'false'}>
                <span className="pile-label">DECK</span>
                <span className="pile-count">{snapshot.self.deckCount}</span>
              </div>
            </div>
          </div>

          <div className="wing-center">
            <section className="mmz-grid">
              {Array.from({ length: BOARD_SLOTS }).map((_, idx) => {
                const slot = snapshot.opponent.board[idx] ?? null;
                const isTarget =
                  (pending.kind === 'MONSTER_ACTION' &&
                    pending.canAttack &&
                    (enemyHasMonsters ? slot !== null : true)) ||
                  (pending.kind === 'SUMMON_TARGET' && slot !== null) ||
                  (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY' && slot !== null);

                return (
                  <div
                    key={`opp_${idx}`}
                    className={`board-slot ${isTarget ? 'slot-target' : ''}`}
                    onClick={() => {
                      if (!slot && pending.kind === 'MONSTER_ACTION' && pending.canAttack && !enemyHasMonsters) {
                        handleOpponentMonsterClick(idx, null);
                      }
                    }}
                  >
                    {slot ? (
                      isHiddenCard(slot) ? (
                        <HiddenMonsterTile
                          label="ÚP · DEF"
                          highlightTarget={isTarget}
                          ownerSide="opp"
                          slotIndex={idx}
                          onClick={() => handleOpponentMonsterClick(idx, slot)}
                        />
                      ) : (
                        <CardTile
                          card={slot}
                          compact
                          highlight={isTarget ? 'TARGET' : 'NONE'}
                          ownerSide="opp"
                          slotIndex={idx}
                          onInspect={() => setInspectedCard(slot)}
                          onClick={() => handleOpponentMonsterClick(idx, slot)}
                        />
                      )
                    ) : (
                      <span className="slot-empty">{isTarget ? 'ĐÁNH' : `O-${idx + 1}`}</span>
                    )}
                  </div>
                );
              })}
            </section>

            <div className="emz-row">
              <div className="emz-info">
                <div
                  className={`turn-clock ${isMyTurn ? 'is-mine' : 'is-opp'} ${timeLeft <= 10 ? 'is-low' : ''}`}
                  role="timer"
                  aria-label={`${isMyTurn ? 'Lượt của bạn' : 'Lượt đối thủ'}, còn ${timeLeft} giây`}
                >
                  <small>{isMyTurn ? 'BẠN' : 'ĐỊCH'}</small>
                  <strong>{timeLeft}</strong>
                  <i style={{ transform: `scaleX(${Math.min(1, Math.max(0, timeLeft / 45))})` }} />
                </div>
              </div>

              {renderEmzSlot(0)}

              <div className="prompt-box">
                <div className="action-strip">
                  {pending.kind === 'ST_READY' && pending.canPlay && (
                    <button
                      type="button"
                      className="btn btn-compact btn-primary"
                      onClick={() => handleTriggerSpellPlay(pending.card)}
                    >
                      Kích hoạt
                    </button>
                  )}
                  {pending.kind === 'ST_READY' && pending.canSet && (
                    <button
                      type="button"
                      className="btn btn-compact btn-secondary"
                      onClick={() => {
                        sendCommand({ type: 'SET_SPELL_TRAP', instanceId: pending.card.instanceId });
                        setPending({ kind: 'NONE' });
                      }}
                    >
                      Úp bài
                    </button>
                  )}
                  {pending.kind === 'ST_ACTIVATE' && (
                    <button
                      type="button"
                      className="btn btn-compact btn-primary"
                      onClick={() => handleTriggerSpellPlay(pending.card)}
                    >
                      Kích hoạt
                    </button>
                  )}
                  {pending.kind === 'SUMMON_TARGET' && (
                    <button
                      type="button"
                      className="btn btn-compact btn-secondary"
                      onClick={() => {
                        unlockSfx();
                        playSfx('uiClick');
                        const position: MonsterPosition = 'ATK';
                        const faceDown = false;
                        sendCommand({
                          type: 'NORMAL_SUMMON',
                          instanceId: pending.card.instanceId,
                          slotIndex: pending.slotIndex,
                          position,
                          faceDown,
                          tributeIds: pending.tributeIds,
                        });
                        setPending({ kind: 'NONE' });
                      }}
                    >
                      Bỏ qua
                    </button>
                  )}

                  {pending.kind === 'MONSTER_ACTION' && pending.canAttack && !enemyHasMonsters && (
                    <button
                      type="button"
                      className="btn btn-compact btn-danger"
                      onClick={() => {
                        sendCommand({ type: 'ATTACK', attackerId: pending.card.instanceId });
                        setPending({ kind: 'NONE' });
                      }}
                    >
                      Đánh thẳng
                    </button>
                  )}
                  {materialsReady() && (
                    <button type="button" className="btn btn-compact btn-primary" onClick={confirmMaterials}>
                      Xác nhận
                    </button>
                  )}
                  {pending.kind !== 'NONE' && (
                    <button
                      type="button"
                      className="btn btn-compact btn-secondary"
                      onClick={() => {
                        unlockSfx();
                        playSfx('uiClick');
                        setPending({ kind: 'NONE' });
                      }}
                    >
                      Hủy
                    </button>
                  )}
                </div>
              </div>

              {renderEmzSlot(1)}

            </div>

            <section className="mmz-grid">
              {Array.from({ length: BOARD_SLOTS }).map((_, idx) => {
                const card = snapshot.self.board[idx] ?? null;
                const isMaterial =
                  pending.kind === 'FUSION_MATERIAL' &&
                  card !== null &&
                  isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot);
                const isXyzCandidate =
                  pending.kind === 'XYZ_MATERIAL' &&
                  card !== null &&
                  isXyzMaterial(card, pending.card, snapshot);
                const isSynchroCandidate =
                  pending.kind === 'SYNCHRO_MATERIAL' &&
                  card !== null &&
                  isSynchroMaterial(card, pending.card, pending.materialIds, snapshot);
                const isSelectedTribute =
                  card !== null &&
                  ((pending.kind === 'SUMMON_TRIBUTE' && pending.tributeIds.includes(card.instanceId)) ||
                    (pending.kind === 'SUMMON' && pending.tributeIds.includes(card.instanceId)));
                const canSummonHere =
                  pending.kind === 'SUMMON' && (card === null || pending.tributeIds.includes(card.instanceId));
                const isTributeCandidate = pending.kind === 'SUMMON_TRIBUTE' && card !== null;
                const isBuffTarget =
                  pending.kind === 'SPELL_TARGET' &&
                  pending.side === 'SELF' &&
                  card !== null &&
                  !card.isFaceDown;
                const canAttack =
                  isMyTurn &&
                  canAttackTurn &&
                  card !== null &&
                  !card.isFaceDown &&
                  card.position === 'ATK' &&
                  !card.hasAttacked;
                const canChangePosHere =
                  isMyTurn &&
                  card !== null &&
                  (card.summonedTurn !== snapshot.turnNumber || !card.isFaceDown) &&
                  !card.hasAttacked &&
                  !card.hasChangedPosition;
                const attackLockHere =
                  card === null
                    ? undefined
                    : !isMyTurn
                      ? 'NOT_TURN'
                      : card.position !== 'ATK'
                        ? 'DEF'
                        : snapshot.turnNumber === 1
                          ? 'TURN1'
                          : snapshot.phase === 'MAIN2'
                            ? 'MAIN2'
                            : card.hasAttacked
                              ? 'ATTACKED'
                              : undefined;
                const canUseFx = isMyTurn && card !== null && canActivateEffect(card, snapshot);
                const selected =
                  isSelectedTribute ||
                  (pending.kind === 'SYNCHRO_MATERIAL' &&
                    card !== null &&
                    pending.materialIds.includes(card.instanceId)) ||
                  (pending.kind === 'XYZ_MATERIAL' &&
                    card !== null &&
                    pending.materialIds.includes(card.instanceId)) ||
                  (pending.kind === 'FUSION_MATERIAL' &&
                    card !== null &&
                    pending.materialIds.includes(card.instanceId)) ||
                  (pending.kind === 'MONSTER_ACTION' &&
                    card !== null &&
                    pending.card.instanceId === card.instanceId);

                return (
                  <div
                    key={`self_${idx}`}
                    className={`board-slot ${canSummonHere ? 'slot-summon' : ''} ${
                      isBuffTarget ? 'slot-target' : ''
                    }`}
                    onClick={() => {
                      if (!card && canSummonHere) handleSelfMonsterClick(idx, null);
                    }}
                  >
                    {card ? (
                      <>
                        <CardTile
                          card={card}
                          compact
                          selected={selected}
                          highlight={
                            isTributeCandidate || isMaterial || isXyzCandidate || isSynchroCandidate
                              ? 'TRIBUTE'
                              : isBuffTarget
                                ? 'TARGET'
                                : canAttack
                                  ? 'ATTACK'
                                  : 'NONE'
                          }
                          hasEffectReady={pending.kind === 'NONE' && canUseFx}
                          ownerSide="self"
                          slotIndex={idx}
                          canAttackNow={canAttack}
                          canChangePos={canChangePosHere}
                          attackLock={attackLockHere}
                          onDoubleClick={() =>
                            window.dispatchEvent(
                              new CustomEvent('ygo:card-action', {
                                detail: { type: 'CHANGE_POS', instanceId: card.instanceId },
                              })
                            )
                          }
                          onInspect={() => setInspectedCard(card)}
                          onClick={() => handleSelfMonsterClick(idx, card)}
                        />
                        {pending.kind === 'MONSTER_ACTION' &&
                          pending.card.instanceId === card.instanceId &&
                          canChangePosHere && (
                            <button
                              type="button"
                              className="mon-rotate-fab"
                              title={card.position === 'ATK' ? 'Đổi sang Phòng thủ (DEF)' : 'Đổi sang Tấn công (ATK)'}
                              aria-label={card.position === 'ATK' ? 'Đổi sang DEF' : 'Đổi sang ATK'}
                              onClick={(e) => {
                                e.stopPropagation();
                                unlockSfx();
                                playSfx('uiClick');
                                sendCommand({ type: 'CHANGE_POSITION', instanceId: card.instanceId });
                                setPending({ kind: 'NONE' });
                              }}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 0 0-7.75 6h2.08A6 6 0 0 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35zM12 18a6 6 0 0 1-5.67-4H4.25A8 8 0 0 0 12 20c3.31 0 6.15-2.02 7.36-4.9l-1.9-.65A6 6 0 0 1 12 18z" />
                              </svg>
                            </button>
                          )}
                      </>
                    ) : (
                      <span className="slot-empty">
                        {canSummonHere ? 'ATK' : `S-${idx + 1}`}
                      </span>
                    )}
                  </div>
                );
              })}
            </section>
          </div>

          <div className="wing-right">
            <div className="st-cluster">
              {Array.from({ length: SPELL_TRAP_SLOTS }).map((_, idx) => {
                const slot = snapshot.opponent.spellTraps[idx] ?? null;
                const isEffectTarget = pending.kind === 'EFFECT_TARGET' && slot !== null && isHiddenCard(slot);
                return (
                  <SpellTrapSquare
                    key={`opp_st_${idx}`}
                    slot={slot}
                    emptyLabel={`P${idx + 1}`}
                    isSelf={false}
                    highlight={isEffectTarget ? 'TARGET' : 'NONE'}
                    onClick={isEffectTarget ? () => handleEffectTarget(idx) : undefined}
                    onInspect={(c) => setInspectedCard(c)}
                  />
                );
              })}
              <SpellTrapSquare
                slot={snapshot.opponent.fieldSpell}
                emptyLabel="FLD"
                isField
                isSelf={false}
                onInspect={(c) => setInspectedCard(c)}
              />
            </div>

            <div className="st-cluster">
              {Array.from({ length: SPELL_TRAP_SLOTS }).map((_, idx) => {
                const card = snapshot.self.spellTraps[idx] ?? null;
                const canSetHere = pending.kind === 'ST_READY' && pending.canSet && !card;
                const canFlipPlay =
                  card !== null && card.isFaceDown && canPlaySpellNow(card, snapshot, false);
                const trapStatus =
                  card !== null && card.isFaceDown
                    ? getFaceDownTrapStatus(card, snapshot)
                    : 'NONE';
                return (
                  <SpellTrapSquare
                    key={`self_st_${idx}`}
                    slot={card}
                    emptyLabel={`P${idx + 1}`}
                    isSelf
                    highlight={
                      canSetHere
                        ? 'SET'
                        : canFlipPlay
                          ? 'PLAY'
                          : trapStatus !== 'NONE'
                            ? trapStatus
                            : 'NONE'
                    }
                    selected={pending.kind === 'ST_ACTIVATE' && card !== null && pending.card.instanceId === card.instanceId}
                    onInspect={(c) => setInspectedCard(c)}
                    onClick={() => handleSelfStSlotClick(idx, card, false)}
                  />
                );
              })}
              <SpellTrapSquare
                slot={snapshot.self.fieldSpell}
                emptyLabel="FLD"
                isField
                isSelf
                highlight={
                  snapshot.self.fieldSpell?.isFaceDown &&
                  canPlaySpellNow(snapshot.self.fieldSpell, snapshot, false)
                    ? 'PLAY'
                    : 'NONE'
                }
                selected={
                  pending.kind === 'ST_ACTIVATE' &&
                  snapshot.self.fieldSpell !== null &&
                  pending.card.instanceId === snapshot.self.fieldSpell.instanceId
                }
                onInspect={(c) => setInspectedCard(c)}
                onClick={() => handleSelfStSlotClick(0, snapshot.self.fieldSpell, true)}
              />
            </div>
          </div>
        </div>

        <div className="bottom-dock">
          <footer className="hud-bar hud-bottom">
            <div className="hud-identity">
              <span className="hud-avatar hud-avatar-self" aria-hidden="true">
                <span className="hud-avatar-inner">
                  <CardArtwork key={myAceId} cardId={myAceId} name={playerName || 'Duelist'} />
                </span>
              </span>
              <span className="hud-name">{playerName}</span>
              <span
                className={`stat-lp stat-lp-self${snapshot.self.hp <= 2000 && snapshot.self.hp > 0 ? ' is-low' : ''}`}
                style={{ '--lp': Math.min(1, Math.max(0, snapshot.self.hp / 8000)) } as CSSProperties}
              >
                <span className="lp-track" aria-hidden="true">
                  <span
                    className={`lp-fill${snapshot.self.hp <= 0 ? ' is-empty' : ''}`}
                    style={{ width: `${Math.min(100, Math.max(0, (snapshot.self.hp / 8000) * 100))}%` }}
                  />
                </span>
                <span className="lp-text">
                  <LpValue value={snapshot.self.hp} />
                </span>
              </span>
              <span className={`summon-chip ${snapshot.self.normalSummonUsed ? 'summon-used' : 'summon-ready'}`}>
                <span className="summon-chip-inner">
                  <span className="summon-dot" aria-hidden="true" />
                  {snapshot.self.normalSummonUsed ? 'ĐÃ GỌI' : 'CHƯA GỌI'}
                </span>
              </span>
            </div>
          </footer>

          <div className="turn-dock">
            <div className="dock-skills">
              <button
                type="button"
                className="dock-skill"
                disabled={!canOpenSkill || effectCards.length === 0}
                onClick={() => { unlockSfx(); playSfx('uiClick'); setPending({ kind: 'EFFECT_PICK', card: null }); }}
              >
                <svg className="dock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" /><path d="M18.500 3v4M16.500 5h4" />
                </svg>
                <span>Hiệu ứng</span>
              </button>
              {synchroAvailable && (
                <button
                  type="button"
                  className="dock-skill"
                  disabled={!canOpenSkill || snapshot.phase === 'BATTLE'}
                  onClick={() => { unlockSfx(); playSfx('uiClick'); setPending({ kind: 'SYNCHRO_PICK', card: null }); }}
                >
                  <svg className="dock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.500" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" />
                  </svg>
                  <span>Synchro</span>
                </button>
              )}
              <button
                type="button"
                className="dock-skill"
                disabled={!canOpenSkill || !xyzAvailable || snapshot.phase === 'BATTLE'}
                onClick={() => { unlockSfx(); playSfx('uiClick'); setPending({ kind: 'XYZ_PICK', card: null }); }}
              >
                <svg className="dock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2l9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5" />
                </svg>
                <span>Xyz</span>
              </button>
            </div>
            <button
              type="button"
              className={`end-turn-orb${isMyTurn ? ' is-my-turn' : ''}`}
              disabled={!isMyTurn}
              aria-label="Kết thúc lượt"
              onClick={() => {
                unlockSfx();
                playSfx('uiClick');
                sendCommand({ type: 'END_TURN' });
              }}
            >
              <span className="end-turn-ring" aria-hidden="true" />
              <span className="end-turn-core">
                <span className="end-turn-label">Kết thúc</span>
                <span className="end-turn-sub">{isMyTurn ? 'END TURN' : 'CHỜ LƯỢT'}</span>
              </span>
            </button>
          </div>

          {previewCard && previewDef && (
            <div className="mobile-inspect-strip">
              <CardCornerBadge def={previewDef} size="xs" />
              <span className="mobile-inspect-name">{previewDef.name}</span>
              <span className="mobile-inspect-sep">·</span>
              <span className="mobile-inspect-effect">{describeCard(previewDef)}</span>
            </div>
          )}

          <section className={`hand-tray${openingDrawDone ? '' : ' is-opening-draw'}`}>
            {snapshot.self.hand.map((card) => {
              const def = STARTER_CARDS[card.definitionId];
              const isFusionMatMode = pending.kind === 'FUSION_MATERIAL';
              const playable = isFusionMatMode
                ? card.instanceId === pending.card.instanceId ||
                  isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot)
                : def?.kind === 'MONSTER'
                  ? canSummonCardNow(card, snapshot)
                  : def?.kind === 'SPELL'
                    ? canPlaySpellNow(card, snapshot, true)
                    : canSetCardNow(card, snapshot);
              const glow = !playable
                ? 'NONE'
                : isFusionMatMode
                  ? 'MATERIAL'
                  : def?.kind === 'SPELL'
                    ? 'SPELL'
                    : def?.kind === 'TRAP'
                      ? 'TRAP'
                      : 'SUMMON';
              const selected =
                (pending.kind === 'FUSION_MATERIAL' && pending.materialIds.includes(card.instanceId)) ||
                ((pending.kind === 'FUSION_MATERIAL' ||
                  pending.kind === 'SUMMON' ||
                  pending.kind === 'SUMMON_TRIBUTE' ||
                  pending.kind === 'SUMMON_TARGET' ||
                  pending.kind === 'ST_READY' ||
                  pending.kind === 'SPELL_TARGET') &&
                  pending.card.instanceId === card.instanceId);

              return (
                <CardTile
                  key={card.instanceId}
                  card={card}
                  selected={selected}
                  highlight={playable ? 'ACTION' : 'NONE'}
                  glow={glow}
                  disabled={!playable}
                  onInspect={() => setInspectedCard(card)}
                  onClick={playable ? () => handleHandClick(card) : undefined}
                />
              );
            })}
          </section>
        </div>

        {errorMessage && <div className="error-toast">{errorMessage}</div>}
      </div>

      {pending.kind === 'FUSION_PICK' && (
        <div className="modal-backdrop" onClick={() => setPending({ kind: 'NONE' })}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>CHỌN QUÁI FUSION</h3>
              <button
                type="button"
                className="btn btn-compact btn-secondary"
                onClick={() => setPending({ kind: 'NONE' })}
              >
                Hủy
              </button>
            </div>
            <div className="modal-grid">
              {snapshot.self.extraDeck
                .filter((c) => STARTER_CARDS[c.definitionId]?.monsterFrame === 'FUSION')
                .map((fusion) => {
                const usable = canFuse(fusion, snapshot);
                return (
                  <CardTile
                    key={fusion.instanceId}
                    card={fusion}
                    compact
                    disabled={!usable}
                    highlight={usable ? 'ACTION' : 'NONE'}
                    onInspect={() => setInspectedCard(fusion)}
                    onClick={
                      usable
                        ? () =>
                            setPending({
                              kind: 'FUSION_MATERIAL',
                              card: pending.card,
                              fusion,
                              materialIds: [],
                            })
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {(pending.kind === 'XYZ_MATERIAL' || pending.kind === 'SYNCHRO_MATERIAL' || pending.kind === 'FUSION_MATERIAL') && (
        <div className="tribute-stage">
          <h3 className="tribute-title">
            Chọn nguyên liệu cho{' '}
            {STARTER_CARDS[(pending.kind === 'FUSION_MATERIAL' ? pending.fusion : pending.card).definitionId]?.name}
            {pending.kind === 'XYZ_MATERIAL' &&
            STARTER_CARDS[pending.card.definitionId]?.altXyzOverlay === 'ANY_XYZ_AFTER_BATTLE' &&
            snapshot.xyzBattledTurn === snapshot.turnNumber &&
            !snapshot.self.usedAltXyzIds?.includes(pending.card.definitionId)
              ? ' (1 quái Xyz hoặc 2 quái cùng cấp)'
              : ''}
          </h3>
          <div className="tribute-row modal-box">
            {materialChoices.map(({ card, usable }) => (
              <div key={card.instanceId} className={`tribute-pick${pending.materialIds.includes(card.instanceId) ? ' is-picked' : ''}`}>
                <CardTile
                  card={card}
                  compact
                  disabled={!usable}
                  onInspect={() => setInspectedCard(card)}
                  onClick={() => {
                    if (pending.kind === 'XYZ_MATERIAL') toggleXyzMaterial(card);
                    else if (pending.kind === 'SYNCHRO_MATERIAL') toggleSynchroMaterial(card);
                    else toggleMaterial(card);
                  }}
                />
              </div>
            ))}
          </div>
          <div className="tribute-actions">
            <button type="button" className="tribute-cancel" onClick={() => setPending({ kind: 'NONE' })}>
              Hủy
            </button>
            <button type="button" className="tribute-confirm" disabled={!materialsReady()} onClick={confirmMaterials}>
              Xác nhận
            </button>
          </div>
        </div>
      )}

      {pending.kind === 'XYZ_PICK' && (
        <div className="tribute-stage" onClick={() => setPending({ kind: 'NONE' })}>
          <h3 className="tribute-title">Chọn quái Xyz</h3>
          <div className="tribute-row modal-box" onClick={(ev) => ev.stopPropagation()}>
            {snapshot.self.extraDeck.filter((x) => canXyz(x, snapshot)).map((monster) => (
              <CardTile
                key={monster.instanceId}
                card={monster}
                compact
                highlight="ACTION"
                onInspect={() => setInspectedCard(monster)}
                onClick={() => setPending({ kind: 'XYZ_MATERIAL', card: monster, materialIds: [] })}
              />
            ))}
          </div>
          <div className="tribute-actions">
            <button type="button" className="tribute-cancel" onClick={() => setPending({ kind: 'NONE' })}>
              Hủy
            </button>
          </div>
        </div>
      )}

      {pending.kind === 'SYNCHRO_PICK' && (
        <div className="tribute-stage" onClick={() => setPending({ kind: 'NONE' })}>
          <h3 className="tribute-title">Chọn quái Synchro</h3>
          <div className="tribute-row modal-box" onClick={(ev) => ev.stopPropagation()}>
            {snapshot.self.extraDeck.filter((x) => canSynchro(x, snapshot)).map((monster) => (
              <CardTile
                key={monster.instanceId}
                card={monster}
                compact
                highlight="ACTION"
                onInspect={() => setInspectedCard(monster)}
                onClick={() => setPending({ kind: 'SYNCHRO_MATERIAL', card: monster, materialIds: [] })}
              />
            ))}
          </div>
          <div className="tribute-actions">
            <button type="button" className="tribute-cancel" onClick={() => setPending({ kind: 'NONE' })}>
              Hủy
            </button>
          </div>
        </div>
      )}

      {pending.kind === 'EFFECT_PICK' && (
        <div className="tribute-stage" onClick={() => setPending({ kind: 'NONE' })}>
          <h3 className="tribute-title">Chọn quái kích hoạt hiệu ứng</h3>
          <div className="tribute-row modal-box" onClick={(ev) => ev.stopPropagation()}>
            {effectCards.map((monster) => (
              <CardTile
                key={monster.instanceId}
                card={monster}
                compact
                highlight="ACTION"
                onInspect={() => setInspectedCard(monster)}
                onClick={() => handleEffect(monster)}
              />
            ))}
          </div>
          <div className="tribute-actions">
            <button type="button" className="tribute-cancel" onClick={() => setPending({ kind: 'NONE' })}>
              Hủy
            </button>
          </div>
        </div>
      )}

      {snapshot.pendingPrompt &&
        snapshot.pendingPrompt.chooserId === snapshot.self.id &&
        'candidates' in snapshot.pendingPrompt && (
          <div className="modal-backdrop">
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{snapshot.pendingPrompt.label || 'CHỌN LÁ BÀI'}</h3>
              </div>
              <div className="modal-grid">
                {snapshot.pendingPrompt.candidates.map((cand) => {
                  const cDef = cand.definitionId ? STARTER_CARDS[cand.definitionId] : undefined;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        sendCommand({
                          type: 'SELECT_CARDS',
                          promptId: snapshot.pendingPrompt!.promptId,
                          selectedIds: [cand.id],
                        })
                      }
                    >
                      {cDef?.name ?? cand.definitionId ?? cand.id}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

      {listModal && (
        <CardListModal
          title={listModal.title}
          cards={listModal.cards}
          emptyText={listModal.emptyText}
          onClose={() => setListModal(null)}
        />
      )}

      {askLeave && !snapshot.winnerId && (
        <ConfirmModal
          title="Đầu hàng?"
          message="Bạn sẽ rời trận và không thể quay lại. Sau 60 giây đối thủ được xử thắng."
          stats={[['Lượt', snapshot.turnNumber], ['LP của bạn', snapshot.self.hp], ['LP đối thủ', snapshot.opponent.hp]]}
          cancelLabel="Ở lại"
          confirmLabel="Đầu hàng"
          onCancel={() => setAskLeave(false)}
          onConfirm={resetToLobby}
        />
      )}
      {isMyTurn && !snapshot.winnerId && timeLeft > 0 && timeLeft < 10 && (
        <GameToast tone="warning" title="Sắp hết giờ" text={'Còn ' + timeLeft + ' giây'} />
      )}
      {showLogModal && (
        <LogModal
          logs={logs}
          onClose={() => setShowLogModal(false)}
          onExit={() => {
            setShowLogModal(false);
            if (snapshot.winnerId) resetToLobby();
            else setAskLeave(true);
          }}
        />
      )}

      {snapshot.winnerId && (
        <div className="modal-backdrop">
          <div className={`modal-box result-box ${snapshot.winnerId === snapshot.self.id ? 'is-win' : 'is-loss'}`}>
            <div className="brand-mark">MATCH ENDED</div>
            <h2>{snapshot.winnerId === snapshot.self.id ? 'CHIẾN THẮNG' : 'THẤT BẠI'}</h2>
            <p className="muted-text">{formatWinReason(snapshot.winReason)}</p>
            <p className="result-lp">LP {snapshot.self.hp} : {snapshot.opponent.hp}</p>
            <MatchRewardChip />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                stopResultMusic();
                resetToLobby();
              }}
            >
              Về sảnh
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function App() {
  const connect = useGameStore((s) => s.connect);
  const snapshot = useGameStore((s) => s.snapshot);

  useEffect(() => {
    connect();
  }, [connect]);

  if (!snapshot) return <LobbyView />;
  return <BoardView snapshot={snapshot} />;
}
