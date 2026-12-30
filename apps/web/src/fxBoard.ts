import { clearFx } from './fxQueue';

const BOARD = '.arena-main .board-slot [data-iid], .arena-main .emz-slot [data-iid]';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
type Seen = { rect: DOMRect; atk: number; def: number };

let board: Map<string, Seen> | null = null;
let hand = new Set<string>();
let installed = false;

const num = (el: Element, sel: string) =>
  Number(el.querySelector(sel)?.textContent?.replace(/\D/g, '') || 0);
const mid = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

function piece(cls: string, x: number, y: number, frames: Keyframe[], ms: number, text = '') {
  const el = document.body.appendChild(document.createElement('div'));
  el.className = 'bx ' + cls;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.textContent = text;
  el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  window.setTimeout(() => el.remove(), ms);
  return el;
}

function burst(r: DOMRect, color: string, count: number, reach: number) {
  const { x, y } = mid(r);
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random();
    const d = reach * (0.5 + Math.random());
    piece(
      'bx-spark',
      x,
      y,
      [
        { transform: 'translate(-50%,-50%) scale(1.4)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(0)`, opacity: 0 },
      ],
      500 + Math.random() * 400
    ).style.background = color;
  }
}

function summon(el: HTMLElement, r: DOMRect, atk: number) {
  const color = el.className.includes('fusion')
    ? '#b98cf0'
    : el.className.includes('synchro')
      ? '#f4f7ff'
      : el.className.includes('xyz')
        ? '#ffd45c'
        : '#e4a23c';
  const big = atk >= 2400;
  const from = r.y > window.innerHeight / 2 ? 120 : -120;
  el.animate(
    [
      { transform: `translateY(${from}px) scale(2.1) rotate(-7deg)`, opacity: 0 },
      { transform: 'translateY(-14px) scale(1.3)', opacity: 1, offset: 0.6 },
      { transform: 'none' },
    ],
    { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)' }
  );
  window.setTimeout(() => {
    if (!document.querySelector('.arena-main')) return;
    const { x, y } = mid(r);
    piece(
      'bx-pillar',
      x,
      r.bottom,
      [
        { transform: 'translate(-50%,-100%) scaleX(.2)', opacity: 0.95 },
        { transform: 'translate(-50%,-100%) scaleX(1.3)', opacity: 0 },
      ],
      700
    ).style.setProperty('--c', color);
    for (let i = 0; i < (big ? 3 : 1); i += 1) {
      piece(
        'bx-wave',
        x,
        y,
        [
          { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
          { transform: `translate(-50%,-50%) scale(${2 + i})`, opacity: 0 },
        ],
        600 + i * 180
      ).style.borderColor = color;
    }
    burst(r, color, big ? 34 : 16, big ? 220 : 120);
    if (big) {
      document
        .querySelector('.arena-main')
        ?.animate([0, -12, 10, -7, 4, 0].map((v) => ({ transform: `translateY(${v}px)` })), {
          duration: 420,
        });
    }
  }, 300);
}

function change(r: DOMRect, label: string, delta: number, row: number) {
  const { x, y } = mid(r);
  piece(
    delta > 0 ? 'bx-stat bx-up' : 'bx-stat',
    x,
    y + row * 30,
    [
      { transform: 'translate(-50%,-50%) scale(2)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%,-140%)', opacity: 0 },
    ],
    1400,
    `${label} ${delta > 0 ? '+' : ''}${delta}`
  );
}

function findPlayerDeckPile(): Element | undefined {
  const piles = Array.from(document.querySelectorAll('.pile-box')).filter((pile) => {
    const label = (pile.querySelector('.pile-label')?.textContent ?? pile.textContent ?? '')
      .trim()
      .toUpperCase();
    return label.includes('DECK') && !label.includes('EXTRA');
  });
  if (piles.length === 0) return undefined;
  return piles.reduce((best, cur) =>
    cur.getBoundingClientRect().top >= best.getBoundingClientRect().top ? cur : best
  );
}

function draw(el: HTMLElement, order: number) {
  const deck = findPlayerDeckPile();
  if (!deck) return;
  const to = el.getBoundingClientRect();
  const from = deck.getBoundingClientRect();
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('data-iid');
  ghost.classList.add('bx-draw');
  Object.assign(ghost.style, {
    left: to.x + 'px',
    top: to.y + 'px',
    width: to.width + 'px',
    height: to.height + 'px',
  });
  document.body.appendChild(ghost);
  const timing = { duration: 520, delay: order * 110, easing: 'cubic-bezier(.2,.8,.2,1)' };
  el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: timing.duration + timing.delay });
  const anim = ghost.animate(
    [
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) rotateY(180deg) scale(.5)` },
      { transform: 'translateY(-60px) rotateY(0deg) scale(1.2)', offset: 0.7 },
      { transform: 'none' },
    ],
    { ...timing, fill: 'both' }
  );
  const cleanupTimer = window.setTimeout(() => ghost.remove(), timing.duration + timing.delay + 120);
  anim.onfinish = () => {
    window.clearTimeout(cleanupTimer);
    ghost.remove();
  };
}

function scan() {
  if (!document.querySelector('.arena-main')) {
    if (board !== null || hand.size > 0) {
      board = null;
      hand = new Set();
      clearFx();
    }
    return;
  }
  const isInitial = board === null;
  const next = new Map<string, Seen>();
  const fresh: HTMLElement[] = [];

  document.querySelectorAll<HTMLElement>(BOARD).forEach((el) => {
    const id = el.dataset.iid!;
    const now = {
      rect: el.getBoundingClientRect(),
      atk: num(el, '.stat-atk'),
      def: num(el, '.stat-def'),
    };
    next.set(id, now);
    if (isInitial || calm()) return;
    const old = board?.get(id);
    if (!old) {
      summon(el, now.rect, now.atk);
    } else {
      if (old.atk && now.atk && old.atk !== now.atk) change(now.rect, 'ATK', now.atk - old.atk, 0);
      if (old.def && now.def && old.def !== now.def) change(now.rect, 'DEF', now.def - old.def, 1);
    }
  });

  if (!isInitial && !calm()) {
    board?.forEach((v, id) => {
      if (!next.has(id)) burst(v.rect, '#e4572e', 26, 170);
    });
  }

  const ids = new Set<string>();
  document.querySelectorAll<HTMLElement>('.hand-tray [data-iid]').forEach((el) => {
    const id = el.dataset.iid!;
    ids.add(id);
    if (!isInitial && !hand.has(id)) fresh.push(el);
  });

  if (!isInitial && !calm()) fresh.forEach(draw);
  hand = ids;
  board = next;
}

export function installBoardFx() {
  if (installed) return;
  installed = true;
  let queued = false;
  const root = document.getElementById('root') ?? document.body;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
