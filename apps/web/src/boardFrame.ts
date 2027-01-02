const WIDE = '(min-width: 951px)';
const GAP_LEFT = 20;
const GAP_RIGHT = 16;

function bounds(group: HTMLElement) {
  const rects = [...group.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
  if (!rects.length) return null;
  return { left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)) };
}

function layout() {
  const groups = document.querySelectorAll<HTMLElement>('.arena-main .wing-left > *, .arena-main .wing-right > *');
  groups.forEach((group) => {
    group.style.left = '';
    group.style.position = '';
    group.style.zIndex = '';
  });
  if (!window.matchMedia(WIDE).matches) return;
  const slots = [...document.querySelectorAll('.arena-main .mmz-grid > *')].map((el) => el.getBoundingClientRect());
  if (!slots.length) return;
  const fieldLeft = Math.min(...slots.map((r) => r.left));
  const fieldRight = Math.max(...slots.map((r) => r.right));
  groups.forEach((group) => {
    const box = bounds(group);
    if (!box) return;
    const onLeft = group.parentElement?.classList.contains('wing-left');
    const offset = onLeft ? fieldLeft - GAP_LEFT - box.right : fieldRight + GAP_RIGHT - box.left;
    group.style.position = 'relative';
    group.style.zIndex = '3';
    group.style.left = Math.round(offset) + 'px';
  });
}

export function installBoardFrame() {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      layout();
    });
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('animationend', schedule);
  schedule();
}
