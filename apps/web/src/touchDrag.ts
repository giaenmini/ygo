import { STARTER_CARDS, getRequiredTributes } from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';
import { formatCardEffect } from './cardText';
import {
  getCardArtSrc,
  getCardFrameKey,
  getCardFrameLabel,
  getCardLevelLabel,
  getCardStarCount,
} from './home/homeData';

const CARD = '.hand-tray [data-iid], .arena-main .board-slot [data-iid], .arena-main .emz-slot [data-iid]';
const INSPECT_CARD = `${CARD}, .arena-main .st-slot [data-iid]`;
const SLOT = '.board-slot, .emz-slot, .st-slot';
const HOLD_MS = 300;

type Drag = {
  el: HTMLElement;
  id: number;
  x: number;
  y: number;
  fromHand: boolean;
  ghost?: HTMLElement;
  line?: SVGSVGElement;
};

let drag: Drag | null = null;
let holdStart: { id: number; x: number; y: number } | null = null;
let holdTimer = 0;
let holdActive = false;
let swallowClickUntil = 0;
let installed = false;

function getDefFromElement(el: Element): CardDefinition | undefined {
  const name = el.querySelector('.card-name')?.textContent?.trim();
  if (!name) return undefined;
  return Object.values(STARTER_CARDS).find((d) => d.name === name);
}

function isOpponentMainSlot(el: Element): boolean {
  const slot = el.closest<HTMLElement>('.board-slot');
  if (!slot || slot.classList.contains('emz-slot')) return false;
  const slots = Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
    (s) => !s.classList.contains('emz-slot')
  );
  if (slots.length < 2) return false;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of slots) {
    const r = s.getBoundingClientRect();
    const cy = r.top + r.height / 2;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }
  const midY = (minY + maxY) / 2;
  const sr = slot.getBoundingClientRect();
  return sr.top + sr.height / 2 < midY;
}

function findButtonByLabel(label: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => !b.disabled && b.offsetParent !== null && b.textContent?.trim() === label
  );
}

function setMode(index: number) {
  const btn = document.querySelectorAll<HTMLButtonElement>('.pos-toggle .mini-btn')[index];
  if (btn && !btn.disabled) btn.click();
}

function select(el: HTMLElement) {
  if (!el.classList.contains('card-selected')) el.click();
}

function toast(text: string) {
  const t = document.createElement('div');
  t.className = 'drag-toast';
  t.textContent = text;
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), 1600);
}

function showDetail(el: Element): boolean {
  if (el.classList.contains('card-back')) return false;
  const def = getDefFromElement(el);
  if (!def) return false;

  document.querySelector('.card-detail.cd-overlay')?.remove();

  const add = <K extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement,
    tag: K,
    cls: string,
    text = ''
  ): HTMLElementTagNameMap[K] => {
    const node = parent.appendChild(document.createElement(tag));
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };

  const back = add(document.body, 'div', 'card-detail cd-overlay');
  const card = add(back, 'div', `cd-card frame-${getCardFrameKey(def)}`);

  const head = add(card, 'div', 'cd-head');
  add(head, 'h3', 'cd-name', def.name);
  add(head, 'span', 'cd-badge', getCardLevelLabel(def));

  const starCount = Math.min(getCardStarCount(def), 12);
  if (starCount > 0) {
    const stars = add(card, 'div', 'cd-stars');
    for (let i = 0; i < starCount; i += 1) {
      add(stars, 'span', 'cd-star');
    }
  }

  const artBox = add(card, 'div', 'cd-art');
  const img = add(artBox, 'img', '');
  const srcImg = el.querySelector('img');
  img.src = srcImg?.getAttribute('src') ? srcImg.src : getCardArtSrc(def.id);
  img.alt = def.name;
  img.draggable = false;

  const plate = add(card, 'div', 'cd-plate');
  add(plate, 'div', 'cd-type', getCardFrameLabel(def));
  add(plate, 'p', 'cd-desc', formatCardEffect(def));

  if (def.kind === 'MONSTER') {
    const rawAtk = el.querySelector('.stat-atk')?.textContent?.replace(/\D/g, '');
    const rawDef = el.querySelector('.stat-def')?.textContent?.replace(/\D/g, '');
    const stats = add(plate, 'div', 'cd-stats');
    const atkSpan = add(stats, 'span', '');
    atkSpan.textContent = `ATK ${rawAtk || def.attack}`;
    const defSpan = add(stats, 'span', '');
    defSpan.textContent = `DEF ${rawDef || def.defense}`;
  }

  add(card, 'div', 'cd-hint', 'Chạm hoặc ESC để đóng');
  back.addEventListener('click', () => back.remove());
  return true;
}

function releaseHoldSwallow() {
  if (!holdActive) return;
  holdActive = false;
  swallowClickUntil = performance.now() + 120;
}

