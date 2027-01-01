import { useMemo, useState } from 'react';
import { MAX_CUSTOM_DECKS } from './customDecks';
import { SHOP_ITEMS, formatCurrency } from './economyRegistry';
import { purchaseShopItem, useEconomy } from './economyStore';
import type { CurrencyKind, ShopCategory, ShopItemConfig } from './economyTypes';
import { getCardArtSrc } from './homeData';
import { getFrameConfig, getTitleConfig } from './profileRegistry';
import {
  setActiveProfileSkin,
  unlockProfileSkin,
  updateProfileIdentity,
  useProfile,
} from './profileStore';
import './shop.css';

interface ShopViewProps {
  customDeckCount: number;
  onBack: () => void;
  onOpenProfile: () => void;
  onOpenDecks: () => void;
}

type CategoryFilter = 'ALL' | ShopCategory;
type CurrencyFilter = 'ALL' | CurrencyKind;

const CATEGORY_TABS: readonly { id: CategoryFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'FRAME', label: 'Khung' },
  { id: 'TITLE', label: 'Danh hiệu' },
  { id: 'SKIN', label: 'Bàn đấu' },
  { id: 'UTILITY', label: 'Tiện ích' },
  { id: 'PACK', label: 'Gói bài' },
];

const CATEGORY_NAMES: Record<ShopCategory, string> = {
  FRAME: 'Khung Avatar',
  TITLE: 'Danh Hiệu',
  SKIN: 'Skin Bàn Đấu',
  UTILITY: 'Tiện Ích',
  PACK: 'Gói Bài',
};

const SKIN_SWATCHES: Record<string, { bg: string; line: string; slot: string }> = {
  royal_brass: { bg: '#1e1912', line: '#c2a061', slot: 'rgba(232, 214, 164, 0.44)' },
  obsidian_slate: { bg: '#12151e', line: '#7d8fa8', slot: 'rgba(174, 185, 208, 0.36)' },
};

function failMessage(reason?: string): string {
  switch (reason) {
    case 'INSUFFICIENT_FUNDS':
      return 'Số dư không đủ cho vật phẩm này.';
    case 'ALREADY_OWNED':
      return 'Bạn đã sở hữu vật phẩm này.';
    case 'LIMIT_REACHED':
      return 'Đã đạt giới hạn mua tối đa.';
    case 'DISABLED':
      return 'Vật phẩm này hiện chưa mở bán.';
    default:
      return 'Không thể thực hiện giao dịch.';
  }
}

