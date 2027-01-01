import { gsap } from 'gsap';
import type { GameEvent, PlayerSnapshot } from '@card-game/game-core';
import { getCardArtSrc } from '../home/homeData';
import { punch } from './punch';
import { playSfx } from './sfx';
import { emitArenaSprite } from './vfxBus';

export const ATTACK_IMPACT_MS = 190;

const activeNodes = new Set<HTMLElement>();
const activeTimers = new Set<ReturnType<typeof setTimeout>>();

function isReduced(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function trackNode(el: HTMLElement): HTMLElement {
  activeNodes.add(el);
  return el;
}

function removeNode(el: HTMLElement): void {
  activeNodes.delete(el);
  el.remove();
}

function later(fn: () => void, ms: number): void {
  const id = setTimeout(() => {
    activeTimers.delete(id);
    fn();
  }, ms);
  activeTimers.add(id);
}

export function clearCardMotion(): void {
  clearOpeningDraw();
  activeTimers.forEach((id) => clearTimeout(id));
  activeTimers.clear();
  activeNodes.forEach((el) => el.remove());
  activeNodes.clear();
}

function findPile(label: 'DECK' | 'GY', isSelf: boolean): HTMLElement | undefined {
  const piles = Array.from(document.querySelectorAll<HTMLElement>('.arena-main .pile-box')).filter((pile) => {
    const text = (pile.querySelector('.pile-label')?.textContent ?? '').trim().toUpperCase();
    return text === label;
  });
  if (piles.length === 0) return undefined;
  return piles.reduce((best, cur) => {
    const bestTop = best.getBoundingClientRect().top;
    const curTop = cur.getBoundingClientRect().top;
    return isSelf ? (curTop >= bestTop ? cur : best) : (curTop <= bestTop ? cur : best);
  });
}

const OPENING_DEAL_DELAY_S = 0.3;
const OPENING_DEAL_STAGGER_S = 0.15;
const OPENING_DEAL_FLIGHT_S = 0.38;

let openingTl: gsap.core.Timeline | null = null;
let openingRaf = 0;
let openingFailsafe = 0;
let openingCards: HTMLElement[] = [];
let openingTray: HTMLElement | null = null;
let lastOpeningShuffleSeq = 0;

function parseCssDeg(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'none') return 0;
  const num = parseFloat(trimmed);
  if (!Number.isFinite(num)) return 0;
  if (trimmed.endsWith('rad')) return (num * 180) / Math.PI;
  if (trimmed.endsWith('turn')) return num * 360;
  return num;
}

function revealHandWithoutSnap(tray: HTMLElement | null, cards: HTMLElement[]): void {
  const liveCards = cards.filter((el) => el.isConnected);
  for (const el of liveCards) {
    el.style.transition = 'none';
  }
  if (tray) tray.classList.remove('is-opening-draw');
  if (liveCards.length > 0) {
    gsap.set(liveCards, { clearProps: 'transform,opacity' });
  }
  if (tray) void tray.offsetWidth;
  for (const el of liveCards) {
    el.style.transition = '';
  }
}

export function clearOpeningDraw(clearProps = true): void {
  if (openingRaf) {
    window.cancelAnimationFrame(openingRaf);
    openingRaf = 0;
  }
  if (openingFailsafe) {
    window.clearTimeout(openingFailsafe);
    openingFailsafe = 0;
  }
  if (openingTl) {
    openingTl.kill();
    openingTl = null;
  }
  const liveCards = openingCards.filter((el) => el.isConnected);
  if (liveCards.length > 0) {
    gsap.killTweensOf(liveCards);
    if (clearProps) {
      gsap.set(liveCards, { clearProps: 'transform,opacity' });
    }
  }
  openingCards = [];
  openingTray = null;
}

