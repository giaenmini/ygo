import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './battle-polish.css';
import './vfx/arena-vfx.css';
import './mobile.css';
import './vfx/battle-25d.css';
import './vfx/arena-h5.css';
import './vfx/hud-design.css';
import './vfx/controls-h5.css';
import { installHandFan } from './vfx/handFan';
import { installBoardFx } from './fxBoard';
import { installTouchDrag } from './touchDrag';
import { installRotateGate } from './rotateGate';

installBoardFx();
installTouchDrag();
installRotateGate();
installHandFan();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
