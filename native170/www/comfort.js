'use strict';
// Small comforts: a tap just beside a small button still counts (44 px), and 「　›」 rows get their arrow at the right edge.
(() => {
  const SMALL = '.switch,.icon-button,.contact-delete,.chat-menu-button,.voice-play,[data-like],[data-comment],.link-button';
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || e.target.closest?.('button,a,input,textarea,select,label,summary,video,audio,[data-action],[role=button],.bubble')) return;
    let best = null, near = 1e9;
    for (const b of (e.target.closest('.sheet,#app') || document).querySelectorAll(SMALL)) {
      const r = b.getBoundingClientRect(); if (!r.width || b.disabled) continue;
      const px = Math.max(0, (44 - r.width) / 2), py = Math.max(0, (44 - r.height) / 2), dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      if (dx <= px && dy <= py && dx + dy < near) { near = dx + dy; best = b; }
    }
    if (best) { e.stopPropagation(); best.click(); }
  }, true);

  const arrows = () => document.querySelectorAll('.setting-choice:not([data-go])').forEach((b) => {
    const n = b.lastChild; if (n?.nodeType !== 3 || !/[　\s]›\s*$/.test(n.nodeValue)) return;
    if (document.documentElement.lang.startsWith('en') && /[\u4e00-\u9fff]/.test(n.nodeValue)) return; // not translated yet
    n.nodeValue = n.nodeValue.replace(/[　\s]*›\s*$/, ''); b.dataset.go = '';
  });
  try { new MutationObserver(arrows).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch {}
  arrows();
})();