export function runOpeningDrawAnimation(seq: number, onComplete: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || isReduced()) {
    onComplete();
    return () => undefined;
  }

  clearOpeningDraw();

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    const tray = openingTray ?? document.querySelector<HTMLElement>('.arena-main .hand-tray');
    const cards =
      openingCards.length > 0
        ? openingCards
        : Array.from(document.querySelectorAll<HTMLElement>('.arena-main .hand-tray [data-iid]'));
    clearOpeningDraw(false);
    revealHandWithoutSnap(tray, cards);
    onComplete();
  };

  if (lastOpeningShuffleSeq !== seq) {
    lastOpeningShuffleSeq = seq;
    playSfx('shuffle');
  }

  openingFailsafe = window.setTimeout(finish, 2600);

  openingRaf = window.requestAnimationFrame(() => {
    openingRaf = 0;
    if (done) return;

    const tray = document.querySelector<HTMLElement>('.arena-main .hand-tray');
    const deck = findPile('DECK', true);
    const cards = tray
      ? Array.from(tray.querySelectorAll<HTMLElement>('[data-iid]')).filter(
          (el) => !el.parentElement?.closest('[data-iid]')
        )
      : [];

    if (!tray || !deck || cards.length === 0) {
      finish();
      return;
    }

    openingTray = tray;
    openingCards = cards;

    const dRect = deck.getBoundingClientRect();
    const deckX = dRect.left + dRect.width / 2;
    const deckY = dRect.top + dRect.height / 2;

    const tl = gsap.timeline({
      onComplete: finish,
    });
    openingTl = tl;

    cards.forEach((el, idx) => {
      const cRect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const fanRot = parseCssDeg(cs.rotate);
      const originParts = cs.transformOrigin.split(' ');
      const oxLocal = parseFloat(originParts[0] ?? '');
      const oyLocal = parseFloat(originParts[1] ?? '');
      const w = el.offsetWidth > 0 ? el.offsetWidth : Math.max(1, cRect.width);
      const h = el.offsetHeight > 0 ? el.offsetHeight : Math.max(1, cRect.height);
      const dOx = (Number.isFinite(oxLocal) ? oxLocal : w / 2) - w / 2;
      const dOy = (Number.isFinite(oyLocal) ? oyLocal : h / 2) - h / 2;

      const vx = deckX - (cRect.left + cRect.width / 2);
      const vy = deckY - (cRect.top + cRect.height / 2);
      const invRad = (-fanRot * Math.PI) / 180;
      const invCos = Math.cos(invRad);
      const invSin = Math.sin(invRad);
      const localDx = vx * invCos - vy * invSin;
      const localDy = vx * invSin + vy * invCos;

      const startScale = 0.4;
      const startRot = 14 - fanRot;
      const rRad = (startRot * Math.PI) / 180;
      const rCos = Math.cos(rRad);
      const rSin = Math.sin(rRad);
      const lx = localDx - dOx + startScale * (dOx * rCos - dOy * rSin);
      const ly = localDy - dOy + startScale * (dOx * rSin + dOy * rCos);

      const startAt = OPENING_DEAL_DELAY_S + idx * OPENING_DEAL_STAGGER_S;

      tl.fromTo(
        el,
        { x: lx, y: ly, scale: startScale, rotation: startRot },
        {
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          duration: OPENING_DEAL_FLIGHT_S,
          ease: 'power3.out',
          immediateRender: true,
          onStart: () => {
            if (!done) playSfx('draw');
          },
        },
        startAt
      );

      tl.fromTo(
        el,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.08,
          ease: 'power1.out',
          immediateRender: true,
        },
        startAt
      );
    });

    const totalMs = Math.ceil(
      (OPENING_DEAL_DELAY_S + (cards.length - 1) * OPENING_DEAL_STAGGER_S + OPENING_DEAL_FLIGHT_S) * 1000
    );
    window.clearTimeout(openingFailsafe);
    openingFailsafe = window.setTimeout(finish, totalMs + 800);
  });

  return () => {
    if (done) return;
    clearOpeningDraw();
  };
}

function findBoardEl(instanceId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.arena-main .board-slot [data-iid="${CSS.escape(instanceId)}"], .arena-main .emz-slot [data-iid="${CSS.escape(instanceId)}"], .arena-main .st-slot[data-iid="${CSS.escape(instanceId)}"]`
  );
}

function findEnemyMainSlot(attackerIsSelf: boolean, slotIndex: number): HTMLElement | undefined {
  const grids = document.querySelectorAll<HTMLElement>('.arena-main .mmz-grid');
  const row = attackerIsSelf ? grids[0] : grids[1];
  return row?.querySelectorAll<HTMLElement>('.board-slot')[slotIndex];
}

function findLpEl(isSelf: boolean): HTMLElement | null {
  return document.querySelector<HTMLElement>(isSelf ? '.hud-bottom .stat-lp' : '.hud-top .stat-lp');
}

function findOppHandEl(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('.opp-hand-inline .card-backs') ??
    document.querySelector<HTMLElement>('.opp-hand-inline')
  );
}

function pulseEl(el: HTMLElement | undefined | null): void {
  if (!el || !el.isConnected) return;
  el.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
    { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
  );
}

function makeGhostFromEl(srcEl: HTMLElement, x: number, y: number): HTMLElement {
  const rect = srcEl.getBoundingClientRect();
  const w = srcEl.offsetWidth > 0 ? srcEl.offsetWidth : Math.max(36, rect.width);
  const h = srcEl.offsetHeight > 0 ? srcEl.offsetHeight : Math.max(44, rect.height);
  const ghost = srcEl.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('data-iid');
  ghost.removeAttribute('id');
  ghost.querySelectorAll('[data-iid]').forEach((n) => n.removeAttribute('data-iid'));
  ghost.classList.add('motion-ghost');
  Object.assign(ghost.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`,
    margin: '0',
    opacity: '1',
    transform: 'translate(-50%, -50%)',
  });
  return trackNode(document.body.appendChild(ghost));
}

