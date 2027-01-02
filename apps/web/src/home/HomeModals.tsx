import { isBgmEnabled, setBgmEnabled } from '../vfx/bgm';
import { isSfxEnabled, playSfx, setSfxEnabled, unlockSfx } from '../vfx/sfx';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { getModalOriginStyle } from './modalOrigin';
import type { BotDeckChoice, DeckPreset } from '@card-game/protocol';
import { HOME_DECKS } from './homeData';

function ModalFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [originStyle] = useState<CSSProperties>(() => getModalOriginStyle());
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseRef.current();
      return;
    }
    closingRef.current = true;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, 200);
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
  }, []);

  return (
    <div
      className={`ah-modal-backdrop mm-portal${closing ? ' is-closing' : ''}`}
      style={originStyle}
      role="dialog"
      aria-modal="true"
      onClick={requestClose}
    >
      <div className="ah-modal mm-surface" onClick={(e) => e.stopPropagation()}>
        <span className="mm-seam" aria-hidden="true" />
        <span className="mm-fx-clip" aria-hidden="true">
          <span className="mm-glint" />
        </span>
        <span className="ah-corner ah-c-tl" aria-hidden="true" />
        <span className="ah-corner ah-c-tr" aria-hidden="true" />
        <span className="ah-corner ah-c-bl" aria-hidden="true" />
        <span className="ah-corner ah-c-br" aria-hidden="true" />
        <div className="ah-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ah-modal-close" onClick={requestClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="ah-modal-body">{children}</div>
      </div>
    </div>
  );
}

export function PrivateRoomModal({
  connected,
  activeDeckName,
  activeDeckCount,
  onCreate,
  onJoin,
  onClose,
}: {
  connected: boolean;
  activeDeckName: string;
  activeDeckCount: string;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');

  return (
    <ModalFrame title="Phòng Riêng" onClose={onClose}>
      <p className="ah-muted">
        Bộ đang trang bị: <strong className="ah-text-brass">{activeDeckName}</strong> ({activeDeckCount}).
      </p>
      <button
        type="button"
        className="ah-btn ah-btn-brass ah-btn-full"
        disabled={!connected}
        onClick={onCreate}
      >
        Tạo phòng mới (mã 6 ký tự)
      </button>

      <div className="ah-divider" />

      <form
        className="ah-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          onJoin(code);
        }}
      >
        <input
          type="text"
          maxLength={12}
          className="ah-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="MÃ PHÒNG (VD: A7K9P2)"
        />
        <button type="submit" className="ah-btn" disabled={!connected}>
          Vào phòng
        </button>
      </form>
    </ModalFrame>
  );
}

const BOT_DECK_OPTIONS: ReadonlyArray<{ id: BotDeckChoice; label: string }> = [
  { id: 'RANDOM', label: 'Ngẫu nhiên' },
  ...HOME_DECKS.map((d) => ({ id: d.id, label: d.name })),
];

export function BotModal({
  connected,
  deckId,
  activeCustomDeckName,
  onSelectDeck,
  onStartBot,
  onClose,
}: {
  connected: boolean;
  deckId: DeckPreset;
  activeCustomDeckName: string | null;
  onSelectDeck: (id: DeckPreset) => void;
  onStartBot: (botDeckId: BotDeckChoice) => void;
  onClose: () => void;
}) {
  const [botDeckId, setBotDeckId] = useState<BotDeckChoice>('RANDOM');

  return (
    <ModalFrame title="Luyện Tập Với Bot (AI)" onClose={onClose}>
      <p className="ah-muted">
        Vào trận ngay với <strong>Bot (AI)</strong> (Fusion, Xyz, Synchro), không cần chờ hàng đợi.
      </p>
      {activeCustomDeckName && (
        <div className="db-custom-note">
          Đang trang bị bộ tự ghép: <strong>{activeCustomDeckName}</strong>
        </div>
      )}
      <div className="ah-field">
        <span>Bộ bài của bạn</span>
        <div className="ah-mini-deck-pick">
          {HOME_DECKS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`ah-deck-tab ${!activeCustomDeckName && d.id === deckId ? 'is-active' : ''}`}
              aria-pressed={!activeCustomDeckName && d.id === deckId}
              onClick={() => onSelectDeck(d.id)}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>
      <div className="ah-field">
        <span>Bộ bài của Bot</span>
        <div className="ah-bot-deck-pick">
          {BOT_DECK_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`ah-deck-tab ${botDeckId === opt.id ? 'is-active' : ''}`}
              aria-pressed={botDeckId === opt.id}
              onClick={() => setBotDeckId(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="ah-btn ah-btn-brass ah-btn-full"
        disabled={!connected}
        onClick={() => {
          onClose();
          onStartBot(botDeckId);
        }}
      >
        Đấu Bot ngay
      </button>
    </ModalFrame>
  );
}

export function SettingsModal({
  playerName,
  onChangeName,
  onToggleFullscreen,
  onClose,
}: {
  playerName: string;
  onChangeName: (name: string) => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}) {
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [bgmOn, setBgmOn] = useState(() => isBgmEnabled());
  return (
    <ModalFrame title="Hồ Sơ & Cài Đặt" onClose={onClose}>
      <label className="ah-field">
        <span>Tên hiển thị</span>
        <input
          type="text"
          maxLength={24}
          className="ah-input"
          value={playerName}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="Duelist"
        />
      </label>
      <button
        type="button"
        className={`ah-btn ah-btn-full ${sfxOn ? 'ah-btn-brass' : ''}`}
        onClick={() => {
          unlockSfx();
          const next = !sfxOn;
          setSfxEnabled(next);
          setSfxOn(next);
          if (next) playSfx('uiClick');
        }}
      >
        {sfxOn ? 'Âm thanh hiệu ứng (SFX): BẬT' : 'Âm thanh hiệu ứng (SFX): TẮT'}
      </button>
      <button
        type="button"
        className={`ah-btn ah-btn-full ${bgmOn ? 'ah-btn-brass' : ''}`}
        onClick={() => {
          const next = !bgmOn;
          setBgmEnabled(next);
          setBgmOn(next);
          if (next && sfxOn) {
            unlockSfx();
            playSfx('uiClick');
          }
        }}
      >
        {bgmOn ? 'Nhạc nền (BGM): BẬT' : 'Nhạc nền (BGM): TẮT'}
      </button>
      <button type="button" className="ah-btn ah-btn-full" onClick={onToggleFullscreen}>
        Bật / Tắt toàn màn hình
      </button>
    </ModalFrame>
  );
}

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame title="Cẩm Nang Đấu Trường" onClose={onClose}>
      <div className="ah-rules-list">
        <div>
          <strong>Thông số trận:</strong> 8000 LP, 5 ô quái, 5 ô Phép/Bẫy, 1 ô Sân và 2 ô EMZ. Giới hạn 45 giây/lượt.
        </div>
        <div>
          <strong>Giai đoạn lượt:</strong> MAIN1 / BATTLE / MAIN2 (lượt 1 không có Battle Phase). Quái 0 ATK không tự phá nhau.
        </div>
        <div>
          <strong>Bộ bài tự ghép:</strong> Main Deck 40–60 lá, Extra Deck 0–15 lá, tối đa 3 bản cùng tên.
        </div>
        <div>
          <strong>Tribute:</strong> Quái cấp 1–4 triệu hồi trực tiếp; cấp 5–6 hiến tế 1 quái; cấp 7+ hiến tế 2 quái.
        </div>
        <div>
          <strong>Fusion:</strong> Kích hoạt Polymerization với nguyên liệu đúng tên để gọi lên EMZ.
        </div>
        <div>
          <strong>Xyz:</strong> Ghép 2 quái cùng cấp trên sân lên EMZ; bấm nút Hiệu ứng để tách nguyên liệu.
        </div>
        <div>
          <strong>Synchro:</strong> Ghép 1 Tuner + quái khác sao cho tổng cấp bằng cấp quái Synchro.
        </div>
      </div>
    </ModalFrame>
  );
}

