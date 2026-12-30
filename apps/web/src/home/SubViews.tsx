import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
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

export function CardInspector({
  card,
  footer,
}: {
  card: CardDefinition | null;
  footer?: ReactNode;
}) {
  if (!card) {
    return (
      <aside className="hub-inspector hub-inspector-empty">
        <div className="hub-inspector-placeholder">
          Chọn 1 lá bài để xem chỉ số và hiệu ứng.
        </div>
      </aside>
    );
  }

  return (
    <aside className="hub-inspector">
      <div className={`hub-inspector-art frame-${getCardFrameKey(card)}`}>
        <img src={getCardArtSrc(card.id)} alt={card.name} />
      </div>
      <div className="hub-inspector-meta">
        <span className="hub-chip">{getCardLevelLabel(card)}</span>
        <span className="hub-chip hub-chip-muted">{getCardFrameLabel(card)}</span>
      </div>
      <h3 className="hub-inspector-name">{card.name}</h3>
      {card.kind === 'MONSTER' && (
        <div className="hub-inspector-stats">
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
      <p className="hub-inspector-desc">{formatHomeCardEffect(card)}</p>
      {footer && <div className="db-inspector-footer">{footer}</div>}
      <div className="hub-inspector-id">ID: {card.id}</div>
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
    <div className="hub-subview">
      <div className="hub-subview-bar">
        <button type="button" className="hub-btn hub-btn-ghost" onClick={onBack}>
          ← Về sảnh
        </button>
        <div>
          <h2 className="hub-subview-title">Quản Lý Bộ Bài</h2>
          <span className="hub-subview-sub">
            Chọn bộ có sẵn hoặc tự ghép tối đa {MAX_CUSTOM_DECKS} bộ (lưu trên trình duyệt)
          </span>
        </div>
        <button
          type="button"
          className="hub-btn hub-btn-brass db-bar-cta"
          disabled={!canCreateMore}
          onClick={onCreateNew}
        >
          + Tạo bộ mới
        </button>
      </div>

      <div className="hub-decks-layout">
        <aside className="hub-deck-rail">
          <div className="db-rail-label">Bộ mẫu</div>
          {HOME_DECKS.map((d) => {
            const equipped = !activeCustomDeckId && d.id === deckId;
            const viewing = !viewingCustom && viewingPreset.id === d.id;
            return (
              <button
                key={d.id}
                type="button"
                className={`hub-rail-card ${viewing ? 'is-viewing' : ''}`}
                onClick={() => {
                  setPreviewKey(`preset:${d.id}`);
                  setConfirmDeleteId(null);
                  setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                }}
              >
                <div className="hub-rail-thumb">
                  <img src={getCardArtSrc(d.aceId)} alt={d.name} />
                </div>
                <div className="hub-rail-body">
                  <div className="hub-rail-top">
                    <span className="hub-rail-name">{d.name}</span>
                    {equipped && <span className="hub-pill-brass">Đang dùng</span>}
                  </div>
                  <div className="hub-rail-meta">
                    {d.mainIds.length} Main · {d.extraIds.length} Extra
                  </div>
                  <div className="hub-rail-note">{d.accentNote}</div>
                </div>
              </button>
            );
          })}

          <div className="db-rail-head">
            <span className="db-rail-label">
              Bộ tự ghép ({customDecks.length}/{MAX_CUSTOM_DECKS})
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
                className={`hub-rail-card ${viewing ? 'is-viewing' : ''}`}
                onClick={() => {
                  setPreviewKey(`custom:${d.id}`);
                  setConfirmDeleteId(null);
                  setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                }}
              >
                <div className="hub-rail-thumb">
                  <img src={getCardArtSrc(aceId)} alt={d.name} />
                </div>
                <div className="hub-rail-body">
                  <div className="hub-rail-top">
                    <span className="hub-rail-name db-ellipsis">{d.name}</span>
                    {equipped && <span className="hub-pill-brass">Đang dùng</span>}
                  </div>
                  <div className="hub-rail-meta">
                    {d.mainIds.length} Main · {d.extraIds.length} Extra
                  </div>
                  <div className="hub-rail-note">CUSTOM</div>
                </div>
              </button>
            );
          })}

          <div className="hub-rail-action">
            <p className="hub-muted">{activeSummary}</p>
            <button
              type="button"
              className="hub-btn hub-btn-brass"
              disabled={isEquipped}
              onClick={() => {
                if (viewingCustom) onSelectCustom(viewingCustom.id);
                else onSelectPreset(viewingPreset.id);
              }}
            >
              {isEquipped
                ? 'Đang trang bị bộ này'
                : `Trang bị: ${activeTitle}`}
            </button>

            <div className="db-rail-btn-row">
              {viewingCustom && (
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => onEditCustom(viewingCustom)}
                >
                  Sửa
                </button>
              )}
              <button
                type="button"
                className="hub-btn"
                disabled={!canCreateMore}
                onClick={() =>
                  onCloneDeck(activeTitle, activeMainIds, activeExtraIds, activeAceId)
                }
              >
                Nhân bản &amp; sửa
              </button>
            </div>

            {viewingCustom && (
              <button
                type="button"
                className={`hub-btn db-btn-danger ${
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

        <div className="hub-scroll-pane">
          <div className="hub-group-head">
            <span>Main Deck</span>
            <span>{activeMainIds.length} lá</span>
          </div>
          <div className="hub-card-grid">
            {mainCards.map(({ definition, count }) => (
              <button
                key={definition.id}
                type="button"
                className={`hub-mini-card frame-${getCardFrameKey(definition)} ${
                  selected?.id === definition.id ? 'is-selected' : ''
                }`}
                onClick={() => setSelected(definition)}
              >
                <div className="hub-mini-art">
                  <img src={getCardArtSrc(definition.id)} alt={definition.name} loading="lazy" />
                  <span className="hub-qty-badge">×{count}</span>
                </div>
                <span className="hub-mini-name">{definition.name}</span>
              </button>
            ))}
          </div>

          <div className="hub-group-head">
            <span>Extra Deck</span>
            <span>{activeExtraIds.length} lá</span>
          </div>
          <div className="hub-card-grid">
            {extraCards.length === 0 && (
              <div className="db-inline-empty">Chưa có lá Extra.</div>
            )}
            {extraCards.map(({ definition, count }) => (
              <button
                key={definition.id}
                type="button"
                className={`hub-mini-card frame-${getCardFrameKey(definition)} ${
                  selected?.id === definition.id ? 'is-selected' : ''
                }`}
                onClick={() => setSelected(definition)}
              >
                <div className="hub-mini-art">
                  <img src={getCardArtSrc(definition.id)} alt={definition.name} loading="lazy" />
                  <span className="hub-qty-badge">×{count}</span>
                </div>
                <span className="hub-mini-name">{definition.name}</span>
              </button>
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
    <div className="hub-subview">
      <div className="hub-subview-bar">
        <button type="button" className="hub-btn hub-btn-ghost" onClick={onBack}>
          ← Về sảnh
        </button>
        <div>
          <h2 className="hub-subview-title">Thư Viện Thẻ Bài</h2>
          <span className="hub-subview-sub">
            Hiển thị {filtered.length}/{allCards.length} lá trong kho V0.4
          </span>
        </div>
        <input
          type="search"
          className="hub-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm tên lá bài..."
        />
      </div>

      <div className="hub-filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`hub-filter-pill ${filter === f.key ? 'is-active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="hub-collection-layout">
        <div className="hub-scroll-pane">
          <div className="hub-card-grid hub-card-grid-wide">
            {filtered.map((card) => (
              <button
                key={card.id}
                type="button"
                className={`hub-mini-card frame-${getCardFrameKey(card)} ${
                  selected?.id === card.id ? 'is-selected' : ''
                }`}
                onClick={() => setSelected(card)}
              >
                <div className="hub-mini-art">
                  <img src={getCardArtSrc(card.id)} alt={card.name} loading="lazy" />
                </div>
                <span className="hub-mini-name">{card.name}</span>
              </button>
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="hub-empty-msg">Không tìm thấy lá phù hợp.</div>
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
  const stats = useMemo(() => getPoolStats(), []);

  return (
    <div className="hub-subview">
      <div className="hub-subview-bar">
        <button type="button" className="hub-btn hub-btn-ghost" onClick={onBack}>
          ← Về sảnh
        </button>
        <div>
          <h2 className="hub-subview-title">Sự Kiện &amp; Ghi Chú Phiên Bản</h2>
          <span className="hub-subview-sub">Cập nhật mới nhất từ Đấu Trường V0.4</span>
        </div>
      </div>

      <div className="hub-events-layout">
        <div className="hub-event-hero">
          <div className="hub-event-art">
            <img src={getCardArtSrc('red_dragon_archfiend')} alt="Red Dragon Archfiend" />
          </div>
          <div className="hub-event-body">
            <span className="hub-pill-brass">NỔI BẬT · V0.4</span>
            <h3>Kỷ Nguyên Đồng Bộ &amp; Deck Builder</h3>
            <p className="hub-muted">
              Mở rộng kho bài lên {stats.total} lá đầy đủ ảnh minh họa, cùng 3 cơ chế
              Extra Deck: Fusion ({stats.fusion}), Xyz ({stats.xyz}) và Synchro ({stats.synchro}).
            </p>
            <div className="hub-event-actions">
              <button type="button" className="hub-btn hub-btn-brass" onClick={onStartMatch}>
                Vào đấu trường
              </button>
              <button type="button" className="hub-btn" onClick={onOpenDecks}>
                Mở Bộ Bài
              </button>
            </div>
          </div>
        </div>

        <div className="hub-stats-strip">
          <div className="hub-stat-tile">
            <span>Tổng kho bài</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="hub-stat-tile">
            <span>Quái thú</span>
            <strong>{stats.monsters}</strong>
          </div>
          <div className="hub-stat-tile">
            <span>Phép / Bẫy</span>
            <strong>{stats.spells} / {stats.traps}</strong>
          </div>
          <div className="hub-stat-tile">
            <span>Extra Deck</span>
            <strong>{stats.extra}</strong>
          </div>
        </div>

        <div className="hub-event-list">
          <div className="hub-event-card">
            <span className="hub-event-tag">CHẾ ĐỘ</span>
            <h4>Đấu PvP &amp; Phòng Riêng 6 Ký Tự</h4>
            <p className="hub-muted">
              Hỗ trợ reconnect trong 60 giây, giới hạn lượt 45 giây và che kín bài úp đối thủ.
            </p>
          </div>
          <div className="hub-event-card">
            <span className="hub-event-tag">LUYỆN TẬP</span>
            <h4>Đấu Thử Với Bot (AI)</h4>
            <p className="hub-muted">
              Tự động ghép với Bot sau 15 giây chờ hàng đợi; Bot biết Fusion, Xyz và Synchro.
            </p>
          </div>
          <div className="hub-event-card">
            <span className="hub-event-tag">DECK BUILDER</span>
            <h4>Tự Ghép Bộ Bài 20–40 Lá</h4>
            <p className="hub-muted">
              Hỗ trợ lưu đến {MAX_CUSTOM_DECKS} bộ tự ghép và kiểm tra luật trực tiếp trên server.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
