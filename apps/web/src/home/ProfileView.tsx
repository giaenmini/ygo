import { PfSelect } from './PfSelect';
import { useEffect, useMemo, useState } from 'react';
import type { CardDefinition } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';
import { resolveCustomAceId } from './customDecks';
import type { CustomDeck } from './customDecks';
import {
  HOME_DECKS,
  getAllCardsSorted,
  getCardArtSrc,
  getCardFrameKey,
  groupCardIds,
} from './homeData';
import {
  PROFILE_ACHIEVEMENTS,
  PROFILE_FRAMES,
  PROFILE_MODES,
  PROFILE_SEASONS,
  PROFILE_TITLES,
  getFrameConfig,
  getModeConfig,
  getTitleConfig,
} from './profileRegistry';
import { ACHIEVEMENT_REWARDS, formatCurrency } from './economyRegistry';
import { claimAchievementReward, useEconomy } from './economyStore';
import {
  computeProfileStats,
  evaluateAchievements,
  isFrameUnlocked,
  isTitleUnlocked,
  resetProfileData,
  setProfileAceSlot,
  toggleFavoriteCard,
  toggleStarMatch,
  updateProfileIdentity,
  useProfile,
} from './profileStore';
import type {
  AchievementIconKey,
  AchievementScope,
  ComputedProfileStats,
  MatchModeFilter,
  ProfileTabId,
} from './profileTypes';
import { CardFrameFace, CardInspector, getCardFrameVariant } from './SubViews';

interface ProfileViewProps {
  playerName: string;
  activeDeckId: DeckPreset;
  activeCustomDeckId: string | null;
  customDecks: CustomDeck[];
  onBack: () => void;
  onOpenDecks: () => void;
  onOpenSettings: () => void;
  onStartBot: () => void;
}

type FavSubTab = 'CARDS' | 'MATCHES';
type AchFilter = 'ALL' | 'CLAIMABLE' | 'UNLOCKED' | 'LOCKED';
type CardKindFilter = 'ALL' | 'MONSTER' | 'SPELL' | 'TRAP' | 'EXTRA';
type EditTab = 'AVATAR' | 'FRAME' | 'TITLE' | 'BIO';

function isExtraCard(card: CardDefinition): boolean {
  return (
    card.monsterFrame === 'FUSION' ||
    card.monsterFrame === 'SYNCHRO' ||
    card.monsterFrame === 'XYZ'
  );
}

function matchesKindFilter(card: CardDefinition, filter: CardKindFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'EXTRA') return isExtraCard(card);
  if (filter === 'MONSTER') return card.kind === 'MONSTER' && !isExtraCard(card);
  return card.kind === filter;
}

function ProfileIcon({ name }: { name: AchievementIconKey | 'back' | 'copy' | 'check' | 'edit' | 'gear' | 'plus' | 'close' | 'lock' | 'star' }) {
  switch (name) {
    case 'back':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 5l-7 7 7 7" /></svg>;
    case 'copy':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="9" y="9" width="11" height="11" /><path d="M5 15H4V4h11v1" /></svg>;
    case 'check':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M5 12l5 5L20 7" /></svg>;
    case 'edit':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 20h4l10-10-4-4L4 16v4z" /><path d="M12 8l4 4" /></svg>;
    case 'gear':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" /></svg>;
    case 'plus':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>;
    case 'close':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1"><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case 'lock':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="5" y="11" width="14" height="9" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
    case 'trophy':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M7 4h10v6a5 5 0 0 1-10 0V4z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 15v4M8 19h8" /></svg>;
    case 'flame':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.5 1.3-4.5 2.5-6 0 2 1 3 2.2 3C10.5 8 11 5.5 12 3z" /></svg>;
    case 'fusion':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" /></svg>;
    case 'synchro':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 4v5M12 15v5M4 12h5M15 12h5" /></svg>;
    case 'xyz':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polygon points="12,3 21,12 12,21 3,12" /><polygon points="12,8 16,12 12,16 8,12" fill="currentColor" stroke="none" /></svg>;
    case 'shield':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></svg>;
    case 'deck':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="7" y="4" width="12" height="16" /><path d="M4 7l3-1v13l-2 1z" /></svg>;
    case 'cards':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="5" width="10" height="14" /><rect x="10" y="3" width="10" height="14" /></svg>;
    case 'crown':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 18L5 7l7 5 7-5 2 11H3z" /></svg>;
    case 'star':
      return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><polygon points="12,3 14.9,8.8 21.3,9.7 16.6,14.2 17.7,20.5 12,17.5 6.3,20.5 7.4,14.2 2.7,9.7 9.1,8.8" /></svg>;
  }
}

