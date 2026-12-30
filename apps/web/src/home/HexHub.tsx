import type { ReactNode } from 'react';

export type HexActionId =
  | 'ARENA'
  | 'RULES'
  | 'DECKS'
  | 'PRIVATE'
  | 'COLLECTION'
  | 'EVENTS'
  | 'BOT';

interface HexNodeConfig {
  id: HexActionId;
  title: string;
  sub: string;
  x: string;
  y: string;
  delay: number;
  icon: ReactNode;
}

interface HexHubProps {
  connected: boolean;
  activeDeckName: string;
  totalCards: number;
  onAction: (id: HexActionId) => void;
}

function HexFrame({ center }: { center?: boolean }) {
  const gradId = center ? 'hex-fill-center' : 'hex-fill-outer';
  return (
    <svg
      className="hex-svg"
      viewBox="0 0 200 173.2"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {center ? (
            <>
              <stop offset="0%" stopColor="#3e3119" />
              <stop offset="52%" stopColor="#1e1810" />
              <stop offset="100%" stopColor="#120f0b" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#1c2331" />
              <stop offset="100%" stopColor="#0d1119" />
            </>
          )}
        </linearGradient>
      </defs>
      <polygon
        className="hex-poly-outer"
        points="50,2 150,2 198,86.6 150,171.2 50,171.2 2,86.6"
        fill={`url(#${gradId})`}
      />
      <polygon
        className="hex-poly-inner"
        points="55.5,11 144.5,11 188,86.6 144.5,162.2 55.5,162.2 12,86.6"
        fill="none"
      />
    </svg>
  );
}

const iconProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

export function HexHub({ connected, activeDeckName, totalCards, onAction }: HexHubProps) {
  const nodes: HexNodeConfig[] = [
    {
      id: 'RULES',
      title: 'LUẬT CHƠI',
      sub: 'EMZ · Triệu hồi',
      x: '50%',
      y: '20%',
      delay: 1,
      icon: (
        <svg {...iconProps}>
          <path d="M4 19.5V5.5A2 2 0 0 1 6 3.5h13v16H6a2 2 0 0 0-2 2Z" />
          <path d="M8 8h7M8 12h5" />
        </svg>
      ),
    },
    {
      id: 'DECKS',
      title: 'BỘ BÀI',
      sub: activeDeckName,
      x: '26.71%',
      y: '35%',
      delay: 2,
      icon: (
        <svg {...iconProps}>
          <rect x="4" y="5" width="11" height="15" rx="1.5" />
          <path d="M10 4h8a1.5 1.5 0 0 1 1.5 1.5v13" />
          <path d="M8 10h3M8 13.5h3" />
        </svg>
      ),
    },
    {
      id: 'PRIVATE',
      title: 'PHÒNG RIÊNG',
      sub: 'Tạo · Mã mời',
      x: '73.29%',
      y: '35%',
      delay: 3,
      icon: (
        <svg {...iconProps}>
          <rect x="5" y="11" width="14" height="9" rx="1.5" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          <circle cx="12" cy="15.5" r="1" />
        </svg>
      ),
    },
    {
      id: 'COLLECTION',
      title: `${totalCards} LÁ BÀI`,
      sub: 'Thư viện',
      x: '26.71%',
      y: '65%',
      delay: 4,
      icon: (
        <svg {...iconProps}>
          <rect x="3" y="4" width="7" height="7" rx="1" />
          <rect x="14" y="4" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      ),
    },
    {
      id: 'EVENTS',
      title: 'SỰ KIỆN',
      sub: 'V0.4 · Mới',
      x: '73.29%',
      y: '65%',
      delay: 5,
      icon: (
        <svg {...iconProps}>
          <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.7-5.2 2.7 1-5.9-4.3-4.1 5.9-.9Z" />
        </svg>
      ),
    },
    {
      id: 'BOT',
      title: 'ĐẤU BOT',
      sub: 'Luyện tập AI',
      x: '50%',
      y: '80%',
      delay: 6,
      icon: (
        <svg {...iconProps}>
          <rect x="5" y="7" width="14" height="11" rx="2" />
          <path d="M12 4v3M9 12.5h.01M15 12.5h.01M9.5 15.5h5" />
        </svg>
      ),
    },
  ];

  return (
    <section className="hub-hex-stage" aria-label="Trung tâm chế độ chơi">
      <svg className="hub-astrolabe" viewBox="0 0 600 600" aria-hidden="true">
        <g className="hub-ring-slow">
          <circle cx="300" cy="300" r="276" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 9" />
          <circle cx="300" cy="300" r="258" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <polygon points="300,24 539,162 539,438 300,576 61,438 61,162" fill="none" stroke="currentColor" strokeWidth="0.7" />
        </g>
        <g className="hub-ring-rev">
          <circle cx="300" cy="300" r="204" fill="none" stroke="currentColor" strokeWidth="0.7" strokeDasharray="16 10" />
          <path d="M300 12v24M300 564v24M12 300h24M564 300h24" stroke="currentColor" strokeWidth="1" />
        </g>
      </svg>

      <div className="hub-hex-canvas">
        <button
          type="button"
          className="hex-node hex-center"
          style={{
            ['--hx' as string]: '50%',
            ['--hy' as string]: '50%',
            ['--d' as string]: 0,
          }}
          disabled={!connected}
          onClick={() => onAction('ARENA')}
        >
          <HexFrame center />
          <span className="hex-content">
            <span className="hex-vs">VS</span>
            <span className="hex-center-label">ĐẤU TRƯỜNG</span>
            <span className="hex-center-sub">
              {connected ? 'GHÉP TRẬN NGAY' : 'MẤT KẾT NỐI'}
            </span>
          </span>
        </button>

        {nodes.map((node) => {
          const needsConn = node.id === 'PRIVATE' || node.id === 'BOT';
          return (
            <button
              key={node.id}
              type="button"
              className="hex-node hex-outer"
              style={{
                ['--hx' as string]: node.x,
                ['--hy' as string]: node.y,
                ['--d' as string]: node.delay,
              }}
              disabled={needsConn && !connected}
              onClick={() => onAction(node.id)}
            >
              <HexFrame />
              <span className="hex-content">
                <span className="hex-icon">{node.icon}</span>
                <span className="hex-label">{node.title}</span>
                <span className="hex-sub">{node.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
