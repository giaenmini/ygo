import type { DeckPreset } from '@card-game/protocol';
import { useEffect, useState } from 'react';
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
import type { LogEntry } from './store';
import { BattleFx, LpValue } from './BattleFx';

type SummonMode = 'ATK' | 'DEF' | 'SET';

type PendingAction =
  | { kind: 'NONE' }
  | { kind: 'SUMMON_TRIBUTE'; card: CardInstance; mode: SummonMode; required: number; tributeIds: string[] }
  | { kind: 'SUMMON'; card: CardInstance; mode: SummonMode; tributeIds: string[] }
  | { kind: 'SUMMON_TARGET'; card: CardInstance; slotIndex: number; mode: SummonMode; tributeIds: string[] }
  | { kind: 'ST_READY'; card: CardInstance; canPlay: boolean; canSet: boolean }
  | { kind: 'ST_ACTIVATE'; card: CardInstance }
  | { kind: 'SPELL_TARGET'; card: CardInstance; side: 'ENEMY' | 'SELF' }
  | { kind: 'MONSTER_ACTION'; card: CardInstance; canAttack: boolean; canChangePos: boolean }
  | { kind: 'FUSION_PICK'; card: CardInstance }
  | { kind: 'FUSION_MATERIAL'; card: CardInstance; fusion: CardInstance; materialIds: string[] }
  | { kind: 'FUSION_SLOT'; card: CardInstance; fusion: CardInstance; materialIds: string[] }
  | { kind: 'XYZ_PICK'; card: null }
  | { kind: 'XYZ_MATERIAL'; card: CardInstance; materialIds: string[] }
  | { kind: 'XYZ_SLOT'; card: CardInstance; materialIds: string[] }
  | { kind: 'SYNCHRO_PICK'; card: null }
  | { kind: 'SYNCHRO_MATERIAL'; card: CardInstance; materialIds: string[] }
  | { kind: 'SYNCHRO_SLOT'; card: CardInstance; materialIds: string[] }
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

function isXyzMaterial(card: CardInstance, xyz: CardInstance): boolean {
  const rank = STARTER_CARDS[xyz.definitionId]?.rank;
  return rank !== undefined && !card.isFaceDown && STARTER_CARDS[card.definitionId]?.level === rank;
}

function canXyz(xyz: CardInstance, snapshot: PlayerSnapshot): boolean {
  if (STARTER_CARDS[xyz.definitionId]?.monsterFrame !== 'XYZ') return false;
  const count = snapshot.self.board.filter((m) => m && isXyzMaterial(m, xyz)).length;
  return count >= 2 && (canUseEmz(snapshot, [], 0) || canUseEmz(snapshot, [], 1));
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
  const effect = STARTER_CARDS[card.definitionId]?.xyzEffect;
  if (!effect || card.isFaceDown || card.overlays.length === 0) return false;
  if (card.effectUsedTurn === snapshot.turnNumber) return false;
  if (effect.type === 'HEAL_SELF') return true;
  return snapshot.opponent.spellTraps.some((s) => s !== null && isHiddenCard(s));
}

function describeCard(def: (typeof STARTER_CARDS)[string]): string {
  if (def.xyzEffect) {
    const effect =
      def.xyzEffect.type === 'HEAL_SELF'
        ? `hồi ${def.xyzEffect.amount} LP`
        : 'phá 1 lá úp ở ô Phép/Bẫy của đối thủ';
    return `Xyz: 2 quái ngửa cấp ${def.rank}. Mỗi lượt tháo 1 overlay để ${effect}.`;
  }
  if (def.monsterFrame === 'SYNCHRO') {
    return `Synchro cấp ${def.level}: 1 Tuner + quái không phải Tuner. ${formatCardEffect(def)}`;
  }
  if (def.spellEffect?.type === 'FUSION') {
    return 'Triệu hồi 1 quái Fusion từ Extra Deck, dùng nguyên liệu trên tay hoặc sân.';
  }
  if (def.fusionMaterials) {
    const names = def.fusionMaterials.map((id) => STARTER_CARDS[id]?.name ?? id);
    return `Fusion: ${names.join(' + ')}`;
  }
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
  if (!def || def.kind !== 'SPELL' || !def.spellEffect) return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  const spellKind = def.spellKind ?? 'NORMAL';
  if (fromHand && spellKind !== 'FIELD' && !snapshot.self.spellTraps.some((s) => s === null)) {
    return false;
  }
  const eff = def.spellEffect;
  if (eff.type === 'FUSION') return snapshot.self.extraDeck.some((f) => canFuse(f, snapshot));
  if (eff.type === 'DESTROY_MONSTER') return enemyHasAnyMonster(snapshot);
  if (eff.type === 'BUFF_ATK') {
    return getControlledMonsters(snapshot, snapshot.self.id).some((m) => !m.isFaceDown);
  }
  if (eff.type === 'REVIVE_STRONGEST') {
    return (
      snapshot.self.board.some((s) => s === null) &&
      snapshot.self.graveyard.some((g) => STARTER_CARDS[g.definitionId]?.kind === 'MONSTER')
    );
  }
  return true;
}

