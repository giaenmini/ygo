import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const web = join(process.cwd(), 'apps', 'web')
const src = join(web, 'src')
const fail = (msg) => {
  console.error('DỪNG, chưa ghi gì: ' + msg)
  process.exit(1)
}
if (!existsSync(src)) fail('hãy chạy tại thư mục gốc card-game')

const assets = ['magic_01', 'magic_03', 'slash_01', 'slash_02', 'star_02', 'circle_05', 'light_01']
  .map((n) => `assets/vfx/${n}.png`)
  .concat('assets/ui/panel-border-010.png')
for (const a of assets) if (!existsSync(join(web, 'public', a))) fail('thiếu ' + a)

const files = new Map()
const open = (name) => {
  if (!files.has(name)) {
    const raw = readFileSync(join(src, name), 'utf8')
    files.set(name, { crlf: raw.includes('\r\n'), text: raw.replaceAll('\r\n', '\n') })
  }
  return files.get(name)
}
const swap = (name, pattern, next) => {
  const f = open(name)
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'
  const hits = f.text.match(new RegExp(pattern.source, flags))?.length ?? 0
  if (hits !== 1) fail(`${name}: mẫu ${pattern.source.slice(0, 50)} khớp ${hits} lần`)
  f.text = f.text.replace(pattern, () => next)
}

const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.css') ? [join(d, e.name)] : [])
const css = walk(src).filter((p) => !p.endsWith('frame-9slice.css')).map((p) => readFileSync(p, 'utf8')).join('\n')
const clash = css.match(/\.(turn-banner|cd-card|stat-lp)[\w-]*(\.[\w-]+)*::?after/)
if (clash) fail('CSS đã dùng ' + clash[0] + ', cần gửi lại cho mình file CSS đó')

if (open('vfx/VFXOverlay.tsx').text.includes('Sprite')) fail('bản vá này đã được áp dụng')
if (!open('vfx/VFXOverlay.tsx').text.includes('function impact(')) fail('VFXOverlay.tsx khác bản đã gửi')

open('vfx/VFXOverlay.tsx').text = `import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Application, Assets, Sprite, Texture } from 'pixi.js';
import { findVisibleSummonedDef, subscribeArenaSprite, subscribeArenaVfx } from './vfxBus';

const COLORS: Record<string, number> = { FUSION: 0xb98cf0, XYZ: 0xffd45c, SYNCHRO: 0xf4f7ff };
const GOLD = 0xf2d388;
const TRAP = 0xd88aa8;
const NAMES = ['magic_01', 'magic_03', 'slash_01', 'slash_02', 'star_02', 'circle_05', 'light_01'] as const;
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
    spark.scale.set((22 + Math.random() * 18) / tex.star_02.width);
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
    const size = Math.max(r.width, r.height) * (big ? 3.2 : 2.3);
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
            shot(app, tex.slash_01, { x, y, size: size * 2.6, turn: -0.7, spin: 0.5, dur: 0.3 });
            shot(app, tex.slash_02, { x, y, size: size * 1.9, turn: 0.8, tint: GOLD, dur: 0.24 });
            sparks(app, tex, x, y, 6, size * 1.1);
          } else {
            shot(app, tex.circle_05, { x, y, size: size * 1.8, to: 1.4, tint: 0xe8766b, dur: 0.4 });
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
              shot(app, tex.magic_03, { x, y, size, tint, spin: 2.2, dur: 0.8 });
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
`

