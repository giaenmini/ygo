import type { ReactNode } from 'react';
import { playSfx, unlockSfx } from '../vfx/sfx';
export type HexActionId =
  | 'ARENA'
  | 'DECKS'
  | 'BOT'
  | 'PRIVATE'
  | 'COLLECTION'
  | 'EVENTS'
  | 'SHOP';

interface HexHubProps {
  connected: boolean;
  activeDeckCount: number;
  totalCards: number;
  onAction: (id: HexActionId) => void;
}

function BotIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="url(#yk-au-bot)" strokeWidth="2.4" aria-hidden="true">
      <defs>
        <linearGradient id="yk-au-bot" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="44">
          <stop stopColor="#fff1c2" />
          <stop offset="0.55" stopColor="#d4ae5a" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
      </defs>
      <path d="M24 5l13 7 2 14-7 12-8 5-8-5-7-12 2-14z" />
      <path d="M11 12L4 7l3 15M37 12l7-5-3 15M13 22l9 4-7 3zM35 22l-9 4 7 3zM24 8v12M20 36h8" />
      <path d="M24 12l3 4-3 4-3-4z" fill="url(#yk-au-bot)" />
    </svg>
  );
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="url(#yk-au-book)" strokeWidth="2.4" aria-hidden="true">
      <defs>
        <linearGradient id="yk-au-book" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="44">
          <stop stopColor="#fff1c2" />
          <stop offset="0.55" stopColor="#d4ae5a" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
      </defs>
      <path d="M24 20c-6-4-13-4-19-2v21c6-2 13-2 19 2 6-4 13-4 19-2V18c-6-2-13-2-19 2zM24 20v21M9 25l11 1M9 31l11 1M39 25l-11 1M39 31l-11 1" />
      <path d="M19 4l11-1 2 12-11 1z" />
      <path d="M25.500 6l2.500 3-2 4-3-3z" fill="url(#yk-au-book)" />
    </svg>
  );
}

function EventIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="url(#yk-au-cup)" strokeWidth="2.4" aria-hidden="true">
      <defs>
        <linearGradient id="yk-au-cup" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="44">
          <stop stopColor="#fff1c2" />
          <stop offset="0.55" stopColor="#d4ae5a" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
      </defs>
      <path d="M14 6h20v11c0 7-4 12-10 12s-10-5-10-12z" fill="url(#yk-au-cup)" fillOpacity="0.28" />
      <path d="M14 10H6c0 8 4 11 10 12M34 10h8c0 8-4 11-10 12M24 29v8M17 43l3-6h8l3 6zM13 43h22" />
      <path d="M24 11l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="url(#yk-au-cup)" stroke="none" />
    </svg>
  );
}

function ShopIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="url(#yk-au-shop)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <defs>
        <linearGradient id="yk-au-shop" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="44">
          <stop stopColor="#fff1c2" />
          <stop offset="0.55" stopColor="#d4ae5a" />
          <stop offset="1" stopColor="#8a6428" />
        </linearGradient>
      </defs>
      <path d="M12 7h24l5 11a4.25 3 0 0 1 -8.5 0a4.25 3 0 0 1 -8.5 0a4.25 3 0 0 1 -8.5 0a4.25 3 0 0 1 -8.5 0z" fill="url(#yk-au-shop)" fillOpacity="0.28" />
      <path d="M18 7l-2.5 11M24 7v11M30 7l2.5 11" />
      <path d="M10 20.5V40M38 20.5V40M6 40h36" />
      <path d="M16 40V26h16v14" />
      <path d="M24 29l3.5 4-3.5 4-3.5-4z" fill="url(#yk-au-shop)" stroke="none" />
    </svg>
  );
}

const HEX_POINTS = '25,1 75,1 99,43.3 75,85.6 25,85.6 1,43.3';

