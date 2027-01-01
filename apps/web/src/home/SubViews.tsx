import { useEconomy } from './economyStore';
import { DailyEventsSection } from './DailyEventsSection';
import './card-frame.css';
import { useEffect, useMemo, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { CardDefinition } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';
import { MAX_CUSTOM_DECKS, resolveCustomAceId } from './customDecks';
import type { CustomDeck } from './customDecks';
import {
  HOME_DECKS,
  formatHomeCardEffect,
  getAllCardsSorted,
  getCardArtSrc,
  getCardFrameKey,
  getCardFrameLabel,
  getCardLevelLabel,
  getDeckInfo,
  getPoolStats,
  groupCardIds,
} from './homeData';

function getShortKind(card: CardDefinition): string {
  if (card.kind === 'MONSTER') {
    if (card.monsterFrame === 'FUSION') return 'FUSION';
    if (card.monsterFrame === 'XYZ') return 'XYZ';
    if (card.monsterFrame === 'SYNCHRO') return 'SYNCHRO';
    if ('isTuner' in card && card.isTuner) return 'TUNER';
    return card.monsterFrame === 'EFFECT' ? 'EFFECT' : 'NORMAL';
  }
  if (card.kind === 'SPELL') return card.spellKind === 'FIELD' ? 'FIELD' : 'SPELL';
  return 'TRAP';
}

export function CardTile({
  card,
  selected,
  badge,
  isAce,
  maxed,
  dragSource,
  draggable,
  onClick,
  onHover,
  onPointerDown,
}: {
  card: CardDefinition;
  selected?: boolean;
  badge?: string;
  isAce?: boolean;
  maxed?: boolean;
  dragSource?: boolean;
  draggable?: boolean;
  onClick: () => void;
  onHover?: () => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  const frame = getCardFrameKey(card);
  const variant = getCardFrameVariant(card);
  return (
    <button
      type="button"
      title={`${card.name} (${getShortKind(card)} · ${getCardLevelLabel(card)})`}
      className={`ah-card-tile cf-card cf-frame-${variant} frame-${frame}${draggable ? ' db-draggable' : ''}${
        selected ? ' is-selected' : ''
      }${maxed ? ' is-maxed' : ''}${isAce ? ' is-ace' : ''}${
        dragSource ? ' is-drag-source' : ''
      }`}
      onMouseEnter={onHover}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      <CardFrameFace
        card={card}
        overlay={
          <>
            {isAce && <span className="db-ace-badge">★</span>}
            {badge && <span className="ah-tile-qty">{badge}</span>}
          </>
        }
      />
    </button>
  );
}

export type CardFrameVariant =
  | 'normal'
  | 'effect'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'spell'
  | 'field'
  | 'trap';

export function getCardFrameVariant(card: CardDefinition): CardFrameVariant {
  if (card.kind === 'SPELL') return card.spellKind === 'FIELD' ? 'field' : 'spell';
  if (card.kind === 'TRAP') return 'trap';
  if (card.monsterFrame === 'FUSION') return 'fusion';
  if (card.monsterFrame === 'SYNCHRO') return 'synchro';
  if (card.monsterFrame === 'XYZ') return 'xyz';
  if (card.monsterFrame === 'EFFECT') return 'effect';
  return 'normal';
}

function CardFrameEmblem({ kind, isField }: { kind: CardDefinition['kind']; isField: boolean }) {
  if (kind === 'TRAP') {
    return (
      <span className="cf-emblem" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M8 2.4l5.4 10H2.6L8 2.4z" />
          <circle cx="8" cy="9.2" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      </span>
    );
  }
  if (isField) {
    return (
      <span className="cf-emblem" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="currentColor">
          <path d="M8 1.5l1.9 4.6L14.5 8l-4.6 1.9L8 14.5l-1.9-4.6L1.5 8l4.6-1.9L8 1.5z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="cf-emblem" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="5.2" />
        <path d="M8 3.6l1 3.4 3.4 1-3.4 1-1 3.4-1-3.4L3.6 8 7 7l1-3.4z" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export function CardFrameFace({
  card,
  overlay,
}: {
  card: CardDefinition;
  overlay?: ReactNode;
}) {
  const isMonster = card.kind === 'MONSTER';
  const isField = card.kind === 'SPELL' && card.spellKind === 'FIELD';
  const isRank = card.rank !== undefined;
  const starCount = Math.max(1, Math.min(12, card.rank ?? card.level ?? 4));
  const compactText = isMonster
    ? isRank
      ? `R${card.rank}`
      : `${card.isTuner ? 'T·' : ''}★${card.level ?? 4}`
    : isField
      ? 'ĐỊA'
      : card.kind === 'SPELL'
        ? 'PHÉP'
        : 'BẪY';

  return (
    <>
      <span className="cf-head">
        <span className="cf-name">{card.name}</span>
        {!isMonster && <CardFrameEmblem kind={card.kind} isField={isField} />}
      </span>

      <span
        className={`cf-sub${isRank ? ' is-rank' : ''}${card.isTuner ? ' is-tuner' : ''}${
          starCount >= 9 ? ' is-dense' : ''
        }`}
      >
        {isMonster ? (
          <>
            {card.isTuner && <span className="cf-tuner-tag">TUNER</span>}
            <span className="cf-stars" aria-hidden="true">
              {Array.from({ length: starCount }).map((_, idx) => (
                <span key={idx} className="cf-star" />
              ))}
            </span>
          </>
        ) : (
          <span className="cf-sub-label">
            {isField ? 'Môi trường' : card.kind === 'SPELL' ? 'Ma pháp' : 'Cạm bẫy'}
          </span>
        )}
        <span className="cf-compact-lv">{compactText}</span>
      </span>

      <span className="cf-art">
        <img src={getCardArtSrc(card.id)} alt={card.name} loading="lazy" draggable={false} />
        {overlay}
      </span>

      <span className="cf-stats">
        {isMonster ? (
          <>
            <span className="cf-stat-pair is-atk">
              <small>ATK</small>
              <strong>{card.attack ?? 0}</strong>
            </span>
            <span className="cf-stat-sep" aria-hidden="true" />
            <span className="cf-stat-pair is-def">
              <small>DEF</small>
              <strong>{card.defense ?? 0}</strong>
            </span>
          </>
        ) : (
          <span className="cf-stat-kind">
            {isField ? 'Địa hình' : card.kind === 'SPELL' ? 'Phép' : 'Bẫy'}
          </span>
        )}
      </span>
    </>
  );
}

export function CardInspector({
  card,
  footer,
}: {
  card: CardDefinition | null;
  footer?: ReactNode;
}) {
  if (!card) {
    return (
      <aside className="ah-inspector ah-inspector-empty">
        <div>Chọn 1 lá bài để xem chỉ số và hiệu ứng.</div>
      </aside>
    );
  }

  return (
    <aside className="ah-inspector">
      <div className={`ah-inspector-art cf-insp-art cf-frame-${getCardFrameVariant(card)} frame-${getCardFrameKey(card)}`}>
        <img src={getCardArtSrc(card.id)} alt={card.name} />
      </div>
      <div className="ah-inspector-meta">
        <span className="ah-chip-lv">{getCardLevelLabel(card)}</span>
        <span className="ah-chip-kind">{getCardFrameLabel(card)}</span>
      </div>
      <h3 className="ah-inspector-name">{card.name}</h3>
      {card.kind === 'MONSTER' && (
        <div className="ah-inspector-stats cf-insp-stats">
          <div>
            <span>ATK</span>
            <strong>{card.attack}</strong>
          </div>
          <div>
            <span>DEF</span>
            <strong>{card.defense}</strong>
          </div>
        </div>
      )}
      <p className="ah-inspector-desc">{formatHomeCardEffect(card)}</p>
      {footer && <div className="db-inspector-footer">{footer}</div>}
      <div className="ah-inspector-id">ID: {card.id}</div>
    </aside>
  );
}

interface DecksViewProps {
  deckId: DeckPreset;
  customDecks: CustomDeck[];
  activeCustomDeckId: string | null;
  onSelectPreset: (id: DeckPreset) => void;
  onSelectCustom: (id: string) => void;
  onCreateNew: () => void;
  onCloneDeck: (name: string, mainIds: string[], extraIds: string[], aceId: string) => void;
  onEditCustom: (deck: CustomDeck) => void;
  onDeleteCustom: (id: string) => void;
  onBack: () => void;
}

export function DecksView({
  deckId,
  customDecks,
  activeCustomDeckId,
  onSelectPreset,
  onSelectCustom,
  onCreateNew,
  onCloneDeck,
  onEditCustom,
  onDeleteCustom,
  onBack,
}: DecksViewProps) {
  const initialKey =
    activeCustomDeckId && customDecks.some((d) => d.id === activeCustomDeckId)
      ? `custom:${activeCustomDeckId}`
      : `preset:${deckId}`;

  const [previewKey, setPreviewKey] = useState<string>(initialKey);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 3500);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  const viewingCustom = previewKey.startsWith('custom:')
    ? customDecks.find((d) => d.id === previewKey.slice(7)) ?? null
    : null;

  const fallbackPresetId: DeckPreset = previewKey.startsWith('preset:')
    ? (previewKey.slice(7) as DeckPreset)
    : deckId;

  const viewingPreset = getDeckInfo(fallbackPresetId);
  const activeMainIds = viewingCustom ? viewingCustom.mainIds : viewingPreset.mainIds;
  const activeExtraIds = viewingCustom ? viewingCustom.extraIds : viewingPreset.extraIds;
  const activeTitle = viewingCustom ? viewingCustom.name : viewingPreset.name;
  const activeSummary = viewingCustom
    ? `Bộ tự ghép (${viewingCustom.mainIds.length} Main · ${viewingCustom.extraIds.length} Extra).`
    : viewingPreset.summary;
  const activeAceId = viewingCustom ? resolveCustomAceId(viewingCustom) : viewingPreset.aceId;

  const isEquipped = viewingCustom
    ? activeCustomDeckId === viewingCustom.id
    : !activeCustomDeckId && deckId === viewingPreset.id;

  const mainCards = useMemo(() => groupCardIds(activeMainIds), [activeMainIds]);
  const extraCards = useMemo(() => groupCardIds(activeExtraIds), [activeExtraIds]);
  const [selected, setSelected] = useState<CardDefinition | null>(
    mainCards[0]?.definition ?? null
  );

  const canCreateMore = customDecks.length < MAX_CUSTOM_DECKS;

  return (
    <div className="ah-subview">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Quản Lý Bộ Bài</h2>
          <span className="ah-subview-sub">
            Bộ mẫu hoặc tự ghép tối đa {MAX_CUSTOM_DECKS} bộ
          </span>
        </div>
        <button
          type="button"
          className="ah-btn ah-btn-brass db-bar-cta"
          disabled={!canCreateMore}
          onClick={onCreateNew}
        >
          + Tạo bộ mới
        </button>
      </div>

      <div className="ah-decks-layout">
        <aside className="ah-deck-rail">
          <div className="db-rail-label">Bộ mẫu</div>
          {HOME_DECKS.map((d) => {
            const equipped = !activeCustomDeckId && d.id === deckId;
            const viewing = !viewingCustom && viewingPreset.id === d.id;
            return (
              <button
                key={d.id}
                type="button"
                className={`ah-rail-item ${viewing ? 'is-viewing' : ''}`}
                onClick={() => {
                  setPreviewKey(`preset:${d.id}`);
                  setConfirmDeleteId(null);
                  setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                }}
              >
                <div className="ah-rail-thumb">
                  <img src={getCardArtSrc(d.aceId)} alt={d.name} />
                </div>
                <div className="ah-rail-body">
                  <div className="ah-rail-top">
                    <span className="ah-rail-name">{d.name}</span>
                    {equipped && <span className="ah-pill-brass">Đang dùng</span>}
                  </div>
                  <div className="ah-rail-meta">
                    {d.mainIds.length} Main · {d.extraIds.length} Extra
                  </div>
                  <div className="ah-rail-note">{d.accentNote}</div>
                </div>
              </button>
            );
          })}

          <div className="db-rail-head">
            <span className="db-rail-label">
              Tự ghép ({customDecks.length}/{MAX_CUSTOM_DECKS})
            </span>
          </div>

          {customDecks.length === 0 && (
            <div className="db-rail-empty">
              Chưa có bộ tự ghép nào. Bấm &quot;+ Tạo bộ mới&quot; hoặc &quot;Nhân bản &amp; sửa&quot;.
            </div>
          )}

          {customDecks.map((d) => {
            const equipped = activeCustomDeckId === d.id;
            const viewing = viewingCustom?.id === d.id;
            const aceId = resolveCustomAceId(d);
            return (
              <button
                key={d.id}
                type="button"
                className={`ah-rail-item ${viewing ? 'is-viewing' : ''}`}
                onClick={() => {
                  setPreviewKey(`custom:${d.id}`);
                  setConfirmDeleteId(null);
                  setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                }}
              >
                <div className="ah-rail-thumb">
                  <img src={getCardArtSrc(aceId)} alt={d.name} />
                </div>
                <div className="ah-rail-body">
                  <div className="ah-rail-top">
                    <span className="ah-rail-name db-ellipsis">{d.name}</span>
                    {equipped && <span className="ah-pill-brass">Đang dùng</span>}
                  </div>
                  <div className="ah-rail-meta">
                    {d.mainIds.length} Main · {d.extraIds.length} Extra
                  </div>
                  <div className="ah-rail-note">CUSTOM</div>
                </div>
              </button>
            );
          })}

          <div className="ah-rail-action">
            <p className="ah-muted">{activeSummary}</p>
            <button
              type="button"
              className="ah-btn ah-btn-brass"
              disabled={isEquipped}
              onClick={() => {
                if (viewingCustom) onSelectCustom(viewingCustom.id);
                else onSelectPreset(viewingPreset.id);
              }}
            >
              {isEquipped ? 'Đang trang bị bộ này' : `Trang bị: ${activeTitle}`}
            </button>

            <div className="db-rail-btn-row">
              {viewingCustom && (
                <button
                  type="button"
                  className="ah-btn"
                  onClick={() => onEditCustom(viewingCustom)}
                >
                  Sửa
                </button>
              )}
              <button
                type="button"
                className="ah-btn"
                disabled={!canCreateMore}
                onClick={() =>
                  onCloneDeck(activeTitle, activeMainIds, activeExtraIds, activeAceId)
                }
              >
                Nhân bản
              </button>
            </div>

            {viewingCustom && (
              <button
                type="button"
                className={`ah-btn db-btn-danger ${
                  confirmDeleteId === viewingCustom.id ? 'is-confirm' : ''
                }`}
                onClick={() => {
                  if (confirmDeleteId === viewingCustom.id) {
                    onDeleteCustom(viewingCustom.id);
                    setConfirmDeleteId(null);
                    setPreviewKey(`preset:${deckId}`);
                  } else {
                    setConfirmDeleteId(viewingCustom.id);
                  }
                }}
              >
                {confirmDeleteId === viewingCustom.id
                  ? 'Bấm lần nữa để xóa'
                  : 'Xóa bộ này'}
              </button>
            )}
          </div>
        </aside>

        <div className="ah-scroll-pane">
          <div className="ah-group-head">
            <span>Main Deck</span>
            <span>{activeMainIds.length} lá</span>
          </div>
          <div className="ah-card-grid">
            {mainCards.map(({ definition, count }) => (
              <CardTile
                key={definition.id}
                card={definition}
                badge={`×${count}`}
                selected={selected?.id === definition.id}
                onClick={() => setSelected(definition)}
              />
            ))}
          </div>

          <div className="ah-group-head">
            <span>Extra Deck</span>
            <span>{activeExtraIds.length} lá</span>
          </div>
          <div className="ah-card-grid">
            {extraCards.length === 0 && (
              <div className="db-inline-empty">Chưa có lá Extra.</div>
            )}
            {extraCards.map(({ definition, count }) => (
              <CardTile
                key={definition.id}
                card={definition}
                badge={`×${count}`}
                selected={selected?.id === definition.id}
                onClick={() => setSelected(definition)}
              />
            ))}
          </div>
        </div>

        <CardInspector card={selected} />
      </div>
    </div>
  );
}

type FilterKey = 'ALL' | 'NORMAL' | 'EFFECT' | 'TUNER' | 'EXTRA' | 'SPELL' | 'TRAP';

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'NORMAL', label: 'Quái thường' },
  { key: 'EFFECT', label: 'Hiệu ứng' },
  { key: 'TUNER', label: 'Tuner' },
  { key: 'EXTRA', label: 'Extra Deck' },
  { key: 'SPELL', label: 'Phép' },
  { key: 'TRAP', label: 'Bẫy' },
];

export function CollectionView({ onBack }: { onBack: () => void }) {
  const allCards = useMemo(() => getAllCardsSorted(), []);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CardDefinition | null>(allCards[0] ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCards.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) {
        return false;
      }
      switch (filter) {
        case 'ALL':
          return true;
        case 'NORMAL':
          return c.kind === 'MONSTER' && c.monsterFrame === 'NORMAL';
        case 'EFFECT':
          return c.kind === 'MONSTER' && c.monsterFrame === 'EFFECT';
        case 'TUNER':
          return c.kind === 'MONSTER' && 'isTuner' in c && Boolean(c.isTuner);
        case 'EXTRA':
          return (
            c.kind === 'MONSTER' &&
            (c.monsterFrame === 'FUSION' || c.monsterFrame === 'XYZ' || c.monsterFrame === 'SYNCHRO')
          );
        case 'SPELL':
          return c.kind === 'SPELL';
        case 'TRAP':
          return c.kind === 'TRAP';
      }
    });
  }, [allCards, filter, query]);

  return (
    <div className="ah-subview">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Thư Viện Thẻ Bài</h2>
          <span className="ah-subview-sub">
            Hiển thị {filtered.length}/{allCards.length} lá trong kho V0.4
          </span>
        </div>
        <input
          type="search"
          className="ah-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm tên lá bài..."
        />
      </div>

      <div className="ah-filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`ah-filter-tab ${filter === f.key ? 'is-active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="ah-lib-layout">
        <div className="ah-scroll-pane">
          <div className="ah-card-grid">
            {filtered.map((card) => (
              <CardTile
                key={card.id}
                card={card}
                selected={selected?.id === card.id}
                onClick={() => setSelected(card)}
              />
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="ah-empty-msg">Không tìm thấy lá phù hợp.</div>
          )}
        </div>

        <CardInspector card={selected} />
      </div>
    </div>
  );
}

