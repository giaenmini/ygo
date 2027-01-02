import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { CardDefinition } from '@card-game/game-core';
import './card-filter.css';

export type CardTypeFilterKey =
  | 'NORMAL'
  | 'EFFECT'
  | 'TUNER'
  | 'FUSION'
  | 'XYZ'
  | 'SYNCHRO'
  | 'SPELL_NORMAL'
  | 'SPELL_FIELD'
  | 'SPELL_CONTINUOUS'
  | 'TRAP_ATTACK'
  | 'TRAP_SUMMON';

export interface CardFilterState {
  stars: number[];
  attributes: string[];
  monsterTypes: string[];
  cardTypes: CardTypeFilterKey[];
}

export const EMPTY_CARD_FILTER: CardFilterState = {
  stars: [],
  attributes: [],
  monsterTypes: [],
  cardTypes: [],
};

export const MONSTER_TYPE_LABELS: Record<string, string> = {
  SPELLCASTER: 'Pháp Sư',
  DRAGON: 'Rồng',
  MACHINE: 'Máy Móc',
  FIEND: 'Ác Quỷ',
  BEAST: 'Thú',
  WARRIOR: 'Chiến Binh',
  ROCK: 'Đá',
  AQUA: 'Thủy Tộc',
  SEA_SERPENT: 'Hải Xà',
  REPTILE: 'Bò Sát',
  BEAST_WARRIOR: 'Thú Chiến Binh',
  DINOSAUR: 'Khủng Long',
  WINGED_BEAST: 'Điểu Thú',
  FAIRY: 'Tiên',
  INSECT: 'Côn Trùng',
  FISH: 'Cá',
  ZOMBIE: 'Xác Sống',
  PLANT: 'Thực Vật',
  PYRO: 'Hỏa Tộc',
  THUNDER: 'Sấm Sét',
  CYBERSE: 'Cyberse',
};

const MONSTER_TYPE_ORDER = [
  'SPELLCASTER',
  'DRAGON',
  'MACHINE',
  'FIEND',
  'BEAST',
  'WARRIOR',
  'ROCK',
  'AQUA',
  'SEA_SERPENT',
  'REPTILE',
  'BEAST_WARRIOR',
  'DINOSAUR',
  'WINGED_BEAST',
  'FAIRY',
  'INSECT',
  'FISH',
  'ZOMBIE',
  'PLANT',
  'PYRO',
  'THUNDER',
  'CYBERSE',
];

const ATTRIBUTE_OPTIONS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'LIGHT', label: 'Ánh Sáng' },
  { key: 'DARK', label: 'Bóng Tối' },
  { key: 'EARTH', label: 'Đất' },
  { key: 'FIRE', label: 'Lửa' },
  { key: 'WATER', label: 'Nước' },
  { key: 'WIND', label: 'Gió' },
  { key: 'DIVINE', label: 'Thần' },
];

const ATTRIBUTE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ATTRIBUTE_OPTIONS.map((o) => [o.key, o.label])
);

const CARD_TYPE_OPTIONS: ReadonlyArray<{ key: CardTypeFilterKey; label: string }> = [
  { key: 'NORMAL', label: 'Thường' },
  { key: 'EFFECT', label: 'Hiệu Ứng' },
  { key: 'TUNER', label: 'Tuner' },
  { key: 'FUSION', label: 'Fusion' },
  { key: 'XYZ', label: 'Xyz' },
  { key: 'SYNCHRO', label: 'Synchro' },
  { key: 'SPELL_NORMAL', label: 'Phép thường' },
  { key: 'SPELL_FIELD', label: 'Phép sân' },
  { key: 'SPELL_CONTINUOUS', label: 'Phép liên tục' },
  { key: 'TRAP_ATTACK', label: 'Bẫy tấn công' },
  { key: 'TRAP_SUMMON', label: 'Bẫy triệu hồi' },
];

const CARD_TYPE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  CARD_TYPE_OPTIONS.map((o) => [o.key, o.label])
);

