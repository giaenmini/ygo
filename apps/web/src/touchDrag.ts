import { STARTER_CARDS, getRequiredTributes } from '@card-game/game-core';
import { createCardBadgeElement, getCardAttributeLabel } from './components/cardAttribute';
import type { CardDefinition } from '@card-game/game-core';
import { formatCardEffect } from './cardText';
import {
  getCardArtSrc,
  getCardFrameKey,
  getCardFrameLabel,
  getCardLevelLabel,
  getCardStarCount,
} from './home/homeData';
import { playSfx, unlockSfx } from './vfx/sfx';

const CARD = '.hand-tray [data-iid], .arena-main .board-slot [data-iid], .arena-main .emz-slot [data-iid]';
const INSPECT_CARD = `${CARD}, .arena-main .st-slot [data-iid]`;
const HOLD_MS = 300;

export type DirectCardAction =
  | { type: 'ATTACK_TARGET'; attackerId: string; targetId?: string; targetSlot?: number }
  | { type: 'ATTACK_DIRECT'; attackerId: string }
  | { type: 'CHANGE_POS'; instanceId: string; desired?: 'ATK' | 'DEF' };

type Drag = {
  el: HTMLElement;
  id: number;
  x: number;
  y: number;
  fromHand: boolean;
  spellSide?: 'SELF' | 'OPP';
  ghost?: HTMLElement;
  line?: SVGSVGElement;
  horizon?: HTMLElement;
  hoveredTarget?: HTMLElement | null;
};

let drag: Drag | null = null;
let holdStart: { id: number; x: number; y: number } | null = null;
let holdTimer = 0;
let holdActive = false;
let swallowClickUntil = 0;
let installed = false;

function dispatchCardAction(detail: DirectCardAction) {
  window.dispatchEvent(new CustomEvent<DirectCardAction>('ygo:card-action', { detail }));
}

function getDefFromElement(el: Element): CardDefinition | undefined {
  const name = el.querySelector('.card-name')?.textContent?.trim();
  if (!name) return undefined;
  return Object.values(STARTER_CARDS).find((d) => d.name === name);
}

function getFieldMidY(): number | null {
  const slots = Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
    (s) => !s.classList.contains('emz-slot')
  );
  if (slots.length < 2) return null;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of slots) {
    const r = s.getBoundingClientRect();
    const cy = r.top + r.height / 2;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }
  return (minY + maxY) / 2;
}

function isOpponentMainSlot(el: Element): boolean {
  const slot = el.closest<HTMLElement>('.board-slot');
  if (!slot || slot.classList.contains('emz-slot')) return false;
  const midY = getFieldMidY();
  if (midY === null) return false;
  const sr = slot.getBoundingClientRect();
  return sr.top + sr.height / 2 < midY;
}

function isOpponentMonsterElement(el: Element): boolean {
  if (el.getAttribute('data-owner') === 'opp') return true;
  if (el.getAttribute('data-owner') === 'self') return false;
  if (el.closest('.emz-slot')) return false;
  return isOpponentMainSlot(el);
}

function findOpponentMonsterUnder(el: Element | null): HTMLElement | null {
  if (!el) return null;
  const card = el.closest<HTMLElement>('[data-iid], .hidden-card-tile');
  if (!card || !card.closest('.board-slot, .emz-slot')) return null;
  return isOpponentMonsterElement(card) ? card : null;
}

function hasOpponentMonster(): boolean {
  const emzOpp = document.querySelector('.arena-main .emz-slot [data-owner="opp"]');
  if (emzOpp) return true;
  const slots = Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
    (s) => !s.classList.contains('emz-slot')
  );
  for (const s of slots) {
    if (!isOpponentMainSlot(s)) continue;
    if (s.querySelector('[data-iid], .hidden-card-tile')) return true;
  }
  return false;
}

function resolveTargetSlot(cardEl: HTMLElement): number | undefined {
  const raw = cardEl.getAttribute('data-slot-index');
  if (raw !== null && /^\d+$/.test(raw)) return Number(raw);
  const slot = cardEl.closest<HTMLElement>('.board-slot');
  if (!slot || slot.classList.contains('emz-slot')) return undefined;
  const oppSlots = Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
    (s) => !s.classList.contains('emz-slot') && isOpponentMainSlot(s)
  );
  const idx = oppSlots.indexOf(slot);
  return idx >= 0 ? idx : undefined;
}

