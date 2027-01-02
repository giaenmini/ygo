import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { STARTER_CARDS, getMaxCopiesForCard, validateDeckLists } from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';
import {
  MAX_DECK_SIZE,
  MAX_EXTRA_DECK_SIZE,
  MIN_DECK_SIZE,
  canAddCardToDeck,
  countDeckCopies,
  isExtraDeckDefinition,
  pickAceCardId,
} from './customDecks';
import { getAllCardsSorted, getCardFrameKey, groupCardIds } from './homeData';
import { CardFrameFace, CardInspector, getCardFrameVariant } from './SubViews';
import { enterDeckMusic } from '../vfx/bgm';
import { playSfx, unlockSfx } from '../vfx/sfx';
import {
  ActiveFilterChips,
  CardFilterButton,
  CardFilterPanel,
  EMPTY_CARD_FILTER,
  countActiveCardFilters,
  getCardFilterKey,
  matchCardFilter,
  matchesCardSearch,
} from './CardFilterPanel';
import type { CardFilterState } from './CardFilterPanel';
import './deck-builder-v2.css';

export interface BuilderSeed {
  existingId?: string;
  name: string;
  aceId: string;
  mainIds: string[];
  extraIds: string[];
}

type BuilderFilter = 'ALL' | 'MONSTER' | 'NORMAL' | 'EFFECT' | 'TUNER' | 'EXTRA' | 'SPELL' | 'TRAP';

