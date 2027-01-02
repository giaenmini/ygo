import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  HERO_CHARACTERS,
  getHeroById,
  setSelectedHeroId,
  useSelectedHero,
  useSelectedHeroId,
} from './heroCharacters';
import type { HeroId } from './heroCharacters';
import type { CSSProperties } from 'react';
import { getModalOriginStyle } from './modalOrigin';
import './hero-select.css';

export function HeroSwitchButton({ onClick }: { onClick: () => void }) {
  const hero = useSelectedHero();
  return (
    <button
      type="button"
      className="hsm-lobby-btn"
      onClick={(e) => {
        const el = e.currentTarget;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          el.classList.remove('mm-pulsing');
          void el.offsetWidth;
          el.classList.add('mm-pulsing');
          window.setTimeout(() => el.classList.remove('mm-pulsing'), 320);
        }
        onClick();
      }}
      aria-label="Đổi nhân vật"
      title="Đổi nhân vật"
    >
      <span className="hsm-lobby-avatar">
        <img src={hero.avatarSrc} alt="" draggable={false} />
      </span>
      <span className="hsm-lobby-copy">
        <strong>Nhân vật</strong>
        <small>{hero.name}</small>
      </span>
    </button>
  );
}

function SilhouetteIcon() {
  return (
    <svg className="hsm-silhouette" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 10l-9 9-12-2 2 12-7 10 9 7-4 11 10 3-4 10 15 4 15-4-4-10 10-3-4-11 9-7-7-10 2-12-12 2z" />
      <path d="M26 94c2-16 12-24 24-24s22 8 24 24z" />
    </svg>
  );
}

export function HeroSelectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const activeId = useSelectedHeroId();
  const [previewId, setPreviewId] = useState<HeroId>(activeId);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [originStyle, setOriginStyle] = useState<CSSProperties>({});
  const closeTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (open) {
      wasOpenRef.current = true;
      setOriginStyle(getModalOriginStyle(180, 130));
      setPreviewId(activeId);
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
    }, 220);
  }, [open, activeId]);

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
      if (e.key === 'Enter') {
        setSelectedHeroId(previewId);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, previewId, onClose]);

  if (!rendered || typeof document === 'undefined') return null;

  const previewHero = getHeroById(previewId);

  const handleConfirm = () => {
    setSelectedHeroId(previewId);
    onClose();
  };

  return createPortal(
    <div
      className={`hsm-overlay mm-portal${closing ? ' is-closing' : ''}`}
      style={originStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hsm-title"
    >
      <div className="hsm-floor" aria-hidden="true" />

      <header className="hsm-topbar">
        <div className="hsm-heading">
          <span className="hsm-heading-bar" aria-hidden="true" />
          <h2 id="hsm-title">Đổi nhân vật</h2>
        </div>

        <button
          type="button"
          className="hsm-surface hsm-back-btn"
          onClick={onClose}
          aria-label="Quay lại"
          title="Quay lại"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5L4 12l7 7v-4h9V9h-9V5z" />
          </svg>
        </button>
      </header>

      <div className="hsm-body">
        <aside className="hsm-surface hsm-sidebar">
          <div className="hsm-sidebar-head">Chọn nhân vật</div>
          <div className="hsm-grid" role="listbox" aria-label="Danh sách nhân vật">
            {HERO_CHARACTERS.map((hero) => {
              const isPreview = hero.id === previewId;
              const isEquipped = hero.id === activeId;
              return (
                <button
                  key={hero.id}
                  type="button"
                  role="option"
                  aria-selected={isPreview}
                  aria-label={hero.name}
                  className={`hsm-surface hsm-tile${isPreview ? ' is-preview' : ''}${isEquipped ? ' is-equipped' : ''}`}
                  onClick={() => setPreviewId(hero.id)}
                >
                  <img src={hero.avatarSrc} alt={hero.name} draggable={false} />
                  {isEquipped && <span className="hsm-tile-tag">Đang dùng</span>}
                </button>
              );
            })}

            <div className="hsm-surface hsm-tile hsm-tile--locked" aria-disabled="true">
              <SilhouetteIcon />
              <span className="hsm-locked-label">Sắp ra mắt</span>
            </div>
          </div>
        </aside>

        <section className="hsm-stage" aria-live="polite">
          <div className="hsm-hero-wrap">
            <svg className="hsm-hero-ring" viewBox="0 0 360 360" aria-hidden="true">
              <circle cx="180" cy="180" r="168" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="12 10" />
              <circle cx="180" cy="180" r="136" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
            <img
              key={previewHero.id}
              src={previewHero.spriteSrc}
              alt={previewHero.name}
              className="hsm-hero-img"
              draggable={false}
            />
          </div>

          <div className="hsm-controls">
            <div className="hsm-surface hsm-nameplate">
              <span>{previewHero.name}</span>
            </div>
            <button
              type="button"
              className="hsm-surface hsm-confirm-btn"
              onClick={handleConfirm}
            >
              Đồng ý
            </button>
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}
