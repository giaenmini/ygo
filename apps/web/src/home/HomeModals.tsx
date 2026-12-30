import { isSfxEnabled, playSfx, setSfxEnabled, unlockSfx } from '../vfx/sfx';
import { useEffect, useState } from 'react';
import type { BotDeckChoice, DeckPreset } from '@card-game/protocol';
import { HOME_DECKS } from './homeData';

function ModalFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="hub-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="hub-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hub-modal-head">
          <h3>{title}</h3>
          <button type="button" className="hub-modal-close" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="hub-modal-body">{children}</div>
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
      <p className="hub-muted">
        Bộ đang trang bị: <strong className="hub-text-brass">{activeDeckName}</strong> ({activeDeckCount}).
      </p>
      <button
        type="button"
        className="hub-btn hub-btn-brass hub-btn-full"
        disabled={!connected}
        onClick={onCreate}
      >
        Tạo phòng mới (mã 6 ký tự)
      </button>

      <div className="hub-divider" />

      <form
        className="hub-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          onJoin(code);
        }}
      >
        <input
          type="text"
          maxLength={12}
          className="hub-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="MÃ PHÒNG (VD: A7K9P2)"
        />
        <button type="submit" className="hub-btn" disabled={!connected}>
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
      <p className="hub-muted">
        Vào trận ngay với <strong>Bot (AI)</strong> (Fusion, Xyz, Synchro), không cần chờ hàng đợi.
      </p>
      {activeCustomDeckName && (
        <div className="db-custom-note">
          Đang trang bị bộ tự ghép: <strong>{activeCustomDeckName}</strong>
        </div>
      )}
      <div className="hub-field">
        <span>Bộ bài của bạn</span>
        <div className="hub-mini-deck-pick">
          {HOME_DECKS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`hub-deck-tab ${!activeCustomDeckName && d.id === deckId ? 'is-active' : ''}`}
              aria-pressed={!activeCustomDeckName && d.id === deckId}
              onClick={() => onSelectDeck(d.id)}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>
      <div className="hub-field">
        <span>Bộ bài của Bot</span>
        <div className="hub-bot-deck-pick">
          {BOT_DECK_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`hub-deck-tab ${botDeckId === opt.id ? 'is-active' : ''}`}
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
        className="hub-btn hub-btn-brass hub-btn-full"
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
  return (
    <ModalFrame title="Hồ Sơ &amp; Cài Đặt" onClose={onClose}>
      <label className="hub-field">
        <span>Tên hiển thị</span>
        <input
          type="text"
          maxLength={24}
          className="hub-input"
          value={playerName}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="Duelist"
        />
      </label>
      <button
        type="button"
        className={`hub-btn hub-btn-full ${sfxOn ? 'hub-btn-brass' : ''}`}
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
      <button type="button" className="hub-btn hub-btn-full" onClick={onToggleFullscreen}>
        Bật / Tắt toàn màn hình
      </button>
    </ModalFrame>
  );
}

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalFrame title="Cẩm Nang Đấu Trường" onClose={onClose}>
      <div className="hub-rules-list">
        <div>
          <strong>Thông số trận:</strong> 8000 LP, 5 ô quái, 5 ô Phép/Bẫy, 1 ô Sân và 2 ô EMZ. Giới hạn 45 giây/lượt.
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
      <p className="hub-muted">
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
    <div className="hub-modal-backdrop" role="dialog" aria-modal="true">
      <div className="hub-modal hub-modal-compact">
        <div className="hub-wait-eyebrow">MATCHMAKING · {deckName}</div>
        <h3 className="hub-wait-title">Đang tìm đối thủ...</h3>
        <div className="hub-wait-timer">
          {String(Math.floor(elapsed / 60)).padStart(2, '0')}:
          {String(elapsed % 60).padStart(2, '0')}
        </div>
        <div className="hub-progress-track">
          <div className="hub-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="hub-muted">
          Tự ghép với Bot (AI) sau {Math.max(0, 15 - elapsed)} giây nếu chưa có đối thủ.
        </p>
        <div className="hub-event-actions hub-actions-stretch">
          <button type="button" className="hub-btn hub-btn-brass" onClick={onStartBotNow}>
            Đấu Bot ngay
          </button>
          <button type="button" className="hub-btn" onClick={onCancel}>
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
    <div className="hub-modal-backdrop" role="dialog" aria-modal="true">
      <div className="hub-modal hub-modal-compact">
        <div className="hub-wait-eyebrow">PHÒNG RIÊNG · {deckName}</div>
        <h3 className="hub-wait-title">Mã Phòng Của Bạn</h3>
        <div className="hub-room-code">{roomCode}</div>
        <p className="hub-muted">Gửi mã này cho bạn bè hoặc mở tab thứ hai để bắt đầu ngay.</p>
        <div className="hub-event-actions hub-actions-stretch">
          <button type="button" className="hub-btn hub-btn-brass" onClick={handleCopy}>
            {copied ? 'Đã sao chép' : 'Sao chép mã'}
          </button>
          <button type="button" className="hub-btn" onClick={onLeave}>
            Rời phòng
          </button>
        </div>
      </div>
    </div>
  );
}
