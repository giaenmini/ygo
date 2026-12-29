import { useEffect, useState } from 'react';
import { BOARD_SLOTS, STARTER_CARDS } from '@card-game/game-core';
import type { CardInstance, MonsterPosition, PlayerSnapshot } from '@card-game/game-core';
import { formatCardEffect, formatWinReason } from './cardText';
import { getCardArtUrl } from './lib/cardArt';
import { useGameStore } from './store';

type PendingAction =
  | { kind: 'NONE' }
  | { kind: 'SUMMON'; card: CardInstance; position: MonsterPosition }
  | { kind: 'SUMMON_TARGET'; card: CardInstance; slotIndex: number; position: MonsterPosition }
  | { kind: 'SPELL_TARGET'; card: CardInstance; side: 'ENEMY' | 'SELF' }
  | { kind: 'SPELL_READY'; card: CardInstance }
  | { kind: 'ATTACK'; attacker: CardInstance };

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).slice(0, 2);
  return words.map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
}

function findLiveCard(snapshot: PlayerSnapshot, target: CardInstance | null): CardInstance | null {
  if (!target) return null;
  const pools: ReadonlyArray<ReadonlyArray<CardInstance | null>> = [
    snapshot.self.hand,
    snapshot.self.board,
    snapshot.opponent.board,
    snapshot.self.graveyard,
    snapshot.opponent.graveyard,
  ];
  for (const pool of pools) {
    for (const item of pool) {
      if (item && item.instanceId === target.instanceId) {
        return item;
      }
    }
  }
  return target;
}

function canActivateCard(card: CardInstance, snapshot: PlayerSnapshot): boolean {
  const def = STARTER_CARDS[card.definitionId];
  if (!def) return false;
  if (snapshot.activePlayerId !== snapshot.self.id || snapshot.winnerId) return false;
  if (def.cost > snapshot.self.energy) return false;
  if (def.kind === 'MONSTER') {
    return snapshot.self.board.some((s) => s === null);
  }
  const eff = def.spellEffect;
  if (!eff) return false;
  if (eff.type === 'DESTROY_MONSTER') {
    return snapshot.opponent.board.some((m) => m !== null);
  }
  if (eff.type === 'BUFF_ATK') {
    return snapshot.self.board.some((m) => m !== null);
  }
  if (eff.type === 'REVIVE_STRONGEST') {
    return (
      snapshot.self.board.some((s) => s === null) &&
      snapshot.self.graveyard.some((g) => STARTER_CARDS[g.definitionId]?.kind === 'MONSTER')
    );
  }
  return true;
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
  highlight?: 'NONE' | 'ACTION' | 'TARGET' | 'ATTACK';
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
  onInspect?: () => void;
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
  if (!def) return null;

  const isClickable = Boolean(onClick || onInspect);
  const classes = [
    'card',
    def.kind === 'SPELL' ? 'card-spell' : 'card-monster',
    compact ? 'card-compact' : '',
    card.position === 'DEF' ? 'card-def' : '',
    selected ? 'card-selected' : '',
    highlight === 'ACTION' ? 'card-playable' : '',
    highlight === 'TARGET' ? 'card-target' : '',
    highlight === 'ATTACK' ? 'card-ready-attack' : '',
    disabled ? 'card-dim' : '',
    !onClick ? 'card-inert' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      aria-disabled={!isClickable}
      onClick={() => {
        if (onClick) {
          onClick();
        } else if (onInspect) {
          onInspect();
        }
      }}
      onMouseEnter={onInspect}
      onFocus={onInspect}
    >
      <div className="card-top">
        <span className="card-cost">{def.cost}</span>
        <span className={`card-kind ${card.position === 'DEF' ? 'card-kind-def' : ''}`}>
          {def.kind === 'MONSTER' ? (card.position ?? 'ATK') : 'SPELL'}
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
        <div className="card-stats card-stats-spell">
          <span>INSTANT</span>
        </div>
      )}
    </button>
  );
}

