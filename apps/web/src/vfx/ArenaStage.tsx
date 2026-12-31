import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import type { CardDefinition, GameEvent, PlayerSnapshot } from '@card-game/game-core';
import { getCardArtUrl } from '../lib/cardArt';
import { useGameStore } from '../store';
import { runOpeningDrawAnimation } from './cardMotion';
import { bindSfxUnlock } from './sfx';
import { VFXOverlay } from './VFXOverlay';
import './frame-9slice.css';
import './boss-cutin.css';
import {
  emitArenaBossBurst,
  findVisibleSummonedDef,
  isBossSummonDef,
  playBossCutinSfx,
  setBossCutinReady,
  subscribeArenaVfx,
} from './vfxBus';

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  gold: boolean;
}

interface HorizonSweep {
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface BossCutinMeta {
  label: string;
  frameClass: string;
  burstColor: number;
  levelTag: string;
  symbols: string;
}

type SummonedEvent = Extract<GameEvent, { type: 'MONSTER_SUMMONED' }>;

function getBossCutinMeta(def: CardDefinition, isOpponent: boolean): BossCutinMeta {
  if (def.monsterFrame === 'FUSION') {
    return {
      label: 'TRI\u1ec6U H\u1ed2I FUSION',
      frameClass: 'is-fusion',
      burstColor: 0xb98cf0,
      levelTag: `LV ${def.level ?? 0}`,
      symbols: '\u2605'.repeat(Math.min(def.level ?? 0, 12)),
    };
  }
  if (def.monsterFrame === 'XYZ') {
    const rank = def.rank ?? 0;
    return {
      label: 'TRI\u1ec6U H\u1ed2I XYZ',
      frameClass: 'is-xyz',
      burstColor: 0xffd45c,
      levelTag: `RANK ${rank}`,
      symbols: '\u25c6'.repeat(Math.min(rank, 12)),
    };
  }
  if (def.monsterFrame === 'SYNCHRO') {
    return {
      label: 'TRI\u1ec6U H\u1ed2I SYNCHRO',
      frameClass: 'is-synchro',
      burstColor: 0xf4f7ff,
      levelTag: `LV ${def.level ?? 0}`,
      symbols: '\u2605'.repeat(Math.min(def.level ?? 0, 12)),
    };
  }
  return {
    label: 'CH\u00daA T\u1ec2 GI\u00c1NG L\u00c2M',
    frameClass: 'is-boss',
    burstColor: isOpponent ? 0xe06b64 : 0xf2d388,
    levelTag: `LV ${def.level ?? 0}`,
    symbols: '\u2605'.repeat(Math.min(def.level ?? 0, 12)),
  };
}

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function findCardEl(instanceId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.arena-main [data-iid="${CSS.escape(instanceId)}"]`
  );
}

function createSlamClone(srcEl: HTMLElement, rect: DOMRect): HTMLDivElement {
  const wrap = makeEl('div', 'bci-slam-wrap');
  wrap.style.left = `${rect.left + rect.width / 2}px`;
  wrap.style.top = `${rect.top + rect.height / 2}px`;
  wrap.style.width = `${rect.width}px`;
  wrap.style.height = `${rect.height}px`;

  const w = srcEl.offsetWidth > 0 ? srcEl.offsetWidth : Math.max(40, rect.width);
  const h = srcEl.offsetHeight > 0 ? srcEl.offsetHeight : Math.max(56, rect.height);
  const ghost = srcEl.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('data-iid');
  ghost.removeAttribute('id');
  ghost.classList.remove('bci-card-wait');
  ghost.querySelectorAll('[data-iid]').forEach((node) => node.removeAttribute('data-iid'));
  ghost.querySelectorAll('.bci-card-wait').forEach((node) => node.classList.remove('bci-card-wait'));
  ghost.style.width = `${w}px`;
  ghost.style.height = `${h}px`;
  ghost.style.opacity = '1';
  ghost.style.flex = '0 0 auto';
  wrap.appendChild(ghost);
  return wrap;
}

function pulseClass(el: Element | null, cls: string, ms: number): void {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), ms);
}

function triggerBossShake(): void {
  const wings = document.querySelector('.arena-main .field-wings');
  if (!wings) return;
  wings.animate(
    [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(-18px, 10px, 0)' },
      { transform: 'translate3d(16px, -8px, 0)' },
      { transform: 'translate3d(-12px, 6px, 0)' },
      { transform: 'translate3d(9px, -4px, 0)' },
      { transform: 'translate3d(-5px, 2px, 0)' },
      { transform: 'translate3d(2px, -1px, 0)' },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    { duration: 340, easing: 'ease-out' }
  );
}

export function ArenaStage({ snapshot }: { snapshot: PlayerSnapshot }) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const [vignette, setVignette] = useState<'NONE' | 'DMG' | 'HEAL'>('NONE');
  const vigTimerRef = useRef<number | null>(null);

  const fxStateRef = useRef<{
    sweeps: HorizonSweep[];
    dialFlare: number;
    pointerX: number;
    pointerY: number;
  }>({
    sweeps: [],
    dialFlare: 0,
    pointerX: 0.5,
    pointerY: 0.5,
  });

  const openingDrawSeq = useGameStore((s) => s.openingDrawSeq);
  const openingDrawDone = useGameStore((s) => s.openingDrawDone);
  const markOpeningDrawDone = useGameStore((s) => s.markOpeningDrawDone);

  useEffect(() => {
    bindSfxUnlock();
  }, []);

  useEffect(() => {
    if (openingDrawDone || openingDrawSeq <= 0) return;
    return runOpeningDrawAnimation(openingDrawSeq, markOpeningDrawDone);
  }, [openingDrawSeq, openingDrawDone, markOpeningDrawDone]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bg = bgCanvasRef.current;
    const fg = fgCanvasRef.current;
    if (!bg || !fg) return;

    const bgCtx = bg.getContext('2d');
    const fgCtx = fg.getContext('2d');
    if (!bgCtx || !fgCtx) return;

    let disposed = false;
    let bgW = 1;
    let bgH = 1;
    let fgW = 1;
    let fgH = 1;

    let activeCleanup: (() => void) | null = null;
    let cutinSeq = 0;

    const clearActiveCutin = () => {
      if (activeCleanup) {
        const fn = activeCleanup;
        activeCleanup = null;
        fn();
      }
    };

    const runBossCutin = (instanceId: string, def: CardDefinition, isOpponent: boolean) => {
      if (disposed || reduced) return;
      clearActiveCutin();

      const token = ++cutinSeq;
      const meta = getBossCutinMeta(def, isOpponent);
      const dir = isOpponent ? -1 : 1;
      const sideClass = isOpponent ? 'is-opp' : 'is-self';
      const hiddenEls = new Set<HTMLElement>();
      let cleaned = false;
      let slamWrap: HTMLDivElement | null = null;
      let failsafeTimer = 0;
      let raf1 = 0;
      let raf2 = 0;

      const dim = makeEl('div', 'bci-dim');
      const layer = makeEl('div', `bci-layer ${sideClass} ${meta.frameClass}`);
      const beam = makeEl('div', 'bci-beam');
      const bandOuter = makeEl('div', 'bci-band-outer');
      const bandInner = makeEl('div', 'bci-band-inner');
      const streaks = makeEl('div', 'bci-streaks');
      const content = makeEl('div', 'bci-content');

      const artShell = makeEl('div', 'bci-art-shell');
      const artInner = makeEl('div', 'bci-art-inner');
      const artImg = document.createElement('img');
      artImg.className = 'bci-art-img';
      artImg.src = getCardArtUrl(def.id);
      artImg.alt = def.name;
      artImg.draggable = false;
      artInner.appendChild(artImg);
      artShell.appendChild(artInner);

      const info = makeEl('div', 'bci-info');
      const eyebrowRow = makeEl('div', 'bci-eyebrow-row');
      eyebrowRow.appendChild(makeEl('span', 'bci-side-chip', isOpponent ? '\u0110\u1ed0I TH\u1ee6' : 'PHE TA'));
      eyebrowRow.appendChild(makeEl('span', 'bci-kind-label', meta.label));

      const nameEl = makeEl('div', 'bci-name', def.name);
      const levelEl = makeEl('div', 'bci-level');
      levelEl.appendChild(makeEl('span', 'bci-level-tag', meta.levelTag));
      if (meta.symbols) levelEl.appendChild(makeEl('span', 'bci-stars', meta.symbols));

      const statsEl = makeEl('div', 'bci-stats');
      const atkPair = makeEl('span', 'bci-stat-pair');
      atkPair.appendChild(makeEl('span', 'bci-stat-key', 'ATK'));
      atkPair.appendChild(makeEl('span', 'bci-stat-val', String(def.attack ?? 0)));
      const defPair = makeEl('span', 'bci-stat-pair');
      defPair.appendChild(makeEl('span', 'bci-stat-key', 'DEF'));
      defPair.appendChild(makeEl('span', 'bci-stat-val', String(def.defense ?? 0)));
      statsEl.appendChild(atkPair);
      statsEl.appendChild(defPair);

      info.appendChild(eyebrowRow);
      info.appendChild(nameEl);
      info.appendChild(levelEl);
      info.appendChild(statsEl);

      content.appendChild(artShell);
      content.appendChild(info);
      bandInner.appendChild(streaks);
      bandInner.appendChild(content);
      bandOuter.appendChild(bandInner);
      layer.appendChild(beam);
      layer.appendChild(bandOuter);

      const flash = makeEl('div', `bci-flash ${sideClass}`);

      document.body.appendChild(dim);
      document.body.appendChild(layer);
      document.body.appendChild(flash);

      const hideLiveCard = () => {
        const el = findCardEl(instanceId);
        if (!el) return;
        el.classList.add('bci-card-wait');
        hiddenEls.add(el);
      };

      const revealLiveCards = () => {
        hiddenEls.forEach((el) => el.classList.remove('bci-card-wait'));
        hiddenEls.clear();
      };

      const tl = gsap.timeline();

      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        window.clearTimeout(failsafeTimer);
        if (raf1) window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
        tl.kill();
        if (slamWrap) {
          gsap.killTweensOf(slamWrap);
          slamWrap.remove();
          slamWrap = null;
        }
        revealLiveCards();
        dim.remove();
        layer.remove();
        flash.remove();
        if (activeCleanup === cleanup) activeCleanup = null;
      };

      activeCleanup = cleanup;
      failsafeTimer = window.setTimeout(cleanup, 1750);

      raf1 = window.requestAnimationFrame(() => {
        raf1 = 0;
        raf2 = window.requestAnimationFrame(() => {
          raf2 = 0;
          if (!cleaned && token === cutinSeq && !disposed) hideLiveCard();
        });
      });

      let burstX = window.innerWidth * 0.5;
      let burstY = window.innerHeight * 0.44;
      let burstSize = 96;

      tl.call(() => {
        if (cleaned || token !== cutinSeq || disposed) return;
        fxStateRef.current.dialFlare = 1;
        playBossCutinSfx(def);
      }, [], 0);

      tl.to(dim, { opacity: 1, duration: 0.2, ease: 'power2.out' }, 0);
      tl.fromTo(
        beam,
        { scaleX: 0, scaleY: 1, opacity: 0 },
        { scaleX: 1, scaleY: 1, opacity: 1, duration: 0.14, ease: 'power4.out' },
        0
      );
      tl.to(beam, { scaleY: 2.2, opacity: 0.9, duration: 0.03, ease: 'power2.out' }, 0.14);
      tl.to(beam, { scaleY: 0.2, opacity: 0, duration: 0.12, ease: 'power2.in' }, 0.17);

      tl.fromTo(
        bandOuter,
        { scaleY: 0.04, opacity: 0 },
        { scaleY: 1, opacity: 1, duration: 0.12, ease: 'power4.out' },
        0.2
      );
      tl.fromTo(
        streaks,
        { x: -dir * 48 },
        { x: dir * 64, duration: 0.65, ease: 'none' },
        0.2
      );

      tl.fromTo(
        artShell,
        { x: -dir * 260, scale: 1.24, opacity: 0 },
        { x: -dir * 16, scale: 1.05, opacity: 1, duration: 0.15, ease: 'power4.out' },
        0.2
      );
      tl.to(
        artShell,
        { x: dir * 18, scale: 1.11, duration: 0.4, ease: 'none' },
        0.35
      );
      tl.to(
        artShell,
        { x: dir * 150, opacity: 0, duration: 0.1, ease: 'power3.in' },
        0.75
      );

      tl.fromTo(
        info,
        { x: dir * 240, opacity: 0 },
        { x: dir * 10, opacity: 1, duration: 0.16, ease: 'power4.out' },
        0.2
      );
      tl.to(
        info,
        { x: -dir * 12, duration: 0.39, ease: 'none' },
        0.36
      );
      tl.to(
        info,
        { x: -dir * 130, opacity: 0, duration: 0.1, ease: 'power3.in' },
        0.75
      );

      tl.to(
        bandOuter,
        { scaleY: 0.04, opacity: 0, duration: 0.1, ease: 'power3.in' },
        0.75
      );
      tl.set(bandOuter, { visibility: 'hidden' }, 0.85);

      tl.call(() => {
        if (cleaned || token !== cutinSeq || disposed) return;
        const liveCard = findCardEl(instanceId);
        if (liveCard) {
          liveCard.classList.add('bci-card-wait');
          hiddenEls.add(liveCard);
          const rect = liveCard.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            burstX = rect.left + rect.width / 2;
            burstY = rect.top + rect.height / 2;
            burstSize = Math.max(rect.width, rect.height);
            slamWrap = createSlamClone(liveCard, rect);
            document.body.appendChild(slamWrap);
            gsap.fromTo(
              slamWrap,
              { xPercent: -50, yPercent: -50, y: -28, scale: 1.6, opacity: 1 },
              { xPercent: -50, yPercent: -50, y: 0, scale: 1, opacity: 1, duration: 0.14, ease: 'power4.in' }
            );
          }
        }
      }, [], 0.85);

      tl.to(dim, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 0.85);

      tl.call(() => {
        if (cleaned || token !== cutinSeq || disposed) return;
        if (slamWrap) {
          gsap.killTweensOf(slamWrap);
          slamWrap.remove();
          slamWrap = null;
        }
        revealLiveCards();
        fxStateRef.current.dialFlare = 1;
        triggerBossShake();
        emitArenaBossBurst({
          x: burstX,
          y: burstY,
          size: burstSize,
          color: meta.burstColor,
        });
      }, [], 0.99);

      tl.fromTo(flash, { opacity: 0 }, { opacity: 0.44, duration: 0.04, ease: 'power2.out' }, 0.99);
      tl.to(flash, { opacity: 0, duration: 0.17, ease: 'power2.out' }, 1.03);

      tl.eventCallback('onComplete', cleanup);
    };

    const resize = () => {
      const isMobilePerf = window.matchMedia('(pointer: coarse), (max-height: 520px)').matches;
      const dpr = isMobilePerf ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const arenaEl = bg.parentElement;
      const bw = arenaEl ? arenaEl.clientWidth : window.innerWidth;
      const bh = arenaEl ? arenaEl.clientHeight : window.innerHeight;
      bgW = Math.max(1, bw);
      bgH = Math.max(1, bh);
      bg.width = Math.round(bgW * dpr);
      bg.height = Math.round(bgH * dpr);
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      fgW = Math.max(1, window.innerWidth);
      fgH = Math.max(1, window.innerHeight);
      fg.width = Math.round(fgW * dpr);
      fg.height = Math.round(fgH * dpr);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (bg.parentElement) ro.observe(bg.parentElement);
    window.addEventListener('resize', resize);

    const isMobileInit = window.matchMedia('(pointer: coarse), (max-height: 520px)').matches;
    const motes: AmbientMote[] = Array.from({ length: reduced ? 0 : isMobileInit ? 14 : 42 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: -(0.008 + Math.random() * 0.022),
      size: 0.9 + Math.random() * 1.9,
      alpha: 0.14 + Math.random() * 0.34,
      phase: idx * 0.71,
      gold: idx % 3 !== 0,
    }));

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const arenaEl = bg.parentElement;
      if (!arenaEl) return;
      const r = arenaEl.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      fxStateRef.current.pointerX = nx;
      fxStateRef.current.pointerY = ny;
      arenaEl.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
      arenaEl.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let last = performance.now();
    let angle = 0;

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const busy = fxStateRef.current;
      if (isMobileInit && now - last < 48 && !busy.sweeps.length) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const fx = fxStateRef.current;
      const snap = snapshotRef.current;
      const isMine = snap.activePlayerId === snap.self.id;
      fx.dialFlare = Math.max(0, fx.dialFlare - dt * 1.45);
      angle += dt * (reduced ? 0 : 0.06 + fx.dialFlare * 0.45);

      bgCtx.clearRect(0, 0, bgW, bgH);
      const cx = bgW * 0.5;
      const cy = bgH * 0.46;
      const baseR = Math.min(bgW, bgH) * 0.25;
      const dialColor = isMine ? '224, 180, 80' : '176, 86, 82';
      const glowAlpha = 0.08 + fx.dialFlare * 0.22;

      const radGrad = bgCtx.createRadialGradient(cx, cy, 4, cx, cy, baseR * 1.9);
      radGrad.addColorStop(0, `rgba(${dialColor}, ${glowAlpha.toFixed(3)})`);
      radGrad.addColorStop(0.55, `rgba(${dialColor}, ${(glowAlpha * 0.28).toFixed(3)})`);
      radGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bgCtx.fillStyle = radGrad;
      bgCtx.fillRect(0, 0, bgW, bgH);

      bgCtx.save();
      bgCtx.translate(cx, cy);
      bgCtx.rotate(angle);
      bgCtx.strokeStyle = `rgba(${dialColor}, ${(0.22 + fx.dialFlare * 0.32).toFixed(3)})`;
      bgCtx.lineWidth = 1.25;
      bgCtx.beginPath();
      bgCtx.arc(0, 0, baseR, 0, Math.PI * 2);
      bgCtx.stroke();

      bgCtx.strokeStyle = `rgba(${dialColor}, ${(0.14 + fx.dialFlare * 0.2).toFixed(3)})`;
      bgCtx.setLineDash([7, 11]);
      bgCtx.beginPath();
      bgCtx.arc(0, 0, baseR * 1.13, 0, Math.PI * 2);
      bgCtx.stroke();
      bgCtx.setLineDash([]);

      for (let i = 0; i < 12; i += 1) {
        const a = (i * Math.PI) / 6;
        const inner = i % 3 === 0 ? baseR * 0.88 : baseR * 0.94;
        bgCtx.beginPath();
        bgCtx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        bgCtx.lineTo(Math.cos(a) * baseR, Math.sin(a) * baseR);
        bgCtx.stroke();
      }
      bgCtx.restore();

      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = Math.random();
        }
        if (m.x < -0.04) m.x = 1.04;
        if (m.x > 1.04) m.x = -0.04;
        const tw = 0.6 + 0.4 * Math.sin(now * 0.0018 + m.phase);
        const px = m.x * bgW;
        const py = m.y * bgH;
        bgCtx.fillStyle = m.gold
          ? `rgba(228, 193, 113, ${(m.alpha * tw).toFixed(3)})`
          : `rgba(232, 236, 245, ${(m.alpha * 0.72 * tw).toFixed(3)})`;
        bgCtx.beginPath();
        bgCtx.arc(px, py, m.size, 0, Math.PI * 2);
        bgCtx.fill();
      }

      fgCtx.clearRect(0, 0, fgW, fgH);

      for (let i = fx.sweeps.length - 1; i >= 0; i -= 1) {
        const sw = fx.sweeps[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          fx.sweeps.splice(i, 1);
          continue;
        }
        const p = sw.life / sw.maxLife;
        const x = -fgW * 0.35 + p * fgW * 1.7;
        const a = Math.sin(p * Math.PI) * 0.52;
        const g = fgCtx.createLinearGradient(x - 160, sw.y, x + 160, sw.y);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.5, sw.color.replace('ALPHA', a.toFixed(3)));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        fgCtx.fillStyle = g;
        fgCtx.fillRect(0, sw.y - 36, fgW, 72);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    const triggerShake = (heavy: boolean) => {
      if (reduced || isMobileInit) return;
      const wings = document.querySelector('.arena-main .field-wings');
      pulseClass(wings, heavy ? 'vfx-shake-lg' : 'vfx-shake-sm', heavy ? 420 : 250);
    };

    const flashVignette = (kind: 'DMG' | 'HEAL') => {
      if (reduced) return;
      if (vigTimerRef.current !== null) window.clearTimeout(vigTimerRef.current);
      setVignette(kind);
      vigTimerRef.current = window.setTimeout(() => setVignette('NONE'), 380);
    };

    setBossCutinReady(true);

    const unsubscribe = subscribeArenaVfx(({ events, myId, snapshot: nextSnap }) => {
      const fx = fxStateRef.current;
      const midY = window.innerHeight * 0.45;
      let bossEvent: { ev: SummonedEvent; def: CardDefinition } | null = null;

      for (const ev of events) {
        if (ev.type === 'ATTACK_DECLARED') {
          fx.dialFlare = Math.max(fx.dialFlare, 0.8);
          triggerShake(false);
        } else if (ev.type === 'CARD_DESTROYED') {
          triggerShake(false);
        } else if (ev.type === 'MONSTER_SUMMONED' && !ev.faceDown) {
          const def = findVisibleSummonedDef(ev.instanceId, nextSnap);
          if (def && isBossSummonDef(def)) {
            bossEvent = { ev, def };
          }
        } else if (ev.type === 'SPELL_CAST' || ev.type === 'TRAP_TRIGGERED') {
          fx.dialFlare = Math.max(fx.dialFlare, 0.65);
        } else if (ev.type === 'DAMAGE_DEALT') {
          const lpEl = document.querySelector(
            ev.targetPlayerId === myId
              ? '.arena-main .hud-bottom .stat-lp'
              : '.arena-main .hud-top .stat-lp'
          );
          pulseClass(lpEl, 'vfx-lp-dmg', 460);
          const heavy = ev.amount >= 1000;
          if (heavy) {
            triggerShake(true);
            flashVignette('DMG');
            fx.dialFlare = 1;
          } else {
            triggerShake(false);
          }
        } else if (ev.type === 'HEALED') {
          const lpEl = document.querySelector(
            ev.targetPlayerId === myId
              ? '.arena-main .hud-bottom .stat-lp'
              : '.arena-main .hud-top .stat-lp'
          );
          pulseClass(lpEl, 'vfx-lp-heal', 460);
          flashVignette('HEAL');
        } else if (ev.type === 'TURN_CHANGED' && !reduced) {
          fx.sweeps.push({
            y: midY,
            color:
              ev.nextPlayerId === myId
                ? 'rgba(228, 193, 113, ALPHA)'
                : 'rgba(184, 72, 68, ALPHA)',
            life: 0,
            maxLife: 0.6,
          });
          fx.dialFlare = Math.max(fx.dialFlare, 0.75);
        }
      }

      if (bossEvent && !reduced) {
        runBossCutin(bossEvent.ev.instanceId, bossEvent.def, bossEvent.ev.playerId !== myId);
      }
    });

    return () => {
      disposed = true;
      setBossCutinReady(false);
      clearActiveCutin();
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      unsubscribe();
      if (vigTimerRef.current !== null) window.clearTimeout(vigTimerRef.current);
    };
  }, []);

  return (
    <>
      <canvas ref={bgCanvasRef} className="arena-ambient-canvas" aria-hidden="true" />
      <VFXOverlay />
      {createPortal(
        <>
          <canvas ref={fgCanvasRef} className="arena-fg-canvas" aria-hidden="true" />
          {vignette !== 'NONE' && (
            <div
              className={`vfx-vignette ${vignette === 'DMG' ? 'is-dmg' : 'is-heal'}`}
              aria-hidden="true"
            />
          )}
        </>,
        document.body
      )}
    </>
  );
}