const STAR_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function getMonsterTypeLabel(card: CardDefinition): string | null {
  if (card.kind !== 'MONSTER') return null;
  const raw = (card as { monsterType?: string }).monsterType;
  if (!raw) return null;
  return MONSTER_TYPE_LABELS[raw] ?? raw;
}

function getCardStars(card: CardDefinition): number | null {
  if (card.kind !== 'MONSTER') return null;
  const m = card as { rank?: number; level?: number };
  if (typeof m.rank === 'number') return m.rank;
  if (typeof m.level === 'number') return m.level;
  return null;
}

function matchesCardTypeKey(card: CardDefinition, key: CardTypeFilterKey): boolean {
  if (card.kind === 'MONSTER') {
    const m = card as { monsterFrame?: string; isTuner?: boolean };
    switch (key) {
      case 'NORMAL':
        return m.monsterFrame === 'NORMAL';
      case 'EFFECT':
        return m.monsterFrame === 'EFFECT';
      case 'TUNER':
        return Boolean(m.isTuner);
      case 'FUSION':
        return m.monsterFrame === 'FUSION';
      case 'XYZ':
        return m.monsterFrame === 'XYZ';
      case 'SYNCHRO':
        return m.monsterFrame === 'SYNCHRO';
      default:
        return false;
    }
  }
  if (card.kind === 'SPELL') {
    const sp = card as { spellKind?: string };
    switch (key) {
      case 'SPELL_NORMAL':
        return !sp.spellKind || sp.spellKind === 'NORMAL';
      case 'SPELL_FIELD':
        return sp.spellKind === 'FIELD';
      case 'SPELL_CONTINUOUS':
        return sp.spellKind === 'CONTINUOUS';
      default:
        return false;
    }
  }
  if (card.kind === 'TRAP') {
    const tr = card as { trapTrigger?: string };
    switch (key) {
      case 'TRAP_ATTACK':
        return tr.trapTrigger === 'ON_ATTACK';
      case 'TRAP_SUMMON':
        return tr.trapTrigger === 'ON_SUMMON';
      default:
        return false;
    }
  }
  return false;
}

