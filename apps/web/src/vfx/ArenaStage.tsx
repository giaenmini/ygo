import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CardDefinition, PlayerSnapshot } from '@card-game/game-core';
import { getCardArtUrl } from '../lib/cardArt';
import { bindSfxUnlock } from './sfx';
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

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
  width: number;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shard: boolean;
}

interface SlashTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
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

function cssEsc(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

function centerOf(el: Element | null | undefined): { x: number; y: number } | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function getSlotElement(
  isSelf: boolean,
  slotIndex: number,
  isEmz: boolean
): Element | null {
  if (isEmz) {
    return document.querySelectorAll('.arena-main .emz-slot')[slotIndex] ?? null;
  }
  const grids = document.querySelectorAll('.arena-main .wing-center .mmz-grid');
  const row = grids[isSelf ? 1 : 0];
  return row?.children[slotIndex] ?? null;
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

function getFrameColor(def: CardDefinition | null): string {
  if (!def) return '#e4c171';
  if (def.monsterFrame === 'FUSION') return '#b086e6';
  if (def.monsterFrame === 'XYZ') return '#d4d9e3';
  if (def.monsterFrame === 'SYNCHRO') return '#f0f3fa';
  if (def.kind === 'SPELL') return '#45bfa0';
  if (def.kind === 'TRAP') return '#d86e9e';
  return '#e4c171';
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
    rings: ShockRing[];
    particles: SparkParticle[];
    slashes: SlashTrail[];
    sweeps: HorizonSweep[];
    dialFlare: number;
    pointerX: number;
    pointerY: number;
  }>({
    rings: [],
    particles: [],
    slashes: [],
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

      for (let i = fx.rings.length - 1; i >= 0; i -= 1) {
        const ring = fx.rings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          fx.rings.splice(i, 1);
          continue;
        }
        const p = ring.life / ring.maxLife;
        const ease = 1 - Math.pow(1 - p, 3);
        const rad = ring.r + (ring.maxR - ring.r) * ease;
        fgCtx.save();
        fgCtx.globalAlpha = (1 - p) * ring.alpha;
        fgCtx.strokeStyle = ring.color;
        fgCtx.lineWidth = Math.max(1, ring.width * (1 - p * 0.72));
        fgCtx.beginPath();
        fgCtx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
        fgCtx.stroke();
        fgCtx.restore();
      }

      for (let i = fx.slashes.length - 1; i >= 0; i -= 1) {
        const sl = fx.slashes[i];
        sl.life += dt;
        if (sl.life >= sl.maxLife) {
          fx.slashes.splice(i, 1);
          continue;
        }
        const p = sl.life / sl.maxLife;
        const head = Math.min(1, p * 2.2);
        const tail = Math.max(0, (p - 0.3) * 1.45);
        const sx = sl.x1 + (sl.x2 - sl.x1) * tail;
        const sy = sl.y1 + (sl.y2 - sl.y1) * tail;
        const ex = sl.x1 + (sl.x2 - sl.x1) * head;
        const ey = sl.y1 + (sl.y2 - sl.y1) * head;
        fgCtx.save();
        fgCtx.globalAlpha = 1 - p;
        fgCtx.strokeStyle = sl.color;
        fgCtx.lineCap = 'round';
        fgCtx.lineWidth = 7 * (1 - p * 0.65);
        fgCtx.beginPath();
        fgCtx.moveTo(sx, sy);
        fgCtx.lineTo(ex, ey);
        fgCtx.stroke();
        fgCtx.strokeStyle = '#fff6dc';
        fgCtx.lineWidth = 2.4 * (1 - p * 0.7);
        fgCtx.beginPath();
        fgCtx.moveTo(sx, sy);
        fgCtx.lineTo(ex, ey);
        fgCtx.stroke();
        fgCtx.restore();
      }

      for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
        const pt = fx.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          fx.particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.vx *= 0.975;
        pt.vy *= 0.985;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        const p = pt.life / pt.maxLife;
        fgCtx.save();
        fgCtx.globalAlpha = 1 - p;
        fgCtx.translate(pt.x, pt.y);
        fgCtx.rotate(pt.rot);
        fgCtx.fillStyle = pt.color;
        if (pt.shard) {
          const s = pt.size;
          fgCtx.beginPath();
          fgCtx.moveTo(-s, -s * 0.45);
          fgCtx.lineTo(s * 0.9, -s * 0.75);
          fgCtx.lineTo(s * 0.55, s * 0.8);
          fgCtx.lineTo(-s * 0.75, s * 0.6);
          fgCtx.closePath();
          fgCtx.fill();
        } else {
          fgCtx.beginPath();
          fgCtx.arc(0, 0, pt.size * (1 - p * 0.4), 0, Math.PI * 2);
          fgCtx.fill();
        }
        fgCtx.restore();
      }
    };

    rafId = window.requestAnimationFrame(frame);

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      color: string,
      opts: { speed?: number; size?: number; gravity?: number; shard?: boolean } = {}
    ) => {
      if (reduced) return;
      const fx = fxStateRef.current;
      const speed = opts.speed ?? 260;
      const size = opts.size ?? 4;
      const gravity = opts.gravity ?? 360;
      const shard = opts.shard ?? false;
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.95);
        fx.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (shard ? 70 : 0),
          size: size * (0.55 + Math.random() * 0.9),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          color,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.42,
          gravity,
          shard,
        });
      }
    };

    const spawnRing = (x: number, y: number, maxR: number, color: string, width = 4, maxLife = 0.5) => {
      if (reduced) return;
      fxStateRef.current.rings.push({
        x,
        y,
        r: 10,
        maxR,
        color,
        alpha: 0.92,
        width,
        life: 0,
        maxLife,
      });
    };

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
      const midX = window.innerWidth * 0.5;
      const midY = window.innerHeight * 0.45;

      for (const ev of events) {
        if (ev.type === 'ATTACK_DECLARED') {
          const from = centerOf(document.querySelector(`[data-iid="${cssEsc(ev.attackerId)}"]`));
          let to: { x: number; y: number } | null = null;
          if (ev.targetId) {
            to = centerOf(document.querySelector(`[data-iid="${cssEsc(ev.targetId)}"]`));
          } else if (ev.targetSlot !== undefined) {
            to = centerOf(getSlotElement(ev.playerId !== myId, ev.targetSlot, false));
          } else {
            to = centerOf(
              document.querySelector(
                ev.playerId === myId ? '.arena-main .hud-top .stat-lp' : '.arena-main .hud-bottom .stat-lp'
              )
            );
          }
          if (from && to && !reduced) {
            fx.slashes.push({
              x1: from.x,
              y1: from.y,
              x2: to.x,
              y2: to.y,
              color: '#e4c171',
              life: 0,
              maxLife: 0.34,
            });
            spawnRing(to.x, to.y, 110, '#e8766b', 4, 0.38);
            spawnBurst(to.x, to.y, 18, '#f3dc9f', { speed: 290, size: 3.4, gravity: 180 });
          }
          fx.dialFlare = Math.max(fx.dialFlare, 0.8);
          triggerShake(false);
        } else if (ev.type === 'CARD_DESTROYED') {
          const pt = centerOf(document.querySelector(`[data-iid="${cssEsc(ev.instanceId)}"]`)) ?? {
            x: midX,
            y: midY,
          };
          spawnRing(pt.x, pt.y, 128, '#e8766b', 4.5, 0.46);
          spawnBurst(pt.x, pt.y, 20, '#8a8274', { speed: 260, size: 6.2, gravity: 520, shard: true });
          spawnBurst(pt.x, pt.y, 12, '#e4c171', { speed: 300, size: 3.2, gravity: 240 });
          triggerShake(false);
        } else if (ev.type === 'MONSTER_SUMMONED') {
          const def = ev.faceDown ? null : findVisibleSummonedDef(ev.instanceId, nextSnap);
          const color = getFrameColor(def);
          const pt = centerOf(getSlotElement(ev.playerId === myId, ev.slotIndex, ev.zone === 'EMZ')) ?? {
            x: midX,
            y: midY,
          };
          if (!ev.faceDown) {
            spawnRing(pt.x, pt.y, def && (def.monsterFrame || (def.level ?? 0) >= 7) ? 185 : 92, color, 4, 0.56);
            spawnBurst(pt.x, pt.y, def?.monsterFrame ? 32 : 12, color, {
              speed: def?.monsterFrame ? 340 : 170,
              size: def?.monsterFrame ? 4.4 : 2.8,
              gravity: 160,
            });
            if (def?.monsterFrame === 'FUSION' || def?.monsterFrame === 'XYZ' || def?.monsterFrame === 'SYNCHRO') {
              spawnRing(pt.x, pt.y, 240, '#f3dc9f', 2.5, 0.72);
            }
          }
          if (def) {
            const meta = getBossMeta(def);
            if (meta && !reduced) {
              fx.dialFlare = 1;
              triggerShake(true);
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
          const col = ev.type === 'TRAP_TRIGGERED' ? '#d86e9e' : '#45bfa0';
          spawnRing(midX, midY, 175, col, 3.5, 0.52);
          spawnBurst(midX, midY, 16, col, { speed: 220, size: 3.2, gravity: 80 });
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
          const pt = centerOf(lpEl) ?? { x: midX, y: midY };
          spawnBurst(pt.x, pt.y, heavy ? 26 : 12, '#e8766b', { speed: 260, size: 3.6, gravity: 320 });
        } else if (ev.type === 'HEALED') {
          const lpEl = document.querySelector(
            ev.targetPlayerId === myId
              ? '.arena-main .hud-bottom .stat-lp'
              : '.arena-main .hud-top .stat-lp'
          );
          pulseClass(lpEl, 'vfx-lp-heal', 460);
          flashVignette('HEAL');
          const pt = centerOf(lpEl) ?? { x: midX, y: midY };
          spawnBurst(pt.x, pt.y, 14, '#7ee2a0', { speed: 180, size: 3, gravity: -120 });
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
        } else if (ev.type === 'MATCH_ENDED' && !reduced) {
          const win = ev.winnerId === myId;
          spawnRing(midX, midY, Math.max(window.innerWidth, window.innerHeight) * 0.55, win ? '#e4c171' : '#b8392f', 5, 0.9);
          spawnBurst(midX, midY, 56, win ? '#e4c171' : '#8a8274', {
            speed: 440,
            size: 5,
            gravity: 220,
            shard: true,
          });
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
