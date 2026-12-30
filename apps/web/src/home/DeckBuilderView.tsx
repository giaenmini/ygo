import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { STARTER_CARDS, validateDeckLists } from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';
import {
  MAX_CARD_COPIES,
  MAX_DECK_SIZE,
  MAX_EXTRA_DECK_SIZE,
  MIN_DECK_SIZE,
  canAddCardToDeck,
  countDeckCopies,
  isExtraDeckDefinition,
  pickAceCardId,
} from './customDecks';
import { getAllCardsSorted, getCardArtSrc, getCardFrameKey, groupCardIds } from './homeData';
import { CardInspector } from './SubViews';

export interface BuilderSeed {
  existingId?: string;
  name: string;
  aceId: string;
  mainIds: string[];
  extraIds: string[];
}

type BuilderFilter = 'ALL' | 'NORMAL' | 'EFFECT' | 'TUNER' | 'EXTRA' | 'SPELL' | 'TRAP';

const BUILDER_FILTERS: ReadonlyArray<{ key: BuilderFilter; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'NORMAL', label: 'Thường' },
  { key: 'EFFECT', label: 'Hiệu ứng' },
  { key: 'TUNER', label: 'Tuner' },
  { key: 'EXTRA', label: 'Extra' },
  { key: 'SPELL', label: 'Phép' },
  { key: 'TRAP', label: 'Bẫy' },
];

interface DragState {
  card: CardDefinition;
  x: number;
  y: number;
  overDeck: boolean;
}

