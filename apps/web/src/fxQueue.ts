import { STARTER_CARDS } from '@card-game/game-core';
import type { GameEvent } from '@card-game/game-core';
import { formatCardEffect } from './cardText';
import { getCardArtSrc } from './home/homeData';

type Face = { name: string; img?: string };
type Item = {
  title: string;
  note?: string;
  pendingCauseId?: string;
  cards: Face[];
  tone: string;
};

let queue: Item[] = [];
let busy = false;
let runEpoch = 0;
let nextTimer = 0;
let rafId = 0;
const hideTimers = new Set<number>();

const domFace = (el: Element | null | undefined): Face | null => {
  const name = el?.querySelector('.card-name')?.textContent?.trim();
  const img = el?.querySelector('img');
  return name ? { name, img: img ? img.src : undefined } : null;
};

const byId = (id: string) =>
  domFace(document.querySelector('.arena-main [data-iid="' + CSS.escape(id) + '"]'));

const byDef = (id: string): Face => ({
  name: STARTER_CARDS[id]?.name ?? id,
  img: getCardArtSrc(id),
});

export function clearFx() {
  runEpoch += 1;
  queue = [];
  busy = false;
  window.clearTimeout(nextTimer);
  nextTimer = 0;
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  hideTimers.forEach((timerId) => window.clearTimeout(timerId));
  hideTimers.clear();
  document.querySelectorAll('.fxq').forEach((el) => el.remove());
}

export function pushFx(events: GameEvent[], myId: string) {
  let cause = '';
  let causeInstanceId = '';
  let dead: Face[] = [];
  let battle = false;
  const who = (id: string) => (id === myId ? 'Bạn' : 'Đối thủ');

  const flush = () => {
    if (!dead.length) return;
    queue.push({
      title: 'Bị phá hủy',
      note: cause ? 'Do: ' + cause : undefined,
      pendingCauseId: cause ? undefined : causeInstanceId || undefined,
      cards: dead,
      tone: 'dead',
    });
    dead = [];
  };

  for (const ev of events) {
    if (ev.type === 'CARD_DESTROYED') {
      const face = byId(ev.instanceId);
      if (face && !battle) dead.push(face);
      continue;
    }
    flush();
    if (ev.type === 'SPELL_CAST' || ev.type === 'TRAP_TRIGGERED' || ev.type === 'EFFECT_ACTIVATED') {
      battle = false;
      const card = byDef(ev.definitionId);
      const def = STARTER_CARDS[ev.definitionId];
      const label =
        ev.type === 'SPELL_CAST'
          ? 'dùng phép'
          : ev.type === 'TRAP_TRIGGERED'
            ? 'kích hoạt bẫy'
            : 'kích hoạt hiệu ứng';
      cause = card.name;
      causeInstanceId = '';
      queue.push({
        title: who(ev.playerId) + ' ' + label,
        note: def && formatCardEffect(def),
        cards: [card],
        tone: ev.type === 'TRAP_TRIGGERED' ? 'trap' : 'spell',
      });
    } else if (ev.type === 'ATTACK_DECLARED') {
      battle = true;
      cause = '';
      causeInstanceId = '';
    } else if (ev.type === 'MONSTER_SUMMONED' && !ev.faceDown) {
      const maybeDefId = (ev as unknown as { definitionId?: unknown }).definitionId;
      if (typeof maybeDefId === 'string' && maybeDefId.length > 0) {
        cause = byDef(maybeDefId).name;
        causeInstanceId = '';
      } else {
        cause = '';
        causeInstanceId = ev.instanceId;
      }
    }
  }

  flush();
  if (!busy) next();
}

function showItem(item: Item, epoch: number) {
  if (epoch !== runEpoch) return;
  let note = item.note;
  if (!note && item.pendingCauseId) {
    const resolved = byId(item.pendingCauseId)?.name;
    if (resolved) note = 'Do: ' + resolved;
  }
  const add = (parent: Element, cls: string, text = '', tag = 'div') => {
    const node = parent.appendChild(document.createElement(tag));
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const back = add(document.body, 'fxq fxq-' + item.tone);
  add(back, 'fxq-title', item.title);
  const row = add(back, 'fxq-row');
  item.cards.forEach((c) => {
    const box = add(row, 'fxq-card');
    if (c.img) (add(box, '', '', 'img') as HTMLImageElement).src = c.img;
    add(box, 'fxq-name', c.name);
  });
  if (note) add(back, 'fxq-note', note);
  const hideTimer = window.setTimeout(() => {
    hideTimers.delete(hideTimer);
    back.remove();
  }, 1800);
  hideTimers.add(hideTimer);
  nextTimer = window.setTimeout(() => {
    nextTimer = 0;
    next();
  }, 500);
}

function next() {
  const item = queue.shift();
  busy = Boolean(item);
  if (!item) return;
  const epoch = runEpoch;
  if (!item.note && item.pendingCauseId) {
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      showItem(item, epoch);
    });
    return;
  }
  showItem(item, epoch);
}