swap('vfx/vfxBus.ts', /export function emitArenaVfx\(/, `export interface ArenaSpritePacket {
  kind: 'slash' | 'shatter';
  x: number;
  y: number;
  size: number;
}

const spriteListeners = new Set<(packet: ArenaSpritePacket) => void>();

export function subscribeArenaSprite(listener: (packet: ArenaSpritePacket) => void): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

export function emitArenaSprite(packet: ArenaSpritePacket): void {
  for (const listener of spriteListeners) listener(packet);
}

export function emitArenaVfx(`)

const motion = 'vfx/cardMotion.ts'
swap(motion, /import \{ getCardArtSrc \} from '\.\.\/home\/homeData';\n/, `import { getCardArtSrc } from '../home/homeData';
import { emitArenaSprite } from './vfxBus';
`)
swap(motion, /function spawnImpactFlash\([\s\S]*?\n}\n\n/, '')
swap(motion, /spawnImpactFlash\(ax \+ hitX, ay \+ hitY\)/, "emitArenaSprite({ kind: 'slash', x: ax + hitX, y: ay + hitY, size: Math.max(tRect.height, 60) })")

const board = 'fxBoard.ts'
swap(board, /import \{ clearFx \} from '\.\/fxQueue';\n/, `import { clearFx } from './fxQueue';
import { emitArenaSprite } from './vfx/vfxBus';
`)
swap(board, /function burst\([\s\S]*?\n}\n\n/, '')
swap(board, /burst\(v\.rect, '#e4572e', 26, 170\);/, "emitArenaSprite({ kind: 'shatter', ...mid(v.rect), size: v.rect.height });")

const stage = 'vfx/ArenaStage.tsx'
swap(stage, /interface ShockRing \{[\s\S]*?(?=interface HorizonSweep)/, '')
swap(stage, /    rings: ShockRing\[\];\n    particles: SparkParticle\[\];\n    slashes: SlashTrail\[\];\n/, '')
swap(stage, /    rings: \[\],\n    particles: \[\],\n    slashes: \[\],\n/, '')
swap(stage, /      for \(let i = fx\.rings\.length - 1;[\s\S]*?(?=    };\n\n    rafId = window\.requestAnimationFrame\(frame\);)/, '')
swap(stage, /    const spawnBurst = \([\s\S]*?(?=    const triggerShake)/, '')
swap(stage, /function getSlotElement\([\s\S]*?\n}\n\n/, '')
swap(stage, /        if \(ev\.type === 'ATTACK_DECLARED'\) \{[\s\S]*?(?=        } else if \(ev\.type === 'MONSTER_SUMMONED'\))/, `        if (ev.type === 'ATTACK_DECLARED') {
          fx.dialFlare = Math.max(fx.dialFlare, 0.8);
          triggerShake(false);
        } else if (ev.type === 'CARD_DESTROYED') {
          triggerShake(false);
`)
swap(stage, /          const col = ev\.type === 'TRAP_TRIGGERED'[\s\S]*?(?=          fx\.dialFlare = Math\.max\(fx\.dialFlare, 0\.65\);)/, '')
swap(stage, /          const pt = centerOf\(lpEl\) \?\? \{ x: midX, y: midY \};\n          spawnBurst\(pt\.x, pt\.y, heavy[^\n]*\n/, '')
swap(stage, /          const pt = centerOf\(lpEl\) \?\? \{ x: midX, y: midY \};\n          spawnBurst\(pt\.x, pt\.y, 14[^\n]*\n/, '')
swap(stage, /        } else if \(ev\.type === 'MATCH_ENDED' && !reduced\) \{[\s\S]*?(?=        }\n      }\n    }\);)/, '')
swap(stage, /      const midX = window\.innerWidth \* 0\.5;\n/, '')
swap(stage, /function centerOf\([\s\S]*?\n}\n\n/, '')
swap(stage, /function cssEsc\([\s\S]*?\n}\n\n/, '')
swap(stage, /import \{ VFXOverlay \} from '\.\/VFXOverlay';\n/, `import { VFXOverlay } from './VFXOverlay';
import './frame-9slice.css';
`)

const frame = `.arena-main .stat-lp { position: relative; }
.cd-card { position: relative; }
.turn-banner::after, .cd-card::after, .arena-main .stat-lp::after { content: ''; position: absolute; inset: 0; box-sizing: border-box; border: 12px solid transparent; border-image-source: url('/assets/ui/panel-border-010.png'); border-image-slice: 16; border-image-width: 12px; border-image-repeat: stretch; filter: sepia(1) saturate(2.4) brightness(0.9); pointer-events: none; z-index: 5; }
.arena-main .stat-lp::after { border-width: 8px; border-image-width: 8px; }
.arena-main .hud-top .stat-lp::after { filter: sepia(1) saturate(2.4) hue-rotate(-35deg) brightness(0.8); }
`

for (const [name, f] of files) writeFileSync(join(src, name), f.crlf ? f.text.replaceAll('\n', '\r\n') : f.text, 'utf8')
writeFileSync(join(src, 'vfx', 'frame-9slice.css'), frame, 'utf8')
console.log('Đã vá ' + files.size + ' file và thêm vfx/frame-9slice.css')
