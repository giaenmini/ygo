function fan() {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.hand-tray [data-iid]'));
  const mid = (cards.length - 1) / 2;
  const step = Math.min(6, 34 / Math.max(1, cards.length));
  cards.forEach((card, i) => {
    const k = i - mid;
    card.style.setProperty('--fan-r', (k * step).toFixed(2) + 'deg');
    card.style.setProperty('--fan-y', (k * k * step * 0.55).toFixed(1) + 'px');
    card.style.setProperty('--fan-gap', cards.length > 6 ? '-22px' : '-9px');
  });
}

export function installHandFan() {
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      fan();
    });
  }).observe(document.body, { childList: true, subtree: true });
}