function canSetCardNow(card: CardInstance, snapshot: PlayerSnapshot): boolean {
  const def = STARTER_CARDS[card.definitionId];
  if (!def || (def.kind !== 'SPELL' && def.kind !== 'TRAP')) return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  if (def.kind === 'SPELL' && def.spellKind === 'FIELD') return true;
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

function modeToPos(mode: SummonMode): { position: MonsterPosition; faceDown: boolean } {
  if (mode === 'SET') return { position: 'DEF', faceDown: true };
  return { position: mode, faceDown: false };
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
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
  onInspect?: () => void;
}

// Lá bài phóng to khi rê chuột. Chỉ CardTile dùng, nên không bao giờ hiện bài ẩn.
function CardPreview({ card, left, top }: { card: CardInstance; left: number; top: number }) {
  const def = STARTER_CARDS[card.definitionId];
  if (!def) return null;
  const isMonster = def.kind === 'MONSTER';
  const frame = isMonster ? (def.monsterFrame ?? 'NORMAL') : def.kind;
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
        .join(' / ');

  return createPortal(
    <div className={`card-preview preview-${frame.toLowerCase()}`} style={{ left, top }}>
      <div className="preview-name">{def.name}</div>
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
  disabled = false,
  compact = false,
  onClick,
  onInspect,
}: CardTileProps) {
  const def = STARTER_CARDS[card.definitionId];
  const [preview, setPreview] = useState<{ left: number; top: number } | null>(null);
  if (!def) return null;

  const isField = def.kind === 'SPELL' && def.spellKind === 'FIELD';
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
    def.monsterFrame === 'FUSION' ? 'card-fusion' : '',
    def.monsterFrame === 'XYZ' ? 'card-xyz' : '',
    def.monsterFrame === 'SYNCHRO' ? 'card-synchro' : '',
    compact ? 'card-compact' : '',
    card.position === 'DEF' ? 'card-def' : '',
    card.isFaceDown ? 'card-facedown-self' : '',
    selected ? 'card-selected' : '',
    highlight === 'ACTION' ? 'card-playable' : '',
    highlight === 'TARGET' ? 'card-target' : '',
    highlight === 'ATTACK' ? 'card-ready-attack' : '',
    highlight === 'TRIBUTE' ? 'card-tribute' : '',
    disabled ? 'card-dim' : '',
    !onClick ? 'card-inert' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const topLeft =
    def.kind === 'MONSTER'
      ? def.rank !== undefined
        ? `R${def.rank}${card.overlays.length > 0 ? ` ◆${card.overlays.length}` : ''}`
        : `★${def.level ?? 4}${def.isTuner ? 'T' : ''}`
      : def.kind === 'TRAP'
        ? 'TRAP'
        : isField
          ? 'FLD'
          : 'SPL';

  const topRight =
    def.kind === 'MONSTER'
      ? card.isFaceDown
        ? 'ÚP'
        : (card.position ?? 'ATK')
      : def.kind === 'TRAP'
        ? 'SET'
        : isField
          ? 'SÂN'
          : 'ACT';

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
      data-iid={card.instanceId}
    >
      <div className="card-top">
        <span
          className={`card-badge ${
            def.kind === 'MONSTER' ? 'badge-lv' : def.kind === 'TRAP' ? 'badge-trap' : isField ? 'badge-field' : 'badge-spell'
          }`}
        >
          {topLeft}
        </span>
        <span className={`card-kind ${card.position === 'DEF' ? 'card-kind-def' : ''}`}>
          {topRight}
        </span>
      </div>

      <div className="card-art">
        <CardArtwork key={def.id} cardId={def.id} name={def.name} />
      </div>

      <div className="card-name" title={def.name}>
        {def.name}
      </div>

      {def.kind === 'MONSTER' ? (
        <div className="card-stats">
          <span className="stat-atk">A {card.currentAttack}</span>
          <span className="stat-def">D {card.currentDefense}</span>
        </div>
      ) : (
        <div className={`card-stats ${def.kind === 'TRAP' ? 'card-stats-trap' : 'card-stats-spell'}`}>
          <span>{def.kind === 'TRAP' ? 'BẪY' : isField ? 'SÂN' : 'PHÉP'}</span>
        </div>
      )}
      {preview && <CardPreview card={card} left={preview.left} top={preview.top} />}
    </button>
  );
}