function hideElementTemporarily(el: HTMLElement, ms: number): void {
  el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms });
  requestAnimationFrame(() => {
    const live = el.dataset.iid ? findBoardEl(el.dataset.iid) : el;
    if (live && live !== el) {
      live.animate([{ opacity: 0 }, { opacity: 0 }], { duration: Math.max(40, ms - 16) });
    }
  });
}

function launchGyFlight(
  srcEl: HTMLElement,
  startX: number,
  startY: number,
  ownerIsSelf: boolean,
  instanceId: string,
  nextSnapshot: PlayerSnapshot,
  delay: number
): void {
  const gyEl = findPile('GY', ownerIsSelf);
  if (!gyEl) return;
  const gRect = gyEl.getBoundingClientRect();
  const gx = gRect.left + gRect.width / 2;
  const gy = gRect.top + gRect.height / 2;
  const dx = gx - startX;
  const dy = gy - startY;
  const spin = ownerIsSelf ? -36 : 36;

  const ghost = makeGhostFromEl(srcEl, startX, startY);
  ghost.classList.add('motion-gy-flight');
  if (srcEl.classList.contains('hidden-card-tile') || srcEl.classList.contains('board-slot')) {
    const gyPool = ownerIsSelf ? nextSnapshot.self.graveyard : nextSnapshot.opponent.graveyard;
    const revealed = gyPool.find((c) => c.instanceId === instanceId);
    if (revealed) {
      const img = document.createElement('img');
      img.src = getCardArtSrc(revealed.definitionId);
      img.alt = '';
      img.className = 'card-art-img';
      ghost.innerHTML = '';
      ghost.appendChild(img);
    }
  }

  const duration = 440;
  ghost.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: 'translate(-50%, -50%) scale(1.08) rotate(0deg)', opacity: 1, offset: 0.14 },
      {
        transform: `translate(calc(-50% + ${dx * 0.48}px), calc(-50% + ${dy * 0.48 - 32}px)) scale(0.76) rotate(${spin * 0.45}deg)`,
        opacity: 0.9,
        offset: 0.56,
      },
      {
        transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.24) rotate(${spin}deg)`,
        opacity: 0.2,
        offset: 1,
      },
    ],
    { duration, delay, easing: 'cubic-bezier(0.32, 0.08, 0.55, 1)', fill: 'both' }
  );

  later(() => {
    removeNode(ghost);
    pulseEl(findPile('GY', ownerIsSelf));
  }, delay + duration + 30);
}

function launchOppDraw(order: number): void {
  const deck = findPile('DECK', false);
  const hand = findOppHandEl();
  if (!deck || !hand) return;
  const dRect = deck.getBoundingClientRect();
  const hRect = hand.getBoundingClientRect();
  const sx = dRect.left + dRect.width / 2;
  const sy = dRect.top + dRect.height / 2;
  const dx = hRect.left + hRect.width / 2 - sx;
  const dy = hRect.top + hRect.height / 2 - sy;

  const back = trackNode(document.createElement('div'));
  back.className = 'motion-card-back';
  back.style.left = `${sx}px`;
  back.style.top = `${sy}px`;
  document.body.appendChild(back);

  const delay = order * 100;
  const duration = 420;
  back.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.9) rotate(-8deg)', opacity: 0.95 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 + 22}px)) scale(1.12) rotate(4deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.65) rotate(0deg)`, opacity: 0.35 },
    ],
    { duration, delay, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' }
  );

  later(() => {
    removeNode(back);
    pulseEl(findOppHandEl());
  }, delay + duration + 20);
}

