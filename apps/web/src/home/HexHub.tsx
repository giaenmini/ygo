import type { ReactNode } from 'react';
import { playSfx, unlockSfx } from '../vfx/sfx';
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
  ] as const;
  return (
    <nav className="gh-dock-actions" aria-label="Chế độ khác">
      {items.map((item) => (
        <button key={item.id} type="button" className="gh-orb" disabled={item.off} onClick={() => onAction(item.id)}>
          <span className="gh-orb-disc">{item.icon}</span>
          <span className="gh-orb-label">{item.label}</span>
          {item.id === 'COLLECTION' && <span className="gh-orb-badge">{totalCards}</span>}
        </button>
      ))}
    </nav>
  );
}
