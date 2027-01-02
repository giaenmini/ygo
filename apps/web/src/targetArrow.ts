const NS = 'http://www.w3.org/2000/svg';
const TARGETS = '.arena-main .card-target, .arena-main .st-target';

export function installTargetArrow(): void {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:900;display:none';
  const make = (stroke: string, width: string) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', stroke);
    path.setAttribute('stroke-width', width);
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return path;
  };
  const shade = make('#0b101b', '11');
  const line = make('#e8c468', '6');
  document.body.appendChild(svg);

  let pointer: { x: number; y: number } | null = null;
  const track = (e: PointerEvent) => {
    pointer = { x: e.clientX, y: e.clientY };
  };
  window.addEventListener('pointermove', track, { passive: true });
  window.addEventListener('pointerdown', track, { passive: true, capture: true });

  const frame = () => {
    requestAnimationFrame(frame);
    const source = document.querySelector('.drag-arrow') ? null : document.querySelector('.arena-main .card-selected');
    const first = source ? document.querySelector(TARGETS) : null;
    if (!source || !first) {
      svg.style.display = 'none';
      return;
    }
    const from = source.getBoundingClientRect();
    const sx = from.left + from.width / 2;
    const sy = from.top + from.height * 0.15;
    const under = pointer ? document.elementFromPoint(pointer.x, pointer.y) : null;
    const snapped = under?.closest(TARGETS);
    const onSource = under !== null && source.contains(under);
    const to = (snapped ?? first).getBoundingClientRect();
    const free = pointer && !snapped && !onSource;
    const ex = free ? pointer!.x : to.left + to.width / 2;
    const ey = free ? pointer!.y : to.top + to.height / 2;
    const cx = (sx + ex) / 2;
    const cy = Math.min(sy, ey) - 70;
    const angle = Math.atan2(ey - cy, ex - cx);
    const head = (turn: number) => `${ex - 20 * Math.cos(angle + turn)} ${ey - 20 * Math.sin(angle + turn)}`;
    const d = `M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey} M${head(0.55)} L${ex} ${ey} L${head(-0.55)}`;
    shade.setAttribute('d', d);
    line.setAttribute('d', d);
    line.setAttribute('stroke', snapped ? '#ff7a6b' : '#e8c468');
    svg.style.display = 'block';
  };
  requestAnimationFrame(frame);
}
