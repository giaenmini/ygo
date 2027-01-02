import { useEconomy } from './economyStore';
import './card-frame.css';
import './decks-ui.css';
import {
  ActiveFilterChips,
  CardFilterButton,
  CardFilterPanel,
  EMPTY_CARD_FILTER,
  countActiveCardFilters,
  getMonsterTypeLabel,
  matchCardFilter,
  matchesCardSearch,
} from './CardFilterPanel';
import type { CardFilterState } from './CardFilterPanel';
import { CardCornerBadge } from '../components/CardCornerBadge';
import { getCardAttributeLabel } from '../components/cardAttribute';
import { useEffect, useMemo, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { STARTER_CARDS } from '@card-game/game-core';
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
  getCardStarCount,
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
      title={`${card.name} (${getShortKind(card)} · ${getCardLevelLabel(card)}${card.kind === 'MONSTER' && getCardAttributeLabel(card.attribute) ? ` · ${getCardAttributeLabel(card.attribute)}` : ''})`}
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
        <CardCornerBadge def={card} size="sm" />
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



function getShortInspectorFrameLabel(card: CardDefinition): string {
  if (card.kind === 'MONSTER') {
    if (card.monsterFrame === 'FUSION') return 'Dung hợp';
    if (card.monsterFrame === 'XYZ') return 'Xyz';
    if (card.monsterFrame === 'SYNCHRO') return 'Đồng bộ';
    if (card.monsterFrame === 'EFFECT') return 'Hiệu ứng';
    return 'Thường';
  }
  if (card.kind === 'SPELL') return card.spellKind === 'FIELD' ? 'Phép sân' : 'Phép thường';
  return getCardFrameLabel(card);
}

function countDeckKinds(ids: string[]): { monsters: number; spells: number; traps: number } {
  let monsters = 0;
  let spells = 0;
  let traps = 0;
  for (const id of ids) {
    const def = STARTER_CARDS[id];
    if (!def) continue;
    if (def.kind === 'MONSTER') monsters += 1;
    else if (def.kind === 'SPELL') spells += 1;
    else traps += 1;
  }
  return { monsters, spells, traps };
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
      <aside className="ah-inspector ci-panel ah-inspector-empty">
        <div>Chọn 1 lá bài để xem chỉ số và hiệu ứng.</div>
      </aside>
    );
  }

  const variant = getCardFrameVariant(card);
  const frameKey = getCardFrameKey(card);
  const isMonster = card.kind === 'MONSTER';
  const isRank = isMonster && card.rank !== undefined;
  const isTuner = isMonster && Boolean(card.isTuner);
  const starCount = Math.max(0, Math.min(12, getCardStarCount(card)));
  const attrLabel = isMonster ? getCardAttributeLabel(card.attribute) : null;
  const typeLabel = getMonsterTypeLabel(card);
  const effectLabel = isMonster && card.monsterFrame === 'NORMAL' ? 'Mô tả' : 'Hiệu ứng';
  const effectText = formatHomeCardEffect(card);

  return (
    <aside className={'ah-inspector ci-panel ci-frame-' + variant}>
      <div className="ci-head">
        <h3 className="ci-name">{card.name}</h3>
        <CardCornerBadge def={card} size="lg" />
      </div>

      <div
        className={
          'ci-sub' +
          (isRank ? ' is-rank' : '') +
          (isTuner ? ' is-tuner' : '') +
          (starCount >= 9 ? ' is-dense' : '')
        }
      >
        {isMonster ? (
          <>
            <span className="ci-stars" aria-hidden="true">
              {Array.from({ length: starCount }).map((_, idx) => (
                <span key={idx} className="ci-star" />
              ))}
            </span>
            <span className="ci-lv-chip">{getCardLevelLabel(card)}</span>
          </>
        ) : (
          <>
            <span className="ci-sub-st">{getCardFrameLabel(card)}</span>
            <span className="ci-lv-chip">{getCardLevelLabel(card)}</span>
          </>
        )}
      </div>

      <div className={'ci-art cf-frame-' + variant + ' frame-' + frameKey}>
        <img src={getCardArtSrc(card.id)} alt={card.name} draggable={false} />
      </div>

      <div className="ci-tags">
        <span className="ci-chip is-frame">{getShortInspectorFrameLabel(card)}</span>
        {isTuner && <span className="ci-chip is-tuner">Tuner</span>}
        {attrLabel && <span className="ci-chip">{attrLabel}</span>}
        {typeLabel && <span className="ci-chip">{typeLabel}</span>}
      </div>

      {isMonster && (
        <div className="ci-stats">
          <div className="ci-stat is-atk">
            <span>ATK</span>
            <strong>{card.attack ?? 0}</strong>
          </div>
          <div className="ci-stat is-def">
            <span>DEF</span>
            <strong>{card.defense ?? 0}</strong>
          </div>
        </div>
      )}

      <div className="ci-effect-box">
        <span className="ci-effect-label">{effectLabel}</span>
        <p className="ci-effect-text">{effectText}</p>
      </div>

      <div className="ci-foot">
        {footer && <div className="ci-footer">{footer}</div>}
        <div className="ci-id">ID: {card.id}</div>
      </div>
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
  const activeAceId = viewingCustom ? resolveCustomAceId(viewingCustom) : viewingPreset.aceId;
  const activeAceName = STARTER_CARDS[activeAceId]?.name ?? activeAceId;

  const isEquipped = viewingCustom
    ? activeCustomDeckId === viewingCustom.id
    : !activeCustomDeckId && deckId === viewingPreset.id;

  const mainCards = useMemo(() => groupCardIds(activeMainIds), [activeMainIds]);
  const extraCards = useMemo(() => groupCardIds(activeExtraIds), [activeExtraIds]);
  const allDeckCards = useMemo(() => [...mainCards, ...extraCards], [mainCards, extraCards]);
  const deckPoolDefs = useMemo(() => allDeckCards.map((g) => g.definition), [allDeckCards]);
  const mainCounts = useMemo(() => countDeckKinds(activeMainIds), [activeMainIds]);

  const [deckQuery, setDeckQuery] = useState('');
  const [deckFilter, setDeckFilter] = useState<CardFilterState>(EMPTY_CARD_FILTER);
  const [deckFilterOpen, setDeckFilterOpen] = useState(false);

  const activeDeckFilterCount = countActiveCardFilters(deckFilter);
  const isDeckFiltering = deckQuery.trim().length > 0 || activeDeckFilterCount > 0;

  const filteredMainCards = useMemo(
    () =>
      isDeckFiltering
        ? mainCards.filter(
            ({ definition }) =>
              matchesCardSearch(definition, deckQuery) && matchCardFilter(definition, deckFilter)
          )
        : mainCards,
    [mainCards, deckQuery, deckFilter, isDeckFiltering]
  );

  const filteredExtraCards = useMemo(
    () =>
      isDeckFiltering
        ? extraCards.filter(
            ({ definition }) =>
              matchesCardSearch(definition, deckQuery) && matchCardFilter(definition, deckFilter)
          )
        : extraCards,
    [extraCards, deckQuery, deckFilter, isDeckFiltering]
  );

  const filteredDeckCards = useMemo(
    () => [...filteredMainCards, ...filteredExtraCards],
    [filteredMainCards, filteredExtraCards]
  );

  const filteredMainTotal = useMemo(
    () => filteredMainCards.reduce((sum, g) => sum + g.count, 0),
    [filteredMainCards]
  );

  const filteredExtraTotal = useMemo(
    () => filteredExtraCards.reduce((sum, g) => sum + g.count, 0),
    [filteredExtraCards]
  );

  const [selected, setSelected] = useState<CardDefinition | null>(
    mainCards[0]?.definition ?? extraCards[0]?.definition ?? null
  );

  const displayedCard =
    selected && filteredDeckCards.some((g) => g.definition.id === selected.id)
      ? selected
      : (filteredDeckCards[0]?.definition ?? null);

  const canCreateMore = customDecks.length < MAX_CUSTOM_DECKS;
  const isConfirmingDelete = Boolean(viewingCustom && confirmDeleteId === viewingCustom.id);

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
        <aside className="ah-deck-rail dr-rail">
          <div className="dr-list">
            <div className="dr-section">
              <div className="dr-section-head">
                <span className="dr-section-title">Bộ mẫu</span>
                <span className="dr-section-count">{HOME_DECKS.length}</span>
              </div>
              {HOME_DECKS.map((d) => {
                const equipped = !activeCustomDeckId && d.id === deckId;
                const viewing = !viewingCustom && viewingPreset.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={
                      'dr-item' +
                      (equipped ? ' is-equipped' : '') +
                      (viewing ? ' is-viewing' : '')
                    }
                    onClick={() => {
                      setPreviewKey(`preset:${d.id}`);
                      setConfirmDeleteId(null);
                      setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                    }}
                  >
                    <div className="dr-thumb">
                      <img src={getCardArtSrc(d.aceId)} alt={d.name} />
                    </div>
                    <div className="dr-body">
                      <div className="dr-top">
                        <span className="dr-name">{d.name}</span>
                        {equipped && <span className="dr-tag">Đang dùng</span>}
                      </div>
                      <div className="dr-meta">
                        {d.mainIds.length} Main · {d.extraIds.length} Extra
                      </div>
                      <div className="dr-note">{d.accentNote}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="dr-section">
              <div className="dr-section-head">
                <span className="dr-section-title">Tự ghép</span>
                <span className="dr-section-count">
                  {customDecks.length}/{MAX_CUSTOM_DECKS}
                </span>
              </div>

              {customDecks.length === 0 && (
                <div className="dr-empty">
                  Chưa có bộ tự ghép. Bấm &quot;+ Tạo bộ mới&quot; hoặc nhân bản từ bộ mẫu.
                </div>
              )}

              {customDecks.map((d) => {
                const equipped = activeCustomDeckId === d.id;
                const viewing = viewingCustom?.id === d.id;
                const aceId = resolveCustomAceId(d);
                const kinds = countDeckKinds(d.mainIds);
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={
                      'dr-item' +
                      (equipped ? ' is-equipped' : '') +
                      (viewing ? ' is-viewing' : '')
                    }
                    onClick={() => {
                      setPreviewKey(`custom:${d.id}`);
                      setConfirmDeleteId(null);
                      setSelected(groupCardIds(d.mainIds)[0]?.definition ?? null);
                    }}
                  >
                    <div className="dr-thumb">
                      <img src={getCardArtSrc(aceId)} alt={d.name} />
                    </div>
                    <div className="dr-body">
                      <div className="dr-top">
                        <span className="dr-name">{d.name}</span>
                        {equipped && <span className="dr-tag">Đang dùng</span>}
                      </div>
                      <div className="dr-meta">
                        {d.mainIds.length} Main · {d.extraIds.length} Extra
                      </div>
                      <div className="dr-note">
                        Q {kinds.monsters} · P {kinds.spells} · B {kinds.traps}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dr-dock">
            <div className="dr-dock-head">
              <span className="dr-dock-title" title={activeTitle}>
                {activeTitle}
              </span>
              <span className={'dr-tag' + (isEquipped ? '' : ' is-viewing')}>
                {isEquipped ? 'Đang dùng' : 'Đang xem'}
              </span>
            </div>

            <div className="dr-dock-stats">
              <div className="dr-stat">
                <small>Main</small>
                <b>{activeMainIds.length}</b>
              </div>
              <div className="dr-stat">
                <small>Extra</small>
                <b>{activeExtraIds.length}</b>
              </div>
              <div className="dr-stat">
                <small>Quái</small>
                <b>{mainCounts.monsters}</b>
              </div>
              <div className="dr-stat">
                <small>P/B</small>
                <b>{mainCounts.spells + mainCounts.traps}</b>
              </div>
            </div>

            {viewingCustom ? (
              <p className="dr-dock-note">
                Chủ lực: <strong>{activeAceName}</strong> · P {mainCounts.spells} · B {mainCounts.traps}
              </p>
            ) : (
              <p className="dr-dock-note">{viewingPreset.summary}</p>
            )}

            <button
              type="button"
              className="ah-btn ah-btn-brass dr-btn-primary"
              disabled={isEquipped}
              onClick={() => {
                if (viewingCustom) onSelectCustom(viewingCustom.id);
                else onSelectPreset(viewingPreset.id);
              }}
            >
              {isEquipped ? '✓ Đang trang bị' : 'Trang bị bộ này'}
            </button>

            {viewingCustom ? (
              <div className={'dr-dock-actions' + (isConfirmingDelete ? ' is-confirming' : '')}>
                <button
                  type="button"
                  className="ah-btn dr-btn-sec"
                  onClick={() => onEditCustom(viewingCustom)}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="ah-btn dr-btn-sec"
                  disabled={!canCreateMore}
                  onClick={() =>
                    onCloneDeck(activeTitle, activeMainIds, activeExtraIds, activeAceId)
                  }
                >
                  Nhân bản
                </button>
                <button
                  type="button"
                  className={'ah-btn dr-btn-sec is-danger' + (isConfirmingDelete ? ' is-confirm' : '')}
                  onClick={() => {
                    if (isConfirmingDelete) {
                      const nextPreset = getDeckInfo(deckId);
                      onDeleteCustom(viewingCustom.id);
                      setConfirmDeleteId(null);
                      setPreviewKey(`preset:${deckId}`);
                      setSelected(groupCardIds(nextPreset.mainIds)[0]?.definition ?? null);
                    } else {
                      setConfirmDeleteId(viewingCustom.id);
                    }
                  }}
                >
                  {isConfirmingDelete ? 'Xác nhận?' : 'Xóa'}
                </button>
              </div>
            ) : (
              <div className="dr-dock-actions is-single">
                <button
                  type="button"
                  className="ah-btn dr-btn-sec"
                  disabled={!canCreateMore}
                  onClick={() =>
                    onCloneDeck(activeTitle, activeMainIds, activeExtraIds, activeAceId)
                  }
                >
                  Nhân bản để sửa
                </button>
              </div>
            )}
          </div>
        </aside>

        <div className="ah-scroll-pane">
          <div className="cfp-inline-bar">
            <input
              type="search"
              className="cfp-search-input"
              value={deckQuery}
              onChange={(e) => setDeckQuery(e.target.value)}
              placeholder="Tìm trong bộ bài..."
            />
            <CardFilterButton
              compact
              activeCount={activeDeckFilterCount}
              onClick={() => setDeckFilterOpen(true)}
            />
            {isDeckFiltering && (
              <>
                <span className="cfp-inline-count">
                  {filteredMainTotal + filteredExtraTotal}/{activeMainIds.length + activeExtraIds.length}
                </span>
                <button
                  type="button"
                  className="cfp-clear-inline"
                  onClick={() => {
                    setDeckQuery('');
                    setDeckFilter(EMPTY_CARD_FILTER);
                  }}
                >
                  Xóa
                </button>
              </>
            )}
          </div>

          <ActiveFilterChips
            className="in-deck"
            filter={deckFilter}
            onChange={setDeckFilter}
          />

          <div className="ah-group-head">
            <span>Main Deck</span>
            <span>
              {isDeckFiltering
                ? `${filteredMainTotal}/${activeMainIds.length} lá`
                : `${activeMainIds.length} lá`}
            </span>
          </div>
          <div className="ah-card-grid">
            {filteredMainCards.length === 0 && (
              <div className="db-inline-empty">
                {isDeckFiltering ? 'Không có lá Main khớp bộ lọc.' : 'Chưa có lá Main.'}
              </div>
            )}
            {filteredMainCards.map(({ definition, count }) => (
              <CardTile
                key={definition.id}
                card={definition}
                badge={`×${count}`}
                selected={displayedCard?.id === definition.id}
                onClick={() => setSelected(definition)}
              />
            ))}
          </div>

          <div className="ah-group-head">
            <span>Extra Deck</span>
            <span>
              {isDeckFiltering
                ? `${filteredExtraTotal}/${activeExtraIds.length} lá`
                : `${activeExtraIds.length} lá`}
            </span>
          </div>
          <div className="ah-card-grid">
            {filteredExtraCards.length === 0 && (
              <div className="db-inline-empty">
                {isDeckFiltering && extraCards.length > 0
                  ? 'Không có lá Extra khớp bộ lọc.'
                  : 'Chưa có lá Extra.'}
              </div>
            )}
            {filteredExtraCards.map(({ definition, count }) => (
              <CardTile
                key={definition.id}
                card={definition}
                badge={`×${count}`}
                selected={displayedCard?.id === definition.id}
                onClick={() => setSelected(definition)}
              />
            ))}
          </div>
        </div>

        <CardInspector card={displayedCard} />
      </div>

      <CardFilterPanel
        open={deckFilterOpen}
        title={`Lọc trong: ${activeTitle}`}
        cards={deckPoolDefs}
        matchCount={filteredDeckCards.length}
        filter={deckFilter}
        onChange={setDeckFilter}
        onClose={() => setDeckFilterOpen(false)}
      />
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
  const [advFilter, setAdvFilter] = useState<CardFilterState>(EMPTY_CARD_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CardDefinition | null>(allCards[0] ?? null);

  const activeAdvCount = countActiveCardFilters(advFilter);

  const filtered = useMemo(() => {
    return allCards.filter((c) => {
      if (!matchesCardSearch(c, query)) return false;
      if (!matchCardFilter(c, advFilter)) return false;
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
  }, [allCards, filter, advFilter, query]);

  const displayedCard =
    selected && filtered.some((c) => c.id === selected.id)
      ? selected
      : (filtered[0] ?? null);

  const handleAdvFilterChange = (next: CardFilterState) => {
    if (next.cardTypes.length > 0 && filter !== 'ALL') {
      setFilter('ALL');
    }
    setAdvFilter(next);
  };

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
        <div className="cfp-bar-tools">
          <input
            type="search"
            className="ah-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên, tộc, hệ..."
          />
          <CardFilterButton
            activeCount={activeAdvCount}
            onClick={() => setFilterOpen(true)}
          />
        </div>
      </div>

      <div className="ah-filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`ah-filter-tab ${filter === f.key ? 'is-active' : ''}`}
            onClick={() => {
              setFilter(f.key);
              if (f.key !== 'ALL' && advFilter.cardTypes.length > 0) {
                setAdvFilter((prev) => ({ ...prev, cardTypes: [] }));
              }
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ActiveFilterChips filter={advFilter} onChange={handleAdvFilterChange} />

      <div className="ah-lib-layout">
        <div className="ah-scroll-pane">
          <div className="ah-card-grid">
            {filtered.map((card) => (
              <CardTile
                key={card.id}
                card={card}
                selected={displayedCard?.id === card.id}
                onClick={() => setSelected(card)}
              />
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="ah-empty-msg">Không tìm thấy lá phù hợp.</div>
          )}
        </div>

        <CardInspector card={displayedCard} />
      </div>

      <CardFilterPanel
        open={filterOpen}
        title="Lọc Thư Viện Thẻ Bài"
        cards={allCards}
        matchCount={filtered.length}
        filter={advFilter}
        onChange={handleAdvFilterChange}
        onClose={() => setFilterOpen(false)}
      />
    </div>
  );
}

export function EventsView({
  onBack,
}: {
  onOpenDecks?: () => void;
  onStartMatch?: () => void;
  onBack: () => void;
}) {
  return (
    <div className="ah-subview ev-page">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Sự Kiện</h2>
          <span className="ah-subview-sub">Cập nhật hoạt động mới của đấu trường</span>
        </div>
      </div>

      <div className="ev-empty-wrap">
        <div className="ev-empty-card" role="status" aria-live="polite">
          <span className="ev-empty-seam" aria-hidden="true" />
          <span className="ev-empty-corner is-tl" aria-hidden="true" />
          <span className="ev-empty-corner is-tr" aria-hidden="true" />
          <span className="ev-empty-corner is-bl" aria-hidden="true" />
          <span className="ev-empty-corner is-br" aria-hidden="true" />

          <div className="ev-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18" />
              <path d="M9.5 15.5h5" />
            </svg>
          </div>

          <h3 className="ev-empty-title">Chưa có sự kiện</h3>
          <p className="ev-empty-desc">
            Hiện chưa có sự kiện nào đang diễn ra. Hãy quay lại sau để không bỏ lỡ phần thưởng mới.
          </p>

        </div>
      </div>
    </div>
  );
}