function findButtonByLabel(label: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => !b.disabled && b.offsetParent !== null && b.textContent?.trim() === label
  );
}

function select(el: HTMLElement) {
  if (!el.classList.contains('card-selected')) el.click();
}

function toast(text: string) {
  document.querySelectorAll('.drag-toast').forEach((n) => n.remove());
  const t = document.createElement('div');
  t.className = 'drag-toast';
  t.textContent = text;
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), 1700);
}

function toastAttackLock(reason: string | undefined) {
  if (reason === 'NOT_TURN') toast('Chưa đến lượt của bạn');
  else if (reason === 'TURN1') toast('Lượt đầu tiên không được tấn công');
  else if (reason === 'MAIN2') toast('Đã ở Main Phase 2 — không thể tấn công tiếp');
  else if (reason === 'ATTACKED') toast('Quái này đã tấn công trong lượt');
  else if (reason === 'DEF') toast('Quái đang ở thế DEF — kéo lên hoặc nhấp đúp để sang ATK');
  else toast('Quái này chưa thể tấn công lúc này');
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

  const artBox = add(card, 'div', 'cd-art');
  const img = add(artBox, 'img', '');
  const srcImg = el.querySelector('img');
  img.src = srcImg?.getAttribute('src') ? srcImg.src : getCardArtSrc(def.id);
  img.alt = def.name;
  img.draggable = false;

  const panel = add(card, 'div', 'cd-panel');
  const head = add(panel, 'div', 'cd-head');
  add(head, 'h3', 'cd-name', def.name);
  const close = add(head, 'button', 'cd-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Đóng');

  const meta = add(panel, 'div', 'cd-meta');
  const attrBadge = createCardBadgeElement(def, 'md');
  if (attrBadge) meta.appendChild(attrBadge);
  add(meta, 'span', 'cd-badge', getCardLevelLabel(def));
  const attrLabel = def.kind === 'MONSTER' ? getCardAttributeLabel(def.attribute) : null;
  add(meta, 'span', 'cd-type', attrLabel ? `${getCardFrameLabel(def)} · ${attrLabel}` : getCardFrameLabel(def));

  const starCount = Math.min(getCardStarCount(def), 12);
  if (starCount > 0) {
    const stars = add(panel, 'div', 'cd-stars');
    for (let i = 0; i < starCount; i += 1) {
      add(stars, 'span', 'cd-star');
    }
  }

  add(add(panel, 'div', 'cd-plate'), 'p', 'cd-desc', formatCardEffect(def));

  if (def.kind === 'MONSTER') {
    const stats = add(panel, 'div', 'cd-stats');
    for (const [label, selector, base] of [
      ['ATK', '.stat-atk', def.attack],
      ['DEF', '.stat-def', def.defense],
    ] as const) {
      const box = add(stats, 'div', 'cd-stat');
      add(box, 'small', '', label);
      add(box, 'strong', '', el.querySelector(selector)?.textContent?.replace(/\D/g, '') || String(base ?? 0));
    }
  }

  back.addEventListener('click', (ev) => {
    if (ev.target === back || ev.target === close) back.remove();
  });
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
  drag?.hoveredTarget?.classList.remove('is-attack-hover');
  drag?.el.removeAttribute('data-dragging');
  drag?.ghost?.remove();
  drag?.line?.remove();
  drag?.horizon?.remove();
  drag = null;
}

