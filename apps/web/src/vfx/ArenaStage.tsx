import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CardDefinition, PlayerSnapshot } from '@card-game/game-core';
import { getCardArtUrl } from '../lib/cardArt';
import { bindSfxUnlock } from './sfx';
import { VFXOverlay } from './VFXOverlay';
import './frame-9slice.css';
import { findVisibleSummonedDef, subscribeArenaVfx } from './vfxBus';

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

interface BossCutInState {
  key: number;
  label: string;
  name: string;
  artUrl: string;
  frameClass: string;
  stats: string;
}

function getBossMeta(def: CardDefinition): Omit<BossCutInState, 'key' | 'artUrl'> | null {
  if (def.monsterFrame === 'FUSION') {
    return {
      label: 'TRI\u1ec6U H\u1ed2I FUSION',
      name: def.name,
      frameClass: 'cutin-fusion',
      stats: `ATK ${def.attack ?? 0}  /  DEF ${def.defense ?? 0}`,
    };
  }
  if (def.monsterFrame === 'XYZ') {
    return {
      label: 'TRI\u1ec6U H\u1ed2I XYZ',
      name: def.name,
      frameClass: 'cutin-xyz',
      stats: `RANK ${def.rank ?? 0}  \u00b7  ATK ${def.attack ?? 0}  /  DEF ${def.defense ?? 0}`,
    };
  }
  if (def.monsterFrame === 'SYNCHRO') {
    return {
      label: 'TRI\u1ec6U H\u1ed2I SYNCHRO',
      name: def.name,
      frameClass: 'cutin-synchro',
      stats: `LV ${def.level ?? 0}  \u00b7  ATK ${def.attack ?? 0}  /  DEF ${def.defense ?? 0}`,
    };
  }
  if (def.kind === 'MONSTER' && (def.level ?? 0) >= 7) {
    return {
      label: 'CH\u00daA T\u1ec2 GI\u00c1NG L\u00c2M',
      name: def.name,
      frameClass: 'cutin-boss',
      stats: `LV ${def.level ?? 0}  \u00b7  ATK ${def.attack ?? 0}  /  DEF ${def.defense ?? 0}`,
    };
  }
  return null;
}

function pulseClass(el: Element | null, cls: string, ms: number): void {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), ms);
}

export function ArenaStage({ snapshot }: { snapshot: PlayerSnapshot }) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const [cutIn, setCutIn] = useState<BossCutInState | null>(null);
  const [vignette, setVignette] = useState<'NONE' | 'DMG' | 'HEAL'>('NONE');
  const cutTimerRef = useRef<number | null>(null);
  const vigTimerRef = useRef<number | null>(null);
  const cutSeqRef = useRef(0);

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

  useEffect(() => {
    bindSfxUnlock();
  }, []);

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

    let bgW = 1;
    let bgH = 1;
    let fgW = 1;
    let fgH = 1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    const motes: AmbientMote[] = Array.from({ length: reduced ? 0 : 42 }, (_, idx) => ({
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
      if (reduced) return;
      const wings = document.querySelector('.arena-main .field-wings');
      pulseClass(wings, heavy ? 'vfx-shake-lg' : 'vfx-shake-sm', heavy ? 420 : 250);
    };

    const flashVignette = (kind: 'DMG' | 'HEAL') => {
      if (reduced) return;
      if (vigTimerRef.current !== null) window.clearTimeout(vigTimerRef.current);
      setVignette(kind);
      vigTimerRef.current = window.setTimeout(() => setVignette('NONE'), 380);
    };

    const unsubscribe = subscribeArenaVfx(({ events, myId, snapshot: nextSnap }) => {
      const fx = fxStateRef.current;
      const midY = window.innerHeight * 0.45;

      for (const ev of events) {
        if (ev.type === 'ATTACK_DECLARED') {
          fx.dialFlare = Math.max(fx.dialFlare, 0.8);
          triggerShake(false);
        } else if (ev.type === 'CARD_DESTROYED') {
          triggerShake(false);
        } else if (ev.type === 'MONSTER_SUMMONED') {
          const def = ev.faceDown ? null : findVisibleSummonedDef(ev.instanceId, nextSnap);
          if (def) {
            const meta = getBossMeta(def);
            if (meta && !reduced) {
              fx.dialFlare = 1;
              cutSeqRef.current += 1;
              if (cutTimerRef.current !== null) window.clearTimeout(cutTimerRef.current);
              setCutIn({
                key: cutSeqRef.current,
                artUrl: getCardArtUrl(def.id),
                ...meta,
              });
              cutTimerRef.current = window.setTimeout(() => setCutIn(null), 1350);
            }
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
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      unsubscribe();
      if (cutTimerRef.current !== null) window.clearTimeout(cutTimerRef.current);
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
          {cutIn && (
            <div
              key={cutIn.key}
              className={`vfx-cutin ${cutIn.frameClass}`}
              aria-hidden="true"
            >
              <div className="vfx-cutin-band">
                <div className="vfx-cutin-art">
                  <img src={cutIn.artUrl} alt="" draggable={false} />
                </div>
                <div className="vfx-cutin-copy">
                  <span className="vfx-cutin-label">{cutIn.label}</span>
                  <strong className="vfx-cutin-name">{cutIn.name}</strong>
                  <span className="vfx-cutin-stats">{cutIn.stats}</span>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body
      )}
    </>
  );
}
