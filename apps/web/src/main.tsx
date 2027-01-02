import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installBoardFrame } from './boardFrame';
import './battle.css';
import './styles/yugi-ui-kit.css';
import { installHandFan } from './vfx/handFan';
import { installTargetArrow } from './targetArrow';
import { installBoardFx } from './fxBoard';
import { installTouchDrag } from './touchDrag';
import { installRotateGate } from './rotateGate';

installBoardFx();
installTouchDrag();
installRotateGate();
installBoardFrame();
installHandFan();
installTargetArrow();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if (location.search.includes('fps')) {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'position:fixed;left:50%;top:0;z-index:999;background:#000;color:#7f7;font:700 14px monospace;padding:2px 8px;pointer-events:none';
  let frames = 0;
  let worst = 0;
  let from = performance.now();
  let last = from;
  const tick = (now: number) => {
    frames += 1;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - from >= 1000) {
      box.textContent = Math.round((frames * 1000) / (now - from)) + ' fps | ' + Math.round(worst) + ' ms';
      frames = 0;
      worst = 0;
      from = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

document.addEventListener('pointerdown', (event) => {
  document.querySelectorAll('details.hud-menu[open]').forEach((menu) => {
    if (!menu.contains(event.target as Node)) menu.removeAttribute('open');
  });
});