export function ShopView({
  customDeckCount,
  onBack,
  onOpenProfile,
  onOpenDecks,
}: ShopViewProps) {
  const economy = useEconomy();
  const profile = useProfile();

  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyFilter>('ALL');
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  const ownedSet = useMemo(() => new Set(economy.ownedItemIds), [economy.ownedItemIds]);
  const activeSkinId = profile.activeSkinId ?? 'classic_matte';
  const totalDeckCap = MAX_CUSTOM_DECKS + economy.bonusDeckSlots;

  const visibleItems = useMemo(() => {
    return SHOP_ITEMS.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (currencyFilter !== 'ALL' && item.currency !== currencyFilter) return false;
      return true;
    });
  }, [category, currencyFilter]);

  const handleBuy = (item: ShopItemConfig) => {
    const result = purchaseShopItem(item.id);
    if (!result.ok) {
      setNotice({ text: failMessage(result.reason), isError: true });
      return;
    }
    if (item.unlockSkinId) {
      unlockProfileSkin(item.unlockSkinId, false);
    }
    setNotice({ text: `Đã mua thành công: ${item.name}`, isError: false });
  };

  const handleEquip = (item: ShopItemConfig) => {
    if (item.unlockFrameId) {
      updateProfileIdentity({ frameId: item.unlockFrameId });
      setNotice({ text: `Đã trang bị khung: ${item.name}`, isError: false });
    } else if (item.unlockTitleId) {
      updateProfileIdentity({ titleId: item.unlockTitleId });
      setNotice({ text: `Đã trang bị danh hiệu: ${item.name}`, isError: false });
    } else if (item.unlockSkinId) {
      unlockProfileSkin(item.unlockSkinId, true);
      setActiveProfileSkin(item.unlockSkinId);
      setNotice({ text: `Đã chọn bàn đấu: ${item.name}`, isError: false });
    }
  };

  const isEquipped = (item: ShopItemConfig): boolean => {
    if (item.unlockFrameId) return profile.frameId === item.unlockFrameId;
    if (item.unlockTitleId) return profile.titleId === item.unlockTitleId;
    if (item.unlockSkinId) return activeSkinId === item.unlockSkinId;
    return false;
  };

  const renderPreview = (item: ShopItemConfig) => {
    if (item.category === 'FRAME' && item.unlockFrameId) {
      const frame = getFrameConfig(item.unlockFrameId);
      return (
        <div
          className="sh-frame-sample"
          style={
            {
              '--sh-frame-border': frame.border,
              '--sh-frame-inner': frame.inner,
            } as React.CSSProperties
          }
        >
          <div className="sh-frame-inner">
            <img src={getCardArtSrc(profile.avatarCardId)} alt={frame.label} />
          </div>
        </div>
      );
    }

    if (item.category === 'TITLE' && item.unlockTitleId) {
      const title = getTitleConfig(item.unlockTitleId);
      return <span className={`sh-title-pill tone-${title.tone}`}>{title.label}</span>;
    }

    if (item.category === 'SKIN' && item.unlockSkinId) {
      const sw = SKIN_SWATCHES[item.unlockSkinId] ?? SKIN_SWATCHES.royal_brass!;
      return (
        <div
          className="sh-mat-preview"
          style={
            {
              '--sh-mat-bg': sw.bg,
              '--sh-mat-line': sw.line,
              '--sh-mat-slot': sw.slot,
            } as React.CSSProperties
          }
        >
          <div className="sh-mat-row">
            <span /><span /><span /><span /><span />
          </div>
          <div className="sh-mat-row">
            <span /><span /><span /><span /><span />
          </div>
        </div>
      );
    }

    if (item.category === 'UTILITY') {
      return (
        <div className="sh-slot-preview">
          <strong>{customDeckCount}/{totalDeckCap}</strong>
          <span>Ô bộ bài đang dùng</span>
        </div>
      );
    }

    return (
      <div className="sh-slot-preview">
        <strong>504</strong>
        <span>Lá đang mở sẵn</span>
      </div>
    );
  };

  return (
    <div className="ah-subview sh-root">
      <div className="ah-subview-bar">
        <button type="button" className="ah-btn ah-btn-ghost" onClick={onBack}>
          ← Sảnh
        </button>
        <div className="ah-subview-head">
          <h2 className="ah-subview-title">Cửa Hàng Đấu Trường</h2>
          <span className="ah-subview-sub">Trang trí hồ sơ, bàn đấu &amp; tiện ích — không ảnh hưởng cân bằng PvP</span>
        </div>
      </div>

      <div className="sh-scroll">
        <section className="sh-banner">
          <div className="sh-banner-copy">
            <h3>Vật Phẩm &amp; Mở Rộng</h3>
            <p>
              Toàn bộ 504 lá bài hiện mở sẵn công bằng. Vàng và Kim Cương dùng cho Khung avatar, Danh hiệu, Skin bàn đấu và mở rộng ô lưu Bộ bài.
            </p>
          </div>
          <div className="sh-banner-stats">
            <span className="sh-stat-chip">
              Đã sở hữu <strong>{ownedSet.size}</strong>
            </span>
            <span className="sh-stat-chip">
              Ô Deck <strong>{totalDeckCap}</strong>
            </span>
            {activeSkinId !== 'classic_matte' && (
              <button
                type="button"
                className="sh-btn"
                onClick={() => {
                  setActiveProfileSkin('classic_matte');
                  setNotice({ text: '\u0110\u00E3 chuy\u1EC3n v\u1EC1 b\u00E0n \u0111\u1EA5u C\u1ED5 \u0110i\u1EC3n Matte.', isError: false });
                }}
              >
                Dùng bàn mặc định
              </button>
            )}
            <button type="button" className="sh-btn" onClick={onOpenProfile}>
              Xem Hồ Sơ
            </button>
            <button type="button" className="sh-btn" onClick={onOpenDecks}>
              Quản Lý Bộ Bài
            </button>
          </div>
        </section>

        {notice && (
          <div className={`sh-notice ${notice.isError ? 'is-error' : ''}`} role="status">
            <span>{notice.text}</span>
            <button type="button" className="sh-btn" onClick={() => setNotice(null)}>
              Đóng
            </button>
          </div>
        )}

        <div className="sh-toolbar">
          <div className="sh-tabs">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`sh-tab-btn ${category === tab.id ? 'is-active' : ''}`}
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="sh-chips">
            {(
              [
                ['ALL', 'Mọi loại tiền'],
                ['GOLD', 'Vàng'],
                ['DIAMOND', 'Kim Cương'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`sh-chip ${currencyFilter === val ? 'is-active' : ''}`}
                onClick={() => setCurrencyFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <div className="sh-empty">Không có vật phẩm nào trong bộ lọc này.</div>
        ) : (
          <div className="sh-grid">
            {visibleItems.map((item) => {
              const count = economy.purchaseCounts[item.id] ?? 0;
              const owned = !item.repeatable && ownedSet.has(item.id);
              const equipped = owned && isEquipped(item);
              const maxed = item.maxPurchases !== undefined && count >= item.maxPurchases;
              const balance = item.currency === 'GOLD' ? economy.gold : economy.diamonds;
              const canAfford = balance >= item.price;

              const cardClass = [
                'sh-card',
                owned ? 'is-owned' : '',
                equipped ? 'is-equipped' : '',
                !item.enabled ? 'is-disabled' : '',
              ].filter(Boolean).join(' ');

              const badgeClass = [
                'sh-badge',
                !item.enabled ? 'is-muted' : item.currency === 'DIAMOND' ? 'is-diamond' : '',
              ].filter(Boolean).join(' ');

              return (
                <article key={item.id} className={cardClass}>
                  <div className="sh-card-top">
                    <span className="sh-cat-label">{CATEGORY_NAMES[item.category]}</span>
                    <span className={badgeClass}>
                      {!item.enabled
                        ? 'Sắp mở'
                        : item.repeatable && item.maxPurchases !== undefined
                          ? `${count}/${item.maxPurchases}`
                          : equipped
                            ? 'Đang dùng'
                            : owned
                              ? 'Đã sở hữu'
                              : item.badge ?? (item.currency === 'DIAMOND' ? 'Kim Cương' : 'Vàng')}
                    </span>
                  </div>

                  <div className="sh-preview">{renderPreview(item)}</div>

                  <div className="sh-card-body">
                    <h4>{item.name}</h4>
                    <p>{item.description}</p>
                  </div>

                  <div className="sh-card-foot">
                    <span className={`sh-price ${item.currency === 'GOLD' ? 'is-gold' : 'is-diamond'}`}>
                      <span className="sh-price-dot" aria-hidden="true" />
                      {formatCurrency(item.price)} {item.currency === 'GOLD' ? 'Vàng' : 'KC'}
                    </span>

                    {!item.enabled ? (
                      <button type="button" className="sh-btn" disabled>
                        Sắp mở
                      </button>
                    ) : owned ? (
                      <button
                        type="button"
                        className={`sh-btn ${equipped ? 'sh-btn--equipped' : ''}`}
                        disabled={equipped}
                        onClick={() => handleEquip(item)}
                      >
                        {equipped ? 'Đang dùng' : 'Trang bị'}
                      </button>
                    ) : maxed ? (
                      <button type="button" className="sh-btn" disabled>
                        Đã tối đa
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`sh-btn ${canAfford ? 'sh-btn--primary' : ''}`}
                        disabled={!canAfford}
                        onClick={() => handleBuy(item)}
                      >
                        {canAfford ? 'Mua' : item.currency === 'GOLD' ? 'Thiếu Vàng' : 'Thiếu KC'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}