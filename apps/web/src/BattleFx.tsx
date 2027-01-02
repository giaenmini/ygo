// Hiệu ứng trận đấu: chỉ đọc dữ liệu người chơi vốn đã thấy trên màn hình.
import { shakeField } from './vfx/shakeField';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { kick } from './vfx/punch';
import type { PlayerSnapshot } from '@card-game/game-core';
import { useGameStore } from './store';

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
  el.style.left = `${Math.min(Math.max(x, 140), window.innerWidth - 140)}px`;
  el.style.top = `${y < window.innerHeight / 2 ? y + 70 : y - 70}px`;
  el.textContent = text;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

export function BattleFx({ snapshot }: { snapshot: PlayerSnapshot }) {
  const rects = useRef<Map<string, DOMRect> | null>(null);
  const hp = useRef({ self: snapshot.self.hp, opponent: snapshot.opponent.hp });

  useLayoutEffect(() => {
    const els = new Map<string, HTMLElement>();
    document
      .querySelectorAll<HTMLElement>('.board-slot [data-iid], .emz-slot [data-iid]')
      .forEach((el) => els.set(el.dataset.iid ?? '', el));
    const prev = rects.current;
    const next = new Map<string, DOMRect>();
    els.forEach((el, id) => next.set(id, el.getBoundingClientRect()));
    rects.current = next;

    const lost = {
      self: hp.current.self - snapshot.self.hp,
      opponent: hp.current.opponent - snapshot.opponent.hp,
    };
    hp.current = { self: snapshot.self.hp, opponent: snapshot.opponent.hp };
    if (!prev || reduced()) return;

    // Mất hoặc hồi LP
    const bars = document.querySelectorAll<HTMLElement>('.stat-lp');
    ([['opponent', bars[0]], ['self', bars[1]]] as const).forEach(([side, bar]) => {
      const d = lost[side];
      if (!d || !bar) return;
      const r = bar.getBoundingClientRect();
      spawn(d > 0 ? 'fx-num' : 'fx-num fx-heal', r.x + r.width / 2, r.y + r.height / 2, d > 0 ? `-${d}` : `+${-d}`);
      if (d > 0) {
        kick(bar);
        if (!window.matchMedia('(pointer: coarse), (max-height: 520px)').matches) {
          shakeField(
            [0, -10, 9, -6, 4, 0].map((x) => [x, 0] as const),
            { duration: 380 }
          );
        }
      }
    });
  }, [snapshot]);

  const openingDrawDone = useGameStore((s) => s.openingDrawDone);
  const mine = snapshot.activePlayerId === snapshot.self.id;
  return snapshot.winnerId || !openingDrawDone ? null : (
    <div key={snapshot.turnNumber} className={`turn-banner ${mine ? '' : 'turn-banner-opp'}`} aria-hidden="true">
      <span className="tb-plate">
        <span className="tb-turn">LƯỢT {snapshot.turnNumber}</span>
        <span className="tb-title">{mine ? 'Lượt của bạn' : 'Lượt đối thủ'}</span>
      </span>
    </div>
  );
}
