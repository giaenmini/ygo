import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './battle-polish.css';
import './vfx/arena-vfx.css';
import { installBoardFx } from './fxBoard';
import { installTouchDrag } from './touchDrag';

installBoardFx();
installTouchDrag();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