function CardInspector({ card }: { card: CardInstance | null }) {
  if (!card) {
    return (
      <div className="inspector-empty">
        Di chuột hoặc chạm vào một lá bài để xem ảnh lớn và hiệu ứng.
      </div>
    );
  }

  const def = STARTER_CARDS[card.definitionId];
  if (!def) return null;

  return (
    <div className="inspector-body">
      <div className="inspector-art">
        <CardArtwork key={def.id} cardId={def.id} name={def.name} />
      </div>
      <div className="inspector-head">
        <span className="card-cost">{def.cost}</span>
        <span className="inspector-name">{def.name}</span>
      </div>
      <div className="inspector-meta">
        <span>{def.kind === 'MONSTER' ? `QUÁI · ${card.position ?? 'ATK'}` : 'PHÉP · INSTANT'}</span>
        {def.kind === 'MONSTER' && (
          <span className="inspector-nums">
            <span className="stat-atk">A {card.currentAttack}</span>
            <span className="stat-def">D {card.currentDefense}</span>
          </span>
        )}
      </div>
      <div className="inspector-effect">{formatCardEffect(def)}</div>
    </div>
  );
}

function GraveyardModal({
  title,
  cards,
  onClose,
}: {
  title: string;
  cards: CardInstance[];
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
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Đóng
          </button>
        </div>
        {focused && focusedDef && (
          <div className="modal-preview">
            <strong>{focusedDef.name}</strong>
            <span>{formatCardEffect(focusedDef)}</span>
          </div>
        )}
        {cards.length === 0 ? (
          <p className="muted-text">Mộ bài đang trống.</p>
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
  logs: Array<{ id: number | string; text: string }>;
  onExit: () => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>NHẬT KÝ TRẬN</h3>
          <div className="modal-actions">
            <button type="button" className="btn btn-danger" onClick={onExit}>
              Thoát
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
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
  const {
    connection,
    phase,
    playerName,
    roomCode,
    errorMessage,
    setPlayerName,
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
      <div className="lobby-panel">
        <div className="lobby-header">
          <div>
            <div className="brand-mark">YUGI H5 // V0.2</div>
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

            <p className="muted-text lobby-note">
              Mở thêm 1 tab trình duyệt cùng địa chỉ để ghép trận hoặc vào chung mã phòng. Mỗi tab giữ phiên kết nối riêng bằng sessionStorage.
            </p>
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

  const [summonPos, setSummonPos] = useState<MonsterPosition>('ATK');
  const [pending, setPending] = useState<PendingAction>({ kind: 'NONE' });
  const [timeLeft, setTimeLeft] = useState(0);
  const [gyView, setGyView] = useState<{ title: string; cards: CardInstance[] } | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);

  const isMyTurn = snapshot.activePlayerId === snapshot.self.id && !snapshot.winnerId;
  const enemyHasMonsters = snapshot.opponent.board.some((m) => m !== null);
  const canAttackTurn = snapshot.turnNumber > 1;

  const pendingCard =
    pending.kind === 'ATTACK'
      ? pending.attacker
      : pending.kind === 'NONE'
        ? null
        : pending.card;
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

  const handleHandClick = (card: CardInstance) => {
    setInspectedCard(card);
    if (!isMyTurn) return;
    if (
      (pending.kind === 'SUMMON' ||
        pending.kind === 'SUMMON_TARGET' ||
        pending.kind === 'SPELL_TARGET' ||
        pending.kind === 'SPELL_READY') &&
      pending.card.instanceId === card.instanceId
    ) {
      setPending({ kind: 'NONE' });
      return;
    }

    if (!canActivateCard(card, snapshot)) return;
    const def = STARTER_CARDS[card.definitionId];
    if (!def) return;

    if (def.kind === 'MONSTER') {
      setPending({ kind: 'SUMMON', card, position: summonPos });
      return;
    }

    const eff = def.spellEffect;
    if (eff?.type === 'DESTROY_MONSTER') {
      setPending({ kind: 'SPELL_TARGET', card, side: 'ENEMY' });
    } else if (eff?.type === 'BUFF_ATK') {
      setPending({ kind: 'SPELL_TARGET', card, side: 'SELF' });
    } else {
      setPending({ kind: 'SPELL_READY', card });
    }
  };

  const handleSelfSlotClick = (slotIndex: number, monster: CardInstance | null) => {
    if (monster) setInspectedCard(monster);
    if (!isMyTurn) return;

    if (pending.kind === 'SUMMON' && monster === null) {
      const def = STARTER_CARDS[pending.card.definitionId];
      if (def?.monsterEffect?.type === 'DESTROY_OPP_MONSTER' && enemyHasMonsters) {
        setPending({
          kind: 'SUMMON_TARGET',
          card: pending.card,
          slotIndex,
          position: pending.position,
        });
        return;
      }
      sendCommand({
        type: 'PLAY_MONSTER',
        instanceId: pending.card.instanceId,
        slotIndex,
        position: pending.position,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'SPELL_TARGET' && pending.side === 'SELF' && monster) {
      sendCommand({
        type: 'PLAY_SPELL',
        instanceId: pending.card.instanceId,
        targetId: monster.instanceId,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (!monster) return;
    if (pending.kind === 'ATTACK' && pending.attacker.instanceId === monster.instanceId) {
      setPending({ kind: 'NONE' });
      return;
    }
    if (canAttackTurn && monster.position === 'ATK' && !monster.hasAttacked) {
      setPending({ kind: 'ATTACK', attacker: monster });
    }
  };

  const handleOpponentSlotClick = (monster: CardInstance | null) => {
    if (monster) setInspectedCard(monster);
    if (!isMyTurn) return;

    if (pending.kind === 'SUMMON_TARGET' && monster) {
      sendCommand({
        type: 'PLAY_MONSTER',
        instanceId: pending.card.instanceId,
        slotIndex: pending.slotIndex,
        position: pending.position,
        targetId: monster.instanceId,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY' && monster) {
      sendCommand({
        type: 'PLAY_SPELL',
        instanceId: pending.card.instanceId,
        targetId: monster.instanceId,
      });
      setPending({ kind: 'NONE' });
      return;
    }

    if (pending.kind === 'ATTACK') {
      if (!enemyHasMonsters) {
        sendCommand({ type: 'ATTACK', attackerId: pending.attacker.instanceId });
        setPending({ kind: 'NONE' });
      } else if (monster) {
        sendCommand({
          type: 'ATTACK',
          attackerId: pending.attacker.instanceId,
          targetId: monster.instanceId,
        });
        setPending({ kind: 'NONE' });
      }
    }
  };

  const renderPromptText = (): string => {
    if (snapshot.winnerId) {
      return snapshot.winnerId === snapshot.self.id ? 'Bạn đã chiến thắng' : 'Bạn đã thua trận';
    }
    if (!isMyTurn) return `Đang chờ ${opponentName}...`;
    if (pending.kind === 'SUMMON') return `Chọn ô trống để đặt (${pending.position})`;
    if (pending.kind === 'SUMMON_TARGET') return 'Chọn 1 quái địch để phá hủy';
    if (pending.kind === 'SPELL_TARGET') {
      return pending.side === 'ENEMY' ? 'Chọn 1 quái địch làm mục tiêu' : 'Chọn 1 quái của bạn để buff';
    }
    if (pending.kind === 'SPELL_READY') {
      return `Dùng phép ${STARTER_CARDS[pending.card.definitionId]?.name ?? ''}?`;
    }
    if (pending.kind === 'ATTACK') {
      return enemyHasMonsters ? 'Chọn quái địch để đánh' : 'Chọn ô trống để đánh thẳng';
    }
    return canAttackTurn ? 'Chọn bài để đánh hoặc quái ATK' : 'Lượt 1 cấm tấn công';
  };

  return (
    <div className="arena-layout">
      <main className="arena-main">
        <header className="hud-bar">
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
            <span className="stat-hp">HP {snapshot.opponent.hp}</span>
            <span className="stat-en">
              EN {snapshot.opponent.energy}/{snapshot.opponent.maxEnergy}
            </span>
            <span className="stat-meta">DECK {snapshot.opponent.deckCount}</span>
            <button
              type="button"
              className="stat-btn"
              onClick={() => setGyView({ title: `Mộ ${opponentName}`, cards: snapshot.opponent.graveyard })}
            >
              GY {snapshot.opponent.graveyard.length}
            </button>
          </div>
        </header>

        <section className="board-grid">
          {Array.from({ length: BOARD_SLOTS }).map((_, idx) => {
            const card = snapshot.opponent.board[idx] ?? null;
            const isTarget =
              (pending.kind === 'ATTACK' && (enemyHasMonsters ? card !== null : true)) ||
              (pending.kind === 'SUMMON_TARGET' && card !== null) ||
              (pending.kind === 'SPELL_TARGET' && pending.side === 'ENEMY' && card !== null);

            return (
              <div
                key={`opp_${idx}`}
                className={`board-slot ${isTarget ? 'slot-target' : ''}`}
                onClick={() => {
                  if (!card && pending.kind === 'ATTACK' && !enemyHasMonsters) {
                    handleOpponentSlotClick(null);
                  }
                }}
              >
                {card ? (
                  <CardTile
                    card={card}
                    compact
                    highlight={isTarget ? 'TARGET' : 'NONE'}
                    onInspect={() => setInspectedCard(card)}
                    onClick={() => handleOpponentSlotClick(card)}
                  />
                ) : (
                  <span className="slot-empty">{isTarget ? 'ĐÁNH THẲNG' : `O-${idx + 1}`}</span>
                )}
              </div>
            );
          })}
        </section>

        <div className="center-bar">
          <div className="center-left">
            <span className={`turn-chip ${isMyTurn ? 'turn-mine' : 'turn-opp'}`}>
              LƯỢT {snapshot.turnNumber} · {isMyTurn ? 'BẠN' : 'ĐỊCH'}
            </span>
            <span className={`timer-chip ${timeLeft <= 8 && isMyTurn ? 'timer-low' : ''}`}>
              {timeLeft}s
            </span>
          </div>

          <div className="prompt-text">{renderPromptText()}</div>

          <div className="center-actions">
            {pending.kind === 'SPELL_READY' && (
              <button
                type="button"
                className="btn btn-compact btn-primary"
                onClick={() => {
                  sendCommand({ type: 'PLAY_SPELL', instanceId: pending.card.instanceId });
                  setPending({ kind: 'NONE' });
                }}
              >
                Dùng ngay
              </button>
            )}
            {pending.kind === 'SUMMON_TARGET' && (
              <button
                type="button"
                className="btn btn-compact btn-secondary"
                onClick={() => {
                  sendCommand({
                    type: 'PLAY_MONSTER',
                    instanceId: pending.card.instanceId,
                    slotIndex: pending.slotIndex,
                    position: pending.position,
                  });
                  setPending({ kind: 'NONE' });
                }}
              >
                Bỏ qua
              </button>
            )}
            {pending.kind === 'ATTACK' && !enemyHasMonsters && (
              <button
                type="button"
                className="btn btn-compact btn-danger"
                onClick={() => {
                  sendCommand({ type: 'ATTACK', attackerId: pending.attacker.instanceId });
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
            <button
              type="button"
              className="btn btn-compact btn-secondary mobile-only-btn"
              onClick={() => setShowLogModal(true)}
            >
              LOG
            </button>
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

        <section className="board-grid">
          {Array.from({ length: BOARD_SLOTS }).map((_, idx) => {
            const card = snapshot.self.board[idx] ?? null;
            const canSummonHere = pending.kind === 'SUMMON' && card === null;
            const isBuffTarget = pending.kind === 'SPELL_TARGET' && pending.side === 'SELF' && card !== null;
            const canAttack =
              isMyTurn && canAttackTurn && card !== null && card.position === 'ATK' && !card.hasAttacked;
            const selected =
              pending.kind === 'ATTACK' && card !== null && pending.attacker.instanceId === card.instanceId;

            return (
              <div
                key={`self_${idx}`}
                className={`board-slot ${canSummonHere ? 'slot-summon' : ''} ${isBuffTarget ? 'slot-target' : ''}`}
                onClick={() => {
                  if (!card && canSummonHere) handleSelfSlotClick(idx, null);
                }}
              >
                {card ? (
                  <CardTile
                    card={card}
                    compact
                    selected={selected}
                    highlight={isBuffTarget ? 'TARGET' : canAttack ? 'ATTACK' : 'NONE'}
                    disabled={card.hasAttacked}
                    onInspect={() => setInspectedCard(card)}
                    onClick={() => handleSelfSlotClick(idx, card)}
                  />
                ) : (
                  <span className="slot-empty">{canSummonHere ? `ĐẶT (${pending.position})` : `S-${idx + 1}`}</span>
                )}
              </div>
            );
          })}
        </section>

        <div className="bottom-dock">
          <footer className="hud-bar">
            <div className="hud-identity">
              <span className="hud-name">{playerName}</span>
              <div className="pos-toggle">
                <button
                  type="button"
                  className={`mini-btn ${summonPos === 'ATK' ? 'mini-active' : ''}`}
                  onClick={() => {
                    setSummonPos('ATK');
                    if (pending.kind === 'SUMMON') {
                      setPending({ ...pending, position: 'ATK' });
                    }
                  }}
                >
                  ATK
                </button>
                <button
                  type="button"
                  className={`mini-btn ${summonPos === 'DEF' ? 'mini-active' : ''}`}
                  onClick={() => {
                    setSummonPos('DEF');
                    if (pending.kind === 'SUMMON') {
                      setPending({ ...pending, position: 'DEF' });
                    }
                  }}
                >
                  DEF
                </button>
              </div>
            </div>
            <div className="hud-stats">
              <span className="stat-hp">HP {snapshot.self.hp}</span>
              <span className="stat-en">
                EN {snapshot.self.energy}/{snapshot.self.maxEnergy}
              </span>
              <span className="stat-meta">DECK {snapshot.self.deckCount}</span>
              <button
                type="button"
                className="stat-btn"
                onClick={() => setGyView({ title: 'Mộ của bạn', cards: snapshot.self.graveyard })}
              >
                GY {snapshot.self.graveyard.length}
              </button>
            </div>
          </footer>

          {previewCard && previewDef && (
            <div className="mobile-inspect-strip">
              <span className="mobile-inspect-name">{previewDef.name}</span>
              <span className="mobile-inspect-sep">·</span>
              <span className="mobile-inspect-effect">{formatCardEffect(previewDef)}</span>
            </div>
          )}

          <section className="hand-tray">
            {snapshot.self.hand.map((card) => {
              const playable = canActivateCard(card, snapshot);
              const selected =
                (pending.kind === 'SUMMON' ||
                  pending.kind === 'SUMMON_TARGET' ||
                  pending.kind === 'SPELL_TARGET' ||
                  pending.kind === 'SPELL_READY') &&
                pending.card.instanceId === card.instanceId;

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
      </main>

      <aside className="side-panel">
        <div className="inspector-panel">
          <div className="panel-header">
            <span>CHI TIẾT THẺ</span>
          </div>
          <CardInspector card={previewCard} />
        </div>

        <div className="log-panel">
          <div className="panel-header">
            <span>NHẬT KÝ TRẬN</span>
            <button type="button" className="mini-btn" onClick={resetToLobby}>
              Thoát
            </button>
          </div>
          <div className="log-list">
            {logs.map((entry) => (
              <div key={entry.id} className="log-item">
                {entry.text}
              </div>
            ))}
          </div>
        </div>
      </aside>

      {gyView && <GraveyardModal title={gyView.title} cards={gyView.cards} onClose={() => setGyView(null)} />}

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