function pickTributes(need: number, card: HTMLElement) {
  const mineCards = [
    ...Array.from(document.querySelectorAll<HTMLElement>('.arena-main .board-slot')).filter(
      (s) => !s.classList.contains('emz-slot') && !isOpponentMainSlot(s)
    ),
    ...Array.from(document.querySelectorAll<HTMLElement>('.arena-main .emz-slot')).filter(
      (s) => s.querySelector('[data-owner="self"]') !== null
    ),
  ]
    .map((slot) => slot.querySelector<HTMLElement>('[data-iid]'))
    .filter((el): el is HTMLElement => Boolean(el));

  if (mineCards.length < need) {
    toast(`Chưa đủ quái để hiến tế (${mineCards.length}/${need})`);
    return;
  }

  const chosen: HTMLElement[] = [];
  const add = <K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K, cls: string, text = '') => {
    const node = parent.appendChild(document.createElement(tag));
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const back = add(document.getElementById('root') ?? document.body, 'div', 'tribute-stage');
  const title = add(back, 'h3', 'tribute-title');
  const row = add(back, 'div', 'tribute-row modal-box');
  const actions = add(back, 'div', 'tribute-actions');
  const cancel = add(actions, 'button', 'tribute-cancel', 'Hủy');
  const confirm = add(actions, 'button', 'tribute-confirm', 'Xác nhận');
  cancel.type = 'button';
  confirm.type = 'button';
  const label = () => {
    title.textContent = `Chọn quái hiến tế ${chosen.length}/${need}`;
    confirm.disabled = chosen.length !== need;
  };
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

  const summon = async () => {
    back.remove();
    for (const el of chosen) {
      el.click();
      await frame();
    }
    await frame();
    const accept = findButtonByLabel('Xác nhận');
    if (!accept) {
      toast('Chưa xác nhận được, hãy chọn quái trên sân');
      return;
    }
    accept.click();
    await frame();
    await frame();
    const home = chosen.find((el) => el.closest('.board-slot:not(.emz-slot)'));
    if (home) home.click();
    else document.querySelector<HTMLElement>('.board-slot.slot-summon')?.click();
  };

  mineCards.forEach((el) => {
    const pick = add(row, 'div', 'tribute-pick');
    const copy = pick.appendChild(el.cloneNode(true) as HTMLElement);
    copy.removeAttribute('data-iid');
    copy.classList.remove('card-tribute', 'card-ready-attack', 'card-dim', 'card-selected', 'card-effect-ready', 'card-def');
    copy.style.width = `${el.offsetWidth}px`;
    copy.style.height = `${el.offsetHeight}px`;
    const scale = Math.min((window.innerHeight * 0.56) / el.offsetHeight, (window.innerWidth * 0.8) / (el.offsetWidth * mineCards.length), 2.4);
    copy.style.setProperty('zoom', String(Math.max(1, scale)));
    copy.addEventListener('click', () => {
      const at = chosen.indexOf(el);
      if (at >= 0) chosen.splice(at, 1);
      else if (chosen.length < need) chosen.push(el);
      pick.classList.toggle('is-picked', chosen.includes(el));
      label();
    });
  });

  confirm.addEventListener('click', summon);
  cancel.addEventListener('click', () => {
    back.remove();
    card.click();
  });
  label();
}

function autoPlay(slot: HTMLElement | null | undefined, card: HTMLElement) {
  requestAnimationFrame(() => {
    const def = getDefFromElement(card);
    if (def?.kind === 'SPELL') {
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
      pickTributes(need, card);
      return;
    }
    const target =
      slot && !slot.querySelector('[data-iid]')
        ? slot
        : Array.from(document.querySelectorAll<HTMLElement>('.board-slot.slot-summon')).find(
            (s) => !s.querySelector('[data-iid]')
          );
    if (!target) {
      toast('Chọn ô trống trên sân để triệu hồi (ATK)');
      return;
    }
    target.click();
  });
}

function getSpellSide(el: Element): 'SELF' | 'OPP' | undefined {
  const def = getDefFromElement(el);
  if (def?.kind !== 'SPELL') return undefined;
  const target = def.effects?.find((e) => e.trigger === 'ON_ACTIVATE')?.target;
  if (target?.zone !== 'MONSTERS') return undefined;
  return target.side === 'OPP' || target.side === 'SELF' ? target.side : undefined;
}

function findSpellTarget(el: Element | null, side: 'SELF' | 'OPP'): HTMLElement | null {
  const card = el?.closest<HTMLElement>('[data-iid], .hidden-card-tile');
  if (!card || !card.closest('.board-slot, .emz-slot')) return null;
  return isOpponentMonsterElement(card) === (side === 'OPP') ? card : null;
}