export function EventsView({
  onOpenDecks,
  onStartMatch,
  onBack,
}: {
  onOpenDecks: () => void;
  onStartMatch: () => void;
  onBack: () => void;
}) {
  const economy = useEconomy();
  const deckCap = MAX_CUSTOM_DECKS + economy.bonusDeckSlots;
  const stats = useMemo(() => getPoolStats(), []);

  return (
    <div className="ah-subview">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Sự Kiện &amp; Ghi Chú Phiên Bản</h2>
          <span className="ah-subview-sub">Cập nhật mới nhất từ Đấu Trường V0.4</span>
        </div>
      </div>

      <div className="ah-events-scroll">
        <DailyEventsSection />
        <div className="ah-event-hero">
          <div className="ah-event-art">
            <img src={getCardArtSrc('red_dragon_archfiend')} alt="Red Dragon Archfiend" />
          </div>
          <div className="ah-event-body">
            <span className="ah-pill-brass">NỔI BẬT · V0.4</span>
            <h3>Kỷ Nguyên Đồng Bộ &amp; Deck Builder</h3>
            <p className="ah-muted">
              Mở rộng kho bài lên {stats.total} lá đầy đủ ảnh minh họa, cùng 3 cơ chế
              Extra Deck: Fusion ({stats.fusion}), Xyz ({stats.xyz}) và Synchro ({stats.synchro}).
            </p>
            <div className="ah-event-actions">
              <button type="button" className="ah-btn ah-btn-brass" onClick={onStartMatch}>
                Vào đấu trường
              </button>
              <button type="button" className="ah-btn" onClick={onOpenDecks}>
                Mở Bộ Bài
              </button>
            </div>
          </div>
        </div>

        <div className="ah-stats-band">
          <div className="ah-stat-cell">
            <span>Tổng kho bài</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="ah-stat-cell">
            <span>Quái thú</span>
            <strong>{stats.monsters}</strong>
          </div>
          <div className="ah-stat-cell">
            <span>Phép / Bẫy</span>
            <strong>{stats.spells} / {stats.traps}</strong>
          </div>
          <div className="ah-stat-cell">
            <span>Extra Deck</span>
            <strong>{stats.extra}</strong>
          </div>
        </div>

        <div className="ah-timeline">
          <article className="ah-timeline-item">
            <span className="ah-timeline-num">01 · CHẾ ĐỘ</span>
            <h4>Đấu PvP &amp; Phòng Riêng</h4>
            <p className="ah-muted">
              Mã phòng 6 ký tự, reconnect 60 giây, giới hạn lượt 45 giây và che kín bài úp đối thủ.
            </p>
          </article>
          <article className="ah-timeline-item">
            <span className="ah-timeline-num">02 · LUYỆN TẬP</span>
            <h4>Bot (AI) Đa Cơ Chế</h4>
            <p className="ah-muted">
              Tự ghép với Bot sau 15 giây chờ; hỗ trợ triệu hồi Fusion, Xyz và Synchro.
            </p>
          </article>
          <article className="ah-timeline-item">
            <span className="ah-timeline-num">03 · DECK BUILDER</span>
            <h4>Tự Ghép 40–60 Lá</h4>
            <p className="ah-muted">
              Lưu đến {deckCap} bộ tự ghép và kiểm tra hợp lệ trực tiếp trên server.
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}