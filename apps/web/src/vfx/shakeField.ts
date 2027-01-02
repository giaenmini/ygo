const PARTS = '.arena-main :is(.mmz-grid, .emz-slot, .st-slot, .pile-box)';

export function shakeField(
  offsets: ReadonlyArray<readonly [number, number]>,
  options: KeyframeAnimationOptions
): void {
  const frames = offsets.map(([x, y]) => ({ translate: `${x}px ${y}px` }));
  document.querySelectorAll(PARTS).forEach((el) => el.animate(frames, options));
}