function castOnTarget(source: HTMLElement, target: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (!target) {
      if (source.classList.contains('card-selected')) source.click();
      return;
    }
    findButtonByLabel('Kích hoạt')?.click();
    requestAnimationFrame(() => target.click());
  });
}

function makeArrow(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'drag-arrow');
  const defs = document.createElementNS(ns, 'defs');

  const mkHead = (id: string, color: string) => {
    const marker = document.createElementNS(ns, 'marker');
    marker.setAttribute('id', id);
    marker.setAttribute('markerWidth', '10');
    marker.setAttribute('markerHeight', '10');
    marker.setAttribute('refX', '7');
    marker.setAttribute('refY', '5');
    marker.setAttribute('orient', 'auto');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M0,0 L10,5 L0,10 L2.5,5 z');
    path.setAttribute('fill', color);
    marker.appendChild(path);
    return marker;
  };

  defs.appendChild(mkHead('ygoAtkGold', '#f2c66d'));
  defs.appendChild(mkHead('ygoAtkRed', '#ff584e'));
  svg.appendChild(defs);

  const line = document.createElementNS(ns, 'line');
  line.setAttribute('marker-end', 'url(#ygoAtkGold)');
  svg.appendChild(line);

  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('r', '14');
  svg.appendChild(dot);

  document.body.appendChild(svg);
  return svg;
}

