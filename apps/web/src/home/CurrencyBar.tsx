import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DAILY_BOT_FULL_REWARD_CAP,
  formatCurrency,
  getLocalDateKey,
} from './economyRegistry';
import { useEconomy } from './economyStore';
import './economy.css';

function GoldIcon() {
  return (
    <svg className="ec-icon" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8"
        fill="#c2a061"
        stroke="#f0dfa9"
        strokeWidth="1.5"
      />
      <polygon
        points="9.2,5.5 14.8,5.5 18.5,9.2 18.5,14.8 14.8,18.5 9.2,18.5 5.5,14.8 5.5,9.2"
        fill="#8e6f35"
        stroke="#e8d6a4"
        strokeWidth="0.9"
      />
      <polygon points="12,8 15,12 12,16 9,12" fill="#f5e7bf" />
    </svg>
  );
}

function DiamondIcon() {
  return (
    <svg className="ec-icon" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2 21,12 12,22 3,12"
        fill="#6b9ec0"
        stroke="#c9e2f2"
        strokeWidth="1.5"
      />
      <polygon points="12,2 21,12 12,12" fill="#89b8d4" />
      <polygon points="12,12 3,12 12,22" fill="#4f7c9b" />
      <polygon points="12,6.5 16,12 12,17.5 8,12" fill="#d9edf8" />
    </svg>
  );
}

function formatTxTime(at: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(at);
  } catch {
    return '';
  }
}

export function CurrencyBar({ variant = 'lobby', onOpenShop }: { variant?: 'lobby' | 'compact'; onOpenShop?: () => void }) {
  const economy = useEconomy();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const today = getLocalDateKey();
  const botUsed = economy.dailyDate === today ? economy.botRewardMatchesToday : 0;
  const botPercent = Math.min(100, Math.round((botUsed / DAILY_BOT_FULL_REWARD_CAP) * 100));
  const recentTx = economy.ledger.slice(0, 20);

  return (
    <>
      <div className={`ec-bar ${variant === 'compact' ? 'ec-bar--compact' : 'ec-bar--lobby'}`}>
        <button
          type="button"
          className="ec-pill ec-pill--gold"
          onClick={() => setOpen(true)}
          title={`Vàng: ${formatCurrency(economy.gold)} — Bấm để mở ví`}
          aria-label={`Vàng: ${formatCurrency(economy.gold)}`}
        >
          <GoldIcon />
          <span className="ec-val">{formatCurrency(economy.gold)}</span>
        </button>

        <button
          type="button"
          className="ec-pill ec-pill--diamond"
          onClick={() => setOpen(true)}
          title={`Kim Cương: ${formatCurrency(economy.diamonds)} — Bấm để mở ví`}
          aria-label={`Kim Cương: ${formatCurrency(economy.diamonds)}`}
        >
          <DiamondIcon />
          <span className="ec-val">{formatCurrency(economy.diamonds)}</span>
        </button>
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="ec-backdrop" onClick={() => setOpen(false)}>
            <div
              className="ec-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Ví Duelist"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ec-modal-head">
                <h3>Ví Duelist</h3>
                <button
                  type="button"
                  className="ec-close-btn"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng ví"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <div className="ec-summary">
                <div className="ec-balance-card is-gold">
                  <GoldIcon />
                  <div className="ec-balance-meta">
                    <small>Vàng</small>
                    <strong>{formatCurrency(economy.gold)}</strong>
                  </div>
                </div>
                <div className="ec-balance-card is-diamond">
                  <DiamondIcon />
                  <div className="ec-balance-meta">
                    <small>Kim Cương</small>
                    <strong>{formatCurrency(economy.diamonds)}</strong>
                  </div>
                </div>
              </div>

              <div className="ec-cap-box">
                <div className="ec-cap-row">
                  <span>Thưởng đủ trận Bot hôm nay</span>
                  <strong>{botUsed}/{DAILY_BOT_FULL_REWARD_CAP}</strong>
                </div>
                <div className="ec-cap-track">
                  <div className="ec-cap-fill" style={{ width: `${botPercent}%` }} />
                </div>
                <div className="ec-cap-row">
                  <span>Ô Custom Deck cộng thêm</span>
                  <strong>+{economy.bonusDeckSlots}</strong>
                </div>
              </div>

              <div className="ec-ledger-wrap">
                <div className="ec-ledger-title">Lịch sử giao dịch gần đây</div>
                <div className="ec-ledger-list">
                  {recentTx.map((tx) => (
                    <div key={tx.id} className="ec-tx-row">
                      <div className="ec-tx-info">
                        <strong>{tx.label}</strong>
                        <span>{formatTxTime(tx.at)}</span>
                      </div>
                      <div className="ec-tx-deltas">
                        {tx.goldDelta !== 0 && (
                          <span className={tx.goldDelta > 0 ? 'ec-delta-gold' : 'ec-delta-neg'}>
                            {tx.goldDelta > 0 ? '+' : ''}{formatCurrency(tx.goldDelta)} Vàng
                          </span>
                        )}
                        {tx.diamondDelta !== 0 && (
                          <span className={tx.diamondDelta > 0 ? 'ec-delta-diamond' : 'ec-delta-neg'}>
                            {tx.diamondDelta > 0 ? '+' : ''}{formatCurrency(tx.diamondDelta)} KC
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ec-foot-note ec-foot-bar">
                <span>Toàn bộ 504 lá bài mở sẵn cho PvP công bằng. Nhận thêm Vàng/KC từ Trận đấu, Sự kiện &amp; Thành tựu.</span>
                {onOpenShop && (
                  <button
                    type="button"
                    className="ec-shop-btn"
                    onClick={() => {
                      setOpen(false);
                      onOpenShop();
                    }}
                  >
                    Mở Cửa Hàng
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}