export function HistoryModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame title="Lịch Sử Đấu" onClose={onClose}>
      <p className="ah-muted">
        Chưa có dữ liệu lịch sử lưu trữ. Phần này sẽ tự động hiển thị khi kết nối tài khoản và cơ sở dữ liệu.
      </p>
    </ModalFrame>
  );
}

export function QueuedOverlay({
  deckName,
  onStartBotNow,
  onCancel,
}: {
  deckName: string;
  onStartBotNow: () => void;
  onCancel: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const progress = Math.min(100, (elapsed / 15) * 100);

  return (
    <div className="ah-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ah-modal ah-modal-compact">
        <span className="ah-corner ah-c-tl" aria-hidden="true" />
        <span className="ah-corner ah-c-tr" aria-hidden="true" />
        <span className="ah-corner ah-c-bl" aria-hidden="true" />
        <span className="ah-corner ah-c-br" aria-hidden="true" />
        <div className="ah-wait-eyebrow">MATCHMAKING · {deckName}</div>
        <h3 className="ah-wait-title">Đang tìm đối thủ...</h3>
        <div className="ah-wait-timer">
          {String(Math.floor(elapsed / 60)).padStart(2, '0')}:
          {String(elapsed % 60).padStart(2, '0')}
        </div>
        <div className="ah-progress-track">
          <div className="ah-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="ah-muted">
          Tự ghép với Bot (AI) sau {Math.max(0, 15 - elapsed)} giây nếu chưa có đối thủ.
        </p>
        <div className="ah-event-actions ah-actions-stretch">
          <button type="button" className="ah-btn ah-btn-brass" onClick={onStartBotNow}>
            Đấu Bot ngay
          </button>
          <button type="button" className="ah-btn" onClick={onCancel}>
            Hủy tìm trận
          </button>
        </div>
      </div>
    </div>
  );
}

export function WaitingRoomOverlay({
  roomCode,
  deckName,
  onLeave,
}: {
  roomCode: string;
  deckName: string;
  onLeave: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="ah-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ah-modal ah-modal-compact">
        <span className="ah-corner ah-c-tl" aria-hidden="true" />
        <span className="ah-corner ah-c-tr" aria-hidden="true" />
        <span className="ah-corner ah-c-bl" aria-hidden="true" />
        <span className="ah-corner ah-c-br" aria-hidden="true" />
        <div className="ah-wait-eyebrow">PHÒNG RIÊNG · {deckName}</div>
        <h3 className="ah-wait-title">Mã Phòng Của Bạn</h3>
        <div className="ah-room-code">{roomCode}</div>
        <p className="ah-muted">Gửi mã này cho bạn bè hoặc mở tab thứ hai để bắt đầu ngay.</p>
        <div className="ah-event-actions ah-actions-stretch">
          <button type="button" className="ah-btn ah-btn-brass" onClick={handleCopy}>
            {copied ? 'Đã sao chép' : 'Sao chép mã'}
          </button>
          <button type="button" className="ah-btn" onClick={onLeave}>
            Rời phòng
          </button>
        </div>
      </div>
    </div>
  );
}