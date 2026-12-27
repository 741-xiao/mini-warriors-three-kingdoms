import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/theme.css';
import './styles/mobile.css';
import './styles/desktop.css';
import { restoreTrial } from './updates/protocol';
import { setupDesktop } from './desktop';

window.juntuanRolledBack = restoreTrial();
setupDesktop();

// 部分旧版 Android WebView 缺少 roundRect，战场绘制只使用单个圆角半径。
if (typeof CanvasRenderingContext2D.prototype.roundRect !== 'function') {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, width, height, radius) {
    const r = Math.min(typeof radius === 'number' ? radius : 0, width / 2, height / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + width, y, x + width, y + height, r);
    this.arcTo(x + width, y + height, x, y + height, r);
    this.arcTo(x, y + height, x, y, r);
    this.arcTo(x, y, x + width, y, r);
    this.closePath();
  };
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

