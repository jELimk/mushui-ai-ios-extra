'use strict';
// Android draws the page under the status bar. Its clock and icons are dark or light by what the page shows up there.
if (window.AndroidHost) {
  const root = document.documentElement, pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#0000'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return pen.getImageData(0, 0, 1, 1).data; };
  const lightness = ([r, g, b]) => (r * .299 + g * .587 + b * .114) / 255;
  // The first solid colour behind the clock: a full-screen call or viewer counts before the page.
  const topIsDark = () => {
    for (const e of [...document.elementsFromPoint(innerWidth * .15, 12), root]) {
      const s = getComputedStyle(e), first = (s.backgroundImage.match(/gradient\(.*?((?:rgba?|color|oklab|oklch|hsla?)\([^()]*\))/) || [])[1];
      for (const c of [first, s.backgroundColor]) { const p = c && rgba(c); if (p && p[3] > 150) return lightness(p) < .5; }
    }
    return lightness(rgba(getComputedStyle(root).getPropertyValue('--bg').trim() || '#fff')) < .5;
  };
  let told = null, timer = 0;
  const check = () => { timer = 0; if (!document.body || document.hidden) return; let dark; try { dark = topIsDark(); } catch { return; } if (dark === told) return; told = dark; Desktop.invoke('barStyle', { dark }).catch(() => {}); };
  const soon = () => { if (!timer) timer = setTimeout(check, 120); };
  window.mzStatusBarDark = topIsDark;
  const watch = () => {
    new MutationObserver(soon).observe(root, { attributes: true, attributeFilter: ['class', 'style'] });
    new MutationObserver(soon).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] });
    const app = document.querySelector('#app'); if (app) new MutationObserver(soon).observe(app, { childList: true });
    soon();
  };
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  document.addEventListener('visibilitychange', () => { told = null; soon(); });
  document.addEventListener('transitionend', (e) => { if (e.propertyName.startsWith('background') || e.propertyName === 'opacity') soon(); }, { passive: true });
}
