import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { punch } from './punch';
import { Application, Assets, Sprite, Texture } from 'pixi.js';
import {
  findVisibleSummonedDef,
  isBossCutinReady,
  isBossSummonDef,
  isReviveBatch,
  playSummonSfx,
  setVfxOverlayReady,
  subscribeArenaBossBurst,
  subscribeArenaSprite,
  subscribeArenaVfx,
} from './vfxBus';

const COLORS: Record<string, number> = { FUSION: 0xb98cf0, XYZ: 0xffd45c, SYNCHRO: 0xf4f7ff };
const GOLD = 0xf2d388;
const TRAP = 0xd88aa8;
const NAMES = ['magic_01', 'slash_01', 'slash_02', 'star_02', 'circle_05', 'light_01'] as const;
type Name = (typeof NAMES)[number];
type Textures = Record<Name, Texture>;

interface Shot {
  x: number;
  y: number;
  size: number;
  to?: number;
  tint?: number;
  flat?: number;
  turn?: number;
  spin?: number;
  dur: number;
  ease?: string;
}

async function loadTextures(): Promise<Textures> {
  const list = await Promise.all(
    NAMES.map(async (n) => [n, await Assets.load<Texture>(import.meta.env.BASE_URL + 'assets/vfx/' + n + '.png')] as const)
  );
  return Object.fromEntries(list) as Textures;
}

function shot(app: Application, texture: Texture, o: Shot, isDisposed: () => boolean) {
  if (isDisposed()) return;
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.blendMode = 'add';
  sprite.tint = o.tint ?? 0xffffff;
  sprite.rotation = o.turn ?? 0;
  const flat = o.flat ?? 1;
  const base = o.size / texture.width;
  const state = { k: 0 };
  const draw = () => {
    if (isDisposed() || sprite.destroyed) {
      gsap.killTweensOf(state);
      return;
    }
    const s = base * (0.45 + state.k * ((o.to ?? 1) - 0.45));
    sprite.scale.set(s, s * flat);
    sprite.position.set(o.x, o.y);
    sprite.rotation = (o.turn ?? 0) + (o.spin ?? 0) * state.k;
    sprite.alpha = state.k < 0.35 ? 1 : Math.max(0, (1 - state.k) / 0.65);
  };
  draw();
  app.stage.addChild(sprite);
  gsap.to(state, {
    k: 1,
    duration: o.dur,
    ease: o.ease ?? 'power2.out',
    onUpdate: draw,
    onComplete: () => {
      if (!sprite.destroyed) sprite.destroy();
    },
  });
}

function sparks(
  app: Application,
  tex: Textures,
  x: number,
  y: number,
  count: number,
  reach: number,
  tint: number,
  isDisposed: () => boolean
) {
  for (let i = 0; i < count; i += 1) {
    if (isDisposed()) return;
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.8;
    const d = reach * (0.55 + Math.random() * 0.45);
    const spark = new Sprite(tex.star_02);
    spark.anchor.set(0.5);
    spark.blendMode = 'add';
    spark.tint = tint;
    spark.position.set(x, y);
    spark.scale.set((38 + Math.random() * 30) / tex.star_02.width);
    app.stage.addChild(spark);
    gsap.to(spark, {
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      alpha: 0,
      rotation: 1.6,
      duration: 0.32 + Math.random() * 0.14,
      ease: 'expo.out',
      onUpdate: () => {
        if (isDisposed() || spark.destroyed) gsap.killTweensOf(spark);
      },
      onComplete: () => {
        if (!spark.destroyed) spark.destroy();
      },
    });
  }
}

const boardEl = (id: string) =>
  document.querySelector<HTMLElement>('.arena-main [data-iid="' + CSS.escape(id) + '"]');