export function installTouchDrag() {
  if (installed) return;
  installed = true;

  document.addEventListener('pointerdown', (e) => {
    cancelAll();
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('.mon-rotate-fab')) return;
    const inspectEl = e.target.closest<HTMLElement>(INSPECT_CARD);
    if (!inspectEl) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    holdStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      holdStart = null;
      drag?.ghost?.remove();
      drag?.line?.remove();
      drag?.horizon?.remove();
      drag = null;
      if (showDetail(inspectEl)) {
        holdActive = true;
        swallowClickUntil = performance.now() + 10000;
      }
    }, HOLD_MS);

    const dragEl = e.target.closest<HTMLElement>(CARD);
    if (!dragEl) return;
    const fromHand = Boolean(dragEl.closest('.hand-tray'));
    if (!fromHand && isOpponentMonsterElement(dragEl)) return;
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

      if (drag.fromHand) {
        if ((drag.el as HTMLButtonElement).disabled) return;
        swallowClickUntil = performance.now() + 600;
        if (dy > Math.abs(dx)) {
          const el = drag.el;
          cancelAll();
          swallowClickUntil = performance.now() + 600;
          const def = getDefFromElement(el);
          if (def?.kind === 'SPELL') {
            toast('Lá Phép không úp được — kéo lên để kích hoạt');
            return;
          }
          if (def?.kind === 'TRAP') {
            requestAnimationFrame(() => {
              select(el);
              autoPlay(null, el);
            });
            return;
          }
          toast('Quái vật luôn triệu hồi ở thế ATK — kéo lên để gọi');
          return;
        }
        drag.spellSide = getSpellSide(drag.el);
        select(drag.el);
        unlockSfx();
        playSfx('cardPick');
        if (drag.spellSide) drag.line = makeArrow();
      }
      if (drag.fromHand && !drag.spellSide) {
        const ghost = drag.el.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('data-iid');
        ghost.classList.add('drag-ghost');
        ghost.style.width = `${drag.el.offsetWidth}px`;
        ghost.style.height = `${drag.el.offsetHeight}px`;
        document.body.appendChild(ghost);
        drag.ghost = ghost;
        drag.el.setAttribute('data-dragging', '');
      } else if (!drag.fromHand) {
        const el = drag.el;
        const iid = el.dataset.iid;
        const pos = el.dataset.pos;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        if (dy > 18 && dy > absX * 1.15) {
          cancelAll();
          swallowClickUntil = performance.now() + 600;
          if (!iid) return;
          if (pos === 'DEF') {
            toast('Quái đang ở thế DEF — kéo lên để sang ATK');
            return;
          }
          dispatchCardAction({ type: 'CHANGE_POS', instanceId: iid, desired: 'DEF' });
          return;
        }

        if (dy < -18 && absY > absX * 1.15 && pos === 'DEF') {
          cancelAll();
          swallowClickUntil = performance.now() + 600;
          if (!iid) return;
          dispatchCardAction({ type: 'CHANGE_POS', instanceId: iid, desired: 'ATK' });
          return;
        }

        if (el.dataset.canAttack !== 'true') {
          cancelAll();
          swallowClickUntil = performance.now() + 600;
          toastAttackLock(el.dataset.attackLock);
          return;
        }

        swallowClickUntil = performance.now() + 600;
        drag.line = makeArrow();
        if (!hasOpponentMonster()) {
          const midY = getFieldMidY();
          if (midY !== null) {
            const horizon = document.createElement('div');
            horizon.className = 'direct-horizon-line';
            horizon.style.top = `${midY}px`;
            document.body.appendChild(horizon);
            drag.horizon = horizon;
          }
        }
      }
    }

    if (drag.ghost) {
      drag.ghost.style.left = `${e.clientX}px`;
      drag.ghost.style.top = `${e.clientY}px`;
    }
    if (drag.line) {
      const r = drag.el.getBoundingClientRect();
      const line = drag.line.children[1];
      const dot = drag.line.children[2];
      line.setAttribute('x1', `${r.x + r.width / 2}`);
      line.setAttribute('y1', `${r.y + r.height / 2}`);
      line.setAttribute('x2', `${e.clientX}`);
      line.setAttribute('y2', `${e.clientY}`);
      dot.setAttribute('cx', `${e.clientX}`);
      dot.setAttribute('cy', `${e.clientY}`);

      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const oppCard = drag.spellSide ? findSpellTarget(hit, drag.spellSide) : findOpponentMonsterUnder(hit);
      if (drag.hoveredTarget !== oppCard) {
        drag.hoveredTarget?.classList.remove('is-attack-hover');
        oppCard?.classList.add('is-attack-hover');
        drag.hoveredTarget = oppCard;
      }

      const midY = getFieldMidY();
      const directArmed = !drag.spellSide && !oppCard && !hasOpponentMonster() && midY !== null && e.clientY < midY;
      drag.line.classList.toggle('is-target-locked', Boolean(oppCard));
      drag.line.classList.toggle('is-direct-armed', directArmed);
      line.setAttribute('marker-end', oppCard || directArmed ? 'url(#ygoAtkRed)' : 'url(#ygoAtkGold)');
      drag.horizon?.classList.toggle('is-direct-armed', directArmed);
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
    const fromHand = drag.fromHand;
    const spellSide = drag.spellSide;
    cancelAll();
    if (!dragged) return;

    swallowClickUntil = performance.now() + 400;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (fromHand) {
      playSfx('cardDrop');
      if (spellSide) {
        castOnTarget(source, findSpellTarget(hit, spellSide));
        return;
      }
      if (!hit?.closest('.hand-tray')) {
        const dropSlot = hit?.closest<HTMLElement>('.board-slot.slot-summon');
        const validEmpty = dropSlot && !dropSlot.querySelector('[data-iid]') ? dropSlot : null;
        autoPlay(validEmpty, source);
      }
      return;
    }

    const attackerId = source.dataset.iid;
    if (!attackerId) return;

    const oppCard = findOpponentMonsterUnder(hit);
    if (oppCard) {
      const isHidden = oppCard.classList.contains('hidden-card-tile');
      dispatchCardAction({
        type: 'ATTACK_TARGET',
        attackerId,
        targetId: isHidden ? undefined : oppCard.dataset.iid,
        targetSlot: isHidden ? resolveTargetSlot(oppCard) : undefined,
      });
      return;
    }

    const midY = getFieldMidY();
    const oppEmpty = !hasOpponentMonster();
    const crossedHorizon = midY !== null && e.clientY < midY;
    if (oppEmpty && crossedHorizon) {
      dispatchCardAction({ type: 'ATTACK_DIRECT', attackerId });
      return;
    }
    if (!oppEmpty && crossedHorizon) {
      toast('Kéo thẳng vào 1 quái đối thủ để tấn công');
    }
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
