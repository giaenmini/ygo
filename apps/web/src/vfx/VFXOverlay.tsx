import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Application, Assets, Sprite, Texture } from 'pixi.js';
import { findVisibleSummonedDef, subscribeArenaSprite, subscribeArenaVfx } from './vfxBus';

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
}

async function loadTextures(): Promise<Textures> {
  const list = await Promise.all(
    NAMES.map(async (n) => [n, await Assets.load<Texture>(import.meta.env.BASE_URL + 'assets/vfx/' + n + '.png')] as const)
  );
  return Object.fromEntries(list) as Textures;
}

function shot(app: Application, texture: Texture, o: Shot) {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.blendMode = 'add';
  sprite.tint = o.tint ?? 0xffffff;
  sprite.rotation = o.turn ?? 0;
  const flat = o.flat ?? 1;
  const base = o.size / texture.width;
  const state = { k: 0 };
  const draw = () => {
    const s = base * (0.45 + state.k * ((o.to ?? 1) - 0.45));
    sprite.scale.set(s, s * flat);
    sprite.position.set(o.x, o.y);
    sprite.rotation = (o.turn ?? 0) + (o.spin ?? 0) * state.k;
    sprite.alpha = state.k < 0.5 ? 1 : (1 - state.k) * 2;
  };
  draw();
  app.stage.addChild(sprite);
  gsap.to(state, { k: 1, duration: o.dur, ease: 'power2.out', onUpdate: draw, onComplete: () => sprite.destroy() });
}

function sparks(app: Application, tex: Textures, x: number, y: number, count: number, reach: number) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.8;
    const d = reach * (0.55 + Math.random() * 0.45);
    const spark = new Sprite(tex.star_02);
    spark.anchor.set(0.5);
    spark.blendMode = 'add';
    spark.tint = GOLD;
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
      onComplete: () => spark.destroy(),
    });
  }
}

const boardEl = (id: string) =>
  document.querySelector<HTMLElement>('.arena-main [data-iid="' + CSS.escape(id) + '"]');

function mount(host: HTMLDivElement) {
  const app = new Application();
  let disposed = false;
  const offs: (() => void)[] = [];
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const summon = (tex: Textures, el: HTMLElement, color: number, big: boolean) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height * 0.82;
    const size = Math.max(r.width, r.height) * (big ? 4 : 3);
    if (big) shot(app, tex.light_01, { x, y: r.y + r.height / 2, size: size * 1.3, tint: color, dur: 0.8 });
    shot(app, tex.magic_01, { x, y, size, tint: color, flat: 0.45, spin: 1.8, dur: 0.75 });
    shot(app, tex.circle_05, { x, y, size, to: 1.5, tint: color, flat: 0.4, dur: 0.5 });
    document.querySelector('.arena-main .field-wings')?.animate(
      [0, 1, -0.7, 0.4, -0.2, 0].map((k) => ({ translate: '0 ' + k * (big ? 13 : 6) + 'px' })),
      { duration: big ? 440 : 300 }
    );
  };

  const ready = app
    .init({ backgroundAlpha: 0, resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 2) })
    .then(async () => {
      const tex = await loadTextures();
      if (disposed) return;
      host.appendChild(app.canvas);
      offs.push(
        subscribeArenaSprite(({ kind, x, y, size }) => {
          if (calm() || disposed) return;
          if (kind === 'slash') {
            shot(app, tex.slash_01, { x, y, size: size * 3.6, turn: -0.7, spin: 0.5, dur: 0.45 });
            shot(app, tex.slash_02, { x, y, size: size * 2.8, turn: 0.8, tint: GOLD, dur: 0.38 });
            sparks(app, tex, x, y, 7, size * 1.4);
          } else {
            sparks(app, tex, x, y, 8, size * 1.3);
          }
        }),
        subscribeArenaVfx(({ events, myId, snapshot }) => {
          if (calm()) return;
          for (const ev of events) {
            if (ev.type === 'SPELL_CAST' || ev.type === 'TRAP_TRIGGERED' || ev.type === 'EFFECT_ACTIVATED') {
              const id = 'instanceId' in ev ? String(ev.instanceId) : '';
              const r = id ? boardEl(id)?.getBoundingClientRect() : undefined;
              const x = r ? r.x + r.width / 2 : window.innerWidth / 2;
              const y = r ? r.y + r.height / 2 : window.innerHeight / 2;
              const size = r ? Math.max(r.width, r.height) * 2.6 : 360;
              const tint = ev.type === 'TRAP_TRIGGERED' ? TRAP : GOLD;
              shot(app, tex.magic_01, { x, y, size, tint, spin: 2.2, dur: 0.9 });
              shot(app, tex.light_01, { x, y, size: size * 0.9, tint, dur: 0.55 });
            } else if (ev.type === 'MATCH_ENDED') {
              const x = window.innerWidth / 2;
              const y = window.innerHeight / 2;
              const tint = ev.winnerId === myId ? GOLD : TRAP;
              shot(app, tex.light_01, { x, y, size: window.innerWidth * 0.9, tint, dur: 1.2 });
              shot(app, tex.circle_05, { x, y, size: window.innerWidth * 0.6, to: 1.5, tint, dur: 0.9 });
            } else if (ev.type === 'MONSTER_SUMMONED' && !ev.faceDown) {
              const def = findVisibleSummonedDef(ev.instanceId, snapshot);
              const special = !!def?.monsterFrame && def.monsterFrame in COLORS;
              const big = special || (def?.level ?? 0) >= 7;
              const color = COLORS[def?.monsterFrame ?? ''] ?? GOLD;
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const el = boardEl(ev.instanceId);
                  if (!el || disposed) return;
                  gsap
                    .timeline()
                    .fromTo(el, { y: -150, scale: 2, opacity: 0 }, { y: -30, scale: 1.45, opacity: 1, duration: 0.26, ease: 'power2.out' })
                    .to(el, { y: 0, scale: 1, duration: 0.13, ease: 'power4.in' })
                    .add(() => summon(tex, el, color, big))
                    .set(el, { clearProps: 'transform,opacity' });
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
    offs.forEach((off) => off());
    void ready.then(() => app.destroy(true, { children: true }));
  };
}

export function VFXOverlay() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => (hostRef.current ? mount(hostRef.current) : undefined), []);
  return <div ref={hostRef} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 105, pointerEvents: 'none', mixBlendMode: 'screen' }} />;
}