function HiddenMonsterTile({
  label,
  highlightTarget,
  onClick,
}: {
  label: string;
  highlightTarget: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`hidden-card-tile ${highlightTarget ? 'card-target' : ''}`}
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
  highlight?: 'NONE' | 'SET' | 'PLAY' | 'TARGET';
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

const DECK_OPTIONS: ReadonlyArray<{ id: DeckPreset; label: string; meta: string; note: string }> = [
  { id: 'DEFAULT', label: 'Cân bằng', meta: '26 + 7 Extra', note: 'Yami, Mirror Force, Blue-Eyes' },
  { id: 'AGGRO', label: 'Tấn công', meta: '30 + 7 Extra', note: 'Molten Destruction, Red-Eyes' },
  { id: 'CONTROL', label: 'Kiểm soát', meta: '30 + 7 Extra', note: 'Bottomless, Drowning, Monarch' },
];

function LobbyView() {
  const {
    connection,
    phase,
    playerName,
    deckId,
    roomCode,
    errorMessage,
    setPlayerName,
    setDeckId,
    joinQueue,
    leaveQueue,
    createRoom,
    joinRoom,
    resetToLobby,
  } = useGameStore();
  const [joinCode, setJoinCode] = useState('');
  const connected = connection === 'CONNECTED';

  return (
    <div className="lobby-shell">
      <div className="lobby-fan" aria-hidden="true">
        {['vorse_raider', 'dark_magician', 'blue_eyes', 'summoned_skull', 'dark_magician_girl']
          .map((id) => STARTER_CARDS[id])
          .filter((d): d is NonNullable<typeof d> => Boolean(d))
          .map((d, i) => (
            <div key={d.id} className="lobby-fan-card" style={{ ['--i' as string]: i - 2 }}>
              <CardArtwork cardId={d.id} name={d.name} />
            </div>
          ))}
      </div>
      <div className="lobby-panel">
        <div className="lobby-header">
          <div>
            <div className="brand-mark">YUGI H5 // V0.4</div>
            <h1>Đấu Trường Thẻ Bài</h1>
          </div>
          <span className={`status-badge ${connected ? 'status-on' : 'status-off'}`}>
            {connection === 'CONNECTED' ? 'ONLINE' : connection === 'CONNECTING' ? 'SYNC...' : 'OFFLINE'}
          </span>
        </div>

        {errorMessage && <div className="error-bar">{errorMessage}</div>}

        {phase === 'LOBBY' && (
          <div className="lobby-body">
            <label className="field">
              <span>Tên người chơi</span>
              <input
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Duelist"
              />
            </label>

            <div className="field">
              <span>Bộ bài</span>
              <div className="deck-grid" role="group" aria-label="Bộ bài">
                {DECK_OPTIONS.map((opt) => {
                  const active = deckId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`deck-option ${active ? 'active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setDeckId(opt.id)}
                    >
                      <span className="deck-option-name">{opt.label}</span>
                      <span className="deck-option-meta">{opt.meta}</span>
                      <span className="deck-option-note">{opt.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lobby-actions">
              <button type="button" className="btn btn-primary" disabled={!connected} onClick={joinQueue}>
                Tìm trận ngẫu nhiên
              </button>
              <button type="button" className="btn btn-secondary" disabled={!connected} onClick={createRoom}>
                Tạo phòng riêng
              </button>
            </div>

            <div className="divider-line" />

            <form
              className="join-row"
              onSubmit={(e) => {
                e.preventDefault();
                joinRoom(joinCode);
              }}
            >
              <input
                type="text"
                maxLength={12}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="MÃ PHÒNG (VD: A7K9P2)"
              />
              <button type="submit" className="btn btn-secondary" disabled={!connected}>
                Vào phòng
              </button>
            </form>

            <p className="muted-text lobby-note">Bàn chuẩn 5 ô quái + 5 ô Phép/Bẫy + 1 ô Sân + 2 EMZ (6000 LP).</p>
          </div>
        )}

        {phase === 'QUEUED' && (
          <div className="lobby-wait">
            <div className="wait-title">Đang tìm đối thủ...</div>
            <p className="muted-text">Giữ nguyên tab này hoặc mở tab thứ hai bấm Tìm trận.</p>
            <button type="button" className="btn btn-secondary" onClick={leaveQueue}>
              Hủy tìm trận
            </button>
          </div>
        )}

        {phase === 'WAITING_ROOM' && (
          <div className="lobby-wait">
            <div className="wait-title">Mã phòng của bạn</div>
            <div className="room-code-box">{roomCode}</div>
            <p className="muted-text">Gửi mã này cho tab/máy khác để bắt đầu ngay.</p>
            <button type="button" className="btn btn-secondary" onClick={resetToLobby}>
              Rời phòng
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BoardView({ snapshot }: { snapshot: PlayerSnapshot }) {
  const {
    playerName,
    opponentName,
    opponentConnected,
    roomCode,
    turnDeadline,
    logs,
    errorMessage,
    sendCommand,
    resetToLobby,
  } = useGameStore();

  const [summonMode, setSummonMode] = useState<SummonMode>('ATK');
  const [pending, setPending] = useState<PendingAction>({ kind: 'NONE' });
  const [timeLeft, setTimeLeft] = useState(0);
  const [listModal, setListModal] = useState<{ title: string; cards: CardInstance[]; emptyText: string } | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);

  const isMyTurn = snapshot.activePlayerId === snapshot.self.id && !snapshot.winnerId;
  const enemyHasMonsters = enemyHasAnyMonster(snapshot);
  const canAttackTurn = snapshot.turnNumber > 1;

  const pendingCard = pending.kind === 'NONE' ? null : pending.card;
  const xyzAvailable = snapshot.self.extraDeck.some((x) => canXyz(x, snapshot));
  const synchroAvailable = snapshot.self.extraDeck.some((x) => canSynchro(x, snapshot));
  const previewCard = findLiveCard(snapshot, inspectedCard ?? pendingCard);
  const previewDef = previewCard ? STARTER_CARDS[previewCard.definitionId] : undefined;

  useEffect(() => {
    setPending({ kind: 'NONE' });
  }, [snapshot.turnNumber, snapshot.activePlayerId, snapshot.winnerId]);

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
    if (materialIds.length < required) {
      setPending({ ...pending, materialIds });
    } else if (canUseEmz(snapshot, materialIds, 0) || canUseEmz(snapshot, materialIds, 1)) {
      setPending({ ...pending, kind: 'FUSION_SLOT', materialIds });
    }
  };

  const handleFusionSlot = (emzIndex: number) => {
    if (pending.kind !== 'FUSION_SLOT' || !canUseEmz(snapshot, pending.materialIds, emzIndex)) return;
    sendCommand({
      type: 'FUSION_SUMMON',
      instanceId: pending.card.instanceId,
      fusionId: pending.fusion.instanceId,
      materialIds: pending.materialIds,
      emzIndex,
      position: summonMode === 'DEF' ? 'DEF' : 'ATK',
    });
    setPending({ kind: 'NONE' });
  };

  const toggleXyzMaterial = (card: CardInstance) => {
    if (pending.kind !== 'XYZ_MATERIAL' || !isXyzMaterial(card, pending.card)) return;
    const materialIds = pending.materialIds.includes(card.instanceId)
      ? pending.materialIds.filter((id) => id !== card.instanceId)
      : [...pending.materialIds, card.instanceId];
    setPending({ ...pending, kind: materialIds.length === 2 ? 'XYZ_SLOT' : 'XYZ_MATERIAL', materialIds });
  };

  const handleXyzSlot = (emzIndex: number) => {
    if (pending.kind !== 'XYZ_SLOT' || !canUseEmz(snapshot, pending.materialIds, emzIndex)) return;
    sendCommand({
      type: 'XYZ_SUMMON',
      instanceId: pending.card.instanceId,
      materialIds: pending.materialIds,
      emzIndex,
      position: summonMode === 'DEF' ? 'DEF' : 'ATK',
    });
    setPending({ kind: 'NONE' });
  };

  const toggleSynchroMaterial = (card: CardInstance) => {
    if (pending.kind !== 'SYNCHRO_MATERIAL') return;
    if (!isSynchroMaterial(card, pending.card, pending.materialIds, snapshot)) return;
    const materialIds = pending.materialIds.includes(card.instanceId)
      ? pending.materialIds.filter((id) => id !== card.instanceId)
      : [...pending.materialIds, card.instanceId];
    const ready = isSynchroSet(pending.card, materialIds, snapshot);
    setPending({ ...pending, kind: ready ? 'SYNCHRO_SLOT' : 'SYNCHRO_MATERIAL', materialIds });
  };

  const handleSynchroSlot = (emzIndex: number) => {
    if (pending.kind !== 'SYNCHRO_SLOT' || !canUseEmz(snapshot, pending.materialIds, emzIndex)) return;
    sendCommand({
      type: 'SYNCHRO_SUMMON',
      instanceId: pending.card.instanceId,
      materialIds: pending.materialIds,
      emzIndex,
      position: summonMode === 'DEF' ? 'DEF' : 'ATK',
    });
    setPending({ kind: 'NONE' });
  };

  const handleEffect = (card: CardInstance) => {
    if (STARTER_CARDS[card.definitionId]?.xyzEffect?.type === 'DESTROY_SET_CARD') {
      setPending({ kind: 'EFFECT_TARGET', card });
      return;
    }
    sendCommand({ type: 'ACTIVATE_EFFECT', instanceId: card.instanceId });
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
        setPending({ kind: 'SUMMON_TRIBUTE', card, mode: summonMode, required: req, tributeIds: [] });
      } else {
        setPending({ kind: 'SUMMON', card, mode: summonMode, tributeIds: [] });
      }
      return;
    }

    const canPlay = def.kind === 'SPELL' ? canPlaySpellNow(card, snapshot, true) : false;
    const canSet = canSetCardNow(card, snapshot);
    if (!canPlay && !canSet) return;
    setPending({ kind: 'ST_READY', card, canPlay, canSet });
  };

  const handleTriggerSpellPlay = (card: CardInstance) => {
    const def = STARTER_CARDS[card.definitionId];
    if (!def?.spellEffect) return;
    if (def.spellEffect.type === 'FUSION') {
      setPending({ kind: 'FUSION_PICK', card });
    } else if (def.spellEffect.type === 'DESTROY_MONSTER') {
      setPending({ kind: 'SPELL_TARGET', card, side: 'ENEMY' });
    } else if (def.spellEffect.type === 'BUFF_ATK') {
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
    if (pending.kind === 'FUSION_SLOT') return;
    if (pending.kind === 'XYZ_MATERIAL') {
      if (monster) toggleXyzMaterial(monster);
      return;
    }
    if (pending.kind === 'XYZ_SLOT') return;
    if (pending.kind === 'SYNCHRO_MATERIAL') {
      if (monster) toggleSynchroMaterial(monster);
      return;
    }
    if (pending.kind === 'SYNCHRO_SLOT') return;

    if (pending.kind === 'SUMMON_TRIBUTE' && monster) {
      const exists = pending.tributeIds.includes(monster.instanceId);
      const next = exists
        ? pending.tributeIds.filter((id) => id !== monster.instanceId)
        : [...pending.tributeIds, monster.instanceId];
      if (next.length >= pending.required) {
        setPending({ kind: 'SUMMON', card: pending.card, mode: pending.mode, tributeIds: next });
      } else {
        setPending({ ...pending, tributeIds: next });
      }
      return;
    }

    if (pending.kind === 'SUMMON') {
      const canPlaceHere =
        slotIndex >= 0 &&
        (monster === null || pending.tributeIds.includes(monster.instanceId));
      if (!canPlaceHere) return;
      const def = STARTER_CARDS[pending.card.definitionId];
      const { position, faceDown } = modeToPos(pending.mode);
      if (!faceDown && def?.monsterEffect?.type === 'DESTROY_OPP_MONSTER' && enemyHasMonsters) {
        setPending({
          kind: 'SUMMON_TARGET',
          card: pending.card,
          slotIndex,
          mode: pending.mode,
          tributeIds: pending.tributeIds,
        });
        return;
      }
      sendCommand({
        type: 'NORMAL_SUMMON',
        instanceId: pending.card.instanceId,
        slotIndex,
        position,
        faceDown,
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
      monster.summonedTurn !== snapshot.turnNumber && !monster.hasAttacked && !monster.hasChangedPosition;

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
      const { position, faceDown } = modeToPos(pending.mode);
      sendCommand({
        type: 'NORMAL_SUMMON',
        instanceId: pending.card.instanceId,
        slotIndex: pending.slotIndex,
        position,
        faceDown,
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

    if (pending.kind === 'ST_READY' && pending.canSet && (!card || isField)) {
      const def = STARTER_CARDS[pending.card.definitionId];
      const matchesZone = isField
        ? def?.kind === 'SPELL' && def.spellKind === 'FIELD'
        : !(def?.kind === 'SPELL' && def.spellKind === 'FIELD');
      if (matchesZone) {
        sendCommand({
          type: 'SET_SPELL_TRAP',
          instanceId: pending.card.instanceId,
          slotIndex: isField ? undefined : slotIndex,
        });
        setPending({ kind: 'NONE' });
        return;
      }
    }

    if (card && card.isFaceDown && canPlaySpellNow(card, snapshot, false)) {
      setPending({ kind: 'ST_ACTIVATE', card });
    }
  };

  const renderPromptText = (): string => {
    if (snapshot.winnerId) {
      return snapshot.winnerId === snapshot.self.id ? 'Bạn đã chiến thắng' : 'Bạn đã thua trận';
    }
    if (!isMyTurn) return `Đang chờ ${opponentName}...`;
    if (pending.kind === 'SUMMON_TRIBUTE') {
      return `Chọn ${pending.required - pending.tributeIds.length} quái để hiến tế`;
    }
    if (pending.kind === 'SUMMON') {
      return `Chọn ô trống để ${pending.mode === 'SET' ? 'úp quái' : `gọi (${pending.mode})`}`;
    }
    if (pending.kind === 'SUMMON_TARGET') return 'Chọn 1 quái địch để phá hủy';
    if (pending.kind === 'ST_READY') {
      return `Chọn Kích hoạt / Úp hoặc bấm ô Phép/Bẫy trống`;
    }
    if (pending.kind === 'ST_ACTIVATE') {
      return `Kích hoạt ${STARTER_CARDS[pending.card.definitionId]?.name ?? 'Phép'}?`;
    }
    if (pending.kind === 'SPELL_TARGET') {
      return pending.side === 'ENEMY' ? 'Chọn 1 quái địch làm mục tiêu' : 'Chọn 1 quái ngửa của bạn';
    }
    if (pending.kind === 'FUSION_PICK') return 'Chọn quái Fusion';
    if (pending.kind === 'FUSION_MATERIAL') {
      return `Chọn nguyên liệu: ${describeCard(STARTER_CARDS[pending.fusion.definitionId]).replace('Fusion: ', '')}`;
    }
    if (pending.kind === 'FUSION_SLOT') return 'Chọn ô EMZ (nút ATK/DEF để chọn thế)';
    if (pending.kind === 'XYZ_PICK') return 'Chọn quái Xyz';
    if (pending.kind === 'XYZ_MATERIAL') {
      return `Chọn ${2 - pending.materialIds.length} quái cấp ${STARTER_CARDS[pending.card.definitionId]?.rank} trên sân`;
    }
    if (pending.kind === 'XYZ_SLOT') return 'Chọn ô EMZ (nút ATK/DEF để chọn thế)';
    if (pending.kind === 'SYNCHRO_PICK') return 'Chọn quái Synchro';
    if (pending.kind === 'SYNCHRO_MATERIAL') {
      return `Chọn 1 Tuner + quái khác, tổng cấp ${STARTER_CARDS[pending.card.definitionId]?.level}`;
    }
    if (pending.kind === 'SYNCHRO_SLOT') return 'Chọn ô EMZ (nút ATK/DEF để chọn thế)';
    if (pending.kind === 'EFFECT_TARGET') return 'Chọn 1 lá úp ở ô Phép/Bẫy địch';
    if (pending.kind === 'MONSTER_ACTION') {
      if (pending.canAttack) {
        return enemyHasMonsters ? 'Chọn quái địch để đánh' : 'Chọn ô trống đánh thẳng';
      }
      return 'Chọn hành động cho quái này';
    }
    return canAttackTurn
      ? snapshot.self.normalSummonUsed
        ? 'Đã dùng lượt gọi — đánh hoặc kích hoạt Phép/Bẫy'
        : 'Chọn bài trên tay hoặc quái trên sân'
      : 'Lượt 1 cấm tấn công';
  };

  const renderEmzSlot = (emzIdx: 0 | 1) => {
    const card = snapshot.emz[emzIdx];
    const isMine = card !== null && card.controllerId === snapshot.self.id;
    const isEnemy = card !== null && card.controllerId === snapshot.opponent.id;
    const isTribute =
      pending.kind === 'SUMMON_TRIBUTE' && isMine;
    const isMaterial =
      pending.kind === 'FUSION_MATERIAL' &&
      card !== null &&
      isMine &&
      isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot);
    const isSynchroCandidate =
      pending.kind === 'SYNCHRO_MATERIAL' &&
      card !== null &&
      isMine &&
      isSynchroMaterial(card, pending.card, pending.materialIds, snapshot);
    const isSynchroSlot = pending.kind === 'SYNCHRO_SLOT' && canUseEmz(snapshot, pending.materialIds, emzIdx);
    const isFusionSlot = pending.kind === 'FUSION_SLOT' && canUseEmz(snapshot, pending.materialIds, emzIdx);
    const isTarget =
      isEnemy &&
      ((pending.kind === 'MONSTER_ACTION' && pending.canAttack) ||
        pending.kind === 'SUMMON_TARGET' ||
        (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY'));

    return (
      <div
        key={`emz_${emzIdx}`}
        className={`emz-slot ${isTarget ? 'slot-target' : ''} ${
          isTribute || isFusionSlot || isSynchroSlot || (pending.kind === 'XYZ_SLOT' && canUseEmz(snapshot, pending.materialIds, emzIdx))
            ? 'slot-summon'
            : ''
        }`}
        onClick={(e) => {
          if (pending.kind === 'XYZ_SLOT') {
            handleXyzSlot(emzIdx);
            return;
          }
          if (isSynchroSlot) {
            handleSynchroSlot(emzIdx);
            return;
          }
          if (isFusionSlot) {
            handleFusionSlot(emzIdx);
            return;
          }
          if (e.target !== e.currentTarget) return;
          if (card && isMine) handleSelfMonsterClick(-1, card);
          if (card && isEnemy) handleOpponentMonsterClick(-1, card);
        }}
      >
        {card ? (
          <CardTile
            card={card}
            compact
            selected={
              (pending.kind === 'SUMMON_TRIBUTE' && pending.tributeIds.includes(card.instanceId)) ||
              (pending.kind === 'FUSION_MATERIAL' && pending.materialIds.includes(card.instanceId)) ||
              ((pending.kind === 'SYNCHRO_MATERIAL' || pending.kind === 'SYNCHRO_SLOT') &&
                pending.materialIds.includes(card.instanceId))
            }
            highlight={isTarget ? 'TARGET' : isTribute || isMaterial || isSynchroCandidate ? 'TRIBUTE' : 'NONE'}
            onInspect={() => setInspectedCard(card)}
            onClick={() => (isMine ? handleSelfMonsterClick(-1, card) : handleOpponentMonsterClick(-1, card))}
          />
        ) : (
          <span className="slot-empty">EMZ-{emzIdx + 1}</span>
        )}
      </div>
    );
  };

  return (
    <div className="arena-layout">
      <BattleFx snapshot={snapshot} />
      <div className="arena-main">
        <header className="hud-bar hud-top">
          <div className="hud-identity">
            <span className="hud-name">{opponentName}</span>
            {roomCode && <span className="room-tag">#{roomCode}</span>}
            {!opponentConnected && <span className="warn-badge">MẤT KN</span>}
            <div className="opp-hand-inline" title={`Tay đối thủ: ${snapshot.opponent.handCount} lá`}>
              <div className="card-backs">
                {Array.from({ length: snapshot.opponent.handCount }).map((_, idx) => (
                  <div key={idx} className="card-back" />
                ))}
              </div>
              <span className="stat-meta">{snapshot.opponent.handCount}</span>
            </div>
          </div>
          <div className="hud-stats">
            <span className="stat-lp"><LpValue value={snapshot.opponent.hp} /></span>
            <button
              type="button"
              className="mini-btn"
              onClick={() => setShowLogModal(true)}
            >
              Nhật ký
            </button>
            <button type="button" className="mini-btn" onClick={resetToLobby}>
              Thoát
            </button>
          </div>
        </header>

        <div className="field-wings">
          <div className="wing-left">
            <div className="stack-group">
              <div className="pile-box">
                <span className="pile-label">DECK</span>
                <span className="pile-count">{snapshot.opponent.deckCount}</span>
              </div>
              <button
                type="button"
                className="pile-box pile-btn"
                onClick={() =>
                  setListModal({
                    title: `Mộ ${opponentName}`,
                    cards: snapshot.opponent.graveyard,
                    emptyText: 'Mộ đối thủ đang trống.',
                  })
                }
              >
                <span className="pile-label">GY</span>
                <span className="pile-count">{snapshot.opponent.graveyard.length}</span>
              </button>
              <div className="pile-box pile-extra">
                <span className="pile-label">EXTRA</span>
                <span className="pile-count">{snapshot.opponent.extraDeckCount}</span>
              </div>
            </div>

            <div className="stack-group">
              <button
                type="button"
                className="pile-box pile-btn pile-extra"
                onClick={() =>
                  setListModal({
                    title: 'Extra Deck của bạn',
                    cards: snapshot.self.extraDeck,
                    emptyText: 'Chưa có quái Fusion / Synchro / Xyz / Link (sẽ nạp ở v0.3+).',
                  })
                }
              >
                <span className="pile-label">EXTRA</span>
                <span className="pile-count">{snapshot.self.extraDeck.length}</span>
              </button>
              <button
                type="button"
                className="pile-box pile-btn"
                onClick={() =>
                  setListModal({
                    title: 'Mộ của bạn',
                    cards: snapshot.self.graveyard,
                    emptyText: 'Mộ bài đang trống.',
                  })
                }
              >
                <span className="pile-label">GY</span>
                <span className="pile-count">{snapshot.self.graveyard.length}</span>
              </button>
              <div className="pile-box">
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
                          onClick={() => handleOpponentMonsterClick(idx, slot)}
                        />
                      ) : (
                        <CardTile
                          card={slot}
                          compact
                          highlight={isTarget ? 'TARGET' : 'NONE'}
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
                <span className={`turn-chip ${isMyTurn ? 'turn-mine' : 'turn-opp'}`}>
                  T{snapshot.turnNumber} · {isMyTurn ? 'BẠN' : 'ĐỊCH'}
                </span>
                <span className={`timer-chip ${timeLeft <= 10 && isMyTurn ? 'timer-low' : ''}`}>
                  {timeLeft}s
                </span>
              </div>

              {renderEmzSlot(0)}

              <div className="prompt-box">
                <span className="prompt-text">{renderPromptText()}</span>
              </div>

              {renderEmzSlot(1)}

              <div className="emz-end">
                <button
                  type="button"
                  className="btn btn-compact btn-primary"
                  disabled={!isMyTurn}
                  onClick={() => sendCommand({ type: 'END_TURN' })}
                >
                  Kết thúc
                </button>
              </div>
            </div>

            <section className="mmz-grid">
              {Array.from({ length: BOARD_SLOTS }).map((_, idx) => {
                const card = snapshot.self.board[idx] ?? null;
                const isMaterial =
                  pending.kind === 'FUSION_MATERIAL' &&
                  card !== null &&
                  isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot);
                const isXyzCandidate =
                  pending.kind === 'XYZ_MATERIAL' && card !== null && isXyzMaterial(card, pending.card);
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
                const selected =
                  isSelectedTribute ||
                  ((pending.kind === 'SYNCHRO_MATERIAL' || pending.kind === 'SYNCHRO_SLOT') &&
                    card !== null &&
                    pending.materialIds.includes(card.instanceId)) ||
                  ((pending.kind === 'XYZ_MATERIAL' || pending.kind === 'XYZ_SLOT') &&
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
                        disabled={card.hasAttacked}
                        onInspect={() => setInspectedCard(card)}
                        onClick={() => handleSelfMonsterClick(idx, card)}
                      />
                    ) : (
                      <span className="slot-empty">
                        {canSummonHere ? (pending.mode === 'SET' ? 'ÚP' : pending.mode) : `S-${idx + 1}`}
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
                const canSetHere =
                  pending.kind === 'ST_READY' &&
                  pending.canSet &&
                  !card &&
                  !(
                    STARTER_CARDS[pending.card.definitionId]?.kind === 'SPELL' &&
                    STARTER_CARDS[pending.card.definitionId]?.spellKind === 'FIELD'
                  );
                const canFlipPlay =
                  card !== null && card.isFaceDown && canPlaySpellNow(card, snapshot, false);
                return (
                  <SpellTrapSquare
                    key={`self_st_${idx}`}
                    slot={card}
                    emptyLabel={`P${idx + 1}`}
                    isSelf
                    highlight={canSetHere ? 'SET' : canFlipPlay ? 'PLAY' : 'NONE'}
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
                  pending.kind === 'ST_READY' &&
                  pending.canSet &&
                  STARTER_CARDS[pending.card.definitionId]?.kind === 'SPELL' &&
                  STARTER_CARDS[pending.card.definitionId]?.spellKind === 'FIELD'
                    ? 'SET'
                    : snapshot.self.fieldSpell?.isFaceDown &&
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
              <span className="hud-name">{playerName}</span>
              <span className="stat-lp"><LpValue value={snapshot.self.hp} /></span>
              <span className={`summon-chip ${snapshot.self.normalSummonUsed ? 'summon-used' : ''}`}>
                {snapshot.self.normalSummonUsed ? 'ĐÃ GỌI' : 'LƯỢT GỌI: 1'}
              </span>
              <div className="pos-toggle">
                {(['ATK', 'DEF', 'SET'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`mini-btn ${summonMode === m ? 'mini-active' : ''}`}
                    onClick={() => {
                      setSummonMode(m);
                      if (
                        pending.kind === 'SUMMON' ||
                        pending.kind === 'SUMMON_TRIBUTE' ||
                        pending.kind === 'SUMMON_TARGET'
                      ) {
                        setPending({ ...pending, mode: m });
                      }
                    }}
                  >
                    {m === 'SET' ? 'ÚP' : m}
                  </button>
                ))}
              </div>
            </div>

            <div className="action-strip">
              {isMyTurn && pending.kind === 'NONE' && xyzAvailable && (
                <button
                  type="button"
                  className="btn btn-compact btn-primary"
                  onClick={() => setPending({ kind: 'XYZ_PICK', card: null })}
                >
                  Triệu hồi Xyz
                </button>
              )}
              {isMyTurn && pending.kind === 'NONE' && synchroAvailable && (
                <button
                  type="button"
                  className="btn btn-compact btn-primary"
                  onClick={() => setPending({ kind: 'SYNCHRO_PICK', card: null })}
                >
                  Triệu hồi Synchro
                </button>
              )}
              {pending.kind === 'MONSTER_ACTION' && canActivateEffect(pending.card, snapshot) && (
                <button
                  type="button"
                  className="btn btn-compact btn-primary"
                  onClick={() => handleEffect(pending.card)}
                >
                  Hiệu ứng
                </button>
              )}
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
                    const { position, faceDown } = modeToPos(pending.mode);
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
              {pending.kind === 'MONSTER_ACTION' && pending.canChangePos && (
                <button
                  type="button"
                  className="btn btn-compact btn-secondary"
                  onClick={() => {
                    sendCommand({ type: 'CHANGE_POSITION', instanceId: pending.card.instanceId });
                    setPending({ kind: 'NONE' });
                  }}
                >
                  {pending.card.isFaceDown ? 'Lật ATK' : pending.card.position === 'ATK' ? 'Sang DEF' : 'Sang ATK'}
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
              {pending.kind !== 'NONE' && (
                <button
                  type="button"
                  className="btn btn-compact btn-secondary"
                  onClick={() => setPending({ kind: 'NONE' })}
                >
                  Hủy
                </button>
              )}
            </div>
          </footer>

          {previewCard && previewDef && (
            <div className="mobile-inspect-strip">
              <span className="mobile-inspect-name">{previewDef.name}</span>
              <span className="mobile-inspect-sep">·</span>
              <span className="mobile-inspect-effect">{describeCard(previewDef)}</span>
            </div>
          )}

          <section className="hand-tray">
            {snapshot.self.hand.map((card) => {
              const def = STARTER_CARDS[card.definitionId];
              const playable =
                pending.kind === 'FUSION_MATERIAL'
                  ? card.instanceId === pending.card.instanceId ||
                    isFusionMaterial(card, pending.fusion, pending.materialIds, snapshot)
                  : def?.kind === 'MONSTER'
                  ? canSummonCardNow(card, snapshot)
                  : def?.kind === 'SPELL'
                    ? canPlaySpellNow(card, snapshot, true) || canSetCardNow(card, snapshot)
                    : canSetCardNow(card, snapshot);
              const selected =
                (pending.kind === 'FUSION_MATERIAL' && pending.materialIds.includes(card.instanceId)) ||
                ((pending.kind === 'FUSION_MATERIAL' ||
                  pending.kind === 'FUSION_SLOT' ||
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

      {pending.kind === 'XYZ_PICK' && (
        <div className="modal-backdrop" onClick={() => setPending({ kind: 'NONE' })}>
          <div className="modal-box" onClick={(ev) => ev.stopPropagation()}>
            <div className="modal-header">
              <h3>CHỌN QUÁI XYZ</h3>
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
                .filter((c) => STARTER_CARDS[c.definitionId]?.monsterFrame === 'XYZ')
                .map((xyz) => {
                  const usable = canXyz(xyz, snapshot);
                  return (
                    <CardTile
                      key={xyz.instanceId}
                      card={xyz}
                      compact
                      disabled={!usable}
                      highlight={usable ? 'ACTION' : 'NONE'}
                      onInspect={() => setInspectedCard(xyz)}
                      onClick={
                        usable ? () => setPending({ kind: 'XYZ_MATERIAL', card: xyz, materialIds: [] }) : undefined
                      }
                    />
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {pending.kind === 'SYNCHRO_PICK' && (
        <div className="modal-backdrop" onClick={() => setPending({ kind: 'NONE' })}>
          <div className="modal-box" onClick={(ev) => ev.stopPropagation()}>
            <div className="modal-header">
              <h3>CHỌN QUÁI SYNCHRO</h3>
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
                .filter((c) => STARTER_CARDS[c.definitionId]?.monsterFrame === 'SYNCHRO')
                .map((synchro) => {
                  const usable = canSynchro(synchro, snapshot);
                  return (
                    <CardTile
                      key={synchro.instanceId}
                      card={synchro}
                      compact
                      disabled={!usable}
                      highlight={usable ? 'ACTION' : 'NONE'}
                      onInspect={() => setInspectedCard(synchro)}
                      onClick={
                        usable
                          ? () => setPending({ kind: 'SYNCHRO_MATERIAL', card: synchro, materialIds: [] })
                          : undefined
                      }
                    />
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

      {showLogModal && (
        <LogModal
          logs={logs}
          onClose={() => setShowLogModal(false)}
          onExit={() => {
            setShowLogModal(false);
            resetToLobby();
          }}
        />
      )}

      {snapshot.winnerId && (
        <div className="modal-backdrop">
          <div className="modal-box result-box">
            <div className="brand-mark">MATCH ENDED</div>
            <h2>{snapshot.winnerId === snapshot.self.id ? 'CHIẾN THẮNG' : 'THẤT BẠI'}</h2>
            <p className="muted-text">{formatWinReason(snapshot.winReason)}</p>
            <button type="button" className="btn btn-primary" onClick={resetToLobby}>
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