function cancelAll() {
  window.clearTimeout(holdTimer);
  holdTimer = 0;
  holdStart = null;
  if (holdActive) {
    holdActive = false;
    swallowClickUntil = 0;
  }
  drag?.el.removeAttribute('data-dragging');
  drag?.ghost?.remove();
  drag?.line?.remove();
  drag = null;
}

function pickTributes(need: number, set: boolean, card: HTMLElement) {
  const candidateSlots = [
    ...Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
      (s) => !s.classList.contains('emz-slot') && !isOpponentMainSlot(s)
    ),
    ...Array.from(document.querySelectorAll<HTMLElement>('.arena-main .emz-slot')),
  ];
  const mineCards = candidateSlots
    .map((slot) => slot.querySelector<HTMLElement>('[data-iid]'))
    .filter((el): el is HTMLElement => Boolean(el) && !(el as HTMLButtonElement).disabled);

  if (mineCards.length < need) {
    toast(`Chưa đủ quái để hiến tế (${mineCards.length}/${need})`);
    if (set) setMode(0);
    return;
  }

  const chosen: HTMLElement[] = [];
  const add = (parent: Element, tag: string, cls: string, text = '') => {
    const node = parent.appendChild(document.createElement(tag));
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const back = add(document.body, 'div', 'card-detail');
  const box = add(back, 'div', 'card-detail-box tribute-box');
  const title = add(box, 'h3', 'tribute-title');
  const label = () => {
    title.textContent = `Chọn quái hiến tế: ${chosen.length}/${need}`;
  };
  const row = add(box, 'div', 'tribute-row');
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

  const summon = async () => {
    back.remove();
    for (const el of chosen) {
      el.click();
      await frame();
    }
    const empty = Array.from(document.querySelectorAll<HTMLElement>('.board-slot.slot-summon')).find(
      (s) => !s.querySelector('[data-iid]')
    );
    (empty ?? chosen[0]).click();
    await frame();
    if (set) setMode(0);
  };

  mineCards.forEach((el) => {
    const button = add(row, 'button', 'tribute-card') as HTMLButtonElement;
    button.type = 'button';
    const img = el.querySelector('img');
    if (img) (add(button, 'img', '') as HTMLImageElement).src = img.src;
    add(button, 'span', '', el.querySelector('.card-name')?.textContent ?? '');
    button.addEventListener('click', () => {
      const at = chosen.indexOf(el);
      if (at >= 0) chosen.splice(at, 1);
      else chosen.push(el);
      button.classList.toggle('is-picked', at < 0);
      label();
      if (chosen.length >= need) window.setTimeout(summon, 250);
    });
  });

  const cancel = add(box, 'button', 'tribute-cancel', 'Hủy') as HTMLButtonElement;
  cancel.type = 'button';
  cancel.addEventListener('click', () => {
    back.remove();
    card.click();
    if (set) setMode(0);
  });
  label();
}

function autoPlay(slot: HTMLElement | null | undefined, set: boolean, card: HTMLElement) {
  requestAnimationFrame(() => {
    const def = getDefFromElement(card);
    if (def?.kind === 'SPELL') {
      if (set) {
        toast('Lá Phép không úp được — kéo lên để kích hoạt');
        return;
      }
      const activateBtn = findButtonByLabel('Kích hoạt');
      if (activateBtn) {
        activateBtn.click();
      } else {
        toast('Chưa đủ điều kiện kích hoạt lá Phép này');
      }
      return;
    }
    if (def?.kind === 'TRAP') {
      const setBtn = findButtonByLabel('Úp bài');
      if (setBtn) {
        setBtn.click();
      } else {
        toast('Không còn ô trống để úp Bẫy');
      }
      return;
    }
    const need = def?.kind === 'MONSTER' ? getRequiredTributes(def.level) : 0;
    if (need > 0) {
      pickTributes(need, set, card);
      return;
    }
    const target =
      slot && !slot.querySelector('[data-iid]')
        ? slot
        : Array.from(document.querySelectorAll<HTMLElement>('.board-slot.slot-summon')).find(
            (s) => !s.querySelector('[data-iid]')
          );
    if (!target) {
      toast('Chọn tiếp trên sân (hiến tế hoặc mục tiêu)');
      return;
    }
    target.click();
    if (set) requestAnimationFrame(() => setMode(0));
  });
}

function makeArrow(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'drag-arrow');
  svg.appendChild(document.createElementNS(ns, 'line'));
  svg.appendChild(document.createElementNS(ns, 'circle')).setAttribute('r', '14');
  document.body.appendChild(svg);
  return svg;
}

