const lite = () =>
  window.matchMedia('(pointer: coarse), (max-height: 520px)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cancelById = (el: HTMLElement, id: string) => {
  if (typeof el.getAnimations !== 'function') return;
  for (const a of el.getAnimations()) {
    if (a.id === id) a.cancel();
  }
};

const clearMotionProps = (el: HTMLElement) => {
  el.style.removeProperty('scale');
  el.style.removeProperty('translate');
};

const runSafeAnim = (
  el: HTMLElement,
  id: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
  onDone?: () => void
) => {
  cancelById(el, id);
  const anim = el.animate(keyframes, { ...options, id, fill: 'none' });
  const delay = typeof options.delay === 'number' ? options.delay : 0;
  const dur = typeof options.duration === 'number' ? options.duration : 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    if (anim.playState !== 'idle') anim.cancel();
    onDone?.();
  };
  const timer = window.setTimeout(finish, Math.max(0, delay + dur) + 120);
  anim.onfinish = finish;
  anim.oncancel = () => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    onDone?.();
  };
};

function flash(r: DOMRect, big: boolean) {
  if (r.width <= 0 || r.height <= 0) return;
  const el = document.body.appendChild(document.createElement('div'));
  const grow = big ? 1.55 : 1.28;
  Object.assign(el.style, {
    position: 'fixed',
    left: `${r.x}px`,
    top: `${r.y}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    zIndex: '104',
    pointerEvents: 'none',
    borderRadius: '8px',
    background: '#fff3cf',
  });
  runSafeAnim(
    el,
    'ygo-flash',
    [
      { opacity: 0.9, scale: '1' },
      { opacity: 0.65, scale: '1.05', offset: 0.28 },
      { opacity: 0, scale: String(grow) },
    ],
    { duration: big ? 340 : 230, easing: 'ease-out' },
    () => el.remove()
  );
}

export function punch(el: HTMLElement, big: boolean) {
  if (!lite() || !el.isConnected) return;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  flash(r, big);
  runSafeAnim(
    el,
    'ygo-punch',
    big
      ? [
          { scale: '1', translate: '0 0' },
          { scale: '1.14', translate: '0 4px', offset: 0.16 },
          { scale: '0.94', translate: '0 -10px', offset: 0.46 },
          { scale: '1.04', translate: '0 -3px', offset: 0.74 },
          { scale: '1', translate: '0 0' },
        ]
      : [
          { scale: '1', translate: '0 0' },
          { scale: '1.1', translate: '0 3px', offset: 0.18 },
          { scale: '0.96', translate: '0 -7px', offset: 0.48 },
          { scale: '1.03', translate: '0 -2px', offset: 0.76 },
          { scale: '1', translate: '0 0' },
        ],
    { duration: big ? 380 : 280, easing: 'ease-out' },
    () => clearMotionProps(el)
  );
  const cx = r.x + r.width / 2;
  document.querySelectorAll<HTMLElement>('.arena-main .board-slot [data-iid]').forEach((other) => {
    if (other === el || el.contains(other) || !other.isConnected) return;
    const o = other.getBoundingClientRect();
    const near = Math.abs(o.x + o.width / 2 - cx) / Math.max(1, r.width);
    const delay = Math.min(180, 60 + near * 36);
    runSafeAnim(
      other,
      'ygo-wave',
      [
        { translate: '0 0' },
        { translate: `0 ${big ? -14 : -9}px`, offset: 0.42 },
        { translate: '0 0' },
      ],
      { duration: 240, delay, easing: 'ease-out' },
      () => other.style.removeProperty('translate')
    );
  });
}

export function kick(el: HTMLElement) {
  if (!lite() || !el.isConnected) return;
  runSafeAnim(
    el,
    'ygo-kick',
    [0, -12, 10, -7, 4, 0].map((x, i) => ({
      translate: `${x}px 0`,
      scale: i === 1 ? '1.16' : '1',
    })),
    { duration: 360 },
    () => clearMotionProps(el)
  );
}
