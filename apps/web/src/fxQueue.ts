import { STARTER_CARDS } from '@card-game/game-core';
import type { GameEvent } from '@card-game/game-core';
import { getCardArtSrc } from './home/homeData';

const STEP_MS = 700;
const HOLD_MS = 500;
const timers = new Set<number>();

export function clearFx() {
  timers.forEach((id) => window.clearTimeout(id));
  timers.clear();
  document.querySelectorAll('.cast').forEach((el) => el.remove());
}

const later = (fn: () => void, ms: number) => {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
};

type Cast = Extract<GameEvent, { type: 'SPELL_CAST' | 'TRAP_TRIGGERED' | 'EFFECT_ACTIVATED' }>;

const isCast = (ev: GameEvent): ev is Cast =>
  ev.type === 'SPELL_CAST' || ev.type === 'TRAP_TRIGGERED' || ev.type === 'EFFECT_ACTIVATED';

function emzCenter() {
  const slots = [...document.querySelectorAll('.arena-main .emz-slot')].map((el) => el.getBoundingClientRect());
  const boxes = slots.length ? slots : [document.querySelector('.arena-main')?.getBoundingClientRect()];
  const points = boxes.map((r) =>
    r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  );
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  };
}

function show(ev: Cast, mine: boolean) {
  const def = STARTER_CARDS[ev.definitionId];
  const tone = ev.type === 'TRAP_TRIGGERED' ? 'trap' : ev.type === 'SPELL_CAST' ? 'spell' : 'monster';
  const center = emzCenter();
  document.querySelectorAll('.cast').forEach((el) => el.remove());
  const box = document.body.appendChild(document.createElement('div'));
  box.className = 'cast cast-' + tone;
  box.style.left = center.x + 'px';
  box.style.top = center.y + 'px';
  const img = box.appendChild(document.createElement('img'));
  img.src = getCardArtSrc(ev.definitionId);
  const name = box.appendChild(document.createElement('span'));
  name.textContent = (mine ? 'Bạn' : 'Đối thủ') + ' · ' + (def?.name ?? ev.definitionId);
  later(() => box.remove(), 1150);
}

export function castFx(events: GameEvent[], myId: string, delay: number): number {
  const casts = events
    .filter(isCast)
    .filter((ev, i, all) => all.findIndex((o) => o.playerId === ev.playerId && o.definitionId === ev.definitionId) === i)
    .slice(0, 3);
  if (!casts.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  casts.forEach((ev, i) => {
    later(() => show(ev, ev.playerId === myId), delay + i * STEP_MS);
  });
  const impact = events.some((ev) => ev.type === 'CARD_DESTROYED' || ev.type === 'DAMAGE_DEALT');
  return impact ? HOLD_MS + (casts.length - 1) * STEP_MS : 0;
}