export function installTouchDrag() {
  if (installed) return;
  installed = true;

  document.addEventListener('pointerdown', (e) => {
    cancelAll();
    if (!(e.target instanceof Element)) return;
    const inspectEl = e.target.closest<HTMLElement>(INSPECT_CARD);
    if (!inspectEl) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    holdStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      holdStart = null;
      drag?.ghost?.remove();
      drag?.line?.remove();
      drag = null;
      if (showDetail(inspectEl)) {
        holdActive = true;
        swallowClickUntil = performance.now() + 10000;
      }
    }, HOLD_MS);

    const dragEl = e.target.closest<HTMLElement>(CARD);
    if (!dragEl) return;
    const fromHand = Boolean(dragEl.closest('.hand-tray'));
    if (!fromHand && isOpponentMainSlot(dragEl)) return;
    drag = { el: dragEl, id: e.pointerId, x: e.clientX, y: e.clientY, fromHand };
  });

  document.addEventListener('pointermove', (e) => {
    if (holdStart && e.pointerId === holdStart.id) {
      if (Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) >= 14) {
        window.clearTimeout(holdTimer);
        holdTimer = 0;
        holdStart = null;
      }
    }

    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;

    if (!drag.ghost && !drag.line) {
      if (Math.hypot(dx, dy) < 14) return;
      window.clearTimeout(holdTimer);
      holdTimer = 0;
      holdStart = null;
      if ((drag.el as HTMLButtonElement).disabled) return;
      swallowClickUntil = performance.now() + 600;
      if (dy > Math.abs(dx)) {
        const el = drag.el;
        const fromHand = drag.fromHand;
        cancelAll();
        swallowClickUntil = performance.now() + 600;
        if (fromHand) {
          const def = getDefFromElement(el);
          if (def?.kind === 'SPELL') {
            toast('Lá Phép không úp được — kéo lên để kích hoạt');
            return;
          }
          if (def?.kind === 'TRAP') {
            requestAnimationFrame(() => {
              select(el);
              autoPlay(null, true, el);
            });
            return;
          }
          setMode(1);
          requestAnimationFrame(() => {
            select(el);
            autoPlay(null, true, el);
          });
        } else if (el.closest('.arena-main')) {
          select(el);
          requestAnimationFrame(() => {
            const btn = findButtonByLabel('Sang DEF');
            btn?.click();
            toast(
              btn
                ? 'Đã chuyển sang thế thủ'
                : 'Lá này chưa đổi thế được lúc này'
            );
          });
        }
        return;
      }
      if (drag.fromHand) setMode(0);
      select(drag.el);
      if (drag.fromHand) {
        const ghost = drag.el.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('data-iid');
        ghost.classList.add('drag-ghost');
        ghost.style.width = `${drag.el.offsetWidth}px`;
        ghost.style.height = `${drag.el.offsetHeight}px`;
        document.body.appendChild(ghost);
        drag.ghost = ghost;
        drag.el.setAttribute('data-dragging', '');
      } else {
        drag.line = makeArrow();
      }
    }

    if (drag.ghost) {
      drag.ghost.style.left = `${e.clientX}px`;
      drag.ghost.style.top = `${e.clientY}px`;
    }
    if (drag.line) {
      const r = drag.el.getBoundingClientRect();
      const line = drag.line.children[0];
      const dot = drag.line.children[1];
      line.setAttribute('x1', `${r.x + r.width / 2}`);
      line.setAttribute('y1', `${r.y + r.height / 2}`);
      line.setAttribute('x2', `${e.clientX}`);
      line.setAttribute('y2', `${e.clientY}`);
      dot.setAttribute('cx', `${e.clientX}`);
      dot.setAttribute('cy', `${e.clientY}`);
    }
  });

  document.addEventListener('pointerup', (e) => {
    if (holdActive) {
      releaseHoldSwallow();
      return;
    }
    if (!drag || e.pointerId !== drag.id) {
      if (holdStart && e.pointerId === holdStart.id) {
        window.clearTimeout(holdTimer);
        holdTimer = 0;
        holdStart = null;
      }
      return;
    }
    const dragged = Boolean(drag.ghost || drag.line);
    const source = drag.el;
    cancelAll();
    if (!dragged) return;

    swallowClickUntil = performance.now() + 400;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (source.closest('.hand-tray')) {
      if (!hit?.closest('.hand-tray')) {
        const dropSlot = hit?.closest<HTMLElement>('.board-slot.slot-summon');
        const validEmpty = dropSlot && !dropSlot.querySelector('[data-iid]') ? dropSlot : null;
        autoPlay(validEmpty, false, source);
      }
      return;
    }
    const slot = hit?.closest<HTMLElement>(SLOT);
    if (!hit || !slot || slot.contains(source)) return;
    (hit.closest<HTMLElement>('button') ?? slot).click();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelector('.card-detail.cd-overlay')?.remove();
    }
  });

  document.addEventListener('pointercancel', cancelAll);
  window.addEventListener('blur', cancelAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAll();
  });
  document.addEventListener('dragstart', (e) => e.preventDefault());

  document.addEventListener(
    'click',
    (e) => {
      if (e.isTrusted && performance.now() < swallowClickUntil) {
        swallowClickUntil = 0;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true
  );
}
