import type { CSSProperties } from 'react';

interface OriginSnapshot {
  x: number;
  y: number;
  ts: number;
}

let lastOrigin: OriginSnapshot | null = null;
let installed = false;

const MAX_AGE_MS = 750;

function recordElement(el: Element | null) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  lastOrigin = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    ts: performance.now(),
  };
}

export function installModalOriginTracker(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  const onInteract = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    const trigger = target.closest('button, a, [role="button"], [role="option"]');
    if (!trigger) return;
    recordElement(trigger);
  };

  document.addEventListener('pointerdown', onInteract, true);
  document.addEventListener('click', onInteract, true);
}

export function getModalOriginStyle(maxShiftX = 240, maxShiftY = 170): CSSProperties {
  if (typeof window === 'undefined') {
    return {} as CSSProperties;
  }

  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  const cx = vw / 2;
  const cy = vh / 2;

  if (!lastOrigin || performance.now() - lastOrigin.ts > MAX_AGE_MS) {
    return {
      '--mm-dx': '0px',
      '--mm-dy': '18px',
      '--mm-rx': '5.5deg',
      '--mm-ry': '0deg',
      '--mm-ox': '50%',
      '--mm-oy': '50%',
    } as CSSProperties;
  }

  const limX = vw < 760 ? Math.min(maxShiftX, 110) : maxShiftX;
  const limY = vh < 560 ? Math.min(maxShiftY, 72) : maxShiftY;

  const rawDx = lastOrigin.x - cx;
  const rawDy = lastOrigin.y - cy;
  const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));

  const dx = clamp(rawDx * 0.4, limX);
  const dy = clamp(rawDy * 0.4, limY);
  const rx = clamp(-(rawDy / Math.max(1, cy)) * 6.5, 6.5);
  const ry = clamp((rawDx / Math.max(1, cx)) * 5.5, 5.5);
  const ox = Math.max(8, Math.min(92, (lastOrigin.x / vw) * 100));
  const oy = Math.max(8, Math.min(92, (lastOrigin.y / vh) * 100));

  return {
    '--mm-dx': `${Math.round(dx)}px`,
    '--mm-dy': `${Math.round(dy)}px`,
    '--mm-rx': `${rx.toFixed(2)}deg`,
    '--mm-ry': `${ry.toFixed(2)}deg`,
    '--mm-ox': `${ox.toFixed(1)}%`,
    '--mm-oy': `${oy.toFixed(1)}%`,
  } as CSSProperties;
}
