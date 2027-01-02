import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { gsap } from 'gsap';
import { playSfx, unlockSfx } from '../../vfx/sfx';

function press(el: HTMLElement) {
  unlockSfx();
  playSfx('uiClick');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.classList.remove('mm-pulsing');
  void el.offsetWidth;
  el.classList.add('mm-pulsing');
  window.setTimeout(() => el.classList.remove('mm-pulsing'), 460);
  gsap.killTweensOf(el);
  gsap.timeline()
    .to(el, { scale: 0.9, y: 1, duration: 0.075, ease: 'power2.out' })
    .to(el, { scale: 1.025, y: -1, duration: 0.13, ease: 'power2.out' })
    .to(el, { scale: 1, y: 0, duration: 0.19, ease: 'power3.out', clearProps: 'transform' });
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function GameButton({ variant = 'secondary', className = '', onClick, children, ...rest }: ButtonProps & { variant?: 'primary' | 'secondary' | 'danger' | 'quiet' }) {
  return (
    <button type="button" {...rest} className={'yk-btn yk-btn--' + variant + ' ' + className} onClick={(e) => { press(e.currentTarget); onClick?.(e); }}>
      {children}
    </button>
  );
}

export function IconCircleButton({ icon, label, className = '', onClick, ...rest }: ButtonProps & { icon: ReactNode; label: string }) {
  return (
    <button type="button" {...rest} className={'gh-circle-btn ' + className} onClick={(e) => { press(e.currentTarget); onClick?.(e); }}>
      <span className="gh-circle-slot">
        <svg className="mm-btn-echo" viewBox="0 0 44 44" aria-hidden="true">
          <polygon
            points="9,1 41,1 43,3 43,35 35,43 3,43 1,41 1,9"
            fill="none"
            stroke="#e4c06c"
            strokeWidth="1.6"
          />
        </svg>
        <span className="gh-circle-disc">{icon}</span>
      </span>
      <span className="gh-circle-label">{label}</span>
    </button>
  );
}

export function FilterTab<K extends string>({ options, value, onChange }: { options: ReadonlyArray<{ key: K; label: string }>; value: K; onChange: (key: K) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState({ x: 0, w: 0 });
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el) setInk({ x: el.offsetLeft, w: el.offsetWidth });
  }, [value]);
  return (
    <div className="yk-tabs" role="tablist" ref={box}>
      <span className="yk-tab-ink" style={{ width: ink.w, transform: 'translateX(' + ink.x + 'px)' }} />
      {options.map((o) => (
        <button key={o.key} type="button" role="tab" aria-selected={o.key === value} className="yk-tab" onClick={() => { playSfx('uiClick'); onChange(o.key); }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function GameBadge({ children }: { children: ReactNode }) {
  return <span className="yk-badge">{children}</span>;
}

export function GameToast({ title, text, tone = 'success' }: { title: string; text?: string; tone?: 'success' | 'warning' }) {
  return (
    <div className={'yk-toast yk-toast--' + tone} role="status">
      <i aria-hidden="true">{tone === 'success' ? '✓' : '!'}</i>
      <div>
        <b>{title}</b>
        {text && <small>{text}</small>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, stats, cancelLabel, confirmLabel, onCancel, onConfirm }: { title: string; message: string; stats: ReadonlyArray<[string, number]>; cancelLabel: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="yk-dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <div className="yk-modal">
        <h3>{title}</h3>
        <p>{message}</p>
        <dl>
          {stats.map(([name, value]) => (
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <div className="yk-actions">
          <GameButton onClick={onCancel}>{cancelLabel}</GameButton>
          <GameButton variant="danger" onClick={onConfirm}>{confirmLabel}</GameButton>
        </div>
      </div>
    </dialog>
  );
}
