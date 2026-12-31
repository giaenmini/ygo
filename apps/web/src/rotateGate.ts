/* Phones must play in landscape. CSS decides when this gate is visible. */
export function installRotateGate(): void {
  if (document.getElementById('rotate-gate')) return;
  const gate = document.createElement('div');
  gate.id = 'rotate-gate';
  gate.setAttribute('role', 'dialog');
  gate.innerHTML =
    '<div class="rg-phone" aria-hidden="true"></div>' +
    '<h2>Xoay ngang để vào đấu trường</h2>' +
    '<p>Nếu màn hình không tự xoay, hãy tắt khóa xoay của điện thoại.</p>' +
    '<button type="button">Toàn màn hình và xoay ngang</button>';
  gate.querySelector('button')!.addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen();
      const o = screen.orientation as unknown as { lock?: (v: string) => Promise<void> };
      await o.lock?.('landscape');
    } catch {
      /* iOS and some browsers refuse: the user rotates by hand */
    }
  });
  document.body.appendChild(gate);
}