function RadarChart({ stats }: { stats: ComputedProfileStats }) {
  const cx = 195;
  const cy = 148;
  const maxR = 96;
  const rings = [0.25, 0.5, 0.75, 1];
  const axes = stats.radar;

  const pointAt = (index: number, ratio: number): [number, number] => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / axes.length;
    return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
  };

  const ringPoints = (ratio: number) =>
    axes.map((_, i) => pointAt(i, ratio).join(',')).join(' ');

  const dataPoints = axes
    .map((axis, i) => pointAt(i, Math.max(0, Math.min(1, axis.value / 100))).join(','))
    .join(' ');

  return (
    <svg className="pf-radar-svg" viewBox="0 0 390 296" role="img" aria-label="Biểu đồ kỹ năng 6 trục">
      {rings.map((ratio) => (
        <polygon
          key={ratio}
          points={ringPoints(ratio)}
          fill={ratio === 1 ? 'rgba(23, 33, 53, 0.72)' : 'none'}
          stroke="rgba(174, 185, 208, 0.22)"
          strokeWidth={ratio === 1 ? '1.3' : '1'}
        />
      ))}

      {axes.map((axis, i) => {
        const [x, y] = pointAt(i, 1);
        return (
          <line
            key={axis.key}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="rgba(174, 185, 208, 0.18)"
            strokeWidth="1"
          />
        );
      })}

      {stats.total > 0 && (
        <>
          <polygon
            points={dataPoints}
            fill="rgba(194, 160, 97, 0.22)"
            stroke="#c2a061"
            strokeWidth="2"
          />
          {axes.map((axis, i) => {
            const [x, y] = pointAt(i, Math.max(0, Math.min(1, axis.value / 100)));
            return <circle key={axis.key} cx={x} cy={y} r="3.5" fill="#e8d6a4" stroke="#0b101b" strokeWidth="1" />;
          })}
        </>
      )}

      {axes.map((axis, i) => {
        const [lx, ly] = pointAt(i, 1.28);
        const anchor = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
        return (
          <g key={axis.key}>
            <text
              x={lx}
              y={ly - 4}
              textAnchor={anchor}
              fill="#ece6d8"
              fontSize="12"
              fontWeight="700"
              fontFamily="Be Vietnam Pro, system-ui, sans-serif"
            >
              {axis.label}
            </text>
            <text
              x={lx}
              y={ly + 12}
              textAnchor={anchor}
              fill={stats.total > 0 ? '#e8d6a4' : '#6f7a91'}
              fontSize="12"
              fontWeight="700"
              fontFamily="Be Vietnam Pro, system-ui, sans-serif"
            >
              {stats.total > 0 ? axis.value : '—'}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ProgressRing({
  label,
  valueText,
  percent,
  color,
}: {
  label: string;
  valueText: string;
  percent: number;
  color: string;
}) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = c * (1 - clamped / 100);
  return (
    <div className="pf-ring-box">
      <svg className="pf-ring-svg" viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r={r} fill="none" stroke="#1f2b44" strokeWidth="6" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 44 44)"
        />
        <text
          x="44"
          y="49"
          textAnchor="middle"
          fill="#ece6d8"
          fontSize="18"
          fontWeight="700"
          fontFamily="Be Vietnam Pro, system-ui, sans-serif"
        >
          {valueText}
        </text>
      </svg>
      <span>{label}</span>
    </div>
  );
}

function CardPickerModal({
  title,
  cards,
  selectedId,
  pinnedIds,
  mode,
  onPick,
  onClose,
}: {
  title: string;
  cards: readonly CardDefinition[];
  selectedId?: string;
  pinnedIds?: Set<string>;
  mode: 'SINGLE' | 'FAVORITE';
  onPick: (cardId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<CardKindFilter>('ALL');
  const [limit, setLimit] = useState(80);
  const [preview, setPreview] = useState<CardDefinition | null>(
    () => cards.find((c) => c.id === selectedId) ?? cards[0] ?? null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((card) => {
      if (!matchesKindFilter(card, kind)) return false;
      if (!q) return true;
      return (
        card.name.toLowerCase().includes(q) ||
        card.id.toLowerCase().includes(q) ||
        (card.archetypes?.some((a) => a.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [cards, query, kind]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="pf-backdrop" onClick={onClose}>
      <div className="pf-surface pf-accent-cap pf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pf-modal-head">
          <h3>{title}</h3>
          <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={onClose} aria-label="Đóng">
            <ProfileIcon name="close" />
          </button>
        </div>

        <div className="pf-toolbar">
          <input
            type="text"
            className="pf-input"
            style={{ maxWidth: 280 }}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(80);
            }}
            placeholder="Tìm tên, ID, tộc bài..."
          />
          <div className="pf-chips">
            {(
              [
                ['ALL', 'Tất cả'],
                ['MONSTER', 'Quái'],
                ['EXTRA', 'Extra'],
                ['SPELL', 'Phép'],
                ['TRAP', 'Bẫy'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`pf-chip ${kind === k ? 'is-active' : ''}`}
                onClick={() => {
                  setKind(k);
                  setLimit(80);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pf-picker-split">
          <div className="pf-picker-scroll">
            <div className="pf-card-grid">
              {visible.map((card) => {
                const isPinned = pinnedIds?.has(card.id) ?? false;
                const isCurrent = selectedId === card.id || preview?.id === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`pf-card cf-frame-${getCardFrameVariant(card)} ${isCurrent ? 'is-selected' : ''}`}
                    onMouseEnter={() => setPreview(card)}
                    onClick={() => {
                      setPreview(card);
                      if (mode === 'FAVORITE') onPick(card.id);
                    }}
                  >
                    <CardFrameFace
                      card={card}
                      overlay={
                        isPinned ? <span className="pf-card-badge">★</span> : undefined
                      }
                    />
                  </button>
                );
              })}
            </div>
            {filtered.length > visible.length && (
              <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 8 }}>
                <button
                  type="button"
                  className="pf-surface pf-btn pf-btn--sm"
                  onClick={() => setLimit((prev) => prev + 80)}
                >
                  Hiện thêm ({filtered.length - visible.length} lá)
                </button>
              </div>
            )}
          </div>

          <div className="pf-inspector-wrap">
            <CardInspector
              card={preview}
              footer={
                preview ? (
                  mode === 'SINGLE' ? (
                    <button
                      type="button"
                      className="pf-surface pf-btn pf-btn--primary"
                      style={{ width: '100%' }}
                      onClick={() => {
                        onPick(preview.id);
                        onClose();
                      }}
                    >
                      Chọn lá này
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`pf-surface pf-btn ${pinnedIds?.has(preview.id) ? 'pf-btn--danger' : 'pf-btn--primary'}`}
                      style={{ width: '100%' }}
                      onClick={() => onPick(preview.id)}
                    >
                      {pinnedIds?.has(preview.id) ? 'Bỏ ghim Ưa Thích' : 'Ghim vào Ưa Thích'}
                    </button>
                  )
                ) : undefined
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function EditProfileModal({
  playerName,
  avatarCardId,
  frameId,
  titleId,
  bio,
  unlockedIds,
  ownedShopIds,
  cards,
  onClose,
}: {
  playerName: string;
  avatarCardId: string;
  frameId: string;
  titleId: string;
  bio: string;
  unlockedIds: Set<string>;
  ownedShopIds: Set<string>;
  cards: readonly CardDefinition[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<EditTab>('AVATAR');
  const [draftAvatar, setDraftAvatar] = useState(avatarCardId);
  const [draftFrame, setDraftFrame] = useState(frameId);
  const [draftTitle, setDraftTitle] = useState(titleId);
  const [draftBio, setDraftBio] = useState(bio);
  const [search, setSearch] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const previewFrame = getFrameConfig(draftFrame);
  const previewTitle = getTitleConfig(draftTitle);
  const avatarChoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .slice(0, 60);
  }, [cards, search]);

  const handleSave = () => {
    updateProfileIdentity({
      avatarCardId: draftAvatar,
      frameId: draftFrame,
      titleId: draftTitle,
      bio: draftBio.trim(),
    });
    onClose();
  };

  return (
    <div className="pf-backdrop" onClick={onClose}>
      <div className="pf-surface pf-accent-cap pf-modal pf-modal--narrow" onClick={(e) => e.stopPropagation()}>
        <div className="pf-modal-head">
          <h3>Chỉnh Hồ Sơ</h3>
          <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={onClose} aria-label="Đóng">
            <ProfileIcon name="close" />
          </button>
        </div>

        <div className="pf-preview-bar">
          <div
            className="pf-avatar-box"
            style={
              {
                width: 60,
                height: 60,
                '--pf-frame-border': previewFrame.border,
                '--pf-frame-inner': previewFrame.inner,
              } as React.CSSProperties
            }
          >
            <div className="pf-avatar-inner">
              <img src={getCardArtSrc(draftAvatar)} alt="Avatar xem trước" />
            </div>
          </div>
          <div className="pf-id-meta">
            <strong style={{ fontFamily: 'var(--yk-title)', fontSize: 22 }}>{playerName || 'Duelist'}</strong>
            <span className={`pf-title-pill tone-${previewTitle.tone}`}>{previewTitle.label}</span>
            <span className="pf-frame-caption">Khung: {previewFrame.label}</span>
          </div>
        </div>

        <div className="pf-surface pf-tabs">
          {(
            [
              ['AVATAR', 'Avatar'],
              ['FRAME', 'Khung'],
              ['TITLE', 'Danh hiệu'],
              ['BIO', 'Giới thiệu'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pf-tab-btn ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pf-modal-body">
          {tab === 'AVATAR' && (
            <>
              <input
                type="text"
                className="pf-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm lá bài làm avatar (hiện tối đa 60 kết quả)..."
              />
              <div className="pf-card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
                {avatarChoices.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className={`pf-card cf-frame-${getCardFrameVariant(card)} ${draftAvatar === card.id ? 'is-selected' : ''}`}
                    onClick={() => setDraftAvatar(card.id)}
                  >
                    <span className="cf-art">
                      <img src={getCardArtSrc(card.id)} alt={card.name} loading="lazy" />
                    </span>
                    <span className="cf-name" style={{ fontSize: 9.5, textAlign: 'center', marginTop: 2 }}>
                      {card.name}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'FRAME' && (
            <div className="pf-frame-grid">
              {PROFILE_FRAMES.map((frame) => {
                const unlocked = isFrameUnlocked(frame, unlockedIds, ownedShopIds);
                return (
                  <button
                    key={frame.id}
                    type="button"
                    className={`pf-surface pf-option-card ${draftFrame === frame.id ? 'is-selected' : ''}`}
                    disabled={!unlocked}
                    onClick={() => setDraftFrame(frame.id)}
                  >
                    <div className="pf-swatch-row">
                      <span
                        className="pf-swatch"
                        style={
                          {
                            '--sw-border': frame.border,
                            '--sw-inner': frame.inner,
                          } as React.CSSProperties
                        }
                      />
                      <strong>{frame.label}</strong>
                    </div>
                    <small>{unlocked ? frame.description : `Mở khóa: ${frame.description}`}</small>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'TITLE' && (
            <div className="pf-frame-grid">
              {PROFILE_TITLES.map((item) => {
                const unlocked = isTitleUnlocked(item, unlockedIds, ownedShopIds);
                const req = item.unlockShopItemId
                  ? 'Mua tại Cửa Hàng Đấu Trường.'
                  : item.unlockAchievementId
                    ? PROFILE_ACHIEVEMENTS.find((a) => a.id === item.unlockAchievementId)?.desc
                    : 'Mặc định có sẵn.';
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`pf-surface pf-option-card ${draftTitle === item.id ? 'is-selected' : ''}`}
                    disabled={!unlocked}
                    onClick={() => setDraftTitle(item.id)}
                  >
                    <span className={`pf-title-pill tone-${item.tone}`}>{item.label}</span>
                    <small>{unlocked ? 'Có thể trang bị' : `Mở khóa: ${req ?? ''}`}</small>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'BIO' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                className="pf-textarea"
                maxLength={120}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder="Ghi ngắn gọn phong cách đấu bài của bạn (tối đa 120 ký tự)..."
              />
              <span style={{ fontSize: 12, color: 'var(--yk-text2)', textAlign: 'right' }}>
                {draftBio.length}/120
              </span>
            </div>
          )}
        </div>

        <div className="pf-modal-foot">
          <button
            type="button"
            className="pf-surface pf-btn pf-btn--danger pf-btn--sm"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              resetProfileData();
              onClose();
            }}
            onBlur={() => setConfirmReset(false)}
          >
            {confirmReset ? 'Xác nhận đặt lại?' : 'Đặt lại dữ liệu'}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="pf-surface pf-btn pf-btn--quiet" onClick={onClose}>
              Hủy
            </button>
            <button type="button" className="pf-surface pf-btn pf-btn--primary" onClick={handleSave}>
              Lưu thay đổi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileView({
  playerName,
  activeDeckId,
  activeCustomDeckId,
  customDecks,
  onBack,
  onOpenDecks,
  onOpenSettings,
  onStartBot,
}: ProfileViewProps) {
  const profile = useProfile();
  const economy = useEconomy();
  const ownedShopIds = useMemo(() => new Set(economy.ownedItemIds), [economy.ownedItemIds]);
  const allCards = useMemo(() => getAllCardsSorted(), []);
  const cardMap = useMemo(() => new Map(allCards.map((c) => [c.id, c])), [allCards]);

  const [tab, setTab] = useState<ProfileTabId>('OVERVIEW');
  const [statsMode, setStatsMode] = useState<MatchModeFilter>('all');
  const [showStatsDetail, setShowStatsDetail] = useState(false);

  const [favTab, setFavTab] = useState<FavSubTab>('CARDS');
  const [favKind, setFavKind] = useState<CardKindFilter>('ALL');
  const [favSelected, setFavSelected] = useState<CardDefinition | null>(null);
  const [matchSeason, setMatchSeason] = useState('all');
  const [matchMode, setMatchMode] = useState<MatchModeFilter>('all');
  const [matchResult, setMatchResult] = useState<'ALL' | 'WIN' | 'LOSS' | 'DRAW'>('ALL');

  const [achScope, setAchScope] = useState<AchievementScope>('TROPHY');
  const [achFilter, setAchFilter] = useState<AchFilter>('ALL');

  const defaultDeckKey = activeCustomDeckId ? `custom:${activeCustomDeckId}` : `preset:${activeDeckId}`;
  const [selectedDeckKey, setSelectedDeckKey] = useState(defaultDeckKey);
  const [deckPart, setDeckPart] = useState<'MAIN' | 'EXTRA'>('MAIN');
  const [deckInspected, setDeckInspected] = useState<CardDefinition | null>(null);

  const [pickerAceSlot, setPickerAceSlot] = useState<0 | 1 | 2 | null>(null);
  const [showFavPicker, setShowFavPicker] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const anyModalOpen = pickerAceSlot !== null || showFavPicker || showEditModal;

  useEffect(() => {
    if (!anyModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setPickerAceSlot(null);
      setShowFavPicker(false);
      setShowEditModal(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [anyModalOpen]);

  const activeFrame = getFrameConfig(profile.frameId);
  const activeTitle = getTitleConfig(profile.titleId);

  const allStats = useMemo(() => computeProfileStats(profile.matches, 'all', 'all'), [profile.matches]);
  const modeStats = useMemo(
    () => computeProfileStats(profile.matches, statsMode, 'all'),
    [profile.matches, statsMode],
  );
  const pvpTotal = useMemo(() => profile.matches.filter((m) => m.mode === 'pvp').length, [profile.matches]);
  const botTotal = useMemo(() => profile.matches.filter((m) => m.mode === 'bot').length, [profile.matches]);

  const { items: achItems, unlockedIds } = useMemo(
    () => evaluateAchievements(profile, customDecks.length, allCards.length),
    [profile, customDecks.length, allCards.length],
  );
  const trophyUnlocked = achItems.filter((a) => a.config.scope === 'TROPHY' && a.unlocked).length;
  const trophyTotal = achItems.filter((a) => a.config.scope === 'TROPHY').length;
  const seasonUnlocked = achItems.filter((a) => a.config.scope === 'SEASON' && a.unlocked).length;
  const seasonTotal = achItems.filter((a) => a.config.scope === 'SEASON').length;
  const claimedAchSet = useMemo(
    () => new Set(economy.claimedAchievementIds),
    [economy.claimedAchievementIds],
  );
  const claimableAchItems = useMemo(
    () =>
      achItems.filter(
        (a) =>
          a.unlocked &&
          !claimedAchSet.has(a.config.id) &&
          Boolean(ACHIEVEMENT_REWARDS[a.config.id]),
      ),
    [achItems, claimedAchSet],
  );
  const claimableCount = claimableAchItems.length;

  const pinnedIdSet = useMemo(() => new Set(profile.favoriteCardIds), [profile.favoriteCardIds]);
  const favoriteCards = useMemo(() => {
    return profile.favoriteCardIds
      .map((id) => cardMap.get(id))
      .filter((c): c is CardDefinition => Boolean(c) && matchesKindFilter(c!, favKind));
  }, [profile.favoriteCardIds, cardMap, favKind]);

  const savedMatches = useMemo(() => {
    return profile.matches.filter((m) => {
      if (!m.starred) return false;
      if (matchSeason !== 'all' && m.seasonId !== matchSeason) return false;
      if (matchMode !== 'all' && m.mode !== matchMode) return false;
      if (matchResult !== 'ALL' && m.result !== matchResult) return false;
      return true;
    });
  }, [profile.matches, matchSeason, matchMode, matchResult]);

  const deckEntries = useMemo(() => {
    const presets = HOME_DECKS.map((d) => ({
      key: `preset:${d.id}`,
      label: d.name,
      kind: 'PRESET' as const,
      aceId: d.aceId,
      mainIds: d.mainIds,
      extraIds: d.extraIds,
    }));
    const customs = customDecks.map((d) => ({
      key: `custom:${d.id}`,
      label: d.name,
      kind: 'CUSTOM' as const,
      aceId: resolveCustomAceId(d),
      mainIds: d.mainIds,
      extraIds: d.extraIds,
    }));
    return [...presets, ...customs];
  }, [customDecks]);

  const currentDeck = deckEntries.find((d) => d.key === selectedDeckKey) ?? deckEntries[0] ?? null;
  const deckGroups = useMemo(() => {
    if (!currentDeck) return [];
    const ids = deckPart === 'MAIN' ? currentDeck.mainIds : currentDeck.extraIds;
    return groupCardIds(ids);
  }, [currentDeck, deckPart]);

  const deckComposition = useMemo(() => {
    let monsters = 0;
    let spells = 0;
    let traps = 0;
    const curve = [0, 0, 0, 0];
    if (!currentDeck) return { monsters, spells, traps, curve, total: 0 };
    for (const id of currentDeck.mainIds) {
      const def = cardMap.get(id);
      if (!def) continue;
      if (def.kind === 'MONSTER') {
        monsters += 1;
        const lv = def.rank ?? def.level ?? 4;
        if (lv <= 4) curve[0] = (curve[0] ?? 0) + 1;
        else if (lv <= 6) curve[1] = (curve[1] ?? 0) + 1;
        else if (lv <= 8) curve[2] = (curve[2] ?? 0) + 1;
        else curve[3] = (curve[3] ?? 0) + 1;
      } else if (def.kind === 'SPELL') spells += 1;
      else traps += 1;
    }
    return { monsters, spells, traps, curve, total: Math.max(1, monsters + spells + traps) };
  }, [currentDeck, cardMap]);

  const curveMax = Math.max(1, ...deckComposition.curve);

  const visibleAchievements = useMemo(() => {
    return achItems.filter((item) => {
      if (item.config.scope !== achScope) return false;
      if (achFilter === 'CLAIMABLE' && !(item.unlocked && !claimedAchSet.has(item.config.id))) return false;
      if (achFilter === 'UNLOCKED' && !item.unlocked) return false;
      if (achFilter === 'LOCKED' && item.unlocked) return false;
      return true;
    });
  }, [achItems, achScope, achFilter, claimedAchSet]);

  const handleClaimAll = () => {
    for (const item of claimableAchItems) {
      claimAchievementReward(item.config.id, item.config.title);
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(profile.duelistId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      setCopiedId(false);
    }
  };

  const featuredFavCard = profile.favoriteCardIds.length > 0
    ? cardMap.get(profile.favoriteCardIds[0]!) ?? null
    : null;

  const displayOrder: { slot: 0 | 1 | 2; role: string; isCenter: boolean }[] = [
    { slot: 1, role: 'Cận Vệ Trái', isCenter: false },
    { slot: 0, role: 'Lá Chủ Lực', isCenter: true },
    { slot: 2, role: 'Cận Vệ Phải', isCenter: false },
  ];

  const modeTiles = PROFILE_MODES.filter((m) => m.id !== 'all').slice(0, 3);

  return (
    <section className="pf-root">
      <header className="pf-topbar">
        <div className="pf-top-left">
          <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={onBack}>
            <ProfileIcon name="back" />
            <span>Sảnh</span>
          </button>
          <span className="pf-divider" aria-hidden="true" />
          <h1 className="pf-title">Hồ Sơ Duelist</h1>
          <button type="button" className="pf-surface pf-id-chip" onClick={handleCopyId} title="Sao chép mã Duelist">
            <ProfileIcon name={copiedId ? 'check' : 'copy'} />
            <span>{copiedId ? 'Đã chép ID' : profile.duelistId}</span>
          </button>
        </div>

        <div className="pf-top-right">
          <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={() => setShowEditModal(true)}>
            <ProfileIcon name="edit" />
            <span>Chỉnh hồ sơ</span>
          </button>
          <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={onOpenSettings}>
            <ProfileIcon name="gear" />
            <span>Cài đặt</span>
          </button>
        </div>
      </header>

      <div className="pf-body">
        <nav className="pf-nav" aria-label="Mục hồ sơ">
          <button type="button" className={`pf-surface pf-nav-btn ${tab === 'OVERVIEW' ? 'is-active' : ''}`} onClick={() => setTab('OVERVIEW')}>
            <span>Tổng Quan</span>
          </button>
          <button type="button" className={`pf-surface pf-nav-btn ${tab === 'FAVORITES' ? 'is-active' : ''}`} onClick={() => setTab('FAVORITES')}>
            <span>Ưa Thích</span>
            <span className="pf-nav-count">{profile.favoriteCardIds.length}</span>
          </button>
          <button type="button" className={`pf-surface pf-nav-btn ${tab === 'STATS' ? 'is-active' : ''}`} onClick={() => setTab('STATS')}>
            <span>Thông Số</span>
            <span className="pf-nav-count">{allStats.total}</span>
          </button>
          <button type="button" className={`pf-surface pf-nav-btn ${tab === 'ACHIEVEMENTS' ? 'is-active' : ''}`} onClick={() => setTab('ACHIEVEMENTS')}>
            <span>Thành Tựu</span>
            <span className={'pf-nav-count ' + (claimableCount > 0 ? 'is-claimable' : '')}>
              {claimableCount > 0 ? '+' + claimableCount : trophyUnlocked + seasonUnlocked + '/' + achItems.length}
            </span>
          </button>
          <button type="button" className={`pf-surface pf-nav-btn ${tab === 'DECKS' ? 'is-active' : ''}`} onClick={() => setTab('DECKS')}>
            <span>Bộ Bài</span>
            <span className="pf-nav-count">{deckEntries.length}</span>
          </button>
        </nav>

        <div className="pf-pane">
          {tab === 'OVERVIEW' && (
            <div className="pf-overview">
              <div className="pf-surface pf-accent-cap pf-id-card">
                <div className="pf-id-head">
                  <div
                    className="pf-avatar-box"
                    style={
                      {
                        '--pf-frame-border': activeFrame.border,
                        '--pf-frame-inner': activeFrame.inner,
                      } as React.CSSProperties
                    }
                  >
                    <div className="pf-avatar-inner">
                      <img src={getCardArtSrc(profile.avatarCardId)} alt={playerName || 'Duelist'} />
                    </div>
                  </div>
                  <div className="pf-id-meta">
                    <h2 className="pf-player-name">{playerName || 'Duelist'}</h2>
                    <span className={`pf-title-pill tone-${activeTitle.tone}`}>{activeTitle.label}</span>
                    <span className="pf-frame-caption">Khung {activeFrame.label}</span>
                  </div>
                </div>

                <div className={`pf-bio-box ${profile.bio ? 'has-text' : ''}`}>
                  {profile.bio || 'Chưa có lời giới thiệu. Bấm Chỉnh hồ sơ để ghi dấu ấn của bạn.'}
                </div>

                <div data-pf-hidden-fav="1" className="pf-fav-spot">
                  <div className="pf-fav-spot-left">
                    {featuredFavCard && (
                      <div className="pf-fav-thumb">
                        <img src={getCardArtSrc(featuredFavCard.id)} alt={featuredFavCard.name} />
                      </div>
                    )}
                    <div className="pf-fav-spot-text">
                      <small>Lá bài tâm đắc</small>
                      <strong>{featuredFavCard ? featuredFavCard.name : 'Chưa ghim lá bài nào'}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pf-surface pf-btn pf-btn--sm"
                    onClick={() => {
                      setTab('FAVORITES');
                      setFavTab('CARDS');
                    }}
                  >
                    {featuredFavCard ? 'Quản lý' : 'Ghim lá'}
                  </button>
                </div>

                <div className="pf-mode-grid">
                  {modeTiles.map((mode) => {
                    const count = mode.id === 'pvp' ? pvpTotal : mode.id === 'bot' ? botTotal : 0;
                    return (
                      <div key={mode.id} className={`pf-surface pf-mode-box ${!mode.enabled ? 'is-disabled' : ''}`}>
                        <strong>{mode.enabled ? count : '—'}</strong>
                        <span>{mode.label}</span>
                        {!mode.enabled && mode.badge && <em>{mode.badge}</em>}
                      </div>
                    );
                  })}
                </div>

                <div className="pf-kpis">
                  <div className="pf-kpi">
                    <strong>{allStats.total}</strong>
                    <span>Trận đấu</span>
                  </div>
                  <div className="pf-kpi">
                    <strong>{allStats.total > 0 ? `${allStats.winRate}%` : '—'}</strong>
                    <span>Tỉ lệ thắng</span>
                  </div>
                  <div className="pf-kpi pf-kpi--brass">
                    <strong>{allCards.length} | {profile.unlockedSkinIds.length}</strong>
                    <span>Bài | Skin</span>
                  </div>
                </div>

                <div className="pf-id-foot">
                  <span>Lượt ghé thăm: {profile.visitCount}</span>
                  <span>{allStats.bestStreak > 0 ? `Chuỗi cao nhất: ${allStats.bestStreak}` : 'Mùa 1 · Khởi Nguyên'}</span>
                </div>
              </div>

              <div data-pf-ace-section="1" className="pf-surface pf-accent-cap pf-stage-panel">
                <div className="pf-stage-head">
                  <h2>Bộ Ba Chủ Lực</h2>
                  <span>Bấm trực tiếp lên bệ để thay lá trưng bày từ kho {allCards.length} lá</span>
                </div>

                <div data-pf-ace-stage="1" className="pf-pedestals">
                  {displayOrder.map(({ slot, role, isCenter }) => {
                    const cardId = profile.aceSlots[slot];
                    const def = cardMap.get(cardId) ?? allCards[0];
                    if (!def) return null;
                    return (
                      <div key={slot} className={`pf-pedestal ${isCenter ? 'is-center' : ''}`}>
                        <span className="pf-pedestal-role">{role}</span>
                        <button
                          type="button"
                          className={`pf-card pf-pedestal-card cf-frame-${getCardFrameVariant(def)}`}
                          onClick={() => setPickerAceSlot(slot)}
                          title={`Đổi ${role}`}
                        >
                          <CardFrameFace card={def} />
                        </button>
                        <div className="pf-pedestal-base" aria-hidden="true" />
                        <span className="pf-pedestal-name">{def.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'FAVORITES' && (
            <>
              <div className="pf-toolbar">
                <div className="pf-surface pf-tabs">
                  <button type="button" className={`pf-tab-btn ${favTab === 'CARDS' ? 'is-active' : ''}`} onClick={() => setFavTab('CARDS')}>
                    Lá Bài Tâm Đắc ({profile.favoriteCardIds.length})
                  </button>
                  <button type="button" className={`pf-tab-btn ${favTab === 'MATCHES' ? 'is-active' : ''}`} onClick={() => setFavTab('MATCHES')}>
                    Trận Đã Lưu ({profile.matches.filter((m) => m.starred).length})
                  </button>
                </div>

                {favTab === 'CARDS' ? (
                  <div className="pf-chips">
                    {(
                      [
                        ['ALL', 'Tất cả'],
                        ['MONSTER', 'Quái'],
                        ['EXTRA', 'Extra'],
                        ['SPELL', 'Phép'],
                        ['TRAP', 'Bẫy'],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className={`pf-chip ${favKind === k ? 'is-active' : ''}`}
                        onClick={() => setFavKind(k)}
                      >
                        {label}
                      </button>
                    ))}
                    <button type="button" className="pf-surface pf-btn pf-btn--primary pf-btn--sm" onClick={() => setShowFavPicker(true)}>
                      <ProfileIcon name="plus" />
                      <span>Ghim lá</span>
                    </button>
                  </div>
                ) : (
                  <div className="pf-chips">
                    <PfSelect className="pf-select" value={matchSeason} onChange={(e) => setMatchSeason(e.target.value)}>
                      {PROFILE_SEASONS.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </PfSelect>
                    <PfSelect className="pf-select" value={matchMode} onChange={(e) => setMatchMode(e.target.value as MatchModeFilter)}>
                      {PROFILE_MODES.map((m) => (
                        <option key={m.id} value={m.id} disabled={!m.enabled}>
                          {m.label}{!m.enabled && m.badge ? ` (${m.badge})` : ''}
                        </option>
                      ))}
                    </PfSelect>
                    <PfSelect className="pf-select" value={matchResult} onChange={(e) => setMatchResult(e.target.value as 'ALL' | 'WIN' | 'LOSS' | 'DRAW')}>
                      <option value="ALL">Tất cả kết quả</option>
                      <option value="WIN">Thắng</option>
                      <option value="LOSS">Thua</option>
                      <option value="DRAW">Hòa</option>
                    </PfSelect>
                  </div>
                )}
              </div>

              {favTab === 'CARDS' ? (
                favoriteCards.length === 0 ? (
                  <div className="pf-surface pf-empty">
                    <strong>Chưa có lá bài nào trong bộ lọc</strong>
                    <p>Ghim các lá bài yêu thích từ kho {allCards.length} lá để mở nhanh, đặt làm Avatar hoặc đưa lên sân khấu Bộ Ba Chủ Lực.</p>
                    <button type="button" className="pf-surface pf-btn pf-btn--primary" onClick={() => setShowFavPicker(true)}>
                      Ghim lá bài đầu tiên
                    </button>
                  </div>
                ) : (
                  <div className="pf-split">
                    <div className="pf-card-grid">
                      {favoriteCards.map((card) => (
                        <div key={card.id} className="pf-card-wrap">
                          <button
                            type="button"
                            className="pf-card-unpin"
                            title="Bỏ ghim"
                            onClick={() => toggleFavoriteCard(card.id)}
                          >
                            ×
                          </button>
                          <button
                            type="button"
                            className={`pf-card cf-frame-${getCardFrameVariant(card)} ${favSelected?.id === card.id ? 'is-selected' : ''}`}
                            onClick={() => setFavSelected(card)}
                          >
                            <CardFrameFace card={card} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="pf-inspector-wrap">
                      <CardInspector
                        card={favSelected ?? favoriteCards[0] ?? null}
                        footer={
                          (favSelected ?? favoriteCards[0]) ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
                              <button
                                type="button"
                                className="pf-surface pf-btn pf-btn--sm"
                                onClick={() => updateProfileIdentity({ avatarCardId: (favSelected ?? favoriteCards[0])!.id })}
                              >
                                Đặt làm Avatar
                              </button>
                              <button
                                type="button"
                                className="pf-surface pf-btn pf-btn--sm"
                                onClick={() => setProfileAceSlot(0, (favSelected ?? favoriteCards[0])!.id)}
                              >
                                Đặt làm Lá Chủ Lực
                              </button>
                            </div>
                          ) : undefined
                        }
                      />
                    </div>
                  </div>
                )
              ) : savedMatches.length === 0 ? (
                <div className="pf-surface pf-empty">
                  <strong>Chưa có trận nào ở bộ lọc này</strong>
                  <p>Khu vực này đã sẵn sàng cho tính năng đánh dấu trận hay và phát lại Replay trong các bản cập nhật tới.</p>
                </div>
              ) : (
                <div className="pf-match-list">
                  {savedMatches.map((m) => (
                    <div key={m.id} className={`pf-surface pf-match-row ${m.result === 'WIN' ? 'is-win' : m.result === 'LOSS' ? 'is-loss' : ''}`}>
                      <div className="pf-match-meta">
                        <strong>{m.result === 'WIN' ? 'Thắng' : m.result === 'LOSS' ? 'Thua' : 'Hòa'} · {m.deckName} vs {m.opponentName}</strong>
                        <span>{getModeConfig(m.mode).label} · {m.turns} lượt · LP {m.myFinalLp} / {m.oppFinalLp}</span>
                      </div>
                      <div className="pf-match-actions">
                        <span className="pf-chip">{m.replayId ? 'Có Replay' : 'Replay sắp mở'}</span>
                        <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={() => toggleStarMatch(m.id)}>
                          Bỏ lưu
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'STATS' && (
            <>
              <div className="pf-toolbar">
                <div className="pf-surface pf-tabs">
                  {PROFILE_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`pf-tab-btn ${statsMode === m.id ? 'is-active' : ''}`}
                      disabled={!m.enabled}
                      onClick={() => setStatsMode(m.id)}
                    >
                      <span>{m.label}</span>
                      {!m.enabled && m.badge && <span className="pf-tab-note">{m.badge}</span>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pf-stats-grid">
                <div className="pf-surface pf-accent-cap pf-panel">
                  <h2 className="pf-panel-title">Kỹ năng thi đấu</h2>
                  <div className="pf-radar-wrap">
                    <RadarChart stats={modeStats} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="pf-surface pf-btn pf-btn--sm"
                      onClick={() => setShowStatsDetail((prev) => !prev)}
                    >
                      {showStatsDetail ? 'Ẩn chi tiết' : 'Xem chi tiết'}
                    </button>
                  </div>
                </div>

                <div className="pf-surface pf-accent-cap pf-panel">
                  <div className="pf-rings">
                    <ProgressRing
                      label="Số trận"
                      valueText={String(modeStats.total)}
                      percent={Math.min(100, modeStats.total * 5)}
                      color="#63bc93"
                    />
                    <ProgressRing
                      label="Tỉ lệ thắng"
                      valueText={`${modeStats.winRate}%`}
                      percent={modeStats.winRate}
                      color="#c2a061"
                    />
                    <ProgressRing
                      label="Chuỗi cao nhất"
                      valueText={String(modeStats.bestStreak)}
                      percent={Math.min(100, modeStats.bestStreak * 15)}
                      color="#e27c3a"
                    />
                  </div>

                  <div className="pf-kv-grid">
                    <div className="pf-kv"><span>Thắng khi đi trước</span><strong>{modeStats.firstWins}/{modeStats.firstTotal}</strong></div>
                    <div className="pf-kv"><span>Thắng khi đi sau</span><strong>{modeStats.secondWins}/{modeStats.secondTotal}</strong></div>
                    <div className="pf-kv"><span>Chuỗi hiện tại</span><strong>{modeStats.currentStreak}</strong></div>
                    <div className="pf-kv"><span>Số lượt TB</span><strong>{modeStats.total > 0 ? modeStats.avgTurns : '—'}</strong></div>
                    <div className="pf-kv"><span>Thắng / Thua / Hòa</span><strong>{modeStats.wins} / {modeStats.losses} / {modeStats.draws}</strong></div>
                    <div className="pf-kv"><span>Triệu hồi Extra</span><strong>{modeStats.summons.fusion + modeStats.summons.synchro + modeStats.summons.xyz}</strong></div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, color: 'var(--yk-text2)', marginBottom: 8, fontWeight: 600 }}>
                      10 trận gần nhất
                    </div>
                    {modeStats.recent.length === 0 ? (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, color: 'var(--yk-text2)' }}>Chưa có trận nào được ghi nhận ở chế độ này.</span>
                        <button type="button" className="pf-surface pf-btn pf-btn--primary pf-btn--sm" onClick={onStartBot}>
                          Vào Luyện Bot
                        </button>
                      </div>
                    ) : (
                      <div className="pf-recent-row">
                        {modeStats.recent.map((m) => (
                          <span
                            key={m.id}
                            className={`pf-wl ${m.result === 'WIN' ? 'is-win' : m.result === 'LOSS' ? 'is-loss' : 'is-draw'}`}
                            title={`${m.deckName} vs ${m.opponentName}`}
                          >
                            {m.result === 'WIN' ? 'T' : m.result === 'LOSS' ? 'B' : 'H'}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {showStatsDetail && (
                <div className="pf-detail-drawer">
                  <div className="pf-surface pf-panel">
                    <h3 className="pf-panel-title">Thống kê Triệu hồi Extra</h3>
                    <div className="pf-summon-bars">
                      <div className="pf-summon-cell"><strong>{modeStats.summons.fusion}</strong><span>Fusion</span></div>
                      <div className="pf-summon-cell"><strong>{modeStats.summons.synchro}</strong><span>Synchro</span></div>
                      <div className="pf-summon-cell"><strong>{modeStats.summons.xyz}</strong><span>Xyz</span></div>
                    </div>
                  </div>
                  <div className="pf-surface pf-panel">
                    <h3 className="pf-panel-title">Hiệu suất theo bộ bài</h3>
                    {modeStats.deckBreakdown.length === 0 ? (
                      <span style={{ fontSize: 13, color: 'var(--yk-text2)' }}>Chưa có dữ liệu trận đấu.</span>
                    ) : (
                      modeStats.deckBreakdown.map((row) => (
                        <div key={row.deckKey} className="pf-kv">
                          <span>{row.deckName}</span>
                          <strong>{row.wins}/{row.total} ({row.winRate}%)</strong>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'ACHIEVEMENTS' && (
            <>
              <div className="pf-toolbar">
                <div className="pf-surface pf-tabs">
                  <button type="button" className={'pf-tab-btn ' + (achScope === 'TROPHY' ? 'is-active' : '')} onClick={() => setAchScope('TROPHY')}>
                    Cúp ({trophyUnlocked}/{trophyTotal})
                  </button>
                  <button type="button" className={'pf-tab-btn ' + (achScope === 'SEASON' ? 'is-active' : '')} onClick={() => setAchScope('SEASON')}>
                    Mùa Giải ({seasonUnlocked}/{seasonTotal})
                  </button>
                </div>

                <div className="pf-chips">
                  {(
                    [
                      ['ALL', 'Tất cả'],
                      ['CLAIMABLE', claimableCount > 0 ? 'Chờ nhận (' + claimableCount + ')' : 'Chờ nhận'],
                      ['UNLOCKED', 'Đã đạt'],
                      ['LOCKED', 'Đang làm'],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className={'pf-chip ' + (achFilter === k ? 'is-active' : '')}
                      onClick={() => setAchFilter(k)}
                    >
                      {label}
                    </button>
                  ))}
                  {claimableCount > 0 && (
                    <button
                      type="button"
                      className="pf-surface pf-btn pf-btn--primary pf-btn--sm"
                      onClick={handleClaimAll}
                    >
                      Nhận tất cả ({claimableCount})
                    </button>
                  )}
                </div>
              </div>

              <div className="pf-ach-grid">
                {visibleAchievements.length === 0 ? (
                  <div className="pf-surface pf-empty" style={{ gridColumn: '1 / -1' }}>
                    <strong>Không có thành tựu phù hợp bộ lọc</strong>
                    <p>Thử chuyển sang mục Tất cả hoặc hoàn thành thêm trận đấu để mở khóa phần thưởng mới.</p>
                  </div>
                ) : (
                  visibleAchievements.map(({ config, progress, unlocked, percent }) => {
                    const currencyReward = ACHIEVEMENT_REWARDS[config.id];
                    const isClaimed = claimedAchSet.has(config.id);
                    const canClaim = Boolean(unlocked && !isClaimed && currencyReward);
                    const canEquipFrame = Boolean(unlocked && config.rewardFrameId && profile.frameId !== config.rewardFrameId);
                    const canEquipTitle = Boolean(unlocked && config.rewardTitleId && profile.titleId !== config.rewardTitleId);
                    const cardClass = [
                      'pf-surface pf-ach-card',
                      unlocked ? 'is-unlocked' : '',
                      canClaim ? 'is-claimable' : '',
                      unlocked && isClaimed ? 'is-claimed' : '',
                    ].filter(Boolean).join(' ');

                    return (
                      <div key={config.id} className={cardClass}>
                        <div className="pf-ach-head">
                          <div className="pf-ach-icon">
                            <ProfileIcon name={unlocked ? config.icon : 'lock'} />
                          </div>
                          <div className="pf-ach-info">
                            <strong>{config.title}</strong>
                            <p>{config.desc}</p>
                          </div>
                        </div>

                        <div className="pf-progress">
                          <div className="pf-progress-track">
                            <div className="pf-progress-fill" style={{ width: percent + '%' }} />
                          </div>
                          <span>{progress}/{config.target}</span>
                        </div>

                        <div className="pf-ach-rewards">
                          {currencyReward && currencyReward.gold > 0 && (
                            <span className="pf-ach-pill is-gold">+{formatCurrency(currencyReward.gold)} Vàng</span>
                          )}
                          {currencyReward && currencyReward.diamonds > 0 && (
                            <span className="pf-ach-pill is-diamond">+{formatCurrency(currencyReward.diamonds)} KC</span>
                          )}
                          {config.rewardLabel && (
                            <span className="pf-ach-pill is-cosmetic">{config.rewardLabel}</span>
                          )}
                        </div>

                        <div className="pf-ach-foot">
                          <span className={unlocked && isClaimed ? 'pf-ach-claimed' : undefined}>
                            {!unlocked ? 'Đang tiến hành' : canClaim ? 'Sẵn sàng nhận' : 'Đã nhận'}
                          </span>
                          <div className="pf-ach-actions">
                            {canClaim && (
                              <button
                                type="button"
                                className="pf-surface pf-btn pf-btn--primary pf-btn--sm"
                                onClick={() => claimAchievementReward(config.id, config.title)}
                              >
                                Nhận thưởng
                              </button>
                            )}
                            {(canEquipFrame || canEquipTitle) && (
                              <button
                                type="button"
                                className="pf-surface pf-btn pf-btn--sm"
                                onClick={() =>
                                  updateProfileIdentity({
                                    frameId: canEquipFrame ? config.rewardFrameId : undefined,
                                    titleId: canEquipTitle ? config.rewardTitleId : undefined,
                                  })
                                }
                              >
                                Trang bị
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'DECKS' && (
            <>
              <div className="pf-toolbar">
                <div className="pf-chips">
                  {deckEntries.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      className={`pf-chip ${currentDeck?.key === d.key ? 'is-active' : ''}`}
                      onClick={() => {
                        setSelectedDeckKey(d.key);
                        setDeckPart('MAIN');
                        setDeckInspected(null);
                      }}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <button type="button" className="pf-surface pf-btn pf-btn--sm" onClick={onOpenDecks}>
                  Mở Quản Lý Bộ Bài
                </button>
              </div>

              {currentDeck && (
                <>
                  <div className="pf-toolbar">
                    <div className="pf-surface pf-tabs">
                      <button type="button" className={`pf-tab-btn ${deckPart === 'MAIN' ? 'is-active' : ''}`} onClick={() => setDeckPart('MAIN')}>
                        Bài chính ({currentDeck.mainIds.length})
                      </button>
                      <button type="button" className={`pf-tab-btn ${deckPart === 'EXTRA' ? 'is-active' : ''}`} onClick={() => setDeckPart('EXTRA')}>
                        Bài extra ({currentDeck.extraIds.length})
                      </button>
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--yk-text2)', fontWeight: 600 }}>
                      {deckComposition.monsters} quái · {deckComposition.spells} phép · {deckComposition.traps} bẫy
                    </span>
                  </div>

                  <div className="pf-surface pf-deck-analytics">
                    <div>
                      <div className="pf-comp-legend">
                        <span>Quái <b>{deckComposition.monsters}</b></span>
                        <span>Phép <b>{deckComposition.spells}</b></span>
                        <span>Bẫy <b>{deckComposition.traps}</b></span>
                      </div>
                      <div className="pf-comp-bar">
                        <span className="pf-comp-m" style={{ width: `${(deckComposition.monsters / deckComposition.total) * 100}%` }} />
                        <span className="pf-comp-s" style={{ width: `${(deckComposition.spells / deckComposition.total) * 100}%` }} />
                        <span className="pf-comp-t" style={{ width: `${(deckComposition.traps / deckComposition.total) * 100}%` }} />
                      </div>
                    </div>

                    <div className="pf-curve">
                      {(['1–4', '5–6', '7–8', '9+'] as const).map((label, idx) => {
                        const count = deckComposition.curve[idx] ?? 0;
                        const h = Math.max(4, Math.round((count / curveMax) * 34));
                        return (
                          <div key={label} className="pf-curve-col">
                            <span style={{ color: 'var(--yk-text)', fontWeight: 700 }}>{count}</span>
                            <div className="pf-curve-bar" style={{ height: h }} />
                            <span>★{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {deckGroups.length === 0 ? (
                    <div className="pf-surface pf-empty">
                      <strong>Bộ bài này chưa có lá {deckPart === 'MAIN' ? 'Main' : 'Extra'} nào</strong>
                      <p>Mở mục Quản Lý Bộ Bài để thêm thẻ và tinh chỉnh chiến thuật.</p>
                    </div>
                  ) : (
                    <div className="pf-split">
                      <div className="pf-card-grid">
                        {deckGroups.map(({ definition, count }) => (
                          <button
                            key={definition.id}
                            type="button"
                            className={`pf-card cf-frame-${getCardFrameVariant(definition)} ${deckInspected?.id === definition.id ? 'is-selected' : ''}`}
                            onClick={() => setDeckInspected(definition)}
                          >
                            <CardFrameFace
                              card={definition}
                              overlay={<span className="pf-card-badge">×{count}</span>}
                            />
                          </button>
                        ))}
                      </div>
                      <div className="pf-inspector-wrap">
                        <CardInspector
                          card={deckInspected ?? deckGroups[0]?.definition ?? null}
                          footer={
                            (deckInspected ?? deckGroups[0]?.definition) ? (
                              <button
                                type="button"
                                className="pf-surface pf-btn pf-btn--sm"
                                style={{ width: '100%' }}
                                onClick={() => toggleFavoriteCard((deckInspected ?? deckGroups[0]!.definition).id)}
                              >
                                {pinnedIdSet.has((deckInspected ?? deckGroups[0]!.definition).id) ? 'Bỏ ghim Ưa Thích' : 'Ghim vào Ưa Thích'}
                              </button>
                            ) : undefined
                          }
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {pickerAceSlot !== null && (
        <CardPickerModal
          title={pickerAceSlot === 0 ? 'Chọn Lá Chủ Lực' : pickerAceSlot === 1 ? 'Chọn Cận Vệ Trái' : 'Chọn Cận Vệ Phải'}
          cards={allCards}
          selectedId={profile.aceSlots[pickerAceSlot]}
          mode="SINGLE"
          onPick={(cardId) => setProfileAceSlot(pickerAceSlot, cardId)}
          onClose={() => setPickerAceSlot(null)}
        />
      )}

      {showFavPicker && (
        <CardPickerModal
          title="Ghim Lá Bài Tâm Đắc"
          cards={allCards}
          pinnedIds={pinnedIdSet}
          mode="FAVORITE"
          onPick={(cardId) => toggleFavoriteCard(cardId)}
          onClose={() => setShowFavPicker(false)}
        />
      )}

      {showEditModal && (
        <EditProfileModal
          playerName={playerName}
          avatarCardId={profile.avatarCardId}
          frameId={profile.frameId}
          titleId={profile.titleId}
          bio={profile.bio}
          unlockedIds={unlockedIds}
          ownedShopIds={ownedShopIds}
          cards={allCards}
          onClose={() => setShowEditModal(false)}
        />
      )}
    </section>
  );
}