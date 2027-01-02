function fan() {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.hand-tray [data-iid]'));
  cards.forEach((card) => {
    card.style.setProperty('--fan-r', '0deg');
    card.style.setProperty('--fan-y', '0px');
    card.style.setProperty('--fan-gap', cards.length > 6 ? '-14px' : '1px');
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
