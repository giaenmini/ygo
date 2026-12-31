export type HexActionId =
  | 'ARENA'
  | 'DECKS'
  | 'BOT'
  | 'PRIVATE'
  | 'COLLECTION'
  | 'EVENTS';

interface HexHubProps {
  connected: boolean;
  activeDeckCount: number;
  totalCards: number;
  onAction: (id: HexActionId) => void;
}

function HexFrame({ idPrefix }: { idPrefix: string }) {
  const gradId = `gh-grad-${idPrefix}`;
  return (
    <svg className="gh-hex-svg" viewBox="0 0 120 104" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="var(--hex-fill-a)" />
          <stop offset="100%" stopColor="var(--hex-fill-b)" />
        </linearGradient>
      </defs>
      <polygon
        points="30,2 90,2 118,52 90,102 30,102 2,52"
        fill={`url(#${gradId})`}
        stroke="var(--hex-stroke)"
        strokeWidth="4.2"
      />
      <polygon
        points="33,7.5 87,7.5 111.5,52 87,96.5 33,96.5 8.5,52"
        fill="none"
        stroke="var(--hex-stroke-in)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function DecksIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="2.5" y="6" width="9" height="13" rx="1.2" transform="rotate(-15 7 12.5)" fill="currentColor" fillOpacity="0.12" />
      <rect x="7.5" y="4" width="9" height="14" rx="1.2" fill="currentColor" fillOpacity="0.22" />
      <rect x="12.5" y="6" width="9" height="13" rx="1.2" transform="rotate(15 17 12.5)" fill="currentColor" fillOpacity="0.12" />
    </svg>
  );
}

function BotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5v3.5" />
      <circle cx="12" cy="2.3" r="1.1" fill="currentColor" />
      <rect x="4" y="6.5" width="16" height="12.5" rx="3" fill="currentColor" fillOpacity="0.2" />
      <circle cx="9.2" cy="12.3" r="1.5" fill="currentColor" />
      <circle cx="14.8" cy="12.3" r="1.5" fill="currentColor" />
      <path d="M8.8 16h6.4" />
      <path d="M1.8 11.5v2.5M22.2 11.5v2.5" />
    </svg>
  );
}

function RoomIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8.2" r="3.1" fill="currentColor" fillOpacity="0.16" />
      <path d="M3.2 19.2c.6-3.4 2.9-5.2 5.8-5.2s5.2 1.8 5.8 5.2" />
      <rect x="14.8" y="10" width="6.8" height="6.2" rx="1.1" fill="currentColor" fillOpacity="0.24" />
      <path d="M16.5 10V8a1.7 1.7 0 0 1 3.4 0v2" />
    </svg>
  );
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.8 5.5A2.5 2.5 0 0 1 6.3 3H12v17.2H6.3A2.5 2.5 0 0 0 3.8 22z" fill="currentColor" fillOpacity="0.18" />
      <path d="M20.2 5.5A2.5 2.5 0 0 0 17.7 3H12v17.2h5.7a2.5 2.5 0 0 1 2.5 1.8z" fill="currentColor" fillOpacity="0.1" />
      <path d="M7.2 8h2.8M7.2 11.5h2.8M14 8h2.8M14 11.5h2.8" />
    </svg>
  );
}

function EventIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.8h12v5.2a6 6 0 0 1-12 0V3.8z" fill="currentColor" fillOpacity="0.22" />
      <path d="M6 6H3.4a2 2 0 0 0 0 4.2H6M18 6h2.6a2 2 0 0 1 0 4.2H18" />
      <path d="M12 15v4.2M8.2 20.2h7.6" />
    </svg>
  );
}

export function HexHub({
  connected,
  activeDeckCount,
  totalCards,
  onAction,
}: HexHubProps) {
  return (
    <section className="gh-hub-zone" aria-label="Trung tâm chế độ chơi">
      <div className="gh-honeycomb">
        <div className="gh-crest" aria-hidden="true">
          <span className="gh-crest-shield">YUGI H5</span>
        </div>

        <div className="gh-hex-slot gh-slot-ul">
          <button
            type="button"
            className="gh-hex-btn gh-hex-decks"
            onClick={() => onAction('DECKS')}
          >
            <HexFrame idPrefix="decks" />
            <span className="gh-hex-content">
              <span className="gh-hex-icon"><DecksIcon /></span>
              <span className="gh-hex-label">Bộ Bài</span>
            </span>
          </button>
          <span className="gh-hex-badge is-gold is-left">{activeDeckCount}</span>
        </div>

        <div className="gh-hex-slot gh-slot-ur">
          <button
            type="button"
            className="gh-hex-btn gh-hex-bot"
            disabled={!connected}
            onClick={() => onAction('BOT')}
          >
            <HexFrame idPrefix="bot" />
            <span className="gh-hex-content">
              <span className="gh-hex-icon"><BotIcon /></span>
              <span className="gh-hex-label">Đấu Bot</span>
            </span>
          </button>
        </div>

        <div className="gh-hex-slot is-center">
          <button
            type="button"
            className="gh-hex-btn gh-hex-center"
            disabled={!connected}
            onClick={() => onAction('ARENA')}
          >
            <HexFrame idPrefix="arena" />
            <span className="gh-hex-content">
              <span className="gh-vs-mark">VS</span>
              <span className="gh-hex-label">Đấu Trường</span>
              <span className="gh-hex-sub">
                {connected ? 'Ghép PvP' : 'Offline'}
              </span>
            </span>
          </button>
        </div>

        <div className="gh-hex-slot gh-slot-ll">
          <button
            type="button"
            className="gh-hex-btn gh-hex-private"
            disabled={!connected}
            onClick={() => onAction('PRIVATE')}
          >
            <HexFrame idPrefix="private" />
            <span className="gh-hex-content">
              <span className="gh-hex-icon"><RoomIcon /></span>
              <span className="gh-hex-label">Phòng Riêng</span>
            </span>
          </button>
        </div>

        <div className="gh-hex-slot gh-slot-lr">
          <button
            type="button"
            className="gh-hex-btn gh-hex-collection"
            onClick={() => onAction('COLLECTION')}
          >
            <HexFrame idPrefix="collection" />
            <span className="gh-hex-content">
              <span className="gh-hex-icon"><LibraryIcon /></span>
              <span className="gh-hex-label">Thư Viện</span>
            </span>
          </button>
          <span className="gh-hex-badge">{totalCards}</span>
        </div>

        <div className="gh-hex-slot gh-slot-b">
          <button
            type="button"
            className="gh-hex-btn gh-hex-events"
            onClick={() => onAction('EVENTS')}
          >
            <HexFrame idPrefix="events" />
            <span className="gh-hex-content">
              <span className="gh-hex-icon"><EventIcon /></span>
              <span className="gh-hex-label">Sự Kiện</span>
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}