export function matchCardFilter(card: CardDefinition, filter: CardFilterState): boolean {
  if (filter.stars.length > 0) {
    const stars = getCardStars(card);
    if (stars === null || !filter.stars.includes(stars)) return false;
  }
  if (filter.attributes.length > 0) {
    if (card.kind !== 'MONSTER') return false;
    const attr = (card as { attribute?: string }).attribute;
    if (!attr || !filter.attributes.includes(attr)) return false;
  }
  if (filter.monsterTypes.length > 0) {
    if (card.kind !== 'MONSTER') return false;
    const mType = (card as { monsterType?: string }).monsterType;
    if (!mType || !filter.monsterTypes.includes(mType)) return false;
  }
  if (filter.cardTypes.length > 0) {
    let matched = false;
    for (const key of filter.cardTypes) {
      if (matchesCardTypeKey(card, key)) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

export function matchesCardSearch(card: CardDefinition, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const c = card as {
    name: string;
    id: string;
    desc?: string;
    monsterType?: string;
    attribute?: string;
    archetypes?: string[];
  };
  const viType = c.monsterType ? MONSTER_TYPE_LABELS[c.monsterType] ?? '' : '';
  const viAttr = c.attribute ? ATTRIBUTE_LABEL_MAP[c.attribute] ?? '' : '';
  const hay = [
    c.name,
    c.id,
    c.desc ?? '',
    c.monsterType ?? '',
    viType,
    c.attribute ?? '',
    viAttr,
    ...(c.archetypes ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

export function countActiveCardFilters(filter: CardFilterState): number {
  return (
    filter.stars.length +
    filter.attributes.length +
    filter.monsterTypes.length +
    filter.cardTypes.length
  );
}

export function getCardFilterKey(filter: CardFilterState): string {
  return [
    filter.stars.join(','),
    filter.attributes.join(','),
    filter.monsterTypes.join(','),
    filter.cardTypes.join(','),
  ].join('|');
}

function toggleItem<T>(arr: readonly T[], value: T): T[] {
  return arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value];
}

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.2 6.3L4.8 8.9L9.8 3.1"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FilterFunnelIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2 3.2h12L9.4 8.6v4.1L6.6 14V8.6L2 3.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CardFilterButton({
  activeCount,
  compact,
  onClick,
}: {
  activeCount: number;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={
        'cfp-trigger' +
        (activeCount > 0 ? ' is-active' : '') +
        (compact ? ' is-compact' : '')
      }
      aria-haspopup="dialog"
      aria-pressed={activeCount > 0}
      onClick={onClick}
    >
      <FilterFunnelIcon />
      <span>Lọc</span>
      {activeCount > 0 && <span className="cfp-trigger-badge">{activeCount}</span>}
    </button>
  );
}

export function ActiveFilterChips({
  filter,
  className,
  onChange,
}: {
  filter: CardFilterState;
  className?: string;
  onChange: (next: CardFilterState) => void;
}) {
  const total = countActiveCardFilters(filter);
  if (total === 0) return null;

  return (
    <div className={'cfp-chips' + (className ? ' ' + className : '')}>
      {filter.stars.map((s) => (
        <button
          key={'s-' + s}
          type="button"
          className="cfp-chip"
          onClick={() => onChange({ ...filter, stars: filter.stars.filter((x) => x !== s) })}
        >
          <span>Sao {s}</span>
          <span aria-hidden="true">×</span>
        </button>
      ))}
      {filter.attributes.map((a) => (
        <button
          key={'a-' + a}
          type="button"
          className="cfp-chip"
          onClick={() =>
            onChange({ ...filter, attributes: filter.attributes.filter((x) => x !== a) })
          }
        >
          <span>{ATTRIBUTE_LABEL_MAP[a] ?? a}</span>
          <span aria-hidden="true">×</span>
        </button>
      ))}
      {filter.monsterTypes.map((t) => (
        <button
          key={'t-' + t}
          type="button"
          className="cfp-chip"
          onClick={() =>
            onChange({ ...filter, monsterTypes: filter.monsterTypes.filter((x) => x !== t) })
          }
        >
          <span>{MONSTER_TYPE_LABELS[t] ?? t}</span>
          <span aria-hidden="true">×</span>
        </button>
      ))}
      {filter.cardTypes.map((k) => (
        <button
          key={'k-' + k}
          type="button"
          className="cfp-chip"
          onClick={() =>
            onChange({ ...filter, cardTypes: filter.cardTypes.filter((x) => x !== k) })
          }
        >
          <span>{CARD_TYPE_LABEL_MAP[k] ?? k}</span>
          <span aria-hidden="true">×</span>
        </button>
      ))}
      <button
        type="button"
        className="cfp-chip-reset"
        onClick={() => onChange(EMPTY_CARD_FILTER)}
      >
        Xóa lọc
      </button>
    </div>
  );
}

export function CardFilterPanel({
  open,
  title,
  cards,
  matchCount,
  filter,
  onChange,
  onClose,
}: {
  open: boolean;
  title?: string;
  cards: readonly CardDefinition[];
  matchCount: number;
  filter: CardFilterState;
  onChange: (next: CardFilterState) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const counts = useMemo(() => {
    const stars = new Map<number, number>();
    const attrs = new Map<string, number>();
    const mTypes = new Map<string, number>();
    const cTypes = new Map<CardTypeFilterKey, number>();

    for (const c of cards) {
      const s = getCardStars(c);
      if (s !== null) stars.set(s, (stars.get(s) ?? 0) + 1);
      if (c.kind === 'MONSTER') {
        const attr = (c as { attribute?: string }).attribute;
        if (attr) attrs.set(attr, (attrs.get(attr) ?? 0) + 1);
        const mt = (c as { monsterType?: string }).monsterType;
        if (mt) mTypes.set(mt, (mTypes.get(mt) ?? 0) + 1);
      }
      for (const opt of CARD_TYPE_OPTIONS) {
        if (matchesCardTypeKey(c, opt.key)) {
          cTypes.set(opt.key, (cTypes.get(opt.key) ?? 0) + 1);
        }
      }
    }

    const typeKeys = new Set<string>();
    for (const k of MONSTER_TYPE_ORDER) {
      if ((mTypes.get(k) ?? 0) > 0 || filter.monsterTypes.includes(k)) typeKeys.add(k);
    }
    for (const k of mTypes.keys()) typeKeys.add(k);
    for (const k of filter.monsterTypes) typeKeys.add(k);

    return {
      stars,
      attrs,
      mTypes,
      cTypes,
      visibleTypes: Array.from(typeKeys),
    };
  }, [cards, filter.monsterTypes]);

  if (!open || typeof document === 'undefined') return null;

  const activeTotal = countActiveCardFilters(filter);

  return createPortal(
    <div
      className="cfp-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="cfp-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title ?? 'Bộ lọc thẻ bài'}
      >
        <div className="cfp-head">
          <div className="cfp-head-left">
            <h3 className="cfp-title">{title ?? 'Bộ Lọc Thẻ Bài'}</h3>
            <span className="cfp-match">
              Khớp <strong>{matchCount}</strong>/{cards.length} lá
            </span>
          </div>
          <div className="cfp-head-actions">
            <button
              type="button"
              className="cfp-btn"
              disabled={activeTotal === 0}
              onClick={() => onChange(EMPTY_CARD_FILTER)}
            >
              Đặt lại
            </button>
            <button
              type="button"
              className="cfp-btn is-close"
              aria-label="Đóng bộ lọc"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </div>

        <div className="cfp-body">
          <section className="cfp-section">
            <div className="cfp-section-head">
              <span className="cfp-section-title">Sao (Level / Rank)</span>
              <span className="cfp-section-hint">Chọn nhiều: khớp 1 trong các mức</span>
            </div>
            <div className="cfp-grid is-stars">
              <button
                type="button"
                className={'cfp-opt' + (filter.stars.length === 0 ? ' is-checked' : '')}
                aria-pressed={filter.stars.length === 0}
                onClick={() => onChange({ ...filter, stars: [] })}
              >
                <span className="cfp-box">{filter.stars.length === 0 && <CheckIcon />}</span>
                <span className="cfp-opt-label">Tất cả</span>
              </button>
              {STAR_OPTIONS.map((num) => {
                const cnt = counts.stars.get(num) ?? 0;
                const checked = filter.stars.includes(num);
                const empty = cnt === 0 && !checked;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={empty}
                    className={
                      'cfp-opt' + (checked ? ' is-checked' : '') + (empty ? ' is-empty' : '')
                    }
                    aria-pressed={checked}
                    onClick={() =>
                      onChange({ ...filter, stars: toggleItem(filter.stars, num).sort((a, b) => a - b) })
                    }
                  >
                    <span className="cfp-box">{checked && <CheckIcon />}</span>
                    <span className="cfp-opt-label">{num}</span>
                    <span className="cfp-opt-cnt">{cnt}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="cfp-section">
            <div className="cfp-section-head">
              <span className="cfp-section-title">Thuộc tính</span>
            </div>
            <div className="cfp-grid">
              <button
                type="button"
                className={'cfp-opt' + (filter.attributes.length === 0 ? ' is-checked' : '')}
                aria-pressed={filter.attributes.length === 0}
                onClick={() => onChange({ ...filter, attributes: [] })}
              >
                <span className="cfp-box">{filter.attributes.length === 0 && <CheckIcon />}</span>
                <span className="cfp-opt-label">Tất cả</span>
              </button>
              {ATTRIBUTE_OPTIONS.map((opt) => {
                const cnt = counts.attrs.get(opt.key) ?? 0;
                const checked = filter.attributes.includes(opt.key);
                const empty = cnt === 0 && !checked;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={empty}
                    className={
                      'cfp-opt' + (checked ? ' is-checked' : '') + (empty ? ' is-empty' : '')
                    }
                    aria-pressed={checked}
                    onClick={() =>
                      onChange({ ...filter, attributes: toggleItem(filter.attributes, opt.key) })
                    }
                  >
                    <span className="cfp-box">{checked && <CheckIcon />}</span>
                    <span className="cfp-opt-label">{opt.label}</span>
                    <span className="cfp-opt-cnt">{cnt}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="cfp-section">
            <div className="cfp-section-head">
              <span className="cfp-section-title">Tộc</span>
              <span className="cfp-section-hint">
                Chỉ hiện các tộc đang có ({counts.visibleTypes.length})
              </span>
            </div>
            <div className="cfp-grid">
              <button
                type="button"
                className={'cfp-opt' + (filter.monsterTypes.length === 0 ? ' is-checked' : '')}
                aria-pressed={filter.monsterTypes.length === 0}
                onClick={() => onChange({ ...filter, monsterTypes: [] })}
              >
                <span className="cfp-box">{filter.monsterTypes.length === 0 && <CheckIcon />}</span>
                <span className="cfp-opt-label">Tất cả</span>
              </button>
              {counts.visibleTypes.map((key) => {
                const cnt = counts.mTypes.get(key) ?? 0;
                const checked = filter.monsterTypes.includes(key);
                const empty = cnt === 0 && !checked;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={empty}
                    className={
                      'cfp-opt' + (checked ? ' is-checked' : '') + (empty ? ' is-empty' : '')
                    }
                    aria-pressed={checked}
                    onClick={() =>
                      onChange({ ...filter, monsterTypes: toggleItem(filter.monsterTypes, key) })
                    }
                  >
                    <span className="cfp-box">{checked && <CheckIcon />}</span>
                    <span className="cfp-opt-label">{MONSTER_TYPE_LABELS[key] ?? key}</span>
                    <span className="cfp-opt-cnt">{cnt}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="cfp-section">
            <div className="cfp-section-head">
              <span className="cfp-section-title">Loại</span>
              <span className="cfp-section-hint">Quái thú · Extra · Phép · Bẫy</span>
            </div>
            <div className="cfp-grid">
              <button
                type="button"
                className={'cfp-opt' + (filter.cardTypes.length === 0 ? ' is-checked' : '')}
                aria-pressed={filter.cardTypes.length === 0}
                onClick={() => onChange({ ...filter, cardTypes: [] })}
              >
                <span className="cfp-box">{filter.cardTypes.length === 0 && <CheckIcon />}</span>
                <span className="cfp-opt-label">Tất cả</span>
              </button>
              {CARD_TYPE_OPTIONS.map((opt) => {
                const cnt = counts.cTypes.get(opt.key) ?? 0;
                const checked = filter.cardTypes.includes(opt.key);
                const empty = cnt === 0 && !checked;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={empty}
                    className={
                      'cfp-opt' + (checked ? ' is-checked' : '') + (empty ? ' is-empty' : '')
                    }
                    aria-pressed={checked}
                    onClick={() =>
                      onChange({ ...filter, cardTypes: toggleItem(filter.cardTypes, opt.key) })
                    }
                  >
                    <span className="cfp-box">{checked && <CheckIcon />}</span>
                    <span className="cfp-opt-label">{opt.label}</span>
                    <span className="cfp-opt-cnt">{cnt}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="cfp-foot">
          <span className="cfp-foot-note">
            {activeTotal === 0
              ? 'Chưa bật điều kiện nâng cao'
              : 'Đang bật ' + activeTotal + ' điều kiện · áp dụng trực tiếp'}
          </span>
          <button type="button" className="cfp-btn is-primary" onClick={onClose}>
            Xong ({matchCount} lá)
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