const BUILDER_FILTERS: ReadonlyArray<{ key: BuilderFilter; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'MONSTER', label: 'Quái thú' },
  { key: 'SPELL', label: 'Phép' },
  { key: 'TRAP', label: 'Bẫy' },
  { key: 'EXTRA', label: 'Extra' },
  { key: 'NORMAL', label: 'Thường' },
  { key: 'EFFECT', label: 'Hiệu ứng' },
  { key: 'TUNER', label: 'Tuner' },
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
  const [advFilter, setAdvFilter] = useState<CardFilterState>(EMPTY_CARD_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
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

  const activeAdvCount = countActiveCardFilters(advFilter);
  const advFilterKey = getCardFilterKey(advFilter);

  const handleAdvFilterChange = (next: CardFilterState) => {
    if (next.cardTypes.length > 0 && filter !== 'ALL') {
      setFilter('ALL');
    }
    setAdvFilter(next);
    setLimit(60);
  };

  const filteredCatalog = useMemo(() => {
    return allCards.filter((c) => {
      if (!matchesCardSearch(c, query)) return false;
      if (!matchCardFilter(c, advFilter)) return false;
      switch (filter) {
        case 'ALL':
          return true;
        case 'MONSTER':
          return c.kind === 'MONSTER' && !isExtraDeckDefinition(c);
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
  }, [allCards, filter, advFilter, query]);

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

  useEffect(() => enterDeckMusic(), []);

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
        unlockSfx();
        playSfx('cardPick');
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
        playSfx('cardDrop');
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

  const [sort, setSort] = useState<'NAME' | 'ATK' | 'LV'>('NAME');
  const [limit, setLimit] = useState(60);
  const [tab, setTab] = useState<'MAIN' | 'EXTRA'>('MAIN');
  const [confirmClear, setConfirmClear] = useState(false);
  const stat = (c: CardDefinition) => {
    const v = c as { attack?: number; defense?: number; level?: number; rank?: number };
    return { atk: v.attack, def: v.defense, lv: v.level ?? v.rank ?? 0 };
  };
  const sorted =
    sort === 'NAME'
      ? filteredCatalog
      : [...filteredCatalog].sort((a, b) =>
          sort === 'ATK' ? (stat(b).atk ?? -1) - (stat(a).atk ?? -1) : stat(b).lv - stat(a).lv
        );
  const add = (card: CardDefinition) => {
    setTab(isExtraDeckDefinition(card) ? 'EXTRA' : 'MAIN');
    addCardById(card);
  };
  const groups = tab === 'MAIN' ? mainGroups : extraGroups;

  const face = (card: CardDefinition) => <CardFrameFace card={card} />;

  return (
    <div className={`ah-subview dbx ${dragState ? 'is-dragging' : ''}`}>
      <header className="dbx-top">
        <button type="button" className="dbx-btn" onClick={onCancel} aria-label="Quay lại">←</button>
        <input className="dbx-input" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} aria-label="Tên bộ bài" placeholder="Tên bộ bài..." />
        <div className={`dbx-meter ${mainOk ? 'is-ok' : ''}`}>
          <span>Main <b>{mainIds.length}</b>/{MIN_DECK_SIZE}–{MAX_DECK_SIZE}</span>
          <i style={{ width: `${Math.min(100, (mainIds.length / MIN_DECK_SIZE) * 100)}%` }} />
        </div>
        <div className={`dbx-meter ${extraOk ? 'is-ok' : ''}`}>
          <span>Extra <b>{extraIds.length}</b>/{MAX_EXTRA_DECK_SIZE}</span>
          <i style={{ width: `${Math.min(100, (extraIds.length / MAX_EXTRA_DECK_SIZE) * 100)}%` }} />
        </div>
        <button type="button" className="dbx-btn" disabled={!validation.ok} onClick={() => handleSave(false)}>Lưu</button>
        <button type="button" className="dbx-btn is-primary" disabled={!validation.ok} onClick={() => handleSave(true)}>Lưu &amp; dùng</button>
      </header>

      <nav className="dbx-rail">
        {BUILDER_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => {
              setFilter(f.key);
              if (f.key !== 'ALL' && advFilter.cardTypes.length > 0) {
                setAdvFilter((prev) => ({ ...prev, cardTypes: [] }));
              }
              setLimit(60);
            }}
          >
            {f.label}
          </button>
        ))}
      </nav>

      <section className="dbx-gallery">
        <div className="dbx-tools">
          <input type="search" className="dbx-input" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(60); }} placeholder="Tìm tên, tộc, hệ..." />
          <CardFilterButton
            compact
            activeCount={activeAdvCount}
            onClick={() => setFilterOpen(true)}
          />
          <select className="dbx-input" value={sort} onChange={(e) => setSort(e.target.value as 'NAME' | 'ATK' | 'LV')} aria-label="Sắp xếp">
            <option value="NAME">Mặc định</option>
            <option value="ATK">ATK cao</option>
            <option value="LV">Cấp cao</option>
          </select>
          <span>{sorted.length} lá</span>
        </div>
        <ActiveFilterChips filter={advFilter} onChange={handleAdvFilterChange} />
        <div
          key={filter + '|' + sort + '|' + query + '|' + advFilterKey}
          className="dbx-grid"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollTop + el.clientHeight > el.scrollHeight - 300 && limit < sorted.length) setLimit(limit + 60);
          }}
        >
          {sorted.slice(0, limit).map((card) => {
            const count = copyCounts.get(card.id) ?? 0;
            const max = getMaxCopiesForCard(card);
            const canAdd = canAddCardToDeck(card.id, mainIds, extraIds).ok;
            return (
              <div key={card.id} className={`dbx-card cf-frame-${getCardFrameVariant(card)} frame-${getCardFrameKey(card)} ${inspected?.id === card.id ? 'is-selected' : ''} ${max === 0 || count >= max ? 'is-full' : ''}`}>
                <button
                  type="button"
                  className="dbx-face"
                  title={card.name}
                  onPointerDown={(e) => startCatalogPointerDrag(e, card)}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    if (inspected?.id === card.id) add(card);
                    else setInspected(card);
                  }}
                >
                  {face(card)}
                </button>
                <span className="dbx-count">{max === 0 ? 'Cấm dùng' : `${count}/${max}`}</span>
                <button type="button" className="dbx-plus" disabled={!canAdd} onClick={() => add(card)} aria-label={'Thêm ' + card.name}>+</button>
              </div>
            );
          })}
          {sorted.length === 0 && <p className="dbx-empty">Không có lá nào khớp.</p>}
        </div>
      </section>

      <div className="dbx-detail">
        <CardInspector
          card={inspected}
          footer={
            inspected ? (
              <div className="dbx-actions">
                <button type="button" className="dbx-btn" disabled={!inspectedInDeck} onClick={() => removeCard(inspected)} aria-label="Bớt">−</button>
                <b>{inspectedCount}</b>
                <button type="button" className="dbx-btn is-primary" disabled={!inspectedCanAdd} onClick={() => add(inspected)} aria-label="Thêm">+</button>
                <button type="button" className="dbx-btn" disabled={!inspectedInDeck || isPinnedAce} onClick={() => setAceId(inspected.id)}>
                  {isPinnedAce ? '★ Chủ lực' : '☆ Chủ lực'}
                </button>
              </div>
            ) : null
          }
        />
      </div>

      <section ref={deckZoneRef} className={`dbx-deck ${dragState?.overDeck ? (dragCanAdd ? 'is-drop-over' : 'is-drop-full') : ''}`}>
        <div className="dbx-tabs">
          <button type="button" aria-pressed={tab === 'MAIN'} onClick={() => setTab('MAIN')}>Main <b>{mainIds.length}</b></button>
          <button type="button" aria-pressed={tab === 'EXTRA'} onClick={() => setTab('EXTRA')}>Extra <b>{extraIds.length}</b></button>
        </div>
        <div className="dbx-strip">
          {groups.map(({ definition, count }) => (
            <div key={definition.id} className={`dbx-card cf-frame-${getCardFrameVariant(definition)} frame-${getCardFrameKey(definition)} ${inspected?.id === definition.id ? 'is-selected' : ''}`}>
              <button type="button" className="dbx-face" title={definition.name} onClick={() => setInspected(definition)}>{face(definition)}</button>
              <span className="dbx-count">{effectiveAceId === definition.id ? '★ ' : ''}×{count}</span>
              <button type="button" className="dbx-plus is-minus" onClick={() => removeCard(definition)} aria-label={'Bớt ' + definition.name}>−</button>
            </div>
          ))}
          {groups.length === 0 && <p className="dbx-empty">Bấm dấu + trên lá bài để thêm vào {tab === 'MAIN' ? 'Main' : 'Extra'} Deck.</p>}
        </div>
        <aside className="dbx-sum">
          <span>Quái <b>{mainStats.monsters}</b></span>
          <span>Phép <b>{mainStats.spells}</b></span>
          <span>Bẫy <b>{mainStats.traps}</b></span>
          <button
            type="button"
            className="dbx-btn is-danger"
            disabled={mainIds.length === 0 && extraIds.length === 0}
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true);
              setMainIds([]);
              setExtraIds([]);
              setAceId('');
              setConfirmClear(false);
            }}
            onBlur={() => setConfirmClear(false)}
          >
            {confirmClear ? 'Chắc chứ?' : 'Dọn trống'}
          </button>
        </aside>
        {!validation.ok && <div className="dbx-error">{validation.errors.slice(0, 2).join(' · ')}</div>}
      </section>

      <CardFilterPanel
        open={filterOpen}
        title="Lọc Kho Bài Ghép Bộ"
        cards={allCards}
        matchCount={sorted.length}
        filter={advFilter}
        onChange={handleAdvFilterChange}
        onClose={() => setFilterOpen(false)}
      />

      {dragState && (
        <div
          className={`db-drag-ghost cf-card cf-frame-${getCardFrameVariant(dragState.card)} frame-${getCardFrameKey(dragState.card)}${
            dragState.overDeck ? (dragCanAdd ? ' is-over' : ' is-full') : ''
          }`}
          style={{ transform: `translate3d(${dragState.x}px, ${dragState.y}px, 0) translate(-50%, -62%)` }}
          aria-hidden="true"
        >
          <CardFrameFace
            card={dragState.card}
            overlay={!dragCanAdd ? <span className="cf-drag-full">Đã đủ</span> : undefined}
          />
        </div>
      )}
    </div>
  );
}