export function playCardMotion(events: GameEvent[], myId: string, nextSnapshot: PlayerSnapshot): boolean {
  if (isReduced() || typeof document === 'undefined' || !document.querySelector('.arena-main')) {
    return false;
  }

  const destroyedIds = new Set(
    events.filter((e): e is Extract<GameEvent, { type: 'CARD_DESTROYED' }> => e.type === 'CARD_DESTROYED').map((e) => e.instanceId)
  );

  let seenAttack = false;
  let attackerId = '';
  let attackerImpact: { x: number; y: number } | null = null;
  let fallbackTargetEl: HTMLElement | null = null;
  let fallbackTargetUsed = false;
  let oppDrawOrder = 0;

  for (const ev of events) {
    if (ev.type === 'ATTACK_DECLARED') {
      const attackerIsSelf = ev.playerId === myId;
      const attackerEl = findBoardEl(ev.attackerId);
      const targetEl = ev.targetId
        ? findBoardEl(ev.targetId)
        : ev.targetSlot !== undefined
          ? (findEnemyMainSlot(attackerIsSelf, ev.targetSlot) ?? null)
          : findLpEl(!attackerIsSelf);

      if (attackerEl && targetEl) {
        if (!seenAttack) playSfx(!ev.targetId && ev.targetSlot === undefined ? 'directAttack' : 'attack');
        seenAttack = true;
        attackerId = ev.attackerId;
        if (!ev.targetId && ev.targetSlot !== undefined) {
          fallbackTargetEl = targetEl;
        }

        const aRect = attackerEl.getBoundingClientRect();
        const tRect = targetEl.getBoundingClientRect();
        const ax = aRect.left + aRect.width / 2;
        const ay = aRect.top + aRect.height / 2;
        const tx = tRect.left + tRect.width / 2;
        const ty = tRect.top + tRect.height / 2;
        const dx = tx - ax;
        const dy = ty - ay;
        const dist = Math.hypot(dx, dy);
        const reach = dist > 30 ? (dist - Math.min(28, dist * 0.16)) / dist : 1;
        const hitX = dx * reach;
        const hitY = dy * reach;
        const backScale = Math.min(18, dist * 0.08) / (dist || 1);
        const backX = -dx * backScale;
        const backY = -dy * backScale;
        const tilt = Math.max(-10, Math.min(10, dx / 35));
        const attackerDestroyed = destroyedIds.has(ev.attackerId);

        attackerImpact = { x: ax + hitX, y: ay + hitY };
        const ghost = makeGhostFromEl(attackerEl, ax, ay);

        if (attackerDestroyed) {
          hideElementTemporarily(attackerEl, ATTACK_IMPACT_MS);
          ghost.animate(
            [
              { transform: 'translate(-50%, -50%) scale(1)', offset: 0 },
              { transform: `translate(calc(-50% + ${backX}px), calc(-50% + ${backY}px)) scale(0.95)`, offset: 0.3 },
              { transform: `translate(calc(-50% + ${hitX}px), calc(-50% + ${hitY}px)) scale(1.16) rotate(${tilt}deg)`, offset: 1 },
            ],
            { duration: ATTACK_IMPACT_MS, easing: 'cubic-bezier(0.25, 0.85, 0.35, 1)', fill: 'forwards' }
          );
          later(() => removeNode(ghost), ATTACK_IMPACT_MS + 10);
        } else {
          const total = 410;
          hideElementTemporarily(attackerEl, total);
          ghost.animate(
            [
              { transform: 'translate(-50%, -50%) scale(1)', offset: 0 },
              { transform: `translate(calc(-50% + ${backX}px), calc(-50% + ${backY}px)) scale(0.95)`, offset: 0.16 },
              { transform: `translate(calc(-50% + ${hitX}px), calc(-50% + ${hitY}px)) scale(1.16) rotate(${tilt}deg)`, offset: 0.46 },
              { transform: `translate(calc(-50% + ${hitX * 0.9}px), calc(-50% + ${hitY * 0.9}px)) scale(1.08) rotate(${tilt * 0.5}deg)`, offset: 0.6 },
              { transform: 'translate(-50%, -50%) scale(1)', offset: 1 },
            ],
            { duration: total, easing: 'cubic-bezier(0.25, 0.85, 0.35, 1)', fill: 'forwards' }
          );
          later(() => removeNode(ghost), total + 20);
        }

        later(() => {
          emitArenaSprite({ kind: 'slash', x: ax + hitX, y: ay + hitY, size: Math.max(tRect.height, 60) });
          punch(targetEl, false);
        }, ATTACK_IMPACT_MS - 10);
      }
    } else if (ev.type === 'CARD_DESTROYED') {
      const ownerIsSelf = ev.ownerId === myId;
      let srcEl = findBoardEl(ev.instanceId);
      let startX = 0;
      let startY = 0;

      if (ev.instanceId === attackerId && attackerImpact && srcEl) {
        startX = attackerImpact.x;
        startY = attackerImpact.y;
      } else {
        if (!srcEl && seenAttack && fallbackTargetEl && !fallbackTargetUsed && ev.instanceId !== attackerId) {
          srcEl = fallbackTargetEl.querySelector<HTMLElement>('.hidden-card-tile') ?? fallbackTargetEl;
          fallbackTargetUsed = true;
        }
        if (!srcEl) continue;
        const rect = srcEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        startX = rect.left + rect.width / 2;
        startY = rect.top + rect.height / 2;
      }

      if (srcEl.closest('.mmz-grid, .emz-slot')) continue;

      launchGyFlight(
        srcEl,
        startX,
        startY,
        ownerIsSelf,
        ev.instanceId,
        nextSnapshot,
        seenAttack ? ATTACK_IMPACT_MS : 0
      );
    } else if (ev.type === 'CARD_DRAWN' && ev.playerId !== myId) {
      launchOppDraw(oppDrawOrder);
      oppDrawOrder += 1;
    }
  }

  return seenAttack;
}