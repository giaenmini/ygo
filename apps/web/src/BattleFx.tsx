// Hiệu ứng trận đấu: chỉ đọc dữ liệu người chơi vốn đã thấy trên màn hình.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isHiddenCard } from '@card-game/game-core';
import type { CardInstance, PlayerSnapshot } from '@card-game/game-core';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function LpValue({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    const t0 = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = reduced() ? 1 : Math.min(1, (now - t0) / 700);
      from.current = Math.round(start + (value - start) * (1 - (1 - k) ** 3));
      setShown(from.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>LP {Math.max(0, shown)}</>;
}

function spawn(cls: string, x: number, y: number, text = '') {
  const el = document.createElement('div');
  el.className = `fx ${cls}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.textContent = text;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

export function BattleFx({ snapshot }: { snapshot: PlayerSnapshot }) {
  const rects = useRef<Map<string, DOMRect> | null>(null);
  const hp = useRef({ self: snapshot.self.hp, opponent: snapshot.opponent.hp });
  const attacked = useRef(new Set<string>());

  useLayoutEffect(() => {
    const els = new Map<string, HTMLElement>();
    document
      .querySelectorAll<HTMLElement>('.board-slot [data-iid], .emz-slot [data-iid]')
      .forEach((el) => els.set(el.dataset.iid ?? '', el));
    const prev = rects.current;
    const next = new Map<string, DOMRect>();
    els.forEach((el, id) => next.set(id, el.getBoundingClientRect()));
    rects.current = next;

    const cards = [...snapshot.self.board, ...snapshot.opponent.board, ...snapshot.emz].filter(
      (c): c is CardInstance => c !== null && !isHiddenCard(c)
    );
    const nowAttacked = new Set(cards.filter((c) => c.hasAttacked).map((c) => c.instanceId));
    const newAttackers = [...nowAttacked].filter((id) => !attacked.current.has(id));
    attacked.current = nowAttacked;

    const lost = {
      self: hp.current.self - snapshot.self.hp,
      opponent: hp.current.opponent - snapshot.opponent.hp,
    };
    hp.current = { self: snapshot.self.hp, opponent: snapshot.opponent.hp };
    if (!prev || reduced()) return;

    // Triệu hồi: vòng sáng theo loại quái
    next.forEach((r, id) => {
      if (prev.has(id)) return;
      const c = els.get(id)?.className ?? '';
      const kind = c.includes('card-fusion') ? 'fusion' : c.includes('card-synchro') ? 'synchro' : c.includes('card-xyz') ? 'xyz' : 'normal';
      spawn(`fx-ring fx-${kind}`, r.x + r.width / 2, r.y + r.height / 2);
      if (kind !== 'normal') spawn(`fx-flash fx-${kind}`, 0, 0);
    });
    // Rời sân: vỡ tại vị trí cũ
    prev.forEach((r, id) => {
      if (!next.has(id)) spawn('fx-break', r.x + r.width / 2, r.y + r.height / 2);
    });
    // Tấn công: lao về phía đối diện
    for (const id of newAttackers) {
      const el = els.get(id);
      const r = next.get(id);
      if (!el || !r) continue;
      const dy = r.y > window.innerHeight / 2 ? -70 : 70;
      el.animate(
        [{ transform: 'none' }, { transform: `translateY(${-dy / 5}px) scale(1.05)` }, { transform: `translateY(${dy}px) scale(1.15)` }, { transform: 'none' }],
        { duration: 520, easing: 'ease-in-out' }
      );
    }
    // Mất hoặc hồi LP
    const bars = document.querySelectorAll<HTMLElement>('.stat-lp');
    ([['opponent', bars[0]], ['self', bars[1]]] as const).forEach(([side, bar]) => {
      const d = lost[side];
      if (!d || !bar) return;
      const r = bar.getBoundingClientRect();
      spawn(d > 0 ? 'fx-num' : 'fx-num fx-heal', r.x + r.width / 2, r.y + r.height / 2, d > 0 ? `-${d}` : `+${-d}`);
      if (d > 0) {
        document.querySelector('.arena-main')?.animate(
          [0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 380 }
        );
      }
    });
  }, [snapshot]);

  const mine = snapshot.activePlayerId === snapshot.self.id;
  return snapshot.winnerId ? null : (
    <div key={snapshot.turnNumber} className={`turn-banner ${mine ? '' : 'turn-banner-opp'}`} aria-hidden="true">
      {mine ? 'Lượt của bạn' : 'Lượt đối thủ'}
    </div>
  );
}