function HexCell({ slot, title, note, disabled, onClick, children }: { slot: string; title: string; note: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={'yk-cell yk-cell--' + slot} disabled={disabled} onClick={() => { unlockSfx(); playSfx('uiClick'); onClick(); }}>
      <span className="yk-cell-rim" />
      <span className="yk-cell-core">
        <svg viewBox="0 0 100 86.6" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={HEX_POINTS} />
        </svg>
      </span>
      <span className="yk-cell-body">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
        <b>{title}</b>
        <small>{note}</small>
      </span>
    </button>
  );
}

export function HexHub({ connected, mainCount, activeDeckCount, onAction }: HexHubProps & { mainCount: number }) {
  return (
    <section className="gh-hub-zone yk-zone" aria-label="Trung tâm chế độ chơi">
      <div className="yk-hive">
        {[1, 2, 3, 4, 5].map((n) => (
          <svg key={n} className={'yk-ghost yk-ghost--' + n} viewBox="0 0 100 86.6" aria-hidden="true">
            <polygon points={HEX_POINTS} />
          </svg>
        ))}
        <HexCell slot="arena" title="Đấu Trường" note={!connected ? 'Mất kết nối' : mainCount < 40 ? 'Cần 40 lá' : 'Ghép PvP'} disabled={!connected || mainCount < 40} onClick={() => onAction('ARENA')}>
          <path d="M3 3h4l10 10-4 4L3 7zM21 3h-4L7 13l4 4L21 7z" />
          <path d="M5 5l9.5 9.500M19 5l-9.500 9.500M11.500 19l7.500-7.500M12.500 19L5 11.500M16 16l3.500 3.500M8 16l-3.500 3.500" />
          <circle cx="20.500" cy="20.500" r="1.500" />
          <circle cx="3.500" cy="20.500" r="1.500" />
        </HexCell>
        <HexCell slot="decks" title="Bộ Bài" note={activeDeckCount + ' lá'} onClick={() => onAction('DECKS')}>
          <rect x="9" y="3" width="12" height="17" rx="1.800" />
          <path d="M9 5.500L4.200 6.800a1 1 0 0 0-.7 1.200l3.200 12a1 1 0 0 0 1.200.7L12 20" />
          <path d="M15 7l3.200 4.500L15 16l-3.200-4.500z" />
          <circle cx="15" cy="11.500" r="1" />
        </HexCell>
        <HexCell slot="private" title="Phòng Riêng" note="Mã mời" disabled={!connected} onClick={() => onAction('PRIVATE')}>
          <circle cx="7.500" cy="12" r="5" />
          <circle cx="7.500" cy="12" r="2" />
          <path d="M12.500 12H22v4h-2.500v-2.200M17 12v3M2.500 12H1M7.500 7V5.500M7.500 17v1.500" />
        </HexCell>
      </div>
    </section>
  );
}
export function LobbyActions({ connected, totalCards, onAction }: Omit<HexHubProps, 'activeDeckCount'>) {
  const items = [
    { id: 'BOT', label: 'Đấu Bot', icon: <BotIcon />, off: !connected },
    { id: 'COLLECTION', label: 'Thư Viện', icon: <LibraryIcon />, off: false },
    { id: 'EVENTS', label: 'Sự Kiện', icon: <EventIcon />, off: false },
    { id: 'SHOP', label: 'Cửa Hàng', icon: <ShopIcon />, off: false },
  ] as const;
  return (
    <nav className="gh-dock-actions" aria-label="Chế độ khác">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="yk-cell yk-mini"
          disabled={item.off}
          onClick={() => {
            unlockSfx();
            playSfx('uiClick');
            onAction(item.id);
          }}
        >
          <span className="yk-cell-rim" />
          <span className="yk-cell-core">
            <svg viewBox="0 0 100 86.6" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={HEX_POINTS} />
            </svg>
          </span>
          <span className="yk-mini-icon">{item.icon}</span>
          <span className="yk-mini-label">{item.label}</span>
          {item.id === 'COLLECTION' && (
            <span className="yk-mini-badge">
              <span>{totalCards}</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
