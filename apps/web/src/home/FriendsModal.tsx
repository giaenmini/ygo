import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import { getModalOriginStyle } from './modalOrigin';
import './friends-modal.css';

export type FriendsTabId = 'FRIENDS' | 'SEARCH' | 'SUGGESTED' | 'INVITES';

interface FriendsTabItem {
  id: FriendsTabId;
  label: string;
}

interface InkRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const FRIENDS_TABS: readonly FriendsTabItem[] = [
  { id: 'FRIENDS', label: 'Bạn Bè' },
  { id: 'SEARCH', label: 'Tìm Kiếm' },
  { id: 'SUGGESTED', label: 'Gợi Ý' },
  { id: 'INVITES', label: 'Lời Mời' },
];

const EMPTY_BY_TAB: Record<FriendsTabId, string> = {
  FRIENDS: 'Chưa có bạn bè',
  SEARCH: 'Chưa có kết quả tìm kiếm',
  SUGGESTED: 'Chưa có gợi ý',
  INVITES: 'Chưa có lời mời',
};

export function FriendsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 20v-1.8a3.6 3.6 0 0 0-3.6-3.6H6.6A3.6 3.6 0 0 0 3 18.2V20" />
      <circle cx="9.5" cy="8.2" r="3.2" />
      <path d="M21 20v-1.6a3.4 3.4 0 0 0-2.6-3.3" />
      <path d="M15.8 5.2a3.2 3.2 0 0 1 0 6.1" />
    </svg>
  );
}

export function FriendsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<FriendsTabId>('FRIENDS');
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [ink, setInk] = useState<InkRect | null>(null);
  const [originStyle, setOriginStyle] = useState<CSSProperties>({});
  const tabRefs = useRef<Partial<Record<FriendsTabId, HTMLButtonElement | null>>>({});
  const closeTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (open) {
      wasOpenRef.current = true;
      setOriginStyle(getModalOriginStyle(220, 150));
      setActiveTab('FRIENDS');
      setClosing(false);
      setRendered(true);
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setClosing(false);
      setRendered(false);
      return;
    }
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setClosing(false);
      setRendered(false);
    }, 210);
  }, [open]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!rendered) return;
    let alive = true;
    const measure = () => {
      const el = tabRefs.current[activeTab];
      if (!el || !alive) return;
      setInk({
        x: el.offsetLeft,
        y: el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    if (document.fonts) {
      document.fonts.ready.then(measure);
    }
    return () => {
      alive = false;
      window.removeEventListener('resize', measure);
    };
  }, [rendered, activeTab]);

  if (!rendered || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fm-backdrop mm-portal${closing ? ' is-closing' : ''}`}
      style={originStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fm-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fm-float">
        <div className="fm-shell">
          <span id="fm-dialog-title" className="fm-surface fm-title">Bạn Bè</span>

          <button
            type="button"
            className="fm-surface fm-close"
            onClick={onClose}
            aria-label="Đóng"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 4l6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6-6-6z" />
            </svg>
          </button>

          <div className="fm-surface fm-panel">
            <div className="fm-panel-inner">
              <div className="fm-surface fm-tabs" role="tablist" aria-label="Danh mục bạn bè">
                {ink && (
                  <span
                    className="fm-tab-ink"
                    aria-hidden="true"
                    style={{
                      width: `${ink.width}px`,
                      height: `${ink.height}px`,
                      transform: `translate(${ink.x}px, ${ink.y}px)`,
                    }}
                  />
                )}
                {FRIENDS_TABS.map((tab) => {
                  const isActive = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      ref={(node) => {
                        tabRefs.current[tab.id] = node;
                      }}
                      id={`fm-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="fm-tabpanel"
                      className="fm-tab"
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                id="fm-tabpanel"
                className="fm-body"
                role="tabpanel"
                aria-labelledby={`fm-tab-${activeTab}`}
              >
                <p key={activeTab} className="fm-empty">{EMPTY_BY_TAB[activeTab]}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