function mount(host: HTMLDivElement) {
  const app = new Application();
  let disposed = false;
  const isDisposed = () => disposed;
  const offs: (() => void)[] = [];
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const summon = (tex: Textures, el: HTMLElement, color: number, big: boolean) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height * 0.82;
    const size = Math.max(r.width, r.height) * (big ? 4 : 3);
    if (big && !window.matchMedia('(pointer: coarse), (max-height: 520px)').matches) shot(app, tex.light_01, { x, y: r.y + r.height / 2, size: size * 1.3, tint: color, dur: 0.8 }, isDisposed);
    shot(app, tex.magic_01, { x, y, size, tint: color, flat: 0.45, spin: 1.8, dur: 0.75 }, isDisposed);
    shot(app, tex.circle_05, { x, y, size, to: 1.5, tint: color, flat: 0.4, dur: 0.5 }, isDisposed);
    (window.matchMedia('(pointer: coarse), (max-height: 520px)').matches ? null : document.querySelector('.arena-main .field-wings'))?.animate(
      [0, 1, -0.7, 0.4, -0.2, 0].map((k) => ({ translate: '0 ' + k * (big ? 13 : 6) + 'px' })),
      { duration: big ? 440 : 300 }
    );
  };

  const bossBurst = (tex: Textures, x: number, y: number, size: number, color: number) => {
    const core = Math.max(220, size * 4.4);
    shot(app, tex.light_01, { x, y, size: core * 1.35, to: 1.3, tint: color, dur: 0.62, ease: 'power3.out' }, isDisposed);
    shot(app, tex.magic_01, { x, y: y + size * 0.24, size: core * 1.05, to: 1.28, tint: color, flat: 0.46, spin: 2.3, dur: 0.68 }, isDisposed);
    shot(app, tex.circle_05, { x, y: y + size * 0.16, size: core, to: 1.9, tint: color, flat: 0.42, dur: 0.48, ease: 'expo.out' }, isDisposed);
    sparks(app, tex, x, y, 10, size * 2.1, color, isDisposed);
  };

  const ready = app
    .init({ backgroundAlpha: 0, resizeTo: window, antialias: !window.matchMedia('(pointer: coarse), (max-height: 520px)').matches, autoDensity: true, resolution: window.matchMedia('(pointer: coarse), (max-height: 520px)').matches ? 1 : Math.min(window.devicePixelRatio, 2) })
    .then(async () => {
      const tex = await loadTextures();
      if (disposed) return;
      host.appendChild(app.canvas);
      app.stop();
      let drawn = false;
      const renderWhenBusy = () => {
        const active = app.stage.children.length > 0;
        if (active || drawn) app.render();
        drawn = active;
      };
      gsap.ticker.add(renderWhenBusy);
      offs.push(() => gsap.ticker.remove(renderWhenBusy));
      setVfxOverlayReady(true);
      offs.push(
        subscribeArenaBossBurst(({ x, y, size, color }) => {
          if (calm() || disposed) return;
          bossBurst(tex, x, y, size, color);
        }),
        subscribeArenaSprite(({ kind, x, y, size }) => {
          if (calm() || disposed) return;
          if (kind === 'slash') {
            shot(app, tex.slash_01, { x, y, size: size * 3.6, turn: -0.7, spin: 0.5, dur: 0.45 }, isDisposed);
            shot(app, tex.slash_02, { x, y, size: size * 2.8, turn: 0.8, tint: GOLD, dur: 0.38 }, isDisposed);
            sparks(app, tex, x, y, 7, size * 1.4, GOLD, isDisposed);
          } else {
            sparks(app, tex, x, y, 8, size * 1.3, GOLD, isDisposed);
          }
        }),
        subscribeArenaVfx(({ events, myId, snapshot }) => {
          if (calm()) return;
          const revive = isReviveBatch(events);
          for (const ev of events) {
            if (ev.type === 'SPELL_CAST' || ev.type === 'TRAP_TRIGGERED' || ev.type === 'EFFECT_ACTIVATED') {
              const id = 'instanceId' in ev ? String(ev.instanceId) : '';
              const r = id ? boardEl(id)?.getBoundingClientRect() : undefined;
              const x = r ? r.x + r.width / 2 : window.innerWidth / 2;
              const y = r ? r.y + r.height / 2 : window.innerHeight / 2;
              const size = r ? Math.max(r.width, r.height) * 2.6 : 360;
              const tint = ev.type === 'TRAP_TRIGGERED' ? TRAP : GOLD;
              shot(app, tex.magic_01, { x, y, size, tint, spin: 2.2, dur: 0.9 }, isDisposed);
              shot(app, tex.light_01, { x, y, size: size * 0.9, tint, dur: 0.55 }, isDisposed);
            } else if (ev.type === 'MATCH_ENDED') {
              const x = window.innerWidth / 2;
              const y = window.innerHeight / 2;
              const tint = ev.winnerId === myId ? GOLD : TRAP;
              shot(app, tex.light_01, { x, y, size: window.innerWidth * 0.9, tint, dur: 1.2 }, isDisposed);
              shot(app, tex.circle_05, { x, y, size: window.innerWidth * 0.6, to: 1.5, tint, dur: 0.9 }, isDisposed);
            } else if (ev.type === 'MONSTER_SUMMONED' && !ev.faceDown) {
              const def = findVisibleSummonedDef(ev.instanceId, snapshot);
              if (isBossSummonDef(def) && isBossCutinReady()) continue;
              const special = !!def?.monsterFrame && def.monsterFrame in COLORS;
              const big = special || revive || (def?.level ?? 0) >= 7;
              const color = COLORS[def?.monsterFrame ?? ''] ?? GOLD;
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  if (disposed) return;
                  const el = boardEl(ev.instanceId);
                  if (!el) {
                    playSummonSfx(def, revive);
                    return;
                  }
                  const slam = el.animate(
                    [
                      { translate: '0 -150px', scale: '2', opacity: 0, easing: 'cubic-bezier(.22,.6,.36,1)' },
                      { translate: '0 -30px', scale: '1.45', opacity: 1, offset: 0.67, easing: 'cubic-bezier(.64,0,.78,0)' },
                      { translate: '0 0', scale: '1', opacity: 1 },
                    ],
                    { duration: 390 }
                  );
                  slam.onfinish = () => {
                    if (disposed) return;
                    playSummonSfx(def, revive);
                    summon(tex, el, color, big);
                    punch(el, big);
                  };
                })
              );
            }
          }
        })
      );
    })
    .catch((error: unknown) => console.error(error));

  return () => {
    disposed = true;
    setVfxOverlayReady(false);
    offs.forEach((off) => off());
    void ready.then(() => app.destroy(true, { children: true }));
  };
}

export function VFXOverlay() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => (hostRef.current ? mount(hostRef.current) : undefined), []);
  return <div ref={hostRef} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 105, pointerEvents: 'none', mixBlendMode: 'screen' }} />;
}
