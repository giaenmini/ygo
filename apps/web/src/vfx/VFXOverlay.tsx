import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Application, Graphics } from 'pixi.js';
import { findVisibleSummonedDef, subscribeArenaVfx } from './vfxBus';

const COLORS: Record<string, number> = { FUSION: 0xb98cf0, XYZ: 0xffd45c, SYNCHRO: 0xf4f7ff };

function impact(app: Application, el: HTMLElement, color: number, big: boolean) {
  const r = el.getBoundingClientRect();
  const x = r.x + r.width / 2;
  const y = r.y + r.height / 2;
  const add = (g: Graphics) => {
    g.position.set(x, y);
    g.blendMode = 'add';
    app.stage.addChild(g);
    return g;
  };
  const done = (g: Graphics) => () => g.destroy();
  const rays = add(new Graphics());
  const count = big ? 18 : 11;
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const len = (big ? 300 : 170) * (0.55 + Math.random() * 0.6);
    rays.poly([0, 0, Math.cos(a - 0.04) * len, Math.sin(a - 0.04) * len, Math.cos(a + 0.04) * len, Math.sin(a + 0.04) * len]).fill({ color, alpha: 0.65 });
  }
  gsap.fromTo(rays.scale, { x: 0.15, y: 0.1 }, { x: 1, y: 0.7, duration: 0.3, ease: 'expo.out' });
  gsap.to(rays, { alpha: 0, rotation: 0.35, duration: 0.65, ease: 'power2.in', onComplete: done(rays) });
  const ring = add(new Graphics().ellipse(0, r.height * 0.4, r.width * 0.6, r.width * 0.22).stroke({ width: 6, color }));
  gsap.to(ring.scale, { x: big ? 3.4 : 2.2, y: big ? 3.4 : 2.2, duration: 0.55, ease: 'power3.out' });
  gsap.to(ring, { alpha: 0, duration: 0.55, onComplete: done(ring) });
  for (let i = 0; i < (big ? 46 : 22); i += 1) {
    const spark = add(new Graphics().circle(0, 0, 1.5 + Math.random() * 3).fill(color));
    const a = Math.random() * Math.PI * 2;
    const d = (big ? 240 : 140) * (0.4 + Math.random());
    gsap.to(spark, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, alpha: 0, duration: 0.45 + Math.random() * 0.4, ease: 'expo.out', onComplete: done(spark) });
  }
  const power = big ? 13 : 6;
  document.querySelector('.arena-main .field-wings')?.animate(
    [0, 1, -0.7, 0.4, -0.2, 0].map((k) => ({ translate: '0 ' + k * power + 'px' })),
    { duration: big ? 440 : 300 }
  );
}

function mount(host: HTMLDivElement) {
  const app = new Application();
  let disposed = false;
  let off = () => {};
  const ready = app
    .init({ backgroundAlpha: 0, resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 2) })
    .then(() => {
      if (disposed) return;
      host.appendChild(app.canvas);
      off = subscribeArenaVfx(({ events, snapshot }) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        for (const ev of events) {
          if (ev.type !== 'MONSTER_SUMMONED' || ev.faceDown) continue;
          const def = findVisibleSummonedDef(ev.instanceId, snapshot);
          const big = !!def && (!!def.monsterFrame && def.monsterFrame in COLORS || (def.level ?? 0) >= 7);
          const color = COLORS[def?.monsterFrame ?? ''] ?? 0xf2b84b;
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const el = document.querySelector<HTMLElement>('.arena-main [data-iid="' + CSS.escape(ev.instanceId) + '"]');
              if (!el || disposed) return;
              gsap
                .timeline()
                .fromTo(el, { y: -150, scale: 2, opacity: 0 }, { y: -30, scale: 1.45, opacity: 1, duration: 0.26, ease: 'power2.out' })
                .to(el, { y: 0, scale: 1, duration: 0.13, ease: 'power4.in' })
                .add(() => impact(app, el, color, big))
                .set(el, { clearProps: 'transform,opacity' });
            })
          );
        }
      });
    });
  return () => {
    disposed = true;
    off();
    void ready.then(() => app.destroy(true, { children: true }));
  };
}

export function VFXOverlay() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => (hostRef.current ? mount(hostRef.current) : undefined), []);
  return <div ref={hostRef} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 105, pointerEvents: 'none' }} />;
}