export function DeckBuilderView({
  seed,
  onSave,
  onCancel,
}: {
  seed: BuilderSeed;
  onSave: (
    data: { existingId?: string; name: string; aceId: string; mainIds: string[]; extraIds: string[] },
    equip: boolean
  ) => void;
  onCancel: () => void;
}) {
  const allCards = useMemo(() => getAllCardsSorted(), []);
  const [name, setName] = useState(seed.name);
  const [mainIds, setMainIds] = useState<string[]>([...seed.mainIds]);
  const [extraIds, setExtraIds] = useState<string[]>([...seed.extraIds]);
  const [aceId, setAceId] = useState<string>(seed.aceId);
  const [filter, setFilter] = useState<BuilderFilter>('ALL');
  const [query, setQuery] = useState('');
  const [inspected, setInspected] = useState<CardDefinition | null>(allCards[0] ?? null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const deckZoneRef = useRef<HTMLElement | null>(null);
  const suppressClickRef = useRef(false);
  const latestListsRef = useRef({ mainIds, extraIds });
  latestListsRef.current = { mainIds, extraIds };

  const copyCounts = useMemo(() => countDeckCopies(mainIds, extraIds), [mainIds, extraIds]);
  const mainGroups = useMemo(() => groupCardIds(mainIds), [mainIds]);
  const extraGroups = useMemo(() => groupCardIds(extraIds), [extraIds]);

  const validation = useMemo(
    () => validateDeckLists({ name, mainIds, extraIds }),
    [name, mainIds, extraIds]
  );

  const effectiveAceId = useMemo(() => {
    if (aceId && STARTER_CARDS[aceId] && (mainIds.includes(aceId) || extraIds.includes(aceId))) {
      return aceId;
    }
    return pickAceCardId(mainIds, extraIds);
  }, [aceId, mainIds, extraIds]);

  const mainStats = useMemo(() => {
    let monsters = 0;
    let spells = 0;
    let traps = 0;
    for (const id of mainIds) {
      const def = STARTER_CARDS[id];
      if (!def) continue;
      if (def.kind === 'MONSTER') monsters += 1;
      else if (def.kind === 'SPELL') spells += 1;
      else traps += 1;
    }
    return { monsters, spells, traps };
  }, [mainIds]);

  const filteredCatalog = useMemo(() => {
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
          return isExtraDeckDefinition(c);
        case 'SPELL':
          return c.kind === 'SPELL';
        case 'TRAP':
          return c.kind === 'TRAP';
      }
    });
  }, [allCards, filter, query]);

  const addCardById = (card: CardDefinition) => {
    setInspected(card);
    const cur = latestListsRef.current;
    const check = canAddCardToDeck(card.id, cur.mainIds, cur.extraIds);
    if (!check.ok) return;
    if (isExtraDeckDefinition(card)) {
      setExtraIds((prev) => [...prev, card.id]);
    } else {
      setMainIds((prev) => [...prev, card.id]);
    }
  };

  const removeCard = (card: CardDefinition) => {
    setInspected(card);
    if (isExtraDeckDefinition(card)) {
      setExtraIds((prev) => {
        const idx = prev.lastIndexOf(card.id);
        if (idx < 0) return prev;
        return prev.slice(0, idx).concat(prev.slice(idx + 1));
      });
    } else {
      setMainIds((prev) => {
        const idx = prev.lastIndexOf(card.id);
        if (idx < 0) return prev;
        return prev.slice(0, idx).concat(prev.slice(idx + 1));
      });
    }
  };

  const isInsideDeckZone = (clientX: number, clientY: number): boolean => {
    const el = deckZoneRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  };

  useEffect(() => {
    if (!dragState) return;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    return () => {
      document.body.style.userSelect = prevUserSelect;
    };
  }, [dragState]);

  const startCatalogPointerDrag = (
    e: ReactPointerEvent<HTMLButtonElement>,
    card: CardDefinition
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 10) return;
        dragging = true;
        suppressClickRef.current = true;
        setInspected(card);
      }
      if (ev.cancelable) ev.preventDefault();
      setDragState({
        card,
        x: ev.clientX,
        y: ev.clientY,
        overDeck: isInsideDeckZone(ev.clientX, ev.clientY),
      });
    };

    const cleanup = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (dragging) {
        const droppedInDeck = isInsideDeckZone(ev.clientX, ev.clientY);
        setDragState(null);
        if (droppedInDeck) {
          addCardById(card);
        }
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const mainOk = mainIds.length >= MIN_DECK_SIZE && mainIds.length <= MAX_DECK_SIZE;
  const extraOk = extraIds.length <= MAX_EXTRA_DECK_SIZE;

  const inspectedCount = inspected ? copyCounts.get(inspected.id) ?? 0 : 0;
  const inspectedInDeck = inspectedCount > 0;
  const inspectedCanAdd = inspected ? canAddCardToDeck(inspected.id, mainIds, extraIds).ok : false;
  const isPinnedAce = inspected ? effectiveAceId === inspected.id && inspectedInDeck : false;

  const dragCanAdd = dragState
    ? canAddCardToDeck(dragState.card.id, mainIds, extraIds).ok
    : false;
  const dragTargetIsExtra = dragState ? isExtraDeckDefinition(dragState.card) : false;

  const handleSave = (equip: boolean) => {
    if (!validation.ok) return;
    onSave(
      {
        existingId: seed.existingId,
        name: name.trim(),
        aceId: effectiveAceId,
        mainIds,
        extraIds,
      },
      equip
    );
  };

  return (
    <div className={`hub-subview db-view ${dragState ? 'is-dragging' : ''}`}>
      <div className="hub-subview-bar db-topbar">
        <button type="button" className="hub-btn hub-btn-ghost" onClick={onCancel}>
          ← Quay lại
        </button>

        <input
          type="text"
          maxLength={32}
          className="hub-input db-name-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Tên bộ bài..."
          aria-label="Tên bộ bài"
        />

        <div className="db-counters">
          <span className={`db-counter ${mainOk ? 'is-ok' : 'is-bad'}`}>
            Main {mainIds.length}/{MIN_DECK_SIZE}–{MAX_DECK_SIZE}
          </span>
          <span className={`db-counter ${extraOk ? 'is-ok' : 'is-bad'}`}>
            Extra {extraIds.length}/{MAX_EXTRA_DECK_SIZE}
          </span>
        </div>

        <div className="db-top-actions">
          <button
            type="button"
            className="hub-btn"
            disabled={mainIds.length === 0 && extraIds.length === 0}
            onClick={() => {
              setMainIds([]);
              setExtraIds([]);
              setAceId('');
            }}
          >
            Dọn trống
          </button>
          <button
            type="button"
            className="hub-btn"
            disabled={!validation.ok}
            onClick={() => handleSave(false)}
          >
            Lưu bộ
          </button>
          <button
            type="button"
            className="hub-btn hub-btn-brass"
            disabled={!validation.ok}
            onClick={() => handleSave(true)}
          >
            Lưu &amp; Trang bị
          </button>
        </div>
      </div>

      {!validation.ok && (
        <div className="db-error-strip">
          {validation.errors.slice(0, 2).join(' · ')}
        </div>
      )}

      <div className="db-layout">
        <section className="db-pane">
          <div className="db-pane-head">
            <span className="db-pane-title">Kho bài ({filteredCatalog.length})</span>
            <span className="db-pane-hint">Kéo thả hoặc bấm để thêm</span>
          </div>
          <div className="db-catalog-tools">
            <input
              type="search"
              className="hub-search db-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên lá bài..."
            />
            <div className="hub-filter-row">
              {BUILDER_FILTERS.map((f) => (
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
          </div>
          <div className="hub-scroll-pane">
            <div className="db-grid">
              {filteredCatalog.map((card) => {
                const count = copyCounts.get(card.id) ?? 0;
                const canAdd = canAddCardToDeck(card.id, mainIds, extraIds).ok;
                const isBeingDragged = dragState?.card.id === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`hub-mini-card db-draggable frame-${getCardFrameKey(card)} ${
                      !canAdd ? 'is-maxed' : ''
                    } ${inspected?.id === card.id ? 'is-selected' : ''} ${
                      isBeingDragged ? 'is-drag-source' : ''
                    }`}
                    onMouseEnter={() => {
                      if (!dragState) setInspected(card);
                    }}
                    onPointerDown={(e) => startCatalogPointerDrag(e, card)}
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      addCardById(card);
                    }}
                  >
                    <div className="hub-mini-art">
                      <img
                        src={getCardArtSrc(card.id)}
                        alt={card.name}
                        loading="lazy"
                        draggable={false}
                      />
                      {count > 0 && (
                        <span className="hub-qty-badge">
                          {count}/{MAX_CARD_COPIES}
                        </span>
                      )}
                    </div>
                    <span className="hub-mini-name">{card.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section
          ref={deckZoneRef}
          className={`db-pane db-drop-zone ${dragState ? 'is-drop-ready' : ''} ${
            dragState?.overDeck ? (dragCanAdd ? 'is-drop-over' : 'is-drop-full') : ''
          }`}
        >
          <div className="db-pane-head">
            <span className="db-pane-title">
              Main {mainIds.length} · Extra {extraIds.length}
            </span>
            <span className="db-pane-hint">
              Q:{mainStats.monsters} P:{mainStats.spells} B:{mainStats.traps} · Bấm để bớt
            </span>
          </div>

          {dragState && (
            <div className={`db-drop-banner ${dragCanAdd ? 'is-valid' : 'is-invalid'}`}>
              {dragCanAdd
                ? `Thả vào đây để thêm "${dragState.card.name}" vào ${
                    dragTargetIsExtra ? 'Extra Deck' : 'Main Deck'
                  }`
                : `"${dragState.card.name}" đã đạt giới hạn`}
            </div>
          )}

          <div className="hub-scroll-pane">
            <div className="hub-group-head">
              <span>Main Deck</span>
              <span>{mainIds.length} lá</span>
            </div>
            {mainGroups.length === 0 ? (
              <div className="db-inline-empty">
                Kéo thả hoặc bấm lá bài để thêm vào Main Deck.
              </div>
            ) : (
              <div className="db-grid">
                {mainGroups.map(({ definition, count }) => (
                  <button
                    key={definition.id}
                    type="button"
                    className={`hub-mini-card frame-${getCardFrameKey(definition)} ${
                      inspected?.id === definition.id ? 'is-selected' : ''
                    } ${effectiveAceId === definition.id ? 'is-ace' : ''}`}
                    onMouseEnter={() => {
                      if (!dragState) setInspected(definition);
                    }}
                    onClick={() => removeCard(definition)}
                  >
                    <div className="hub-mini-art">
                      <img
                        src={getCardArtSrc(definition.id)}
                        alt={definition.name}
                        loading="lazy"
                        draggable={false}
                      />
                      {effectiveAceId === definition.id && (
                        <span className="db-ace-badge">★</span>
                      )}
                      <span className="hub-qty-badge">×{count}</span>
                    </div>
                    <span className="hub-mini-name">{definition.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="hub-group-head">
              <span>Extra Deck</span>
              <span>{extraIds.length} lá</span>
            </div>
            {extraGroups.length === 0 ? (
              <div className="db-inline-empty">
                Kéo thả quái Fusion / Xyz / Synchro vào đây.
              </div>
            ) : (
              <div className="db-grid">
                {extraGroups.map(({ definition, count }) => (
                  <button
                    key={definition.id}
                    type="button"
                    className={`hub-mini-card frame-${getCardFrameKey(definition)} ${
                      inspected?.id === definition.id ? 'is-selected' : ''
                    } ${effectiveAceId === definition.id ? 'is-ace' : ''}`}
                    onMouseEnter={() => {
                      if (!dragState) setInspected(definition);
                    }}
                    onClick={() => removeCard(definition)}
                  >
                    <div className="hub-mini-art">
                      <img
                        src={getCardArtSrc(definition.id)}
                        alt={definition.name}
                        loading="lazy"
                        draggable={false}
                      />
                      {effectiveAceId === definition.id && (
                        <span className="db-ace-badge">★</span>
                      )}
                      <span className="hub-qty-badge">×{count}</span>
                    </div>
                    <span className="hub-mini-name">{definition.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <CardInspector
          card={inspected}
          footer={
            inspected ? (
              <div className="db-inspector-actions">
                <div className="db-inspector-row">
                  <button
                    type="button"
                    className="hub-btn hub-btn-brass"
                    disabled={!inspectedCanAdd}
                    onClick={() => addCardById(inspected)}
                  >
                    + Thêm
                  </button>
                  <button
                    type="button"
                    className="hub-btn"
                    disabled={!inspectedInDeck}
                    onClick={() => removeCard(inspected)}
                  >
                    − Bớt ({inspectedCount})
                  </button>
                </div>
                <button
                  type="button"
                  className="hub-btn"
                  disabled={!inspectedInDeck || isPinnedAce}
                  onClick={() => setAceId(inspected.id)}
                >
                  {isPinnedAce ? '★ Đang là chủ lực' : '★ Đặt chủ lực'}
                </button>
              </div>
            ) : null
          }
        />
      </div>

      {dragState && (
        <div
          className={`db-drag-ghost frame-${getCardFrameKey(dragState.card)} ${
            dragState.overDeck ? (dragCanAdd ? 'is-over' : 'is-full') : ''
          }`}
          style={{
            transform: `translate3d(${dragState.x}px, ${dragState.y}px, 0) translate(-50%, -62%)`,
          }}
          aria-hidden="true"
        >
          <div className="hub-mini-art">
            <img src={getCardArtSrc(dragState.card.id)} alt="" draggable={false} />
          </div>
          <span className="hub-mini-name">{dragState.card.name}</span>
        </div>
      )}
    </div>
  );
}
