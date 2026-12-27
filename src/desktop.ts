interface DesktopHost {
  postMessage(command: 'ready' | 'fullscreen' | `update:${string}`): void;
  addEventListener(type: 'message', handler: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', handler: (event: MessageEvent) => void): void;
}

type DesktopWindow = Window & { chrome?: { webview?: DesktopHost } };
export const desktop = typeof window !== 'undefined' && window.location.hostname === 'desktop.juntuan.invalid'
  ? (window as DesktopWindow).chrome?.webview
  : undefined;

export function setupDesktop() {
  if (!desktop) return;
  const root = document.documentElement;
  root.classList.add('desktop');
  desktop.addEventListener('message', event => {
    if (event.data !== 'fullscreen' && event.data !== 'windowed') return;
    root.classList.toggle('fullscreen', event.data === 'fullscreen');
  });

  // Route Esc through the same nested-dialog navigation as the Android back button.
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
    const fullscreen = event.altKey ? event.key === 'Enter' : event.key === 'F11';
    const back = !event.altKey && event.key === 'Escape';
    if (!fullscreen && !back) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (event.repeat) return;
    if (fullscreen) desktop.postMessage('fullscreen');
    else window.dispatchEvent(new Event('gameback', { cancelable: true }));
  }, true);

  // A normal mouse wheel should reach every item in horizontal lists.
  document.addEventListener('wheel', event => {
    if (event.deltaX || event.shiftKey || event.ctrlKey || !(event.target instanceof Element)) return;
    const strip = event.target.closest<HTMLElement>('.roster-strip, .desktop-strip');
    if (!strip || strip.scrollWidth <= strip.clientWidth) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? strip.clientWidth : 1;
    strip.scrollLeft += event.deltaY * unit;
  }, { passive: false });
}
